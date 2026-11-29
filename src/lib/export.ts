import { detectTextDirection, segmentBidiRuns, splitIntoReadableParagraphs } from './bidi';
import { formatDurationClock } from './format';
import type { TranscriptSegment, UiLanguage } from '../types';

export type ExportFormat = 'txt' | 'md' | 'srt' | 'vtt' | 'docx' | 'pdf';

export interface ExportTranscriptPayload {
  title: string;
  transcript: string;
  segments?: TranscriptSegment[];
  includeTimestamps?: boolean;
  createdAt?: string;
  durationSeconds?: number | null;
  uiLanguage: UiLanguage;
}

function sanitizeFileName(raw: string): string {
  const cleaned = raw
    .replace(/\.[^/.]+$/, '')
    .replace(/[\\/:*?"<>|]+/g, '-')
    .trim();
  return cleaned || 'transcript';
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/**
 * 1. TXT Export (UTF-8 with BOM)
 */
export function buildTxtContent(payload: ExportTranscriptPayload): string {
  const { title, transcript, segments, includeTimestamps } = payload;
  const headerLines = [title.trim()];

  if (includeTimestamps && segments && segments.length > 0) {
    const body = segments
      .map((seg) => `[${formatDurationClock(seg.startSec)}] ${seg.text.trim()}`)
      .join('\n\n');
    return `${headerLines.join('\n')}\n\n${body}\n`;
  }

  const paragraphs = splitIntoReadableParagraphs(transcript);
  return `${headerLines.join('\n')}\n\n${paragraphs.join('\n\n')}\n`;
}

export function exportTranscriptAsTxt(payload: ExportTranscriptPayload): void {
  const content = buildTxtContent(payload);
  const blob = new Blob(['\uFEFF', content], { type: 'text/plain;charset=utf-8' });
  triggerBlobDownload(blob, `${sanitizeFileName(payload.title)}.txt`);
}

/**
 * 2. Markdown (.md) Export
 */
export function buildMarkdownContent(payload: ExportTranscriptPayload): string {
  const { title, transcript, segments, includeTimestamps, durationSeconds } = payload;
  const metaParts: string[] = [];
  if (durationSeconds !== null && durationSeconds !== undefined) {
    metaParts.push(`**Duration:** ${formatDurationClock(durationSeconds)}`);
  }

  const metaLine = metaParts.length > 0 ? `${metaParts.join(' · ')}\n\n---\n\n` : '\n';

  if (includeTimestamps && segments && segments.length > 0) {
    const lines = segments
      .map((seg) => `- **\`${formatDurationClock(seg.startSec)}\`** — ${seg.text.trim()}`)
      .join('\n');
    return `# ${title.trim()}\n\n${metaLine}${lines}\n`;
  }

  const paragraphs = splitIntoReadableParagraphs(transcript);
  return `# ${title.trim()}\n\n${metaLine}${paragraphs.join('\n\n')}\n`;
}

export function exportTranscriptAsMarkdown(payload: ExportTranscriptPayload): void {
  const content = buildMarkdownContent(payload);
  const blob = new Blob(['\uFEFF', content], { type: 'text/markdown;charset=utf-8' });
  triggerBlobDownload(blob, `${sanitizeFileName(payload.title)}.md`);
}

/**
 * 3. SRT & 4. WebVTT Subtitle Exports (require real segment timestamps)
 */
function formatSubtitleTimestamp(seconds: number, separator: ',' | '.'): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const totalMs = Math.round(safe * 1000);
  const hrs = Math.floor(totalMs / 3_600_000);
  const mins = Math.floor((totalMs % 3_600_000) / 60_000);
  const secs = Math.floor((totalMs % 60_000) / 1000);
  const ms = totalMs % 1000;

  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(
    secs
  ).padStart(2, '0')}${separator}${String(ms).padStart(3, '0')}`;
}

export function buildSrtContent(segments: TranscriptSegment[]): string {
  return segments
    .map((seg, idx) => {
      const start = formatSubtitleTimestamp(seg.startSec, ',');
      const end = formatSubtitleTimestamp(Math.max(seg.startSec + 0.5, seg.endSec), ',');
      return `${idx + 1}\n${start} --> ${end}\n${seg.text.trim()}`;
    })
    .join('\n\n')
    .concat('\n');
}

export function exportTranscriptAsSrt(payload: ExportTranscriptPayload): boolean {
  if (!payload.segments || payload.segments.length === 0) return false;
  const srt = buildSrtContent(payload.segments);
  const blob = new Blob(['\uFEFF', srt], { type: 'application/x-subrip;charset=utf-8' });
  triggerBlobDownload(blob, `${sanitizeFileName(payload.title)}.srt`);
  return true;
}

export function buildVttContent(segments: TranscriptSegment[]): string {
  const cues = segments
    .map((seg) => {
      const start = formatSubtitleTimestamp(seg.startSec, '.');
      const end = formatSubtitleTimestamp(Math.max(seg.startSec + 0.5, seg.endSec), '.');
      return `${start} --> ${end}\n${seg.text.trim()}`;
    })
    .join('\n\n');
  return `WEBVTT\n\n${cues}\n`;
}

export function exportTranscriptAsVtt(payload: ExportTranscriptPayload): boolean {
  if (!payload.segments || payload.segments.length === 0) return false;
  const vtt = buildVttContent(payload.segments);
  const blob = new Blob(['\uFEFF', vtt], { type: 'text/vtt;charset=utf-8' });
  triggerBlobDownload(blob, `${sanitizeFileName(payload.title)}.vtt`);
  return true;
}

/**
 * 5. Genuine OOXML .docx Export (Zero-dependency ZIP + <w:bidi/> RTL/LTR runs)
 */
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildZipArchive(files: Array<{ name: string; content: string }>): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const dataBytes = encoder.encode(file.content);
    const checksum = crc32(dataBytes);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, checksum, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, checksum, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalLength = offset + centralSize + eocd.length;
  const output = new Uint8Array(totalLength);
  let cursor = 0;
  for (const part of [...localParts, ...centralParts, eocd]) {
    output.set(part, cursor);
    cursor += part.length;
  }
  return output;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildDocxParagraphXml(text: string, isHeading = false, timestampPrefix?: string): string {
  const dir = detectTextDirection(text);
  const isRtl = dir === 'rtl';
  const runs = segmentBidiRuns(text);

  const pPr = `<w:pPr>${isRtl ? '<w:bidi/>' : ''}<w:jc w:val="${
    isRtl ? 'right' : 'left'
  }"/><w:spacing w:after="${isHeading ? '240' : '160'}" w:line="360" w:lineRule="auto"/></w:pPr>`;

  const timestampRun = timestampPrefix
    ? `<w:r><w:rPr><w:color w:val="5B45D6"/><w:b/><w:sz w:val="20"/><w:szCs w:val="20"/></w:rPr><w:t xml:space="preserve">[${escapeXml(
        timestampPrefix
      )}] </w:t></w:r>`
    : '';

  const runXml = runs
    .map((run) => {
      const runIsRtl = run.dir !== 'ltr' && isRtl;
      const size = isHeading ? '32' : '24';
      const bold = isHeading ? '<w:b/><w:bCs/>' : '';
      const rtlTag = runIsRtl ? '<w:rtl/>' : '';
      return `<w:r><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Arial"/>${bold}${rtlTag}<w:sz w:val="${size}"/><w:szCs w:val="${size}"/></w:rPr><w:t xml:space="preserve">${escapeXml(
        run.text
      )}</w:t></w:r>`;
    })
    .join('');

  return `<w:p>${pPr}${timestampRun}${runXml}</w:p>`;
}

