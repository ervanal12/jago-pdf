// Built with Clone Twist skill — dibuat oleh Ervan Alfian
// Mesin Acak Halaman untuk Imposisi (gaya Quite Imposing / Adobe Acrobat + Preset Cepat Jago PDF).
((G) => {
  const KT = (G.KT = G.KT || {});
  const { L, load, save } = KT;

  KT.SHUFFLE_REPEATS = [
    { id: 'normal', label: 'Normal (ulang tiap grup)', desc: 'Tiap grup halaman berurutan diacak dengan aturan yang sama (mis. 1–4, 5–8, 9–12).' },
    { id: 'cutstack', label: 'Tumpukan potong 1 sisi', desc: 'Membagi halaman menjadi beberapa tumpukan untuk cetak 1 sisi lalu potong & tumpuk.' },
    { id: 'duplex-cutstack', label: 'Tumpukan potong bolak-balik', desc: 'Membagi halaman menjadi tumpukan cetak bolak-balik (duplex) agar setelah dipotong & ditumpuk urutan halaman depan-belakang tetap rapi.' },
    { id: 'booklet', label: 'Dari luar ke dalam (booklet)', desc: 'Mengambil halaman dari awal dan akhir dokumen secara berpasangan (untuk buku lipat / jilid kawat).' },
  ];

  KT.shuffleRepeatLabel = (id) => {
    const f = KT.SHUFFLE_REPEATS.find((x) => x.id === id);
    return f ? f.label : 'Normal (ulang tiap grup)';
  };

  function duplexCutStackRule(cols, rows) {
    const front = [], back = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const s = r * cols + c;
        front.push(String(2 * s + 1));
      }
    }
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const mc = cols - 1 - c;
        const s = r * cols + mc;
        back.push(String(2 * s + 2));
      }
    }
    return [...front, ...back].join(' ');
  }

  function singleCutStackRule(cols, rows) {
    const out = [];
    for (let i = 1; i <= cols * rows; i++) out.push(String(i));
    return out.join(' ');
  }

  KT.SHUFFLE_PRESETS = [
    { id: 'a5-a4-duplex', group: 'Bolak-balik (Potong & Tumpuk)', label: 'A5 → A4 / F4 (1×2 atas-bawah · bolak-balik)', cols: 1, rows: 2, groupSize: 4, repeat: 'duplex-cutstack', rules: duplexCutStackRule(1, 2) },
    { id: 'a4-a3-duplex', group: 'Bolak-balik (Potong & Tumpuk)', label: 'A4 → A3 / A3+ (2×1 kiri-kanan · bolak-balik)', cols: 2, rows: 1, groupSize: 4, repeat: 'duplex-cutstack', rules: duplexCutStackRule(2, 1) },
    { id: 'a5-a3-duplex', group: 'Bolak-balik (Potong & Tumpuk)', label: 'A5 → A3 / A3+ (2×2 · 4 hal/sisi · bolak-balik)', cols: 2, rows: 2, groupSize: 8, repeat: 'duplex-cutstack', rules: duplexCutStackRule(2, 2) },
    { id: 'a6-a4-duplex', group: 'Bolak-balik (Potong & Tumpuk)', label: 'A6 → A4 (2×2 · 4 hal/sisi · bolak-balik)', cols: 2, rows: 2, groupSize: 8, repeat: 'duplex-cutstack', rules: duplexCutStackRule(2, 2) },
    { id: 'a6-a3-duplex', group: 'Bolak-balik (Potong & Tumpuk)', label: 'A6 → A3 / A3+ (4×2 · 8 hal/sisi · bolak-balik)', cols: 4, rows: 2, groupSize: 16, repeat: 'duplex-cutstack', rules: duplexCutStackRule(4, 2) },
    { id: 'a4-a2-duplex', group: 'Bolak-balik (Potong & Tumpuk)', label: 'A4 → A2 (2×2 · 4 hal/sisi · bolak-balik)', cols: 2, rows: 2, groupSize: 8, repeat: 'duplex-cutstack', rules: duplexCutStackRule(2, 2) },
    { id: 'a5-a2-duplex', group: 'Bolak-balik (Potong & Tumpuk)', label: 'A5 → A2 (4×2 · 8 hal/sisi · bolak-balik)', cols: 4, rows: 2, groupSize: 16, repeat: 'duplex-cutstack', rules: duplexCutStackRule(4, 2) },
    { id: 'a6-a2-duplex', group: 'Bolak-balik (Potong & Tumpuk)', label: 'A6 → A2 (4×4 · 16 hal/sisi · bolak-balik)', cols: 4, rows: 4, groupSize: 32, repeat: 'duplex-cutstack', rules: duplexCutStackRule(4, 4) },
    { id: 'a4-a1-duplex', group: 'Bolak-balik (Potong & Tumpuk)', label: 'A4 → A1 (4×2 · 8 hal/sisi · bolak-balik)', cols: 4, rows: 2, groupSize: 16, repeat: 'duplex-cutstack', rules: duplexCutStackRule(4, 2) },
    { id: 'a5-a1-duplex', group: 'Bolak-balik (Potong & Tumpuk)', label: 'A5 → A1 (4×4 · 16 hal/sisi · bolak-balik)', cols: 4, rows: 4, groupSize: 32, repeat: 'duplex-cutstack', rules: duplexCutStackRule(4, 4) },
    { id: 'booklet-ltr', group: 'Booklet Lipat (Bolak-balik)', label: 'Booklet 2×1 bolak-balik — A5→A4 / A4→A3+ (kiri→kanan)', cols: 2, rows: 1, groupSize: 4, repeat: 'booklet', rules: '4 1 2 3' },
    { id: 'booklet-rtl', group: 'Booklet Lipat (Bolak-balik)', label: 'Booklet 2×1 bolak-balik — Arab / kanan→kiri', cols: 2, rows: 1, groupSize: 4, repeat: 'booklet', rules: '1 4 3 2' },
    { id: 'cutstack-2x2', group: '1 Sisi (Potong & Tumpuk)', label: 'Potong & tumpuk 1 sisi 2×2 (4 hal/lembar)', cols: 2, rows: 2, groupSize: 4, repeat: 'cutstack', rules: singleCutStackRule(2, 2) },
    { id: 'cutstack-4x2', group: '1 Sisi (Potong & Tumpuk)', label: 'Potong & tumpuk 1 sisi 4×2 (8 hal/lembar)', cols: 4, rows: 2, groupSize: 8, repeat: 'cutstack', rules: singleCutStackRule(4, 2) },
  ];

  KT.parseShuffleRules = (rulesStr) => {
    const raw = String(rulesStr || '').trim().split(/[\s,]+/).filter(Boolean);
    if (!raw.length) throw new Error('Aturan pengacakan belum diisi.');
    const tokens = [];
    for (const t of raw) {
      if (/^x$/i.test(t)) {
        tokens.push({ page: 0, rot: 0, blank: true });
        continue;
      }
      const m = /^(\d+)([*><])?$/.exec(t);
      if (!m) throw new Error(`Aturan tidak dikenali: "${t}". Gunakan nomor halaman, *, >, <, atau X.`);
      const page = parseInt(m[1], 10);
      if (page < 1) throw new Error(`Nomor halaman harus minimal 1 (ditemukan "${t}").`);
      const sym = m[2] || '';
      const rot = sym === '*' ? 180 : sym === '>' ? 90 : sym === '<' ? 270 : 0;
      tokens.push({ page, rot, blank: false });
    }
    return tokens;
  };

  KT.shufflePlan = (pageCount, opts = {}) => {
    const n = Math.max(1, parseInt(pageCount, 10) || 1);
    const groupSize = Math.max(1, parseInt(opts.groupSize, 10) || 4);
    const repeat = opts.repeat || 'normal';
    const tokens = Array.isArray(opts.tokens) ? opts.tokens : KT.parseShuffleRules(opts.rules);

    for (const tk of tokens) {
      if (!tk.blank && tk.page > groupSize) {
        throw new Error(`Nomor halaman ${tk.page} di aturan melebihi ukuran grup (${groupSize}).`);
      }
    }
    if ((repeat === 'duplex-cutstack' || repeat === 'booklet') && groupSize % 2 !== 0) {
      throw new Error(`Mode "${KT.shuffleRepeatLabel(repeat)}" membutuhkan ukuran grup genap (mis. 4, 8, 16).`);
    }

    const groups = Math.max(1, Math.ceil(n / groupSize));
    const padded = groups * groupSize;
    const addedBlanks = padded - n;
    const items = [];

    for (let g = 0; g < groups; g++) {
      for (const tk of tokens) {
        if (tk.blank) {
          items.push({ page: 0, rot: 0, blank: true });
          continue;
        }
        const r = tk.page; // 1 .. groupSize
        let orig = 0;
        if (repeat === 'normal') {
          orig = g * groupSize + r;
        } else if (repeat === 'cutstack') {
          // Tiap posisi r (1..groupSize) mengambil 1 tumpukan berisi `groups` halaman
          orig = (r - 1) * groups + g + 1;
        } else if (repeat === 'duplex-cutstack') {
          // Tiap 2 nomor (1&2, 3&4, ...) adalah depan-belakang 1 tumpukan berisi (2 * groups) halaman
          const stack = Math.floor((r - 1) / 2);
          const side = (r - 1) % 2;
          orig = stack * (2 * groups) + g * 2 + side + 1;
        } else if (repeat === 'booklet') {
          // Setengah pertama (1..half) maju dari depan, setengah kedua (half+1..groupSize) mundur dari belakang
          const half = groupSize / 2;
          if (r <= half) orig = g * half + r;
          else orig = padded - (g + 1) * half + (r - half);
        } else {
          throw new Error('Mode ulangi tidak dikenal: ' + repeat);
        }
        const valid = orig >= 1 && orig <= n;
        items.push({ page: valid ? orig : 0, rot: valid ? tk.rot : 0, blank: !valid });
      }
    }

    return { pageCount: n, groupSize, groups, padded, addedBlanks, repeat, items };
  };

  function symOf(rot) {
    const a = ((rot % 360) + 360) % 360;
    if (a === 180) return '*';
    if (a === 90) return '>';
    if (a === 270) return '<';
    return '';
  }

  // Asisten Acak (2 langkah): dari isian nomor halaman di Lembar 1 (depan), susun aturan & mode ulangi
  KT.shuffleAssistantSolve = (opts = {}) => {
    const cols = Math.max(1, parseInt(opts.cols, 10) || 1);
    const rows = Math.max(1, parseInt(opts.rows, 10) || 2);
    const K = cols * rows;
    const perSheet = 2 * K;
    const rawCount = Math.max(1, parseInt(opts.pageCount, 10) || perSheet);
    const groups = Math.max(1, Math.ceil(rawCount / perSheet));
    const padded = groups * perSheet;
    const sideways = !!opts.sideways;
    const turnBack = !!opts.turnBack;
    const baseRot = sideways ? 90 : 0;

    const frontSlots = [];
    for (let i = 0; i < K; i++) {
      const s = (opts.frontSlots && opts.frontSlots[i]) || {};
      const pg = parseInt(s.page, 10) || 0;
      const flip = !!s.flip;
      frontSlots.push({ page: pg, flip, rot: (baseRot + (flip ? 180 : 0)) % 360 });
    }

    // Hitung nomor sisi belakang per sel: cermin kolom (kiri<->kanan) untuk cetak bolak-balik
    // Untuk halaman depan ganjil (1, 3, 13, ...), belakangnya biasanya halaman berikutnya (2, 4, 14, ...),
    // sedangkan untuk booklet (mis. [24, 1]), belakang 24 adalah 23 dan belakang 1 adalah 2.
    const nums = frontSlots.map((s) => s.page);
    const stackSize = 2 * groups;

    // 1. Cek apakah cocok dengan Tumpukan potong bolak-balik (duplex-cutstack):
    // Setiap slot depan bernomor (stackIdx * stackSize + 1) untuk stackIdx unik dalam 0..K-1
    let isDuplexCut = K >= 2 && nums.every((p) => p >= 1 && (p - 1) % stackSize === 0 && (p - 1) / stackSize < K);
    if (isDuplexCut && new Set(nums).size !== K) isDuplexCut = false;

    // 2. Cek apakah cocok dengan Booklet (luar ke dalam) untuk K=2: [padded, 1] atau [1, padded]
    const isBooklet = !isDuplexCut && K === 2 && ((nums[0] === padded && nums[1] === 1) || (nums[0] === 1 && nums[1] === padded));

    let groupSize, repeat, rules, sheet1Back;

    if (isDuplexCut) {
      groupSize = perSheet;
      repeat = 'duplex-cutstack';
      const frontToks = frontSlots.map((s) => {
        const stIdx = Math.floor((s.page - 1) / stackSize);
        return `${2 * stIdx + 1}${symOf(s.rot)}`;
      });
      const backToks = [];
      sheet1Back = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const mc = cols - 1 - c;
          const src = frontSlots[r * cols + mc];
          const stIdx = Math.floor((src.page - 1) / stackSize);
          const bRot = (src.rot + (turnBack ? 180 : 0)) % 360;
          backToks.push(`${2 * stIdx + 2}${symOf(bRot)}`);
          sheet1Back.push({ page: src.page + 1, rot: bRot });
        }
      }
      rules = [...frontToks, ...backToks].join(' ');
    } else if (isBooklet) {
      groupSize = 4;
      repeat = 'booklet';
      const fMap = (p) => (p === 1 ? 1 : 4);
      const bMap = (p) => (p === 1 ? 2 : 3);
      const bPage = (p) => (p === 1 ? 2 : padded - 1);
      const frontToks = frontSlots.map((s) => `${fMap(s.page)}${symOf(s.rot)}`);
      const backToks = [];
      sheet1Back = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const mc = cols - 1 - c;
          const src = frontSlots[r * cols + mc];
          const bRot = (src.rot + (turnBack ? 180 : 0)) % 360;
          backToks.push(`${bMap(src.page)}${symOf(bRot)}`);
          sheet1Back.push({ page: bPage(src.page), rot: bRot });
        }
      }
      rules = [...frontToks, ...backToks].join(' ');
    } else {
      // Pola bebas / Normal: bila semua nomor <= perSheet gunakan grup = perSheet, selain itu grup = padded
      const maxNum = Math.max(0, ...nums.map((p) => (p > 0 ? p + 1 : 0)));
      groupSize = maxNum <= perSheet ? perSheet : Math.max(padded, maxNum);
      repeat = 'normal';
      const frontToks = frontSlots.map((s) => (s.page > 0 ? `${s.page}${symOf(s.rot)}` : 'X'));
      const backToks = [];
      sheet1Back = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const mc = cols - 1 - c;
          const src = frontSlots[r * cols + mc];
          const bRot = (src.rot + (turnBack ? 180 : 0)) % 360;
          const bp = src.page > 0 ? (src.page % 2 === 1 ? src.page + 1 : src.page - 1) : 0;
          backToks.push(bp > 0 ? `${bp}${symOf(bRot)}` : 'X');
          sheet1Back.push({ page: bp, rot: bRot });
        }
      }
      rules = [...frontToks, ...backToks].join(' ');
    }

    return {
      cols, rows, pageCount: rawCount, groupSize, repeat, rules,
      sheet1Front: frontSlots.map((s) => ({ page: s.page, rot: s.rot })),
      sheet1Back,
    };
  };

  KT.shuffleAdvanced = async (bytes, opts = {}) => {
    const src = await load(bytes);
    const n = src.getPageCount();
    const plan = KT.shufflePlan(n, opts);
    const out = await L.PDFDocument.create();
    const refSize = src.getPage(0).getSize();
    const deg = L.degrees;

    for (const item of plan.items) {
      if (item.blank || item.page < 1 || item.page > n) {
        out.addPage([refSize.width, refSize.height]);
      } else {
        const [cp] = await out.copyPages(src, [item.page - 1]);
        if (item.rot) {
          const cur = cp.getRotation().angle || 0;
          cp.setRotation(deg((cur + item.rot) % 360));
        }
        out.addPage(cp);
      }
    }
    return save(out);
  };

  // ---------- Acak halaman ganjil/genap ala Adobe Acrobat (opsi 1-4 + balik genap + putar genap 180°) ----------
  KT.evenOddAdvanced = async (bytes, opts = {}) => {
    const src = await load(bytes);
    const n = src.getPageCount();
    const action = opts.action || 'odd-then-even'; // 'keep' | 'odd-then-even' | 'split'
    const reverseEven = !!opts.reverseEven;
    const flipEven = !!opts.flipEven;
    const deg = L.degrees;

    const oddIdx = [], evenIdx = [];
    for (let i = 0; i < n; i++) {
      if (i % 2 === 0) oddIdx.push(i);
      else evenIdx.push(i);
    }
    const evenOrdered = reverseEven ? evenIdx.slice().reverse() : evenIdx.slice();

    const buildFrom = async (list) => {
      const out = await L.PDFDocument.create();
      for (const item of list) {
        const [cp] = await out.copyPages(src, [item.idx]);
        if (item.flip) {
          const cur = cp.getRotation().angle || 0;
          cp.setRotation(deg((cur + 180) % 360));
        }
        out.addPage(cp);
      }
      return save(out);
    };

    if (action === 'split') {
      if (!evenOrdered.length) throw new Error('Dokumen hanya punya 1 halaman (tidak ada halaman genap untuk dipisah).');
      const oddBytes = await buildFrom(oddIdx.map((idx) => ({ idx, flip: false })));
      const evenBytes = await buildFrom(evenOrdered.map((idx) => ({ idx, flip: flipEven })));
      return {
        oddBytes,
        evenBytes,
        oddOrder: oddIdx.map((i) => i + 1),
        evenOrder: evenOrdered.map((i) => i + 1),
      };
    }

    let seq = [];
    if (action === 'keep') {
      let ei = 0;
      for (let i = 0; i < n; i++) {
        if (i % 2 === 0) seq.push({ idx: i, flip: false });
        else seq.push({ idx: evenOrdered[ei++], flip: flipEven });
      }
    } else if (action === 'odd-then-even') {
      seq = [
        ...oddIdx.map((idx) => ({ idx, flip: false })),
        ...evenOrdered.map((idx) => ({ idx, flip: flipEven })),
      ];
    } else {
      throw new Error('Pilihan mode ganjil/genap tidak dikenal: ' + action);
    }

    return { bytes: await buildFrom(seq), order: seq.map((x) => x.idx + 1) };
  };

  KT.mergeAlternate = async (oddBytes, evenBytes, opts = {}) => {
    const srcOdd = await load(oddBytes);
    const srcEven = await load(evenBytes);
    const nOdd = srcOdd.getPageCount(), nEven = srcEven.getPageCount();
    const reverseEven = !!opts.reverseEven;
    const flipEven = !!opts.flipEven;
    const deg = L.degrees;

    const evenList = [...Array(nEven).keys()];
    if (reverseEven) evenList.reverse();

    const out = await L.PDFDocument.create();
    const maxLen = Math.max(nOdd, nEven);
    for (let i = 0; i < maxLen; i++) {
      if (i < nOdd) {
        const [p1] = await out.copyPages(srcOdd, [i]);
        out.addPage(p1);
      }
      if (i < evenList.length) {
        const [p2] = await out.copyPages(srcEven, [evenList[i]]);
        if (flipEven) {
          const cur = p2.getRotation().angle || 0;
          p2.setRotation(deg((cur + 180) % 360));
        }
        out.addPage(p2);
      }
    }
    return { bytes: await save(out), count: out.getPageCount() };
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
