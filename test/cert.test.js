// Uji Tools Sertifikat Massal (CSV, XLSX, ZIP, PDF gabung & pecah): node test/cert.test.js
const assert = require('assert'), fs = require('fs'), path = require('path');
require('../lib/core.js'); require('../lib/tools.js'); require('../lib/burn.js'); require('../lib/cert.js');
const KT = globalThis.KT, out = path.join(__dirname, 'out'); fs.mkdirSync(out, { recursive: true });
let fails = 0;
const ok = (n, f) => Promise.resolve().then(f).then(() => console.log('ok  ', n), (e) => { fails++; console.log('FAIL', n, '-', (e.message || e).toString().split('\n')[0]); });

(async () => {
  await ok('parseCsv mendukung koma, titik koma (Excel ID), dan tanda kutip', () => {
    const a = KT.parseCsv('Nama,Juara,Nomor\n"Budi, S.Kom",Juara 1,001/S/2026\nSiti Aminah,Juara 2,002/S/2026');
    assert.deepEqual(a.headers, ['Nama', 'Juara', 'Nomor']);
    assert.equal(a.rows.length, 2);
    assert.equal(a.rows[0].Nama, 'Budi, S.Kom');
    const b = KT.parseCsv('\uFEFFNama;Juara\r\nAndi;Harapan 1\r\nDewi;Harapan 2\r\n');
    assert.deepEqual(b.headers, ['Nama', 'Juara']);
    assert.equal(b.rows[1].Juara, 'Harapan 2');
  });

  await ok('sampleCsv bisa dibaca kembali oleh parseCsv', () => {
    const t = KT.parseCsv(KT.sampleCsv());
    assert.ok(t.headers.includes('Nama') && t.rows.length >= 3);
  });

  await ok('makeZip + parseXlsx: membaca tabel dari berkas .xlsx asli (ZIP + XML)', async () => {
    const ssXml = '<?xml version="1.0" encoding="UTF-8"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><si><t>Nama</t></si><si><t>Juara</t></si><si><t>Nomor</t></si><si><t>Rina Putri</t></si><si><t>Juara 1</t></si><si><t>01/2026</t></si><si><t>Dedi Kurniawan</t></si><si><t>Juara 2</t></si></sst>';
    const shXml = '<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'
      + '<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c></row>'
      + '<row r="2"><c r="A2" t="s"><v>3</v></c><c r="B2" t="s"><v>4</v></c><c r="C2" t="s"><v>5</v></c></row>'
      + '<row r="3"><c r="A3" t="s"><v>6</v></c><c r="B3" t="s"><v>7</v></c><c r="C3"><v>2026</v></c></row>'
      + '</sheetData></worksheet>';
    const xlsx = KT.makeZip([
      { name: 'xl/sharedStrings.xml', data: new TextEncoder().encode(ssXml) },
      { name: 'xl/worksheets/sheet1.xml', data: new TextEncoder().encode(shXml) },
    ]);
    const parsed = await KT.parseXlsx(xlsx);
    assert.deepEqual(parsed.headers, ['Nama', 'Juara', 'Nomor']);
    assert.equal(parsed.rows.length, 2);
    assert.equal(parsed.rows[0].Nama, 'Rina Putri');
    assert.equal(parsed.rows[1].Nomor, '2026');
  });

  await ok('safeCertName membersihkan karakter terlarang nama file', () => {
    assert.equal(KT.safeCertName('Budi / S.Kom : *1*'), 'Budi_S.Kom_1');
  });

  await ok('buildCertPdf: gabung 1 PDF berisi N halaman + override 1 peserta', async () => {
    const tpl = await KT.sample({ count: 1, size: 'A4' });
    const rows = [
      { Nama: 'Budi Santoso', Juara: 'Juara 1' },
      { Nama: 'Siti Aminah Putri Panjang Sekali', Juara: 'Juara 2' },
      { Nama: 'Andi Wijaya', Juara: 'Juara 3' },
    ];
    const fields = [
      { id: 'f1', col: 'Nama', x: 100, y: 200, w: 390, size: 28, color: '#1d0f66', font: 'Helvetica', bold: true, italic: false, underline: false, align: 'center' },
      { id: 'f2', col: 'Juara', x: 100, y: 250, w: 390, size: 18, color: '#ff5c39', font: 'Helvetica', bold: false, italic: false, underline: true, align: 'center' },
    ];
    const overrides = { 1: { f1: { size: 18, y: 205 } } }; // khusus peserta ke-2 ukurannya diperkecil
    const pdf = await KT.buildCertPdf(tpl, { rows, fields, overrides });
    fs.writeFileSync(path.join(out, 'cert-merged.pdf'), pdf);
    const info = await KT.info(pdf);
    assert.equal(info.pages.length, 3);
  });

  await ok('buildCertZip: memecah 1 PDF per peserta ke dalam 1 berkas ZIP', async () => {
    const tpl = await KT.sample({ count: 1, size: 'A4' });
    const rows = [{ Nama: 'Budi Santoso' }, { Nama: 'Siti Aminah' }];
    const fields = [{ id: 'f1', col: 'Nama', x: 100, y: 200, w: 390, size: 24, color: '#000000', font: 'Helvetica', bold: true, align: 'center' }];
    const { zip, files } = await KT.buildCertZip(tpl, { rows, fields, nameCol: 'Nama', prefix: 'Sertifikat' });
    fs.writeFileSync(path.join(out, 'cert-bundle.zip'), zip);
    assert.equal(files.length, 2);
    assert.equal(files[0], 'Sertifikat_01_Budi_Santoso.pdf');
    assert.equal(files[1], 'Sertifikat_02_Siti_Aminah.pdf');
    // header ZIP valid (PK\x03\x04)
    assert.ok(zip[0] === 0x50 && zip[1] === 0x4b && zip[2] === 0x03 && zip[3] === 0x04);
  });

  console.log(fails ? `ADA ${fails} YANG GAGAL` : 'SEMUA OK (cert)');
  process.exit(fails ? 1 : 0);
})();
