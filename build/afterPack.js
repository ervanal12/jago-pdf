// Jago PDF - menanam ikon dan info versi ke Jago PDF.exe setelah paket dibuat (pengganti rcedit, tanpa Wine). Hanya untuk target Windows.
const fs = require('fs'), path = require('path');
exports.default = async function afterPack(ctx) {
  if (ctx.electronPlatformName !== 'win32') return;
  const R = require('resedit'), exeName = ctx.packager.appInfo.productFilename + '.exe', exe = path.join(ctx.appOutDir, exeName);
  const nt = R.NtExecutable.from(fs.readFileSync(exe)), res = R.NtExecutableResource.from(nt);
  const ico = R.Data.IconFile.from(fs.readFileSync(path.join(ctx.packager.projectDir, 'build', 'icon.ico')));
  const groups = R.Resource.IconGroupEntry.fromEntries(res.entries);
  for (const g of groups.length ? groups : [{ id: 1, lang: 1033 }]) R.Resource.IconGroupEntry.replaceIconsForResource(res.entries, g.id, g.lang, ico.icons.map((i) => i.data));
  const vi = R.Resource.VersionInfo.fromEntries(res.entries)[0];
  if (vi) {
    vi.setStringValues({ lang: vi.lang, codepage: 1200 }, { ProductName: 'Jago PDF', FileDescription: 'Jago PDF', InternalName: 'Jago PDF', OriginalFilename: exeName, CompanyName: 'Jago PDF', LegalCopyright: 'Jago PDF' });
    vi.outputToResourceEntries(res.entries);
  }
  res.outputResource(nt); fs.writeFileSync(exe, Buffer.from(nt.generate()));
  console.log('  • ikon dan info versi ditanam ke ' + exeName);
};
