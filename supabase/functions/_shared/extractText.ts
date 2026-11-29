// Plain text from a machine-readable file. No OCR: image-only PDFs give an empty result.
// Libraries are passed in so the same code runs in Deno (npm: imports) and in Node tests.

export type Libs = {
  unzipSync: (data: Uint8Array) => Record<string, Uint8Array>;
  getDocumentProxy: (data: Uint8Array) => Promise<unknown>;
  extractText: (pdf: any, opts: { mergePages: false }) => Promise<{ text: string[] }>;
};

const utf8 = (b: Uint8Array) => new TextDecoder('utf-8').decode(b);

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decodeEntities = (s: string) =>
  s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e: string) =>
    e[0] === '#' ? String.fromCodePoint(parseInt(e.slice(e[1] === 'x' || e[1] === 'X' ? 2 : 1), e[1] === 'x' || e[1] === 'X' ? 16 : 10))
      : ENTITIES[e.toLowerCase()] ?? m);

function fromHtml(html: string) {
  return decodeEntities(html
    .replace(/<(script|style|head)[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|li|tr|section|article)>/gi, '\n\n')
    .replace(/<[^>]+>/g, ''));
}

/** Office XML: paragraph end -> blank line, tabs/breaks kept, tags dropped. */
function fromOfficeXml(xml: string, para: RegExp) {
  return decodeEntities(xml
    .replace(/<w:tab\/>|<text:tab\/>/g, '\t')
    .replace(/<w:br\/>|<text:line-break\/>/g, '\n')
    .replace(para, '\n\n')
    .replace(/<[^>]+>/g, ''));
}

/** Join PDF line breaks inside paragraphs, undo end-of-line hyphenation, tidy spaces. */
export function tidy(text: string) {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/([a-zäöüß])-\n([a-zäöüß])/g, '$1$2')
    .replace(/[ \t ]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/([^\n])\n(?!\n)/g, '$1 ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export async function extractText(name: string, bytes: Uint8Array, libs: Libs): Promise<string> {
  const ext = name.toLowerCase().split('.').pop() ?? '';
  switch (ext) {
    case 'txt': case 'md': case 'text': case 'csv':
      return tidy(utf8(bytes));
    case 'html': case 'htm': case 'xhtml':
      return tidy(fromHtml(utf8(bytes)));
    case 'docx': {
      const doc = libs.unzipSync(bytes)['word/document.xml'];
      if (!doc) throw new Error('not a valid .docx file');
      return tidy(fromOfficeXml(utf8(doc), /<\/w:p>/g));
    }
    case 'odt': {
      const doc = libs.unzipSync(bytes)['content.xml'];
      if (!doc) throw new Error('not a valid .odt file');
      return tidy(fromOfficeXml(utf8(doc), /<\/text:(p|h)>/g));
    }
    case 'pdf': {
      const pdf = await libs.getDocumentProxy(bytes);
      const { text } = await libs.extractText(pdf, { mergePages: false });
      return tidy(text.join('\n\n'));
    }
    default:
      throw new Error(`unsupported file type .${ext}`);
  }
}

export const SUPPORTED = ['txt', 'md', 'html', 'htm', 'pdf', 'docx', 'odt'];
