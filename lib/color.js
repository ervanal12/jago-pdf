// Jago PDF - mode warna untuk cetak (dipakai pada piksel hasil render halaman).
// native/rgb: tidak diubah. gray: hitam-putih. cmyk: SIMULASI tampilan hasil cetak CMYK (printer tetap menerima RGB).
(function () {
  const KT = (globalThis.KT = globalThis.KT || {});
  // warna tinta (reflektansi RGB mendekati tinta offset standar), campuran perkalian pada kertas putih
  const C = [0.05, 0.68, 0.94], M = [0.93, 0.08, 0.55], Y = [1.0, 0.95, 0.06], K = [0.14, 0.13, 0.14], TAC = 3; // batas total tinta 300%
  KT.colorMode = function (d, mode) {
    if (!mode || mode === 'native' || mode === 'rgb') return d;
    if (mode === 'gray') {
      for (let i = 0; i < d.length; i += 4) { const l = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) | 0; d[i] = d[i + 1] = d[i + 2] = l; }
      return d;
    }
    if (mode === 'cmyk') {
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255, mx = Math.max(r, g, b), k = 1 - mx;
        let c = 0, m = 0, y = 0;
        if (mx > 0) { c = (mx - r) / mx; m = (mx - g) / mx; y = (mx - b) / mx; }
        const tot = c + m + y + k; if (tot > TAC && c + m + y > 0) { const f = (TAC - k) / (c + m + y); c *= f; m *= f; y *= f; }
        for (let ch = 0; ch < 3; ch++) d[i + ch] = Math.round(255 * (1 - c * (1 - C[ch])) * (1 - m * (1 - M[ch])) * (1 - y * (1 - Y[ch])) * (1 - k * (1 - K[ch])));
      }
      return d;
    }
    throw new Error('Mode warna tidak dikenal: ' + mode);
  };
})();
