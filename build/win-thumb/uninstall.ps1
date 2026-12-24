# Lepas pendaftaran pratinjau thumbnail PDF Jago PDF dari Windows Explorer.
$clsid = '{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}'
$thumbGuid = '{E357FCCD-A995-4576-B01F-234630154E96}'
Remove-Item -Path "HKCU:\Software\Classes\CLSID\$clsid" -Recurse -Force -ErrorAction SilentlyContinue
$targets = @(
  'HKCU:\Software\Classes\.pdf',
  'HKCU:\Software\Classes\SystemFileAssociations\.pdf',
  'HKCU:\Software\Classes\id.jago.pdf',
  'HKCU:\Software\Classes\Dokumen PDF',
  'HKCU:\Software\Classes\Applications\Jago PDF.exe'
)
foreach ($t in $targets) {
  $shKey = "$t\ShellEx\$thumbGuid"
  if ((Get-ItemProperty -Path $shKey -Name '(Default)' -ErrorAction SilentlyContinue).'(Default)' -eq $clsid) {
    Remove-Item -Path $shKey -Recurse -Force -ErrorAction SilentlyContinue
  }
}
Remove-ItemProperty -Path 'HKCU:\Software\Classes\.pdf' -Name 'TypeOverlay' -ErrorAction SilentlyContinue
Remove-ItemProperty -Path 'HKCU:\Software\Classes\id.jago.pdf' -Name 'TypeOverlay' -ErrorAction SilentlyContinue
Remove-ItemProperty -Path 'HKCU:\Software\Classes\Dokumen PDF' -Name 'TypeOverlay' -ErrorAction SilentlyContinue
Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public class ShNotify { [DllImport("shell32.dll")] public static extern void SHChangeNotify(int e, uint f, IntPtr a, IntPtr b); }'
[ShNotify]::SHChangeNotify(0x08000000, 0x0000, [IntPtr]::Zero, [IntPtr]::Zero)
Write-Host "Pratinjau thumbnail Jago PDF dilepas."
