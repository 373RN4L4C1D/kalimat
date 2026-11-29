import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { strToU8, zipSync } from 'fflate';
import { epubText } from '../src/lib/epub.ts';

test('chapters in spine order, entities decoded, markup and head dropped', () => {
  const zip = zipSync({
    'META-INF/container.xml': strToU8('<container><rootfiles><rootfile full-path="OEBPS/content.opf"/></rootfiles></container>'),
    'OEBPS/content.opf': strToU8('<package><metadata><dc:title>Die Verwandlung</dc:title></metadata>'
      + '<manifest><item href="ch%202.xhtml" id="c2"/><item id="c1" href="ch1.xhtml"/></manifest>'
      + '<spine><itemref idref="c1"/><itemref idref="c2"/></spine></package>'),
    'OEBPS/ch1.xhtml': strToU8('<html><head><title>x</title><style>p{}</style></head><body><h1>Erstes Kapitel</h1>'
      + '<p>Als Gregor aus unruhigen Tr&auml;umen erwachte, fand er sich&#160;verwandelt.</p></body></html>'),
    'OEBPS/ch 2.xhtml': strToU8('<html><body><p>Zweites &amp; letztes&hellip;</p></body></html>'),
  });
  assert.deepEqual(epubText(zip), {
    title: 'Die Verwandlung',
    text: 'Erstes Kapitel\n\nAls Gregor aus unruhigen Träumen erwachte, fand er sich verwandelt.\n\nZweites & letztes…',
  });
});

test('the delivered test book reads fully', () => {
  const book = epubText(new Uint8Array(readFileSync(new URL('./fixtures/testbuch.epub', import.meta.url))));
  assert.equal(book.title, 'Das Archiv der verlorenen Briefe');
  assert.match(book.text, /^1\. Ein Umschlag ohne Absender\n\nAls Lena Hoffmann/);
  assert.match(book.text, /Am nächsten Morgen war sie die Erste im Archiv\.$/);
});

test('not an epub', () => {
  assert.throws(() => epubText(zipSync({ 'a.txt': strToU8('x') })), /not a valid \.epub/);
});
