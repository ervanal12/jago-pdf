// Jago PDF - mesin Sertifikat Massal (parser CSV & Excel .xlsx murni, pembuat ZIP murni, PDF gabung & pecah).
// Jalan di Node (tes) dan renderer Electron tanpa dependency tambahan.
(function () {
  const KT = globalThis.KT;
  const { L, load, save } = KT;
  const { PDFDocument } = L;

  // ---------- CRC-32 & pembuat ZIP murni (method 0 / store) ----------
  const CRC = (() => {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; }
    return t;
  })();
  const crc32 = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const enc = (s) => new TextEncoder().encode(String(s));
  const dec = (b) => new TextDecoder('utf-8').decode(b);

  KT.makeZip = (entries) => {
    const locals = [], centrals = [];
    let offset = 0;
    for (const e of entries) {
      const nameB = enc(e.name), data = e.data instanceof Uint8Array ? e.data : new Uint8Array(e.data), c = crc32(data), sz = data.length;
      const lh = new Uint8Array(30 + nameB.length), lv = new DataView(lh.buffer);
      lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true); lv.setUint16(8, 0, true);
      lv.setUint32(14, c, true); lv.setUint32(18, sz, true); lv.setUint32(22, sz, true); lv.setUint16(26, nameB.length, true);
      lh.set(nameB, 30);
      locals.push(lh, data);

      const ch = new Uint8Array(46 + nameB.length), cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true);
      cv.setUint32(16, c, true); cv.setUint32(20, sz, true); cv.setUint32(24, sz, true); cv.setUint16(28, nameB.length, true);
      cv.setUint32(42, offset, true);
      ch.set(nameB, 46);
      centrals.push(ch);
      offset += lh.length + sz;
    }
    const cdSize = centrals.reduce((s, b) => s + b.length, 0);
    const eocd = new Uint8Array(22), ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, entries.length, true); ev.setUint16(10, entries.length, true);
    ev.setUint32(12, cdSize, true); ev.setUint32(16, offset, true);

    const out = new Uint8Array(offset + cdSize + 22);
    let p = 0;
    for (const b of locals) { out.set(b, p); p += b.length; }
    for (const b of centrals) { out.set(b, p); p += b.length; }
    out.set(eocd, p);
    return out;
  };

  // ---------- pembaca ZIP murni (untuk .xlsx) ----------
  const inflateRaw = async (raw) => {
    if (typeof process !== 'undefined' && process.versions && process.versions.node && typeof require === 'function') {
      return new Uint8Array(require('zlib').inflateRawSync(Buffer.from(raw)));
    }
    const ds = new DecompressionStream('deflate-raw'), w = ds.writable.getWriter();
    w.write(raw); w.close();
    const chunks = [], r = ds.readable.getReader();
    while (true) { const { done, value } = await r.read(); if (done) break; chunks.push(value); }
    const total = chunks.reduce((s, a) => s + a.length, 0), out = new Uint8Array(total);
    let p = 0; for (const a of chunks) { out.set(a, p); p += a.length; }
    return out;
  };

  const readZipMap = async (bytes) => {
    const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), v = new DataView(b.buffer, b.byteOffset, b.byteLength);
    // cari End of Central Directory (PK\x05\x06) dari belakang
    let eocd = -1;
    for (let i = b.length - 22; i >= Math.max(0, b.length - 65558); i--) {
      if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('Berkas .xlsx tidak valid (bukan arsip ZIP).');
    const count = v.getUint16(eocd + 10, true), cdOff = v.getUint32(eocd + 16, true);
    const map = {};
    let pos = cdOff;
    for (let i = 0; i < count; i++) {
      if (v.getUint32(pos, true) !== 0x02014b50) break;
      const method = v.getUint16(pos + 10, true), compSz = v.getUint32(pos + 20, true);
      const nLen = v.getUint16(pos + 28, true), exLen = v.getUint16(pos + 30, true), cmLen = v.getUint16(pos + 32, true);
      const lhOff = v.getUint32(pos + 42, true);
      const name = dec(b.subarray(pos + 46, pos + 46 + nLen));
      pos += 46 + nLen + exLen + cmLen;
      if (name === 'xl/sharedStrings.xml' || name === 'xl/worksheets/sheet1.xml') {
        const ln = v.getUint16(lhOff + 26, true), le = v.getUint16(lhOff + 28, true), dOff = lhOff + 30 + ln + le;
        const slice = b.subarray(dOff, dOff + compSz);
        map[name] = method === 0 ? slice : method === 8 ? await inflateRaw(slice) : null;
      }
    }
    return map;
  };

  // ---------- parser CSV & XLSX ----------
  const xmlUnesc = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
  const colIdx = (ref) => { const m = /^([A-Z]+)/i.exec(ref || ''); if (!m) return 0; let n = 0; for (const ch of m[1].toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; };

  KT.parseCsv = (text) => {
    const clean = String(text || '').replace(/^\uFEFF/, '');
    const first = (clean.split(/\r?\n/)[0] || '');
    const sep = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : ',';
    const grid = []; let row = [], cur = '', inQ = false;
    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      if (inQ) {
        if (ch === '"' && clean[i + 1] === '"') { cur += '"'; i++; }
        else if (ch === '"') inQ = false;
        else cur += ch;
      } else if (ch === '"') inQ = true;
      else if (ch === sep) { row.push(cur.trim()); cur = ''; }
      else if (ch === '\r' || ch === '\n') {
        if (ch === '\r' && clean[i + 1] === '\n') i++;
        row.push(cur.trim());
        if (row.some((c) => c !== '')) grid.push(row);
        row = []; cur = '';
      } else cur += ch;
    }
    row.push(cur.trim());
    if (row.some((c) => c !== '')) grid.push(row);
    if (!grid.length) throw new Error('File CSV kosong.');
    const headers = grid[0].map((h, i) => h || `Kolom${i + 1}`);
    const rows = grid.slice(1).map((r) => {
      const o = {}; headers.forEach((h, i) => { o[h] = r[i] ?? ''; }); return o;
    }).filter((o) => Object.values(o).some((v) => v !== ''));
    return { headers, rows };
  };

  KT.parseXlsx = async (bytes) => {
    const map = await readZipMap(bytes);
    if (!map['xl/worksheets/sheet1.xml']) throw new Error('Sheet pertama tidak ditemukan di berkas Excel (.xlsx).');
    const shared = [];
    if (map['xl/sharedStrings.xml']) {
      const sxml = dec(map['xl/sharedStrings.xml']);
      const siRe = /<si\b[^>]*>([\s\S]*?)<\/si>/g; let m;
      while ((m = siRe.exec(sxml))) {
        let txt = ''; const tRe = /<t\b[^>]*>([\s\S]*?)<\/t>/g; let tm;
        while ((tm = tRe.exec(m[1]))) txt += xmlUnesc(tm[1]);
        shared.push(txt);
      }
    }
    const xml = dec(map['xl/worksheets/sheet1.xml']), grid = [];
    const rowRe = /<row\b[^>]*>([\s\S]*?)<\/row>/g; let rm;
    while ((rm = rowRe.exec(xml))) {
      const arr = [];
      const cRe = /<c\b([^>]*)>([\s\S]*?)<\/c>/g; let cm;
      while ((cm = cRe.exec(rm[1]))) {
        const attrs = cm[1], body = cm[2], rM = /\br="([^"]+)"/.exec(attrs), tM = /\bt="([^"]+)"/.exec(attrs);
        const idx = rM ? colIdx(rM[1]) : arr.length, type = tM ? tM[1] : '';
        let val = '';
        if (type === 's') { const vm = /<v>([\s\S]*?)<\/v>/.exec(body); val = vm ? (shared[+vm[1]] ?? '') : ''; }
        else if (type === 'inlineStr') { const tm = /<t\b[^>]*>([\s\S]*?)<\/t>/.exec(body); val = tm ? xmlUnesc(tm[1]) : ''; }
        else { const vm = /<v>([\s\S]*?)<\/v>/.exec(body); val = vm ? xmlUnesc(vm[1]) : ''; }
        arr[idx] = String(val).trim();
      }
      if (arr.some((x) => x && x !== '')) grid.push(arr);
    }
    if (!grid.length) throw new Error('Tabel Excel (.xlsx) kosong.');
    const headers = grid[0].map((h, i) => h || `Kolom${i + 1}`);
    const rows = grid.slice(1).map((r) => {
      const o = {}; headers.forEach((h, i) => { o[h] = r[i] ?? ''; }); return o;
    }).filter((o) => Object.values(o).some((v) => v !== ''));
    return { headers, rows };
  };

  KT.sampleCsv = () => [
    'Nama,Juara,Nomor',
    'Budi Santoso,Juara 1,001/SERT/2026',
    'Siti Aminah,Juara 2,002/SERT/2026',
    'Andi Wijaya,Juara 3,003/SERT/2026',
    'Dewi Lestari,Peserta Terbaik,004/SERT/2026',
  ].join('\r\n') + '\r\n';

  KT.safeCertName = (s) => String(s || 'peserta').replace(/[<>:"/\\|?*\x00-\x1f]+/g, ' ').trim().replace(/\s+/g, '_').slice(0, 80) || 'peserta';

  // ---------- pembuat PDF Sertifikat (gabung 1 PDF atau pecah ke ZIP) ----------
  KT.resolveCertObjs = async (row, idx, fields, overrides, sigs, rasterize) => {
    const ov = (overrides && overrides[idx]) || {};
    const out = [];
    for (const f of fields || []) {
      if (f.on === false) continue;
      const m = ov[f.id] ? { ...f, ...ov[f.id] } : f;
      const txt = m.staticText != null ? String(m.staticText) : String(row[m.col] ?? '');
      if (!txt.trim()) continue;
      const obj = { t: 'text', x: m.x, y: m.y, w: m.w, text: txt, size: m.size || 24, color: m.color || '#000000', font: m.font || 'Helvetica', bold: !!m.bold, italic: !!m.italic, underline: !!m.underline, align: m.align || 'center' };
      if (rasterize && obj.font && !['Helvetica', 'Times', 'Courier'].includes(obj.font)) out.push(await rasterize(obj));
      else out.push(obj);
    }
    for (const s of sigs || []) {
      const m = ov[s.id] ? { ...s, ...ov[s.id] } : s;
      out.push({ t: 'img', x: m.x, y: m.y, w: m.w, h: m.h, mime: m.mime || 'image/png', data: m.data });
    }
    return out;
  };

  KT.buildCertPdf = async (tplBytes, o = {}) => {
    const rows = o.rows || []; if (!rows.length) throw new Error('Daftar peserta masih kosong.');
    const src = await load(tplBytes), out = await PDFDocument.create();
    const byPage = {};
    for (let i = 0; i < rows.length; i++) {
      const [cp] = await out.copyPages(src, [0]);
      out.addPage(cp);
      byPage[i] = await KT.resolveCertObjs(rows[i], i, o.fields, o.overrides, o.sigs, o.rasterize);
    }
    return KT.burn(await save(out), byPage);
  };

  KT.buildCertZip = async (tplBytes, o = {}) => {
    const rows = o.rows || []; if (!rows.length) throw new Error('Daftar peserta masih kosong.');
    const src = await load(tplBytes), pad = String(rows.length).length < 2 ? 2 : String(rows.length).length;
    const prefix = KT.safeCertName(o.prefix || 'Sertifikat'), nameCol = o.nameCol || (o.fields && o.fields[0] && o.fields[0].col) || Object.keys(rows[0])[0];
    const used = new Set(), entries = [], files = [];
    for (let i = 0; i < rows.length; i++) {
      if (o.onProgress) o.onProgress(i + 1, rows.length);
      const one = await PDFDocument.create();
      const [cp] = await one.copyPages(src, [0]);
      one.addPage(cp);
      const objs = await KT.resolveCertObjs(rows[i], i, o.fields, o.overrides, o.sigs, o.rasterize);
      const pdf = await KT.burn(await save(one), { 0: objs });
      const base = `${prefix}_${String(i + 1).padStart(pad, '0')}_${KT.safeCertName(rows[i][nameCol])}`;
      let fn = base + '.pdf', k = 2;
      while (used.has(fn.toLowerCase())) fn = `${base}_${k++}.pdf`;
      used.add(fn.toLowerCase());
      files.push(fn); entries.push({ name: fn, data: pdf });
    }
    return { zip: KT.makeZip(entries), files };
  };
})();
