// Built with Clone Twist skill — dibuat oleh Ervan Alfian
// Renderer senyap halaman 1 PDF memakai PDF.js (cadangan saat mesin bawaan Windows gagal).
(async () => {
  try {
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';
    const job = await window.thumbJob.load();
    if (!job || !job.bytes || !job.bytes.length) throw new Error('Data PDF kosong');

    const maxDim = Math.max(32, Math.min(1024, Number(job.maxDim) || 256));
    const raw = job.bytes instanceof Uint8Array ? job.bytes : new Uint8Array(job.bytes);

    // Buang byte sampah/BOM sebelum header %PDF- (maks 4 KB pertama) bila ada
    let data = raw;
    const scanLimit = Math.min(raw.length - 5, 4096);
    for (let i = 0; i <= scanLimit; i++) {
      if (raw[i] === 0x25 && raw[i + 1] === 0x50 && raw[i + 2] === 0x44 && raw[i + 3] === 0x46 && raw[i + 4] === 0x2D) {
        if (i > 0) data = raw.subarray(i);
        break;
      }
    }

    const loadingTask = pdfjsLib.getDocument({
      data: data.slice(),
      password: '',
      isEvalSupported: false,
      verbosity: 0,
    });
    const pdf = await loadingTask.promise;
    try {
      const page = await pdf.getPage(1);
      const vp0 = page.getViewport({ scale: 1 });
      const w0 = Math.max(1, Number(vp0.width) || 1);
      const h0 = Math.max(1, Number(vp0.height) || 1);
      const scale = Math.min(maxDim / w0, maxDim / h0);
      const dstW = Math.max(1, Math.round(w0 * scale));
      const dstH = Math.max(1, Math.round(h0 * scale));
      const vp = page.getViewport({ scale });

      const canvas = document.createElement('canvas');
      canvas.width = dstW;
      canvas.height = dstH;
      const ctx = canvas.getContext('2d', { alpha: false });
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, dstW, dstH);

      await page.render({
        canvasContext: ctx,
        viewport: vp,
        background: '#ffffff',
        intent: 'display',
      }).promise;

      const blob = await new Promise((resolve, reject) => {
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Gagal membuat PNG'))), 'image/png');
      });
      const outBytes = new Uint8Array(await blob.arrayBuffer());
      await window.thumbJob.done(outBytes);
    } finally {
      try { await pdf.destroy(); } catch (_) {}
    }
  } catch (err) {
    try { await window.thumbJob.fail(err && (err.message || String(err))); } catch (_) {}
  }
})();
