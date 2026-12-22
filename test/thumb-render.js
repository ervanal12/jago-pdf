// Uji mode senyap --thumb-render (mesin cadangan thumbnail PDF.js lewat Electron).
// Jalankan di Linux tanpa layar: xvfb-run -a node test/thumb-render.js
// Di Windows: node test/thumb-render.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

require('../lib/core.js');
require('../lib/tools.js');
const { PDFDocument, degrees, rgb, StandardFonts } = require('pdf-lib');

const KT = globalThis.KT;
const root = path.join(__dirname, '..');
const out = path.join(__dirname, 'out', 'thumb-render');
fs.mkdirSync(out, { recursive: true });

const electronBin = path.join(root, 'node_modules', '.bin', process.platform === 'win32' ? 'electron.cmd' : 'electron');

function runThumbRender(inPdf, outPng, maxDim) {
  const args = [root, '--thumb-render', inPdf, outPng, String(maxDim)];
  if (process.platform === 'linux') args.push('--no-sandbox', '--disable-gpu');
  execFileSync(electronBin, args, {
    cwd: root,
    stdio: 'pipe',
    timeout: 25000,
    env: Object.assign({}, process.env),
  });
}

function assertValidPng(pngPath, maxDim) {
  assert.ok(fs.existsSync(pngPath), `PNG tidak terbentuk: ${pngPath}`);
  const buf = fs.readFileSync(pngPath);
  assert.ok(buf.length > 500, `PNG terlalu kecil (${buf.length} byte): ${pngPath}`);
  assert.strictEqual(buf[0], 0x89, 'Header PNG tidak valid');
  assert.strictEqual(buf[1], 0x50, 'Header PNG tidak valid');
  const w = buf.readUInt32BE(16);
  const h = buf.readUInt32BE(20);
  assert.ok(w >= 1 && h >= 1 && Math.max(w, h) <= maxDim + 2, `Ukuran PNG di luar batas: ${w}x${h} (maks ${maxDim})`);
  return { w, h, size: buf.length };
}

(async () => {
  assert.ok(fs.existsSync(electronBin), 'Electron tidak ditemukan; jalankan npm install dulu');

  // 1. PDF A4 berwarna normal
  const normalBytes = Buffer.from(await KT.sample({ count: 2, size: 'A4', color: true }));
  const pNormal = path.join(out, 'sample-a4.pdf');
  const oNormal = path.join(out, 'sample-a4.png');
  fs.writeFileSync(pNormal, normalBytes);
  if (fs.existsSync(oNormal)) fs.unlinkSync(oNormal);
  runThumbRender(pNormal, oNormal, 256);
  const mNormal = assertValidPng(oNormal, 256);
  assert.ok(mNormal.h > mNormal.w, `A4 potret seharusnya tinggi > lebar, dapat ${mNormal.w}x${mNormal.h}`);
  console.log(`ok   A4 normal -> ${mNormal.w}x${mNormal.h} px (${mNormal.size} byte)`);

  // 2. PDF dengan BOM UTF-8 & spasi di depan %PDF-
  const bomBytes = Buffer.concat([Buffer.from([0xEF, 0xBB, 0xBF, 0x20, 0x0A]), normalBytes]);
  const pBom = path.join(out, 'sample-bom.pdf');
  const oBom = path.join(out, 'sample-bom.png');
  fs.writeFileSync(pBom, bomBytes);
  if (fs.existsSync(oBom)) fs.unlinkSync(oBom);
  runThumbRender(pBom, oBom, 256);
  const mBom = assertValidPng(oBom, 256);
  console.log(`ok   PDF ber-BOM -> ${mBom.w}x${mBom.h} px (${mBom.size} byte)`);

  // 3. PDF dengan header %PDF-2.0
  const v20Bytes = Buffer.from(normalBytes);
  const idx = v20Bytes.indexOf(Buffer.from('%PDF-'));
  assert.ok(idx >= 0);
  Buffer.from('%PDF-2.0').copy(v20Bytes, idx);
  const pV20 = path.join(out, 'sample-v20.pdf');
  const oV20 = path.join(out, 'sample-v20.png');
  fs.writeFileSync(pV20, v20Bytes);
  if (fs.existsSync(oV20)) fs.unlinkSync(oV20);
  runThumbRender(pV20, oV20, 256);
  const mV20 = assertValidPng(oV20, 256);
  console.log(`ok   PDF 2.0 -> ${mV20.w}x${mV20.h} px (${mV20.size} byte)`);

  // 4. PDF diputar 90 derajat (halaman jadi lanskap)
  const rotDoc = await PDFDocument.load(normalBytes);
  rotDoc.getPage(0).setRotation(degrees(90));
  const pRot = path.join(out, 'sample-rot90.pdf');
  const oRot = path.join(out, 'sample-rot90.png');
  fs.writeFileSync(pRot, Buffer.from(await rotDoc.save()));
  if (fs.existsSync(oRot)) fs.unlinkSync(oRot);
  runThumbRender(pRot, oRot, 256);
  const mRot = assertValidPng(oRot, 256);
  assert.ok(mRot.w > mRot.h, `Rotasi 90 seharusnya lebar > tinggi, dapat ${mRot.w}x${mRot.h}`);
  console.log(`ok   PDF rotasi 90 -> ${mRot.w}x${mRot.h} px (${mRot.size} byte)`);

  // 5. PDF spanduk/banner rasio sangat lebar (1200x180 pt)
  const banDoc = await PDFDocument.create();
  const bp = banDoc.addPage([1200, 180]);
  const font = await banDoc.embedFont(StandardFonts.HelveticaBold);
  bp.drawRectangle({ x: 0, y: 0, width: 1200, height: 180, color: rgb(0.15, 0.25, 0.75) });
  bp.drawText('SPANDUK PERCETAKAN JAGO PDF', { x: 60, y: 70, size: 54, font, color: rgb(1, 0.85, 0.2) });
  const pBan = path.join(out, 'sample-banner.pdf');
  const oBan = path.join(out, 'sample-banner.png');
  fs.writeFileSync(pBan, Buffer.from(await banDoc.save()));
  if (fs.existsSync(oBan)) fs.unlinkSync(oBan);
  runThumbRender(pBan, oBan, 256);
  const mBan = assertValidPng(oBan, 256);
  assert.ok(mBan.w > mBan.h * 4, `Banner seharusnya sangat lebar, dapat ${mBan.w}x${mBan.h}`);
  console.log(`ok   PDF spanduk -> ${mBan.w}x${mBan.h} px (${mBan.size} byte)`);

  // 6. Berkas korup harus gagal cepat (exit != 0) tanpa macet
  const pBad = path.join(out, 'corrupt.pdf');
  const oBad = path.join(out, 'corrupt.png');
  fs.writeFileSync(pBad, Buffer.from('bukan pdf sama sekali'));
  if (fs.existsSync(oBad)) fs.unlinkSync(oBad);
  let failed = false;
  try { runThumbRender(pBad, oBad, 256); } catch (e) { failed = true; }
  assert.ok(failed, 'Berkas rusak seharusnya mengembalikan kode keluar gagal');
  assert.ok(!fs.existsSync(oBad), 'Berkas rusak tidak boleh menghasilkan PNG');
  console.log('ok   Berkas korup gagal bersih tanpa macet');

  console.log('SEMUA OK (thumb-render)');
})();
