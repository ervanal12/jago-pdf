// Jago PDF - pembuat & pratinjau Nota Cetak (header logo side-fit, info toko, pelanggan, rincian lengkap).
const Nota = {
  _logo: null,
  async loadLogo() {
    if (Nota._logo) return Nota._logo;
    try {
      const res = await fetch('assets/jago-pdf-side-fit.svg');
      if (res.ok) {
        const svg = await res.text();
        Nota._logo = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
        return Nota._logo;
      }
    } catch (e) { /* fallback di bawah */ }
    return 'assets/jago-pdf-side-fit.svg';
  },
  makeNo(now = new Date()) {
    const p = (n) => String(n).padStart(2, '0');
    return `NP-${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}-${p(now.getHours())}${p(now.getMinutes())}`;
  },
  esc(x) {
    return String(x ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  },
  data() {
    const s = Calc.s, T = Calc.totals(), now = new Date();
    const unitL = s.unit === 'lembar' ? 'lembar' : 'halaman';
    const files = Calc.jobs.map((j) => {
      const c = { bw: 0, low: 0, mid: 0, full: 0 };
      j.pages.forEach((p) => { c[p.cat] = (c[p.cat] || 0) + 1; });
      return { name: j.name, pages: j.pages.length, c };
    });
    const custRaw = (s.cust || '').trim();
    const safeImg = (u) => (typeof u === 'string' && /^data:image\/[a-z0-9.+-]+;/i.test(u) ? u : '');
    return {
      no: Nota.makeNo(now),
      date: now.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }),
      shop: (s.shop || '').trim() || 'Usaha Percetakan',
      shopInfo: (s.shopInfo || '').trim(),
      cust: custRaw || 'Umum',
      custSign: custRaw,
      signer: (s.signer || '').trim(),
      sigImg: safeImg(s.sigImg),
      stampImg: safeImg(s.stampImg),
      note: (s.note || '').trim() || 'Terima kasih atas kepercayaan Anda. Harap periksa hasil cetak sebelum meninggalkan tempat.',
      unitL,
      duplex: s.duplex || s.unit === 'lembar',
      copies: s.copies || 1,
      paperPrice: s.paper || 0,
      discPct: s.disc || 0,
      fixed: s.fixed || 0,
      files,
      T,
    };
  },
  async buildHtml(d = Nota.data()) {
    const esc = Nota.esc, logo = await Nota.loadLogo(), T = d.T;
    const fileRows = d.files.length
      ? d.files.map((f, idx) => `<tr><td>${idx + 1}. ${esc(f.name)}</td><td class="num">${f.pages} hal.</td><td>HP: ${f.c.bw} · Sedikit: ${f.c.low} · Sedang: ${f.c.mid} · Full: ${f.c.full}</td></tr>`).join('')
      : '<tr><td colspan="3" class="mute">Belum ada berkas dianalisis</td></tr>';
    const costRows = T.lines.filter((l) => l.n).map((l) =>
      `<tr><td>Cetak ${esc(l.l)}</td><td class="num">${l.n} ${esc(d.unitL)}</td><td class="num">${esc(rupiah(l.price))}</td><td class="num">${esc(rupiah(l.sub))}</td></tr>`
    ).join('');
    const paperRow = d.paperPrice ? `<tr><td>Kertas</td><td class="num">${T.sheets} lembar</td><td class="num">${esc(rupiah(d.paperPrice))}</td><td class="num">${esc(rupiah(T.paper))}</td></tr>` : '';
    const css = [
      '@page{margin:12mm}',
      '*{box-sizing:border-box}',
      'body{font:12.5px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#191830;background:#fff;margin:0;padding:18px}',
      '.wrap{max-width:740px;margin:0 auto;border:1px solid #d4d8e8;border-radius:10px;padding:22px 24px}',
      '.hdr{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;padding-bottom:14px;border-bottom:3px solid #3d1fd1}',
      '.brand{display:flex;flex-direction:column;gap:4px}',
      'img.logo{height:34px;width:auto;display:block}',
      '.shop{font-size:16px;font-weight:700;color:#1d0f66;margin-top:4px}',
      '.sub{font-size:11.5px;color:#585b75}',
      '.meta{text-align:right}',
      '.badge{display:inline-block;background:#ff5c39;color:#fff;font-weight:700;font-size:12px;letter-spacing:.06em;padding:4px 10px;border-radius:6px;margin-bottom:6px}',
      '.info{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:14px 0;padding:10px 12px;background:#f7f8fc;border:1px solid #e4e7f2;border-radius:8px}',
      '.info small{display:block;color:#585b75;font-size:11px}',
      '.info b{font-size:13px;color:#191830}',
      'h4{margin:14px 0 6px;font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:#3d1fd1}',
      'table{width:100%;border-collapse:collapse;font-size:12px}',
      'th{background:#ebe8fc;color:#1d0f66;text-align:left;padding:6px 8px;border-bottom:1px solid #cfd4e8}',
      'td{padding:6px 8px;border-bottom:1px solid #eceef6}',
      '.num{text-align:right;white-space:nowrap}th.num{text-align:right}',
      '.sum{margin-top:14px;display:flex;justify-content:space-between;gap:18px;align-items:flex-start}',
      '.note{flex:1;padding:10px 12px;background:#fafbff;border-left:3px solid #ff5c39;border-radius:4px;font-size:11.5px;color:#464964}',
      '.totbox{min-width:260px;border:1px solid #d4d8e8;border-radius:8px;padding:10px 12px;background:#f7f8fc}',
      '.totrow{display:flex;justify-content:space-between;gap:12px;padding:2px 0;font-size:12px}',
      '.grand{margin-top:6px;padding-top:6px;border-top:2px solid #3d1fd1;display:flex;justify-content:space-between;align-items:baseline;font-size:16px;font-weight:800;color:#3d1fd1}',
      '.signs{display:grid;grid-template-columns:1fr 1fr;gap:28px;margin-top:24px;text-align:center;font-size:12px;color:#585b75}',
      '.sign-area{position:relative;height:56px;display:flex;align-items:flex-end;justify-content:center;margin:4px auto 0;width:78%}',
      '.sign-stamp{position:absolute;left:12%;bottom:2px;max-height:52px;max-width:52%;opacity:.86;pointer-events:none}',
      '.sign-sig{position:relative;z-index:1;max-height:50px;max-width:74%;object-fit:contain}',
      '.sign-line{margin:4px auto 4px;width:72%;border-top:1px solid #9aa0b8}',
      '.foot{margin-top:14px;text-align:center;font-size:10.5px;color:#7a7f99}',
    ].join('');
    return `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Nota Cetak ${esc(d.no)}</title><style>${css}</style></head><body>` +
      `<div class="wrap">` +
      `<div class="hdr"><div class="brand"><img class="logo" src="${logo}" alt="Jago PDF"><div class="shop">${esc(d.shop)}</div>${d.shopInfo ? `<div class="sub">${esc(d.shopInfo)}</div>` : ''}</div>` +
      `<div class="meta"><div class="badge">NOTA CETAK</div><div><b>No:</b> ${esc(d.no)}</div><div class="sub">${esc(d.date)}</div></div></div>` +
      `<div class="info"><div><small>Pelanggan</small><b>${esc(d.cust)}</b></div><div><small>Ketentuan Cetak</small><b>${d.copies} salinan · ${d.duplex ? 'Bolak-balik' : 'Satu sisi'}</b><div class="sub">${d.files.length} berkas · ${T.pages} halaman (${T.sheets} lembar/salinan)</div></div></div>` +
      `<h4>Daftar Berkas</h4><table><thead><tr><th>Nama Berkas</th><th class="num">Halaman</th><th>Rincian Warna</th></tr></thead><tbody>${fileRows}</tbody></table>` +
      `<h4>Rincian Biaya</h4><table><thead><tr><th>Jenis</th><th class="num">Jumlah</th><th class="num">Harga</th><th class="num">Subtotal</th></tr></thead><tbody>${costRows || '<tr><td colspan="4" class="mute">Tidak ada rincian</td></tr>'}${paperRow}</tbody></table>` +
      `<div class="sum"><div class="note"><b>Catatan:</b><br>${esc(d.note)}</div><div class="totbox">` +
      `<div class="totrow"><span>Per salinan</span><span>${esc(rupiah(T.perCopy))}</span></div>` +
      `<div class="totrow"><span>Subtotal (${d.copies} salinan)</span><span>${esc(rupiah(T.gross))}</span></div>` +
      (T.disc ? `<div class="totrow"><span>Diskon (${d.discPct}%)</span><span>−${esc(rupiah(T.disc))}</span></div>` : '') +
      (d.fixed ? `<div class="totrow"><span>Biaya tetap (jilid, dll.)</span><span>+${esc(rupiah(d.fixed))}</span></div>` : '') +
      `<div class="grand"><span>TOTAL</span><span>${esc(rupiah(T.total))}</span></div></div></div>` +
      `<div class="signs"><div>Hormat kami<div class="sign-area">${d.stampImg ? `<img class="sign-stamp" src="${esc(d.stampImg)}" alt="">` : ''}${d.sigImg ? `<img class="sign-sig" src="${esc(d.sigImg)}" alt="">` : ''}</div><div class="sign-line"></div>${d.signer ? `<b>${esc(d.signer)}</b>` : ''}</div><div>Penerima / Pelanggan<div class="sign-area"></div><div class="sign-line"></div>${d.custSign ? `<b>${esc(d.custSign)}</b>` : ''}</div></div>` +
      `<div class="foot">Dicetak dengan Jago PDF</div></div></body></html>`;
  },
  async print() {
    const html = await Nota.buildHtml();
    return kt.printHtml(html);
  },
  async preview() {
    const d = Nota.data(), T = d.T;
    const row = (l, v) => h('div', { class: 'nf-row' }, h('span', {}, l), h('span', {}, v));
    const sheet = h('div', { class: 'nota-frame' },
      h('div', { class: 'nf-hdr' },
        h('div', {},
          h('img', { class: 'nf-logo', src: 'assets/jago-pdf-side-fit.svg', alt: 'Jago PDF' }),
          h('div', { class: 'nf-shop' }, d.shop),
          d.shopInfo && h('div', { class: 'nf-sub' }, d.shopInfo),
        ),
        h('div', { class: 'nf-meta' }, h('div', { class: 'nf-badge' }, 'NOTA CETAK'), h('div', {}, h('b', {}, 'No: '), d.no), h('div', { class: 'nf-sub' }, d.date)),
      ),
      h('div', { class: 'nf-info' },
        h('div', {}, h('small', {}, 'Pelanggan'), h('b', {}, d.cust)),
        h('div', {}, h('small', {}, 'Ketentuan Cetak'), h('b', {}, `${d.copies} salinan · ${d.duplex ? 'Bolak-balik' : 'Satu sisi'}`), h('div', { class: 'nf-sub' }, `${d.files.length} berkas · ${T.pages} halaman (${T.sheets} lembar/salinan)`)),
      ),
      h('h4', {}, 'Daftar Berkas'),
      h('table', { class: 'nf-tbl' },
        h('thead', {}, h('tr', {}, h('th', {}, 'Nama Berkas'), h('th', { class: 'num' }, 'Halaman'), h('th', {}, 'Rincian Warna'))),
        h('tbody', {}, d.files.length ? d.files.map((f, i) => h('tr', {}, h('td', {}, `${i + 1}. ${f.name}`), h('td', { class: 'num' }, `${f.pages} hal.`), h('td', {}, `HP: ${f.c.bw} · Sedikit: ${f.c.low} · Sedang: ${f.c.mid} · Full: ${f.c.full}`))) : h('tr', {}, h('td', { colSpan: 3 }, 'Belum ada berkas dianalisis'))),
      ),
      h('h4', {}, 'Rincian Biaya'),
      h('table', { class: 'nf-tbl' },
        h('thead', {}, h('tr', {}, h('th', {}, 'Jenis'), h('th', { class: 'num' }, 'Jumlah'), h('th', { class: 'num' }, 'Harga'), h('th', { class: 'num' }, 'Subtotal'))),
        h('tbody', {},
          T.lines.filter((l) => l.n).map((l) => h('tr', {}, h('td', {}, `Cetak ${l.l}`), h('td', { class: 'num' }, `${l.n} ${d.unitL}`), h('td', { class: 'num' }, rupiah(l.price)), h('td', { class: 'num' }, rupiah(l.sub)))),
          d.paperPrice ? h('tr', {}, h('td', {}, 'Kertas'), h('td', { class: 'num' }, `${T.sheets} lembar`), h('td', { class: 'num' }, rupiah(d.paperPrice)), h('td', { class: 'num' }, rupiah(T.paper))) : null,
        ),
      ),
      h('div', { class: 'nf-sum' },
        h('div', { class: 'nf-note' }, h('b', {}, 'Catatan:'), h('br'), d.note),
        h('div', { class: 'nf-totbox' },
          row('Per salinan', rupiah(T.perCopy)),
          row(`Subtotal (${d.copies} salinan)`, rupiah(T.gross)),
          T.disc ? row(`Diskon (${d.discPct}%)`, '−' + rupiah(T.disc)) : null,
          d.fixed ? row('Biaya tetap (jilid, dll.)', '+' + rupiah(d.fixed)) : null,
          h('div', { class: 'nf-grand' }, h('span', {}, 'TOTAL'), h('span', {}, rupiah(T.total))),
        ),
      ),
      h('div', { class: 'nf-signs' },
        h('div', {}, 'Hormat kami',
          h('div', { class: 'nf-signarea' },
            d.stampImg && h('img', { class: 'nf-stamp', src: d.stampImg, alt: '' }),
            d.sigImg && h('img', { class: 'nf-sig', src: d.sigImg, alt: '' }),
          ),
          h('div', { class: 'nf-line' }),
          d.signer && h('b', {}, d.signer),
        ),
        h('div', {}, 'Penerima / Pelanggan',
          h('div', { class: 'nf-signarea' }),
          h('div', { class: 'nf-line' }),
          d.custSign && h('b', {}, d.custSign),
        ),
      ),
    );
    modal('Pratinjau Nota Cetak', [sheet], [
      { label: 'Tutup', run: (c) => c() },
      { label: 'Cetak sekarang', primary: true, run: async (c) => { await Nota.print(); c(); } },
    ], { wide: true });
  },
};
