/**
 * ============================================================
 * SmartLearn LMS - Inline Lesson Document Parser & Preview
 * ============================================================
 *
 * Converts uploaded PDF, HTML, Word (.docx), PowerPoint (.pptx),
 * Excel (.xlsx), CSV, Markdown, and Text files into payloads that
 * open directly inside the SmartLearn Learning Page without relying
 * on third-party external viewers.
 *
 * @module services/documentPreview
 */

const fs = require('fs');
const path = require('path');
const mammoth = require('mammoth');
const JSZip = require('jszip');

const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');
const { createFileToken } = require('../utils/streamToken');

const decodeXmlEntities = (str = '') =>
  String(str)
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)));

const sanitizeConvertedHtml = (html = '') =>
  String(html)
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
    .replace(/<(object|embed|link|meta|base)\b[^>]*>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '#');

const parseCsvText = (raw = '', maxRows = 500) => {
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;
  const text = String(raw || '').replace(/^\uFEFF/, '');

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && next === '\n') i += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      if (rows.length >= maxRows) break;
    } else {
      cell += ch;
    }
  }
  if ((cell.length > 0 || row.length > 0) && rows.length < maxRows) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
};

const stripRtfText = (rtf = '') =>
  String(rtf || '')
    .replace(/\\par[d]?/g, '\n')
    .replace(/\\tab/g, '  ')
    .replace(/\\'[0-9a-fA-F]{2}/g, ' ')
    .replace(/\\[a-zA-Z]+-?\d*\s?/g, '')
    .replace(/[{}]/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

const extractParagraphsFromXml = (xml = '') => {
  const paragraphs = [];
  const pMatches = xml.match(/<a:p\b[\s\S]*?<\/a:p>/g) || [];
  for (const pXml of pMatches) {
    const texts = [];
    const tRegex = /<a:t(?:\s[^>]*)?>([\s\S]*?)<\/a:t>/g;
    let m;
    while ((m = tRegex.exec(pXml)) !== null) {
      texts.push(decodeXmlEntities(m[1]));
    }
    const line = texts.join('').trim();
    if (line) paragraphs.push(line);
  }
  return paragraphs;
};

const parsePptxFile = async (filePath) => {
  const buf = fs.readFileSync(filePath);
  const zip = await JSZip.loadAsync(buf);

  const slideEntries = Object.keys(zip.files)
    .map((key) => {
      const match = key.match(/^ppt\/slides\/slide(\d+)\.xml$/i);
      return match ? { key, num: Number(match[1]) } : null;
    })
    .filter(Boolean)
    .sort((a, b) => a.num - b.num);

  const slides = [];
  for (const entry of slideEntries) {
    const xml = await zip.files[entry.key].async('string');
    const paragraphs = extractParagraphsFromXml(xml);

    const noteKey = `ppt/notesSlides/notesSlide${entry.num}.xml`;
    let notes = [];
    if (zip.files[noteKey]) {
      const noteXml = await zip.files[noteKey].async('string');
      notes = extractParagraphsFromXml(noteXml).filter((n) => n !== String(entry.num));
    }

    slides.push({
      number: entry.num,
      title: paragraphs[0] || `Slide ${entry.num}`,
      bullets: paragraphs.slice(1),
      notes: notes.join('\n'),
    });
  }

  return slides;
};

const colLettersToIndex = (letters = '') => {
  let col = 0;
  const upper = String(letters).toUpperCase();
  for (let i = 0; i < upper.length; i += 1) {
    col = col * 26 + (upper.charCodeAt(i) - 64);
  }
  return Math.max(0, col - 1);
};

const parseXlsxFile = async (filePath) => {
  const buf = fs.readFileSync(filePath);
  const zip = await JSZip.loadAsync(buf);

  // Shared strings lookup
  const sharedStrings = [];
  if (zip.files['xl/sharedStrings.xml']) {
    const ssXml = await zip.files['xl/sharedStrings.xml'].async('string');
    const siList = ssXml.match(/<si\b[\s\S]*?<\/si>/g) || [];
    for (const si of siList) {
      const parts = [];
      const tRegex = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g;
      let m;
      while ((m = tRegex.exec(si)) !== null) {
        parts.push(decodeXmlEntities(m[1]));
      }
      sharedStrings.push(parts.join(''));
    }
  }

  // Sheet names & targets
  const sheetList = [];
  if (zip.files['xl/workbook.xml']) {
    const wbXml = await zip.files['xl/workbook.xml'].async('string');
    const relMap = {};
    if (zip.files['xl/_rels/workbook.xml.rels']) {
      const relXml = await zip.files['xl/_rels/workbook.xml.rels'].async('string');
      const relRegex = /<Relationship\b([^>]+)\/?>/g;
      let rm;
      while ((rm = relRegex.exec(relXml)) !== null) {
        const attrs = rm[1];
        const id = (attrs.match(/Id="([^"]+)"/) || [])[1];
        const target = (attrs.match(/Target="([^"]+)"/) || [])[1];
        if (id && target) {
          relMap[id] = target.startsWith('/') ? target.slice(1) : `xl/${target.replace(/^xl\//, '')}`;
        }
      }
    }

    const sheetRegex = /<sheet\b([^>]+)\/?>/g;
    let sm;
    while ((sm = sheetRegex.exec(wbXml)) !== null) {
      const attrs = sm[1];
      const name = decodeXmlEntities((attrs.match(/name="([^"]+)"/) || [])[1] || 'Sheet');
      const rId = (attrs.match(/r:id="([^"]+)"/) || [])[1];
      const target = relMap[rId];
      if (target && zip.files[target]) {
        sheetList.push({ name, target });
      }
    }
  }

  if (sheetList.length === 0) {
    Object.keys(zip.files)
      .filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k))
      .sort()
      .forEach((target, idx) => sheetList.push({ name: `Sheet ${idx + 1}`, target }));
  }

  const MAX_ROWS = 300;
  const MAX_COLS = 40;
  const sheets = [];

  for (const s of sheetList) {
    const xml = await zip.files[s.target].async('string');
    const rowMatches = xml.match(/<row\b[\s\S]*?<\/row>/g) || [];
    const rows = [];
    let maxColSeen = 0;

    for (let rIdx = 0; rIdx < rowMatches.length && rIdx < MAX_ROWS; rIdx += 1) {
      const rowXml = rowMatches[rIdx];
      const rowValues = [];
      const cellRegex = /<c\b([^>]*)>([\s\S]*?)<\/c>/g;
      let cm;
      while ((cm = cellRegex.exec(rowXml)) !== null) {
        const attrs = cm[1];
        const body = cm[2];
        const refMatch = attrs.match(/r="([A-Z]+)\d+"/i);
        const typeMatch = attrs.match(/t="([^"]+)"/);
        const cellType = typeMatch ? typeMatch[1] : '';
        const colIdx = refMatch ? colLettersToIndex(refMatch[1]) : rowValues.length;
        if (colIdx >= MAX_COLS) continue;

        let val = '';
        if (cellType === 'inlineStr') {
          const tMatches = body.match(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g) || [];
          val = tMatches.map((t) => decodeXmlEntities(t.replace(/<[^>]+>/g, ''))).join('');
        } else {
          const vMatch = body.match(/<v[^>]*>([\s\S]*?)<\/v>/);
          const rawV = vMatch ? decodeXmlEntities(vMatch[1]) : '';
          if (cellType === 's') {
            val = sharedStrings[Number(rawV)] ?? rawV;
          } else if (cellType === 'b') {
            val = rawV === '1' ? 'TRUE' : 'FALSE';
          } else {
            val = rawV;
          }
        }

        rowValues[colIdx] = val;
        if (colIdx + 1 > maxColSeen) maxColSeen = colIdx + 1;
      }
      if (rowValues.length > 0) {
        rows.push(rowValues);
      }
    }

    // Pad ragged rows to consistent width
    const width = Math.min(MAX_COLS, Math.max(1, maxColSeen));
    const normalizedRows = rows.map((r) => {
      const out = [];
      for (let c = 0; c < width; c += 1) out.push(r[c] ?? '');
      return out;
    });

    sheets.push({
      name: s.name,
      rows: normalizedRows,
      truncated: rowMatches.length > MAX_ROWS,
    });
  }

  return sheets;
};

