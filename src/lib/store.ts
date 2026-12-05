// Small JSON files on the phone: documents/<folder>/<id>/<name>.json (AsyncStorage on web).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

const web = Platform.OS === 'web';
const key = (folder: string, id: string, name: string) => `${folder}:${id}/${name}`;

export async function readJson<T>(folder: string, id: string, name: string): Promise<T | null> {
  try {
    if (web) return JSON.parse((await AsyncStorage.getItem(key(folder, id, name))) ?? 'null');
    const f = new File(Paths.document, folder, id, `${name}.json`);
    return f.exists ? JSON.parse(await f.text()) : null;
  } catch {
    return null;
  }
}

export async function writeJson(folder: string, id: string, name: string, value: unknown) {
  const json = JSON.stringify(value);
  if (web) return AsyncStorage.setItem(key(folder, id, name), json);
  new Directory(Paths.document, folder, id).create({ intermediates: true, idempotent: true });
  await new File(Paths.document, folder, id, `${name}.json`).write(json);
}

export async function removeAll(folder: string, id: string) {
  if (web) {
    const keys = (await AsyncStorage.getAllKeys()).filter(k => k.startsWith(key(folder, id, '')));
    return AsyncStorage.multiRemove(keys);
  }
  const dir = new Directory(Paths.document, folder, id);
  if (dir.exists) dir.delete();
}