export function buildDocxBlob(payload: ExportTranscriptPayload): Blob {
  const { title, transcript, segments, includeTimestamps } = payload;

  const paragraphsXml: string[] = [buildDocxParagraphXml(title.trim(), true)];

  if (includeTimestamps && segments && segments.length > 0) {
    for (const seg of segments) {
      paragraphsXml.push(
        buildDocxParagraphXml(seg.text.trim(), false, formatDurationClock(seg.startSec))
      );
    }
  } else {
    const paragraphs = splitIntoReadableParagraphs(transcript);
    for (const p of paragraphs) {
      paragraphsXml.push(buildDocxParagraphXml(p, false));
    }
  }

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${paragraphsXml.join('\n    ')}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/>
    </w:sectPr>
  </w:body>
</w:document>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const zipBytes = buildZipArchive([
    { name: '[Content_Types].xml', content: contentTypesXml },
    { name: '_rels/.rels', content: rootRelsXml },
    { name: 'word/document.xml', content: documentXml },
  ]);

  const arrayBuffer = new ArrayBuffer(zipBytes.byteLength);
  new Uint8Array(arrayBuffer).set(zipBytes);

  return new Blob([arrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}

export function exportTranscriptAsDocx(payload: ExportTranscriptPayload): void {
  const blob = buildDocxBlob(payload);
  triggerBlobDownload(blob, `${sanitizeFileName(payload.title)}.docx`);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderBidiHtml(text: string): string {
  const runs = segmentBidiRuns(text);
  return runs
    .map((run) =>
      run.dir === 'ltr'
        ? `<bdi dir="ltr" class="ltr-run">${escapeHtml(run.text)}</bdi>`
        : escapeHtml(run.text)
    )
    .join('');
}

/**
 * 6. CSP-safe Print-to-PDF Export (no inline <script> inside document HTML)
 */
export function exportTranscriptAsPdf(payload: ExportTranscriptPayload): boolean {
  const { title, transcript, segments, includeTimestamps, uiLanguage, durationSeconds } = payload;
  const docDir = uiLanguage === 'ar' ? 'rtl' : 'ltr';

  const bodyHtml =
    includeTimestamps && segments && segments.length > 0
      ? segments
          .map((seg) => {
            const pDir = detectTextDirection(seg.text);
            return `<p dir="${pDir}"><span class="ts" dir="ltr">[${formatDurationClock(
              seg.startSec
            )}]</span> ${renderBidiHtml(seg.text.trim())}</p>`;
          })
          .join('\n')
      : splitIntoReadableParagraphs(transcript)
          .map((p) => {
            const pDir = detectTextDirection(p);
            return `<p dir="${pDir}">${renderBidiHtml(p)}</p>`;
          })
          .join('\n');

  const metaDuration =
    durationSeconds !== null && durationSeconds !== undefined
      ? ` · ${formatDurationClock(durationSeconds)}`
      : '';

  const html = `<!DOCTYPE html>
<html lang="${uiLanguage}" dir="${docDir}">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
  <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@600;700&family=IBM+Plex+Sans+Arabic:wght@400;600;700&family=Inter:wght@400;600;700&display=swap" rel="stylesheet" />
  <style>
    @page { margin: 20mm 18mm; }
    body {
      font-family: 'Inter', 'IBM Plex Sans Arabic', system-ui, sans-serif;
      color: #111827;
      line-height: 1.9;
      font-size: 13pt;
      margin: 0;
    }
    header {
      border-bottom: 1.5px solid #E5E7EB;
      padding-bottom: 12px;
      margin-bottom: 22px;
    }
    h1 {
      font-family: 'Cairo', 'Inter', sans-serif;
      margin: 0 0 6px;
      font-size: 19pt;
      line-height: 1.35;
    }
    .meta {
      color: #4B5563;
      font-size: 10pt;
    }
    p {
      margin: 0 0 14px;
      text-align: start;
    }
    .ltr-run {
      unicode-bidi: isolate;
      font-family: 'Inter', sans-serif;
    }
    .ts {
      display: inline-block;
      color: #5B45D6;
      font-weight: 600;
      font-size: 10pt;
      margin-inline-end: 6px;
    }
  </style>
</head>
<body>
  <header>
    <h1>${escapeHtml(title)}</h1>
    <div class="meta">${new Date().toLocaleDateString(
      uiLanguage === 'ar' ? 'ar-EG' : 'en-US'
    )}${metaDuration}</div>
  </header>
  <main>
    ${bodyHtml}
  </main>
</body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    iframe.remove();
    return false;
  }
  doc.open();
  doc.write(html);
  doc.close();

  window.setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    window.setTimeout(() => iframe.remove(), 4000);
  }, 450);

  return true;
}