const inferDocumentCategory = (ext = '') => {
  const e = String(ext || '').toLowerCase();
  if (e === '.pdf') return 'pdf';
  if (e === '.html' || e === '.htm') return 'html';
  return 'document';
};

/**
 * Inspect and parse any uploaded lesson material inside `backend/uploads/`.
 */
const buildDocumentPreview = async (fileUrl, viewerId = 'guest') => {
  const cleanUrl = String(fileUrl || '').split('?')[0].trim();
  const filename = path.basename(cleanUrl);
  const fullPath = path.join(UPLOADS_DIR, filename);

  // Prevent escaping backend/uploads directory
  const resolved = path.resolve(fullPath);
  if (!resolved.startsWith(path.resolve(UPLOADS_DIR)) || !fs.existsSync(resolved)) {
    const err = new Error('Document file was not found on the server.');
    err.statusCode = 404;
    throw err;
  }

  const stat = fs.statSync(resolved);
  const ext = path.extname(filename).toLowerCase();
  // Short-lived signed link; /uploads refuses lesson documents without it
  const signedUrl = `/uploads/${encodeURIComponent(filename)}?t=${encodeURIComponent(createFileToken(filename, viewerId, 30).token)}`;

  if (ext === '.pdf') {
    return {
      kind: 'pdf',
      filename,
      ext,
      size: stat.size,
      fileUrl: signedUrl,
    };
  }

  if (ext === '.html' || ext === '.htm') {
    const htmlContent = fs.readFileSync(resolved, 'utf8');
    return {
      kind: 'html',
      filename,
      ext,
      size: stat.size,
      fileUrl: signedUrl,
      htmlContent,
    };
  }

  if (ext === '.docx') {
    const result = await mammoth.convertToHtml({ path: resolved });
    return {
      kind: 'docx',
      filename,
      ext,
      size: stat.size,
      fileUrl: signedUrl,
      htmlContent: sanitizeConvertedHtml(result.value || ''),
    };
  }

  if (ext === '.pptx') {
    const slides = await parsePptxFile(resolved);
    return {
      kind: 'pptx',
      filename,
      ext,
      size: stat.size,
      fileUrl: signedUrl,
      slides,
    };
  }

  if (ext === '.xlsx') {
    const sheets = await parseXlsxFile(resolved);
    return {
      kind: 'xlsx',
      filename,
      ext,
      size: stat.size,
      fileUrl: signedUrl,
      sheets,
    };
  }

  if (ext === '.csv') {
    const raw = fs.readFileSync(resolved, 'utf8');
    return {
      kind: 'csv',
      filename,
      ext,
      size: stat.size,
      fileUrl: signedUrl,
      rows: parseCsvText(raw, 500),
    };
  }

  if (ext === '.md' || ext === '.markdown') {
    return {
      kind: 'markdown',
      filename,
      ext,
      size: stat.size,
      fileUrl: signedUrl,
      textContent: fs.readFileSync(resolved, 'utf8'),
    };
  }

  if (ext === '.txt' || ext === '.json' || ext === '.rtf') {
    const raw = fs.readFileSync(resolved, 'utf8');
    return {
      kind: 'text',
      filename,
      ext,
      size: stat.size,
      fileUrl: signedUrl,
      textContent: ext === '.rtf' ? stripRtfText(raw) : raw,
    };
  }

  return {
    kind: 'download',
    filename,
    ext,
    size: stat.size,
    fileUrl: signedUrl,
    message: `Binary file format (${ext || 'file'}) requires downloading or opening natively. For inline viewing, upload .pdf, .docx, .pptx, .xlsx, .html, .md, .csv, or .txt.`,
  };
};

module.exports = {
  UPLOADS_DIR,
  inferDocumentCategory,
  buildDocumentPreview,
};
