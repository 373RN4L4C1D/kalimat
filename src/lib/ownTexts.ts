import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from 'expo-document-picker';
import { File as FsFile } from 'expo-file-system';
import { Platform } from 'react-native';
import { useCallback, useEffect, useState } from 'react';
import type { LibraryText } from '@/data/types';
import { LIBRARY } from '@/data/library';
import { epubText } from './epub';
import { authHeaders, supabase } from './auth';
import { ANALYSE_URL, EXTRACT_URL } from './config';

const KEY = 'ownTexts.v1';

export async function loadOwnTexts(): Promise<LibraryText[]> {
  try {
    return JSON.parse((await AsyncStorage.getItem(KEY)) ?? '[]');
  } catch {
    return [];
  }
}

async function saveAll(texts: LibraryText[]) {
  await AsyncStorage.setItem(KEY, JSON.stringify(texts));
}

export async function deleteOwnText(id: string) {
  await saveAll((await loadOwnTexts()).filter(t => t.id !== id));
  await supabase.from('user_texts').delete().eq('id', id); // no-op when signed out (row-level security)
}

// ---- private online backup: own texts are mirrored to the user's rows in Supabase (only they can read them)

async function backup(texts: LibraryText[]) {
  if (!texts.length || !(await supabase.auth.getSession()).data.session) return;
  await supabase.from('user_texts').upsert(texts.map(t => ({ id: t.id, data: t })));
}

/** Merges the phone and the online backup in both directions (e.g. after a new phone or a reinstall). */
export async function syncOwnTexts(): Promise<boolean> {
  if (!(await supabase.auth.getSession()).data.session) return false;
  const { data, error } = await supabase.from('user_texts').select('id, data');
  if (error) return false;
  const local = await loadOwnTexts();
  const have = new Set(local.map(t => t.id)), remote = new Set(data.map(r => r.id));
  const fromCloud = data.filter(r => !have.has(r.id)).map(r => r.data as LibraryText);
  if (fromCloud.length) await saveAll([...local, ...fromCloud].sort((a, b) => b.id.localeCompare(a.id)));
  await backup(local.filter(t => !remote.has(t.id)));
  return fromCloud.length > 0;
}

/** Sends a short text (max 4000 characters) to the analysis function. */
export async function analyse(title: string, text: string): Promise<LibraryText> {
  const res = await fetch(ANALYSE_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(await authHeaders()) },
    body: JSON.stringify({ title, text }),
  });
  const body = await res.json().catch(() => ({}));
  if (body.code === 'quota') throw new Error('تم بلوغ الحدّ اليومي للتحليل. حاول مرة أخرى غدًا.');
  if (!res.ok || !body.sentences) throw new Error(body.error ?? `HTTP ${res.status}`);
  return body as LibraryText;
}

/** Analyses the text and stores the result on the phone. */
export async function analyseAndSave(title: string, text: string): Promise<LibraryText> {
  const result = await analyse(title, text);
  await saveAll([result, ...(await loadOwnTexts())]);
  await backup([result]).catch(() => {});
  return result;
}

/** Own texts, reloaded whenever `reload` is called (e.g. on screen focus). */
export function useOwnTexts() {
  const [texts, setTexts] = useState<LibraryText[]>([]);
  const reload = useCallback(() => {
    loadOwnTexts().then(setTexts);
    syncOwnTexts().then(changed => { if (changed) loadOwnTexts().then(setTexts); }).catch(() => {});
  }, []);
  useEffect(reload, [reload]);
  return { texts, reload };
}

/** A text by id: bundled library first, then the user's own texts. */
export function useText(id: string | undefined) {
  const bundled = LIBRARY.find(t => t.id === id);
  const [own, setOwn] = useState<LibraryText | null | undefined>(bundled ? null : undefined);
  useEffect(() => {
    if (!bundled) loadOwnTexts().then(ts => setOwn(ts.find(t => t.id === id) ?? null));
  }, [id, bundled]);
  return bundled ?? own; // undefined while loading, null if missing
}

// ---- file import (no OCR): the server extracts plain text, the user can trim it before analysis

const TYPES = [
  'text/plain', 'text/markdown', 'text/html', 'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.oasis.opendocument.text', 'application/epub+zip',
];

function toBase64(buf: ArrayBuffer) {
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

/** Lets the user pick a file; returns its name and extracted text, or null if cancelled. */
export async function importFile(): Promise<{ name: string; text: string } | null> {
  const picked = await DocumentPicker.getDocumentAsync({ type: TYPES, copyToCacheDirectory: true });
  if (picked.canceled) return null;
  const asset = picked.assets[0];
  const buf = Platform.OS === 'web' && asset.file ? await asset.file.arrayBuffer() : await new FsFile(asset.uri).arrayBuffer();
  const name = asset.name.replace(/\.[^.]+$/, '');
  if (/\.epub$/i.test(asset.name)) { // read on the phone, no upload
    const book = epubText(new Uint8Array(buf));
    if (!book.text) throw new Error('EMPTY');
    return { name: book.title || name, text: book.text };
  }
  const res = await fetch(EXTRACT_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(await authHeaders()) },
    body: JSON.stringify({ name: asset.name, base64: toBase64(buf) }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || typeof body.text !== 'string') {
    throw new Error(body.code === 'empty' ? 'EMPTY' : body.error ?? `HTTP ${res.status}`);
  }
  return { name, text: body.text };
}
