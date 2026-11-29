// Books: long texts split into pages on the phone. A page is analysed only when it is read
// (plus the next one in the background) and then kept on the phone, so it is never paid for twice.
//
// Storage: the small book list lives in AsyncStorage; page texts and analysed pages are files
// in documents/books/<id>/ (AsyncStorage on web, where there is no file system).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import type { Sentence } from '@/data/types';
import { analyse } from './ownTexts';

export interface BookMeta { id: string; title: string; pages: number; last: number; words: number }

const LIST = 'books.v1';
const WORDS_PER_PAGE = 300;
const web = Platform.OS === 'web';

// ---- storage

const fileOf = (id: string, name: string) => new File(Paths.document, 'books', id, `${name}.json`);

async function read<T>(id: string, name: string): Promise<T | null> {
  try {
    if (web) return JSON.parse((await AsyncStorage.getItem(`book:${id}/${name}`)) ?? 'null');
    const f = fileOf(id, name);
    return f.exists ? JSON.parse(await f.text()) : null;
  } catch {
    return null;
  }
}

async function write(id: string, name: string, value: unknown) {
  const json = JSON.stringify(value);
  if (web) return AsyncStorage.setItem(`book:${id}/${name}`, json);
  new Directory(Paths.document, 'books', id).create({ intermediates: true, idempotent: true });
  await fileOf(id, name).write(json);
}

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
  if (web) {
    const keys = (await AsyncStorage.getAllKeys()).filter(k => k.startsWith(`book:${id}/`));
    await AsyncStorage.multiRemove(keys);
  } else {
    const dir = new Directory(Paths.document, 'books', id);
    if (dir.exists) dir.delete();
  }
}

export async function setLastPage(id: string, last: number) {
  await saveBooks((await loadBooks()).map(b => (b.id === id ? { ...b, last } : b)));
}

// ---- pages

const countWords = (s: string) => s.split(/\s+/).filter(Boolean).length;

/** Pages of about `size` words, cut at sentence ends; paragraph breaks are kept inside a page. */
export function paginate(text: string, size = WORDS_PER_PAGE): string[] {
  const pages: string[] = [];
  let page: string[] = [], para = '', n = 0;
  const endPara = () => { if (para.trim()) page.push(para.trim()); para = ''; };
  const endPage = () => { endPara(); if (page.length) pages.push(page.join('\n\n')); page = []; n = 0; };

  for (const p of text.split(/\n\s*\n/)) {
    const sentences = p.replace(/\s+/g, ' ').match(/[^.!?]+[.!?]+["“”»«']*\s*|[^.!?]+$/g) ?? [];
    for (const s of sentences) {
      const w = countWords(s);
      if (n > 0 && n + w > size) endPage();
      para += s; n += w;
    }
    endPara();
  }
  endPage();
  // a run-on "sentence" longer than a page (lists, tables) is cut by words
  return pages.flatMap(pg => {
    const words = pg.split(' ');
    if (words.length <= size * 2) return [pg];
    const out: string[] = [];
    for (let i = 0; i < words.length; i += size) out.push(words.slice(i, i + size).join(' '));
    return out;
  });
}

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
      const cached = await read<Sentence[]>(book.id, `p${n}`);
      if (cached) return cached;
      if (!raw.has(book.id)) raw.set(book.id, (await read<string[]>(book.id, 'raw')) ?? []);
      const text = raw.get(book.id)![n];
      if (!text) throw new Error('page missing');
      const { sentences } = await analyse(`${book.title} · ${n + 1}`, text);
      await write(book.id, `p${n}`, sentences);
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
