# Lepas pendaftaran pratinjau thumbnail PDF Jago PDF dari Windows Explorer.
$clsid = '{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}'
$thumbGuid = '{E357FCCD-A995-4576-B01F-234630154E96}'
Remove-Item -Path "HKCU:\Software\Classes\CLSID\$clsid" -Recurse -Force -ErrorAction SilentlyContinue
Remove-Item -Path "HKLM:\Software\Classes\CLSID\$clsid" -Recurse -Force -ErrorAction SilentlyContinue
Remove-ItemProperty -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Shell Extensions\Approved' -Name $clsid -ErrorAction SilentlyContinue

$targets = [System.Collections.Generic.List[string]]::new()
$addTarget = {
  param([string]$k)
  if ($k -and -not $targets.Contains($k)) { $targets.Add($k) }
}
foreach ($b in @(
  'HKCU:\Software\Classes\.pdf',
  'HKCU:\Software\Classes\SystemFileAssociations\.pdf',
  'HKCU:\Software\Classes\id.jago.pdf',
  'HKCU:\Software\Classes\Dokumen PDF',
  'HKCU:\Software\Classes\Applications\Jago PDF.exe'
)) { & $addTarget $b }

$progIds = [System.Collections.Generic.List[string]]::new()
$addProg = {
  param([string]$p)
  if (-not $p) { return }
  $p = $p.Trim()
  if (-not $p -or $p -match '^PS' -or $p -eq '(default)') { return }
  if (-not $progIds.Contains($p)) { $progIds.Add($p) }
}
& $addProg ((Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\.pdf\UserChoice' -ErrorAction SilentlyContinue).ProgId)
& $addProg ((Get-ItemProperty 'HKCU:\Software\Classes\.pdf' -ErrorAction SilentlyContinue).'(default)')
& $addProg ((Get-ItemProperty 'HKLM:\Software\Classes\.pdf' -ErrorAction SilentlyContinue).'(default)')
foreach ($ow in @(
  'Registry::HKEY_CLASSES_ROOT\.pdf\OpenWithProgids',
  'HKCU:\Software\Classes\.pdf\OpenWithProgids',
  'HKLM:\Software\Classes\.pdf\OpenWithProgids',
  'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\.pdf\OpenWithProgids'
)) {
  $item = Get-ItemProperty $ow -ErrorAction SilentlyContinue
  if ($item) {
    foreach ($prop in $item.PSObject.Properties) {
      if ($prop.Name -notmatch '^PS' -and $prop.Name -ne '(default)') { & $addProg $prop.Name }
    }
  }
}
foreach ($kp in @(
  'MSEdgePDF', 'ChromePDF', 'ChromeHTML', 'AcroExch.Document.DC', 'AcroExch.Document',
  'Acrobat.Document.DC', 'FoxitReader.Document', 'FoxitPhantomPDF.Document',
  'WPS.PDF.6', 'KWPS.PDF.9', 'NitroPDF.Document', 'SumatraPDF', 'SumatraPDF.pdf',
  'PDFXEdit.PDF', 'PDFelement.Document', 'BravePDF', 'FirefoxPDF'
)) { & $addProg $kp }
foreach ($p in $progIds) { & $addTarget "HKCU:\Software\Classes\$p" }

foreach ($t in $targets) {
  $shKey = "$t\ShellEx\$thumbGuid"
  if ((Get-ItemProperty -Path $shKey -Name '(Default)' -ErrorAction SilentlyContinue).'(Default)' -eq $clsid) {
    Remove-Item -Path $shKey -Recurse -Force -ErrorAction SilentlyContinue
  }
}
Remove-ItemProperty -Path 'HKCU:\Software\Classes\.pdf' -Name 'TypeOverlay' -ErrorAction SilentlyContinue
Remove-ItemProperty -Path 'HKCU:\Software\Classes\id.jago.pdf' -Name 'TypeOverlay' -ErrorAction SilentlyContinue
Remove-ItemProperty -Path 'HKCU:\Software\Classes\Dokumen PDF' -Name 'TypeOverlay' -ErrorAction SilentlyContinue
Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public class ShNotify { [DllImport("shell32.dll")] public static extern void SHChangeNotify(int e, uint f, IntPtr a, IntPtr b); }' -ErrorAction SilentlyContinue
try { [ShNotify]::SHChangeNotify(0x08000000, 0x0000, [IntPtr]::Zero, [IntPtr]::Zero) } catch {}
Write-Host "Pratinjau thumbnail Jago PDF dilepas."
