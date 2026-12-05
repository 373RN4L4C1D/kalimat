// Books: long texts split into pages on the phone. A page is analysed only when it is read
// (plus the next one in the background) and then kept on the phone, so it is never paid for twice.
//
// Storage: the small book list lives in AsyncStorage; page texts and analysed pages are files
// in documents/books/<id>/ (see store.ts).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import type { Sentence } from '@/data/types';
import { analyse } from './ownTexts';
import { paginate } from './paginate.ts';
import { readJson, removeAll, writeJson } from './store';

export interface BookMeta { id: string; title: string; pages: number; last: number; words: number }

const LIST = 'books.v1';
const PAGE = (n: number) => `p${n}.v2`; // v2: analysed with one result per sentence (older pages are re-analysed)

// ---- storage

const read = <T,>(id: string, name: string) => readJson<T>('books', id, name);
const write = (id: string, name: string, value: unknown) => writeJson('books', id, name, value);

export async function loadBooks(): Promise<BookMeta[]> {
  try {
    return JSON.parse((await AsyncStorage.getItem(LIST)) ?? '[]');
  } catch {
    return [];
  }
}

async function saveBooks(books: BookMeta[]) {
  await AsyncStorage.setItem(LIST, JSON.stringify(books));
}

export async function deleteBook(id: string) {
  await saveBooks((await loadBooks()).filter(b => b.id !== id));
  raw.delete(id);
  await removeAll('books', id);
}

export async function setLastPage(id: string, last: number) {
  await saveBooks((await loadBooks()).map(b => (b.id === id ? { ...b, last } : b)));
}

// ---- pages

const countWords = (s: string) => s.split(/\s+/).filter(Boolean).length;

/** Stores a new book (page texts only, nothing analysed yet) and returns its id. */
export async function createBook(title: string, text: string): Promise<string> {
  const pages = paginate(text);
  const id = `book-${Date.now().toString(36)}`;
  await write(id, 'raw', pages);
  raw.set(id, pages);
  await saveBooks([{ id, title, pages: pages.length, last: 0, words: countWords(text) }, ...(await loadBooks())]);
  return id;
}

const raw = new Map<string, string[]>();          // page texts of opened books
const inflight = new Map<string, Promise<Sentence[]>>(); // one request per page at a time

/** Analysed sentences of page `n`: from the phone if analysed before, otherwise analysed now. */
export function loadPage(book: BookMeta, n: number): Promise<Sentence[]> {
  const key = `${book.id}/${n}`;
  let job = inflight.get(key);
  if (!job) {
    job = (async () => {
      const cached = await read<Sentence[]>(book.id, PAGE(n));
      if (cached) return cached;
      if (!raw.has(book.id)) raw.set(book.id, (await read<string[]>(book.id, 'raw')) ?? []);
      const text = raw.get(book.id)![n];
      if (!text) throw new Error('page missing');
      const { sentences } = await analyse(`${book.title} · ${n + 1}`, text);
      await write(book.id, PAGE(n), sentences);
      return sentences;
    })().finally(() => inflight.delete(key));
    inflight.set(key, job);
  }
  return job;
}

// ---- hooks

export function useBooks() {
  const [books, setBooks] = useState<BookMeta[]>([]);
  const reload = useCallback(() => { loadBooks().then(setBooks); }, []);
  useEffect(reload, [reload]);
  return { books, reload };
}

export function useBook(id: string | undefined) {
  const [book, setBook] = useState<BookMeta | null | undefined>(undefined);
  useEffect(() => { loadBooks().then(bs => setBook(bs.find(b => b.id === id) ?? null)); }, [id]);
  return book; // undefined while loading, null if missing
}
