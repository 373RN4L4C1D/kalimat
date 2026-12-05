// Online library: index and analysed texts are published in the repo (library/) and read from
// raw.githubusercontent.com. Everything opened once is kept on the phone and works offline.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import type { LibraryIndexEntry, Sentence } from '@/data/types';
import { readJson, writeJson } from './store';

export const LIBRARY_URL = 'https://raw.githubusercontent.com/373RN4L4C1D/kalimat/main/library';

export type OnlineEntry = LibraryIndexEntry & { pages: number; hash: string; order: number };
type Doc = OnlineEntry & { pages: Sentence[][] };

const INDEX = 'online.index.v1';
const LAST = 'online.last.v1';

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

/** The list: from the phone at once, then refreshed from the internet. */
export function useOnlineLibrary() {
  const [entries, setEntries] = useState<OnlineEntry[]>([]);
  const [last, setLast] = useState<Record<string, number>>({});
  const [state, setState] = useState<'loading' | 'ok' | 'offline'>('loading');

  const reload = useCallback(() => {
    let alive = true;
    (async () => {
      const [cached, progress] = await Promise.all([AsyncStorage.getItem(INDEX), AsyncStorage.getItem(LAST)]);
      if (!alive) return;
      if (cached) setEntries(JSON.parse(cached));
      setLast(progress ? JSON.parse(progress) : {});
      try {
        const fresh = await getJson<OnlineEntry[]>(`${LIBRARY_URL}/index.json?t=${Date.now()}`);
        await AsyncStorage.setItem(INDEX, JSON.stringify(fresh));
        if (alive) { setEntries(fresh); setState('ok'); }
      } catch {
        if (alive) setState('offline');
      }
    })();
    return () => { alive = false; };
  }, []);

  useEffect(reload, [reload]);
  return { entries, last, state, reload };
}

export async function findEntry(id: string): Promise<OnlineEntry | null> {
  const list: OnlineEntry[] = JSON.parse((await AsyncStorage.getItem(INDEX)) ?? '[]');
  return list.find(e => e.id === id) ?? null;
}

const docs = new Map<string, Promise<Doc>>();

/** The whole analysed text (all pages), downloaded once per version. */
function loadDoc(e: OnlineEntry): Promise<Doc> {
  const key = `${e.id}@${e.hash}`;
  let job = docs.get(key);
  if (!job) {
    job = (async () => {
      const cached = await readJson<Doc>('online', e.id, e.hash);
      if (cached) return cached;
      const doc = await getJson<Doc>(`${LIBRARY_URL}/texts/${e.id}.json?h=${e.hash}`);
      await writeJson('online', e.id, e.hash, doc);
      return doc;
    })();
    job.catch(() => docs.delete(key));
    docs.set(key, job);
  }
  return job;
}

export async function loadOnlinePage(e: OnlineEntry, n: number): Promise<Sentence[]> {
  const doc = await loadDoc(e);
  return doc.pages[n] ?? [];
}

export async function setOnlineLast(id: string, page: number) {
  const progress = JSON.parse((await AsyncStorage.getItem(LAST)) ?? '{}');
  await AsyncStorage.setItem(LAST, JSON.stringify({ ...progress, [id]: page }));
}

export async function getOnlineLast(id: string): Promise<number> {
  return JSON.parse((await AsyncStorage.getItem(LAST)) ?? '{}')[id] ?? 0;
}
