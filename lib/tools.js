// Cetakin PDF - page tools, stamps, merge/convert and compression.
(function () {
  const KT = globalThis.KT;
  const { L, mm, toMm, paperPt, parseRange, load, save, visBox, units, place, tagged, reorder } = KT;
  const { PDFDocument, StandardFonts, rgb, degrees, PDFName, PDFRawStream, PDFDict, PDFArray, PDFNumber, decodePDFRawStream } = L;
  const num = (v, d = 0) => (Number.isFinite(+v) && v !== '' && v !== null ? +v : d);
  const hex = (h) => { const m = /^#?([0-9a-f]{6})$/i.exec(h || ''); const n = m ? parseInt(m[1], 16) : 0; return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };

  // ---------- Page tools ----------
  KT.pageTool = async (bytes, o = {}) => {
    const n = await KT.pageCount(bytes), sel = parseRange(o.pages, n), all = [...Array(n).keys()], s = new Set(sel);
    switch (o.action) {
      case 'rotate': {
        const doc = await load(bytes), pg = doc.getPages();
        sel.forEach((i) => pg[i].setRotation(degrees((((pg[i].getRotation().angle + num(o.deg, 90)) % 360) + 360) % 360)));
        return save(doc);
      }
      case 'delete': { if (sel.length >= n) throw new Error('Tidak boleh menghapus semua halaman.'); return reorder(bytes, all.filter((i) => !s.has(i))); }
      case 'extract': return reorder(bytes, sel);
      case 'duplicate': { const c = Math.max(1, num(o.count, 1)); return reorder(bytes, all.flatMap((i) => (s.has(i) ? Array(c + 1).fill(i) : [i]))); }
      case 'mirror': {
        const src = await load(bytes), out = await PDFDocument.create(), us = await units(out, src);
        us.forEach((u, i) => { const p = out.addPage([u.w, u.h]); place(p, u, s.has(i) ? { flipX: o.axis !== 'v', flipY: o.axis === 'v', x: 0, y: 0 } : {}); });
        return save(out);
      }
      case 'crop': { // margins in mm (in place, keeps text/vector)
        const doc = await load(bytes);
        sel.forEach((i) => { const p = doc.getPage(i), v = visBox(p); if (v.rot) return;
          const l = mm(num(o.left)), r = mm(num(o.right)), t = mm(num(o.top)), b = mm(num(o.bottom));
          p.setCropBox(v.x + l, v.y + b, v.W - l - r, v.H - t - b); });
        return save(doc);
      }
      default: throw new Error('Aksi tidak dikenal');
    }
  };

  // ---------- Info / metadata ----------
  KT.info = async (bytes) => {
    const doc = await load(bytes), box = (b) => (b ? [b.x, b.y, b.width, b.height].map((v) => +toMm(v).toFixed(1)) : null);
    return {
      meta: { title: doc.getTitle() || '', author: doc.getAuthor() || '', subject: doc.getSubject() || '', keywords: doc.getKeywords() || '', creator: doc.getCreator() || '', producer: doc.getProducer() || '' },
      pages: doc.getPages().map((p, i) => { const v = visBox(p); const swap = v.rot % 180;
        return { n: i + 1, wMm: +toMm(swap ? v.H : v.W).toFixed(1), hMm: +toMm(swap ? v.W : v.H).toFixed(1), rot: v.rot, media: box(p.getMediaBox()), trim: p.node.has(PDFName.of('TrimBox')) ? box(p.getTrimBox()) : null, bleed: p.node.has(PDFName.of('BleedBox')) ? box(p.getBleedBox()) : null }; }),
    };
  };
  KT.setMeta = async (bytes, m) => {
    const d = await load(bytes);
    d.setTitle(m.title || ''); d.setAuthor(m.author || ''); d.setSubject(m.subject || '');
    d.setKeywords((m.keywords || '').split(',').map((x) => x.trim()).filter(Boolean)); d.setCreator(m.creator || '');
    return save(d);
  };

  // ---------- Insert pages (blank or from another PDF) ----------
  KT.insertPages = async (bytes, o = {}) => {
    const src = await load(bytes), n = src.getPageCount(), out = await PDFDocument.create();
    const cnt = Math.max(1, num(o.count, 1)), at = Math.min(n, Math.max(1, num(o.at, 1))), seq = [], ins = () => seq.push({ ins: true });
    for (let i = 0; i < n; i++) {
      if (o.where === 'start' && i === 0) ins();
      if (o.where === 'before' && i === at - 1) ins();
      if (o.where === 'every' && i > 0 && i % at === 0) ins();
      seq.push({ p: i });
      if (o.where === 'after' && i === at - 1) ins();
    }
    if (o.where === 'end') ins();
    const ext = o.from ? await load(o.from) : null, cp = await out.copyPages(src, [...Array(n).keys()]);
    let prev = 0;
    for (const s of seq) {
      if (s.p !== undefined) { out.addPage(cp[s.p]); prev = s.p; }
      else if (ext) (await out.copyPages(ext, ext.getPageIndices())).forEach((p) => out.addPage(p));
      else for (let k = 0; k < cnt; k++) { const v = visBox(cp[prev]), sw = v.rot % 180; out.addPage(o.size && o.size !== 'same' ? paperPt(o.size) : [sw ? v.H : v.W, sw ? v.W : v.H]); }
    }
    return save(out);
  };

  // ---------- Sample document ----------
  KT.sample = async (o = {}) => {
    const out = await PDFDocument.create(), f = await out.embedFont(StandardFonts.HelveticaBold), n = Math.max(1, num(o.count, 8));
    const [W, H] = paperPt(o.size || 'A4');
    for (let i = 1; i <= n; i++) {
      const p = out.addPage([W, H]), c = rgb(0.1, 0.3, 0.6);
      p.drawRectangle({ x: 20, y: 20, width: W - 40, height: H - 40, borderColor: c, borderWidth: 1 });
      p.drawLine({ start: { x: 20, y: 20 }, end: { x: W - 20, y: H - 20 }, color: rgb(0.8, 0.8, 0.8), thickness: 0.5 });
      p.drawLine({ start: { x: 20, y: H - 20 }, end: { x: W - 20, y: 20 }, color: rgb(0.8, 0.8, 0.8), thickness: 0.5 });
      const s = Math.min(W, H) * 0.35, t = String(i);
      p.drawText(t, { x: W / 2 - f.widthOfTextAtSize(t, s) / 2, y: H / 2 - s * 0.35, size: s, font: f, color: c });
      p.drawText(`Halaman ${i} / ${n}  -  ${o.size || 'A4'}`, { x: 30, y: H - 40, size: 11, font: f, color: c });
      p.drawText('^ ATAS', { x: W / 2 - 22, y: H - 56, size: 9, font: f, color: rgb(0.8, 0.2, 0.2) });
      if (o.color) p.drawRectangle({ x: 40, y: 40, width: (W - 80) * (i / n), height: 24, color: rgb(0.9, 0.3 + 0.5 * (i / n), 0.2) });
    }
    return save(out);
  };

  // ---------- Stick on text & numbers (tag KT_TEXT) / masking tape (KT_TAPE) ----------
  // visible-space point (x,y) -> unrotated page space, plus text angle adjustment
  const vis2un = (v, x, y, ang = 0) => {
    if (v.rot === 90) return [v.x + v.W - y, v.y + x, ang + 90];
    if (v.rot === 180) return [v.x + v.W - x, v.y + v.H - y, ang + 180];
    if (v.rot === 270) return [v.x + y, v.y + v.H - x, ang - 90];
    return [v.x + x, v.y + y, ang];
  };
  const safeText = (s) => s.replace(/[^\x20-\x7E\xA0-\xFF]/g, '?');
  KT.stampText = async (bytes, o = {}) => {
    const doc = await load(bytes), n = doc.getPageCount(), sel = parseRange(o.pages, n), N = n;
    const fonts = { Helvetica: StandardFonts.Helvetica, Times: StandardFonts.TimesRoman, Courier: StandardFonts.Courier };
    const font = await doc.embedFont(fonts[o.font] || fonts.Helvetica), size = num(o.size, 10), m = mm(num(o.margin, 10)), start = num(o.start, 1);
    const color = hex(o.color), tpl = o.text || '{n}';
    const date = new Date().toLocaleDateString('id-ID');
    sel.forEach((i, k) => {
      if (o.only === 'odd' && i % 2 === 1) return;
      if (o.only === 'even' && i % 2 === 0) return;
      const p = doc.getPage(i), v = visBox(p), sw = v.rot % 180, W = sw ? v.H : v.W, H = sw ? v.W : v.H;
      const nn = start + (o.perSelection === false ? i : k);
      const txt = safeText(tpl.replace(/\{n(?::(\d+))?\}/g, (_, z) => String(nn).padStart(+z || 0, '0')).replace(/\{N\}/g, N).replace(/\{date\}/g, date));
      const tw = font.widthOfTextAtSize(txt, size);
      let [vy, hx] = (o.pos || 'bottom-center').split('-');
      if (hx === 'outer' || hx === 'inner') hx = (i % 2 === 0) === (hx === 'outer') ? 'right' : 'left'; // odd pages are right-hand
      let x = hx === 'left' ? m : hx === 'right' ? W - m - tw : (W - tw) / 2, y = vy === 'top' ? H - m - size : vy === 'middle' ? (H - size) / 2 : m;
      const [px, py, rot] = vis2un(v, x, y, num(o.angle));
      tagged(p, 'KT_TEXT', () => p.drawText(txt, { x: px, y: py, size, font, color, opacity: num(o.opacity, 1), rotate: degrees(rot) }));
    });
    return save(doc);
  };
  KT.maskTape = async (bytes, o = {}) => {
    const doc = await load(bytes), sel = parseRange(o.pages, doc.getPageCount()), t = mm(num(o.size, 10));
    sel.forEach((i) => {
      const p = doc.getPage(i), v = visBox(p), sw = v.rot % 180, W = sw ? v.H : v.W, H = sw ? v.W : v.H;
      let r; // rect in unrotated page space (only upright pages supported precisely)
      if (o.where === 'custom') r = { x: mm(num(o.x)), y: H - mm(num(o.y)) - mm(num(o.h)), w: mm(num(o.w)), h: mm(num(o.h)) };
      else r = { top: { x: 0, y: H - t, w: W, h: t }, bottom: { x: 0, y: 0, w: W, h: t }, left: { x: 0, y: 0, w: t, h: H }, right: { x: W - t, y: 0, w: t, h: H } }[o.where || 'top'];
      const [x1, y1] = vis2un(v, r.x, r.y), [x2, y2] = vis2un(v, r.x + r.w, r.y + r.h);
      tagged(p, 'KT_TAPE', () => p.drawRectangle({ x: Math.min(x1, x2), y: Math.min(y1, y2), width: Math.abs(x2 - x1), height: Math.abs(y2 - y1), color: hex(o.color || '#ffffff'), opacity: num(o.opacity, 1) }));
    });
    return save(doc);
  };
  const toStr = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return s; };
  const fromStr = (s) => { const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255; return u; };
  // kind: 'text' | 'tape' | 'marks' | 'all'
  KT.peel = async (bytes, kind) => {
    const tags = kind === 'all' ? ['KT_TEXT', 'KT_TAPE', 'KT_MARKS'] : ['KT_' + kind.toUpperCase()], doc = await load(bytes);
    let removed = 0;
    for (const page of doc.getPages()) {
      const c = page.node.Contents(); if (!c) continue;
      const streams = c instanceof L.PDFArray ? c.asArray().map((r) => doc.context.lookup(r)) : [c];
      const parts = streams.map((s) => (s instanceof PDFRawStream ? toStr(decodePDFRawStream(s).decode()) : null));
      if (parts.some((p) => p === null) || !parts.some((p) => tags.some((t) => p.includes('/' + t + ' BMC')))) continue;
      let text = parts.join('\n');
      for (const t of tags) text = text.replace(new RegExp('/' + t + ' BMC[\\s\\S]*?EMC\\n?', 'g'), () => (removed++, ''));
      page.node.set(PDFName.of('Contents'), doc.context.register(doc.context.flateStream(fromStr(text))));
    }
    return { bytes: await save(doc), removed };
  };

  // ---------- Merge / convert images and PDFs (images embedded without re-encoding) ----------
  function exifOrient(u8) { // JPEG EXIF orientation -> clockwise degrees
    if (u8[0] !== 0xff || u8[1] !== 0xd8) return 0;
    let p = 2;
    while (p + 4 < u8.length && u8[p] === 0xff) {
      const mk = u8[p + 1], len = (u8[p + 2] << 8) | u8[p + 3];
      if (mk === 0xe1 && u8[p + 4] === 0x45 && u8[p + 5] === 0x78) {
        const t = p + 10, le = u8[t] === 0x49, g16 = (o) => (le ? u8[o] | (u8[o + 1] << 8) : (u8[o] << 8) | u8[o + 1]);
        const g32 = (o) => (le ? (u8[o] | (u8[o + 1] << 8) | (u8[o + 2] << 16) | (u8[o + 3] << 24)) >>> 0 : ((u8[o] << 24) | (u8[o + 1] << 16) | (u8[o + 2] << 8) | u8[o + 3]) >>> 0);
        const ifd = t + g32(t + 4), cnt = g16(ifd);
        for (let i = 0; i < cnt; i++) { const e = ifd + 2 + i * 12; if (g16(e) === 0x0112) return { 3: 180, 6: 90, 8: 270 }[g16(e + 8)] || 0; }
        return 0;
      }
      if (mk === 0xda) break;
      p += 2 + len;
    }
    return 0;
  }
  const kindOf = (b) => (b[0] === 0xff && b[1] === 0xd8 ? 'jpg' : b[0] === 0x89 && b[1] === 0x50 ? 'png' : b[0] === 0x25 && b[1] === 0x50 ? 'pdf' : 'other');
  // items: [{bytes, name}], o: {size:'image'|'A4'|..., dpi, margin(mm), onOther(bytes)->png bytes}
  KT.mergeFiles = async (items, o = {}) => {
    const out = await PDFDocument.create(), dpi = num(o.dpi, 300), m = mm(num(o.margin, 0));
    for (const it of items) {
      let b = it.bytes, k = kindOf(b);
      if (k === 'other' && o.onOther) { b = await o.onOther(b); k = 'png'; }
      if (k === 'pdf') { const s = await load(b); (await out.copyPages(s, s.getPageIndices())).forEach((p) => out.addPage(p)); continue; }
      if (k === 'other') throw new Error('Format tidak didukung: ' + (it.name || ''));
      const img = k === 'jpg' ? await out.embedJpg(b) : await out.embedPng(b);
      const rot = k === 'jpg' ? exifOrient(b) : 0, sw = rot % 180;
      let iw = img.width, ih = img.height; if (sw) [iw, ih] = [ih, iw];
      let PW, PH, dw, dh;
      if (!o.size || o.size === 'image') { dw = (iw * 72) / dpi; dh = (ih * 72) / dpi; PW = dw + 2 * m; PH = dh + 2 * m; }
      else {
        [PW, PH] = paperPt(o.size); if (iw > ih !== PW > PH) [PW, PH] = [PH, PW];
        const s = fitScale2(iw, ih, PW - 2 * m, PH - 2 * m); dw = iw * s; dh = ih * s;
      }
      const page = out.addPage([PW, PH]), x = (PW - dw) / 2, y = (PH - dh) / 2;
      // draw with rotation about the image's own lower-left
      const opt = { width: sw ? dh : dw, height: sw ? dw : dh };
      if (rot === 0) page.drawImage(img, { x, y, ...opt });
      else if (rot === 90) page.drawImage(img, { x: x, y: y + dh, ...opt, rotate: degrees(-90) });
      else if (rot === 180) page.drawImage(img, { x: x + dw, y: y + dh, ...opt, rotate: degrees(180) });
      else page.drawImage(img, { x: x + dw, y: y, ...opt, rotate: degrees(90) });
    }
    return save(out);
  };
  const fitScale2 = (w, h, bw, bh) => Math.min(bw / w, bh / h);

  // ---------- Compression ----------
  const LEVELS = { ringan: { q: 0.85, max: 3200 }, sedang: { q: 0.7, max: 2000 }, tinggi: { q: 0.5, max: 1300 }, maksimum: { q: 0.35, max: 1000 } };
  const flate = async (u8) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
  const inflate = async (u8) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
  const nameOf = (d, k) => { const v = d.get(PDFName.of(k)); return v instanceof PDFName ? v.decodeText() : null; };
  // hooks.jpeg(jpegBytes,max,q)->{bytes,w,h}|null ; hooks.raw(rgba,w,h,max,q)->{bytes,w,h}|null
  KT.compress = async (bytes, o = {}, hooks = {}) => {
    const lv = LEVELS[o.level || 'sedang'], doc = await load(bytes);
    let imgs = 0, saved = 0;
    for (const [ref, obj] of doc.context.enumerateIndirectObjects()) {
      if (!(obj instanceof PDFRawStream)) continue;
      const d = obj.dict;
      if (nameOf(d, 'Subtype') !== 'Image' || d.has(PDFName.of('ImageMask'))) continue;
      const filt = d.get(PDFName.of('Filter')), fn = filt instanceof PDFName ? filt.decodeText() : filt instanceof PDFArray && filt.size() === 1 ? filt.lookup(0).decodeText() : null;
      let cs = d.get(PDFName.of('ColorSpace')), comps = 0;
      if (cs instanceof L.PDFRef) cs = doc.context.lookup(cs);
      if (cs instanceof PDFName) comps = { DeviceRGB: 3, DeviceGray: 1 }[cs.decodeText()] || 0;
      else if (cs instanceof PDFArray && cs.lookup(0) instanceof PDFName && cs.lookup(0).decodeText() === 'ICCBased') { const ic = doc.context.lookup(cs.get(1)); comps = ic && ic.dict ? ic.dict.lookup(PDFName.of('N'), PDFNumber).asNumber() : 0; if (comps === 4) comps = 0; }
      const W = d.lookup(PDFName.of('Width'), PDFNumber).asNumber(), Hh = d.lookup(PDFName.of('Height'), PDFNumber).asNumber();
      const bpc = d.has(PDFName.of('BitsPerComponent')) ? d.lookup(PDFName.of('BitsPerComponent'), PDFNumber).asNumber() : 8;
      let res = null;
      try {
        if (fn === 'DCTDecode' && comps && hooks.jpeg) res = await hooks.jpeg(obj.contents, lv.max, lv.q);
        else if (fn === 'FlateDecode' && comps && bpc === 8 && !d.has(PDFName.of('DecodeParms')) && hooks.raw && W * Hh > 40000) {
          const raw = await inflate(obj.contents); if (raw.length !== W * Hh * comps) continue;
          const rgba = new Uint8ClampedArray(W * Hh * 4);
          for (let i = 0, j = 0; i < W * Hh; i++, j += 4) { if (comps === 3) { rgba[j] = raw[i * 3]; rgba[j + 1] = raw[i * 3 + 1]; rgba[j + 2] = raw[i * 3 + 2]; } else rgba[j] = rgba[j + 1] = rgba[j + 2] = raw[i]; rgba[j + 3] = 255; }
          res = await hooks.raw(rgba, W, Hh, lv.max, lv.q);
        }
      } catch (e) { res = null; }
      if (!res || res.bytes.length > obj.contents.length * 0.95) continue;
      const nd = doc.context.obj({ Type: 'XObject', Subtype: 'Image', Width: res.w, Height: res.h, ColorSpace: 'DeviceRGB', BitsPerComponent: 8, Filter: 'DCTDecode', Length: res.bytes.length });
      for (const key of ['SMask', 'Mask']) if (d.has(PDFName.of(key))) nd.set(PDFName.of(key), d.get(PDFName.of(key)));
      saved += obj.contents.length - res.bytes.length; imgs++;
      doc.context.assign(ref, PDFRawStream.of(nd, res.bytes));
    }
    // deflate any uncompressed streams (content, fonts)
    for (const [, obj] of doc.context.enumerateIndirectObjects()) {
      if (!(obj instanceof PDFRawStream) || obj.dict.has(PDFName.of('Filter')) || obj.contents.length < 400) continue;
      const z = await flate(obj.contents);
      if (z.length < obj.contents.length) { obj.dict.set(PDFName.of('Filter'), PDFName.of('FlateDecode')); obj.dict.set(PDFName.of('Length'), PDFNumber.of(z.length)); obj.contents = z; }
    }
    if (o.stripMeta) { doc.setTitle(''); doc.setAuthor(''); doc.setSubject(''); doc.setKeywords([]); doc.setCreator(''); doc.setProducer('Jago PDF'); }
    const outBytes = await save(doc);
    return { bytes: outBytes, before: bytes.length, after: outBytes.length, images: imgs };
  };
  KT.LEVELS = LEVELS;
})();
