const { Buffer } = require('node:buffer');

const xml = value => String(value ?? '').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
const crcTable = Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
function crc32(data) {
  let crc = 0xffffffff;
  for (const byte of data) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
// The Office formats are ZIP packages containing XML files.
function zip(files) {
  const local = [], directory = [];
  let offset = 0;
  for (const [name, content] of Object.entries(files)) {
    const filename = Buffer.from(name), data = Buffer.from(content), crc = crc32(data);
    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50); header.writeUInt16LE(20, 4); header.writeUInt16LE(0x800, 6);
    header.writeUInt16LE(0x21, 12); header.writeUInt32LE(crc, 14);
    header.writeUInt32LE(data.length, 18); header.writeUInt32LE(data.length, 22); header.writeUInt16LE(filename.length, 26);
    local.push(header, filename, data);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50); entry.writeUInt16LE(20, 4); entry.writeUInt16LE(20, 6); entry.writeUInt16LE(0x800, 8);
    entry.writeUInt16LE(0x21, 14); entry.writeUInt32LE(crc, 16); entry.writeUInt32LE(data.length, 20); entry.writeUInt32LE(data.length, 24);
    entry.writeUInt16LE(filename.length, 28); entry.writeUInt32LE(offset, 42);
    directory.push(entry, filename); offset += header.length + filename.length + data.length;
  }
  const central = Buffer.concat(directory), end = Buffer.alloc(22), count = Object.keys(files).length;
  end.writeUInt32LE(0x06054b50); end.writeUInt16LE(count, 8); end.writeUInt16LE(count, 10);
  end.writeUInt32LE(central.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...local, central, end]);
}
function csv(sections) {
  const single = sections.length === 1;
  const columns = single ? sections[0].columns : ['Section', ...new Set(sections.flatMap(s => s.columns))];
  const rows = single ? sections[0].rows : sections.flatMap(s => s.rows.map(row => ({ ...row, Section: s.title })));
  const quote = value => '"' + String(value ?? '').replace(/"/g, '""') + '"';
  return Buffer.from('\ufeff' + [columns.map(quote).join(','), ...rows.map(row => columns.map(c => quote(row[c])).join(','))].join('\r\n'));
}
function columnName(index) {
  let name = '';
  for (index++; index; index = Math.floor((index - 1) / 26)) name = String.fromCharCode(65 + (index - 1) % 26) + name;
  return name;
}
function xlsx(sections) {
  const rel = 'http://schemas.openxmlformats.org/package/2006/relationships';
  const office = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const sheetNS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const files = {};
  const names = new Set();
  const sheets = sections.map((s, i) => {
    let base = String(s.title || `Sheet ${i + 1}`).replace(/[\\/?*\[\]:]/g, ' ').slice(0, 26) || 'Sheet';
    let name = base, suffix = 2;
    while (names.has(name.toLowerCase())) name = `${base.slice(0, 25)} ${suffix++}`;
    names.add(name.toLowerCase());
    const rows = [s.columns, ...s.rows.map(row => s.columns.map(c => row[c] ?? ''))];
    const sheetRows = rows.map((row, r) => `<row r="${r + 1}">${row.map((value, c) => `<c r="${columnName(c)}${r + 1}" t="inlineStr"><is><t xml:space="preserve">${xml(value)}</t></is></c>`).join('')}</row>`).join('');
    files[`xl/worksheets/sheet${i + 1}.xml`] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="${sheetNS}"><sheetData>${sheetRows}</sheetData></worksheet>`;
    return { name, i: i + 1 };
  });
  files['[Content_Types].xml'] = `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${sheets.map(s => `<Override PartName="/xl/worksheets/sheet${s.i}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`;
  files['_rels/.rels'] = `<?xml version="1.0"?><Relationships xmlns="${rel}"><Relationship Id="rId1" Type="${office}/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
  files['xl/workbook.xml'] = `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="${sheetNS}" xmlns:r="${office}"><sheets>${sheets.map(s => `<sheet name="${xml(s.name)}" sheetId="${s.i}" r:id="rId${s.i}"/>`).join('')}</sheets></workbook>`;
  files['xl/_rels/workbook.xml.rels'] = `<?xml version="1.0"?><Relationships xmlns="${rel}">${sheets.map(s => `<Relationship Id="rId${s.i}" Type="${office}/worksheet" Target="worksheets/sheet${s.i}.xml"/>`).join('')}</Relationships>`;
  return zip(files);
}
function docx(sections) {
  const para = (text, bold = false) => `<w:p><w:r>${bold ? '<w:rPr><w:b/></w:rPr>' : ''}<w:t xml:space="preserve">${xml(text)}</w:t></w:r></w:p>`;
  const body = sections.map(s => para(s.title, true) + (s.rows.length ? s.rows.map(row => para(s.columns.map(c => `${c}: ${row[c] ?? ''}`).join('  |  '))).join('') : para('No records.'))).join('');
  return zip({
    '[Content_Types].xml': '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    '_rels/.rels': '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    'word/document.xml': `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="900" w:right="900" w:bottom="900" w:left="900"/></w:sectPr></w:body></w:document>`,
  });
}
function pdf(sections) {
  const plain = value => String(value ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7e\n]/g, '?');
  const wrap = (text, width = 90) => plain(text).split(/\r?\n/).flatMap(line => {
    if (!line) return [''];
    const out = [];
    while (line.length > width) { let cut = line.lastIndexOf(' ', width); if (cut < 1) cut = width; out.push(line.slice(0, cut)); line = line.slice(cut).trimStart(); }
    return [...out, line];
  });
  const lines = ['Workday export', ''];
  for (const s of sections) {
    lines.push(plain(s.title), '-'.repeat(Math.min(s.title.length, 70)));
    if (!s.rows.length) lines.push('No records.');
    for (const row of s.rows) { lines.push(...wrap(s.columns.map(c => `${c}: ${row[c] ?? ''}`).join(' | ')), ''); }
    lines.push('');
  }
  const pages = [];
  for (let i = 0; i < lines.length; i += 48) pages.push(lines.slice(i, i + 48));
  const objects = ['', '', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
  const pageIds = [];
  for (const page of pages) {
    const pageId = objects.length + 1, streamId = pageId + 1;
    pageIds.push(pageId);
    const escape = s => s.replace(/([\\()])/g, '\\$1');
    const stream = `BT /F1 10 Tf 13 TL 40 750 Td ${page.map((line, i) => `${i ? 'T* ' : ''}(${escape(line)}) Tj`).join('\n')} ET`;
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${streamId} 0 R >>`);
    objects.push(`<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`);
  }
  objects[0] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[1] = `<< /Type /Pages /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>`;
  let output = '%PDF-1.4\n', offsets = [0];
  objects.forEach((object, i) => { offsets.push(Buffer.byteLength(output)); output += `${i + 1} 0 obj\n${object}\nendobj\n`; });
  const start = Buffer.byteLength(output);
  output += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n` + offsets.slice(1).map(n => `${String(n).padStart(10, '0')} 00000 n \n`).join('');
  output += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`;
  return Buffer.from(output);
}
const formats = {
  csv: ['text/csv; charset=utf-8', csv],
  pdf: ['application/pdf', pdf],
  docx: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', docx],
  xlsx: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', xlsx],
};
module.exports = { formats };
