// Uji mesin Acak Halaman untuk Imposisi (lib/shuffle.js): node test/shuffle.test.js
const assert = require('assert');
require('../lib/core.js');
require('../lib/tools.js');
require('../lib/shuffle.js');

const KT = globalThis.KT;

(async () => {
  // 1. Parse aturan (* = 180, > = 90 CW, < = 270 CCW, X = kosong)
  const toks = KT.parseShuffleRules('5 4 3 6 7* 2> 1< X');
  assert.strictEqual(toks.length, 8);
  assert.deepStrictEqual(toks[4], { page: 7, rot: 180, blank: false });
  assert.deepStrictEqual(toks[5], { page: 2, rot: 90, blank: false });
  assert.deepStrictEqual(toks[6], { page: 1, rot: 270, blank: false });
  assert.deepStrictEqual(toks[7], { page: 0, rot: 0, blank: true });
  console.log('ok   parseShuffleRules mendukung nomor, *, >, <, dan X');

  // 2. Mode Tumpukan potong bolak-balik (Double sided cut stacks) — persis screenshot 5 & 6 (24 hal, grup 4, aturan 1 3 2 4)
  const p24 = KT.shufflePlan(24, { groupSize: 4, repeat: 'duplex-cutstack', rules: '1 3 2 4' });
  assert.strictEqual(p24.groups, 6);
  assert.strictEqual(p24.addedBlanks, 0);
  assert.deepStrictEqual(
    p24.items.slice(0, 8).map((x) => x.page),
    [1, 13, 2, 14, 3, 15, 4, 16],
  );
  assert.deepStrictEqual(
    p24.items.slice(20, 24).map((x) => x.page),
    [11, 23, 12, 24],
  );
  console.log('ok   duplex-cutstack 24 hal grup 4 (1 3 2 4) -> 1, 13, 2, 14, 3, 15 ... 12, 24');

  // 3. Mode Tumpukan potong bolak-balik A5 -> A3+ (2x2, grup 8, 24 hal -> 3 lembar, 4 tumpukan isi 6 hal)
  const a5a3 = KT.SHUFFLE_PRESETS.find((p) => p.id === 'a5-a3-duplex');
  assert.ok(a5a3, 'Preset A5 -> A3+ bolak-balik harus ada');
  const pA5 = KT.shufflePlan(24, a5a3);
  assert.strictEqual(pA5.groups, 3);
  // Lembar 1 depan: [1, 7, 13, 19], belakang (cermin kolom): [8, 2, 20, 14]
  assert.deepStrictEqual(pA5.items.slice(0, 8).map((x) => x.page), [1, 7, 13, 19, 8, 2, 20, 14]);
  // Lembar 2 depan: [3, 9, 15, 21], belakang: [10, 4, 22, 16]
  assert.deepStrictEqual(pA5.items.slice(8, 16).map((x) => x.page), [3, 9, 15, 21, 10, 4, 22, 16]);
  console.log('ok   preset A5 -> A3+ (2x2 bolak-balik) menempatkan halaman belakang tepat di balik depan');

  // 4. Mode Normal + pelengkap grup terakhir (1 halaman asli, grup 4 -> 3 kosong)
  const p1 = KT.shufflePlan(1, { groupSize: 4, repeat: 'normal', rules: '1 3 2 4' });
  assert.strictEqual(p1.groups, 1);
  assert.strictEqual(p1.addedBlanks, 3);
  assert.deepStrictEqual(p1.items.map((x) => x.page), [1, 0, 0, 0]);
  console.log('ok   mode normal melengkapi grup terakhir dengan halaman kosong');

  // 5. Mode Booklet / Dari luar ke dalam (8 hal, grup 4, aturan 4 1 2 3 -> 8 1 2 7 6 3 4 5)
  const pBook = KT.shufflePlan(8, { groupSize: 4, repeat: 'booklet', rules: '4 1 2 3' });
  assert.deepStrictEqual(pBook.items.map((x) => x.page), [8, 1, 2, 7, 6, 3, 4, 5]);
  console.log('ok   mode booklet (luar ke dalam) 8 hal -> 8, 1, 2, 7, 6, 3, 4, 5');

  // 6. Mode Tumpukan potong 1 sisi (8 hal, grup 4, aturan 1 2 3 4 -> 1 3 5 7 2 4 6 8)
  const pCut = KT.shufflePlan(8, { groupSize: 4, repeat: 'cutstack', rules: '1 2 3 4' });
  assert.deepStrictEqual(pCut.items.map((x) => x.page), [1, 3, 5, 7, 2, 4, 6, 8]);
  console.log('ok   mode cutstack 1 sisi 8 hal grup 4 -> 1, 3, 5, 7, 2, 4, 6, 8');

  // 7. Asisten Acak (Screenshot 2, 3, 4): cols=1, rows=2, pageCount=24, depan=[1, 13]
  const ast1 = KT.shuffleAssistantSolve({
    cols: 1, rows: 2, pageCount: 24,
    frontSlots: [{ page: 1, flip: false }, { page: 13, flip: false }],
    sideways: false, turnBack: false,
  });
  assert.strictEqual(ast1.groupSize, 4);
  assert.strictEqual(ast1.repeat, 'duplex-cutstack');
  assert.strictEqual(ast1.rules, '1 3 2 4');
  assert.deepStrictEqual(ast1.sheet1Front.map((s) => s.page), [1, 13]);
  assert.deepStrictEqual(ast1.sheet1Back.map((s) => s.page), [2, 14]);
  console.log('ok   Asisten Acak mengenali [1, 13] pada 24 hal -> duplex-cutstack, grup 4, aturan 1 3 2 4');

  // Asisten Acak untuk booklet: cols=2, rows=1, pageCount=24, depan=[24, 1]
  const astBook = KT.shuffleAssistantSolve({
    cols: 2, rows: 1, pageCount: 24,
    frontSlots: [{ page: 24, flip: false }, { page: 1, flip: false }],
    sideways: false, turnBack: false,
  });
  assert.strictEqual(astBook.repeat, 'booklet');
  assert.strictEqual(astBook.groupSize, 4);
  assert.strictEqual(astBook.rules, '4 1 2 3');
  assert.deepStrictEqual(astBook.sheet1Back.map((s) => s.page), [2, 23]);
  console.log('ok   Asisten Acak mengenali [24, 1] pada 24 hal -> booklet, grup 4, aturan 4 1 2 3');

  // Asisten Acak dengan 180° & balik sisi belakang
  const astFlip = KT.shuffleAssistantSolve({
    cols: 1, rows: 2, pageCount: 24,
    frontSlots: [{ page: 1, flip: false }, { page: 13, flip: true }],
    sideways: false, turnBack: true,
  });
  assert.strictEqual(astFlip.rules, '1 3* 2* 4');
  console.log('ok   Asisten Acak mendukung centang 180° & balik sisi belakang');

  // 8. Semua preset Jago PDF valid (termasuk A3+, A2, A1)
  assert.ok(KT.SHUFFLE_PRESETS.some((p) => /A3\+/.test(p.label)));
  assert.ok(KT.SHUFFLE_PRESETS.some((p) => /A2/.test(p.label)));
  assert.ok(KT.SHUFFLE_PRESETS.some((p) => /A1/.test(p.label)));
  for (const pr of KT.SHUFFLE_PRESETS) {
    const pl = KT.shufflePlan(32, pr);
    assert.ok(pl.items.length >= 32, `Preset ${pr.id} gagal`);
  }
  console.log(`ok   semua ${KT.SHUFFLE_PRESETS.length} preset Jago PDF (A4/A3+/A2/A1/Booklet) valid`);

  // 9. Eksekusi PDF sungguhan (KT.shuffleAdvanced) dengan rotasi & halaman kosong
  const srcBytes = await KT.sample({ count: 6, size: 'A5', color: false });
  const outBytes = await KT.shuffleAdvanced(srcBytes, { groupSize: 4, repeat: 'duplex-cutstack', rules: '1 3* 2> X' });
  const outDoc = await KT.L.PDFDocument.load(outBytes);
  assert.strictEqual(outDoc.getPageCount(), 8); // 6 hal -> 2 grup x 4 = 8 hal
  assert.strictEqual(outDoc.getPage(1).getRotation().angle % 360, 180);
  assert.strictEqual(outDoc.getPage(2).getRotation().angle % 360, 90);
  console.log('ok   KT.shuffleAdvanced menghasilkan PDF valid dengan rotasi (* / >) dan halaman kosong (X)');

  // 10. Acak halaman ganjil/genap ala Acrobat (opsi 1, 2, 3, 4 + balik genap + putar genap 180°)
  const doc6 = await KT.sample({ count: 6, size: 'A5', color: false });
  // Opsi 1: Jangan ubah urutan, tapi putar semua genap 180°
  const eo1 = await KT.evenOddAdvanced(doc6, { action: 'keep', reverseEven: false, flipEven: true });
  const dEo1 = await KT.L.PDFDocument.load(eo1.bytes);
  assert.strictEqual(dEo1.getPageCount(), 6);
  assert.strictEqual(dEo1.getPage(0).getRotation().angle % 360, 0);
  assert.strictEqual(dEo1.getPage(1).getRotation().angle % 360, 180);
  assert.strictEqual(dEo1.getPage(3).getRotation().angle % 360, 180);
  assert.strictEqual(dEo1.getPage(4).getRotation().angle % 360, 0);
  // Opsi 2: Semua ganjil dulu, lalu semua genap (dibalik + putar 180°)
  const eo2 = await KT.evenOddAdvanced(doc6, { action: 'odd-then-even', reverseEven: true, flipEven: true });
  assert.deepStrictEqual(eo2.order, [1, 3, 5, 6, 4, 2]);
  const dEo2 = await KT.L.PDFDocument.load(eo2.bytes);
  assert.strictEqual(dEo2.getPageCount(), 6);
  assert.strictEqual(dEo2.getPage(2).getRotation().angle % 360, 0);
  assert.strictEqual(dEo2.getPage(3).getRotation().angle % 360, 180);
  // Opsi 3: Pisah jadi 2 dokumen (ganjil & genap)
  const eo3 = await KT.evenOddAdvanced(doc6, { action: 'split', reverseEven: true, flipEven: false });
  assert.deepStrictEqual(eo3.oddOrder, [1, 3, 5]);
  assert.deepStrictEqual(eo3.evenOrder, [6, 4, 2]);
  assert.strictEqual((await KT.L.PDFDocument.load(eo3.oddBytes)).getPageCount(), 3);
  assert.strictEqual((await KT.L.PDFDocument.load(eo3.evenBytes)).getPageCount(), 3);
  // Opsi 4: Gabungkan kembali secara berselang-seling (dengan balik genap & putar 180°)
  const eo4 = await KT.mergeAlternate(eo3.oddBytes, eo3.evenBytes, { reverseEven: true, flipEven: true });
  const dEo4 = await KT.L.PDFDocument.load(eo4.bytes);
  assert.strictEqual(dEo4.getPageCount(), 6);
  assert.strictEqual(dEo4.getPage(0).getRotation().angle % 360, 0);
  assert.strictEqual(dEo4.getPage(1).getRotation().angle % 360, 180);
  assert.strictEqual(dEo4.getPage(5).getRotation().angle % 360, 180);
  console.log('ok   evenOddAdvanced (opsi 1-3) & mergeAlternate (opsi 4) dengan balik/putar genap 180°');

  console.log('SEMUA OK (shuffle)');
})();
