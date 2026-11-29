import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import type { LibraryText } from '@/data/types';
import { LIBRARY } from '@/data/library';
import { ANALYSE_URL, APP_SECRET } from './config';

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
}

/** Sends the text to the analysis function and stores the result on the phone. */
export async function analyseAndSave(title: string, text: string): Promise<LibraryText> {
  const res = await fetch(ANALYSE_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-app-secret': APP_SECRET },
    body: JSON.stringify({ title, text }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.sentences) throw new Error(body.error ?? `HTTP ${res.status}`);
  const result = body as LibraryText;
  await saveAll([result, ...(await loadOwnTexts())]);
  return result;
}

/** Own texts, reloaded whenever `reload` is called (e.g. on screen focus). */
export function useOwnTexts() {
  const [texts, setTexts] = useState<LibraryText[]>([]);
  const reload = useCallback(() => { loadOwnTexts().then(setTexts); }, []);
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
