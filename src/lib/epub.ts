// EPUB -> plain text on the phone: chapters in reading order (spine), tags dropped.
import { strFromU8, unzipSync } from 'fflate';

const ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', shy: '',
  auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß',
  laquo: '«', raquo: '»', bdquo: '„', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', sbquo: '‚',
  ndash: '–', mdash: '—', hellip: '…',
};
const decode = (s: string) =>
  s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e: string) =>
    e[0] === '#' ? String.fromCodePoint(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10))
      : ENTITIES[e] ?? ENTITIES[e.toLowerCase()] ?? m);

const fromHtml = (html: string) =>
  decode(html
    .replace(/<(script|style|head)[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|li|tr|section|blockquote)>/gi, '\n\n')
    .replace(/<[^>]+>/g, ''))
    .replace(/[ \t\u00a0]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();

const attr = (tag: string, name: string) => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];

export function epubText(bytes: Uint8Array): { title?: string; text: string } {
  const zip = unzipSync(bytes);
  const get = (path: string) => (zip[path] ? strFromU8(zip[path]) : '');
  const opfPath = /full-path="([^"]+)"/.exec(get('META-INF/container.xml'))?.[1];
  if (!opfPath) throw new Error('not a valid .epub file');
  const opf = get(opfPath);
  const base = opfPath.slice(0, opfPath.lastIndexOf('/') + 1);

  const hrefs: Record<string, string> = {};
  for (const tag of opf.match(/<item\s[^>]*>/g) ?? []) {
    const id = attr(tag, 'id'), href = attr(tag, 'href');
    if (id && href) hrefs[id] = base + decodeURIComponent(href.split('#')[0]);
  }
  const chapters = (opf.match(/<itemref\s[^>]*>/g) ?? [])
    .map(tag => hrefs[attr(tag, 'idref') ?? ''])
    .filter(Boolean)
    .map(path => fromHtml(get(path)))
    .filter(Boolean);

  const title = /<dc:title[^>]*>([\s\S]*?)<\/dc:title>/.exec(opf)?.[1];
  return { title: title ? decode(title).trim() : undefined, text: chapters.join('\n\n') };
}
