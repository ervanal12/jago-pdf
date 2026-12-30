# Mengompilasi JagoPdfThumb.dll memakai csc.exe bawaan Windows (.NET Framework 4.x), tanpa dependency tambahan.
param([string]$OutPath = '')
$ErrorActionPreference = 'Stop'
$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$root = Split-Path -Parent (Split-Path -Parent $dir)
$csc = 'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path $csc)) { $csc = 'C:\Windows\Microsoft.NET\Framework\v4.0.30319\csc.exe' }
if (-not (Test-Path $csc)) { throw "csc.exe tidak ditemukan di .NET Framework 4.x" }

$src = Join-Path $dir 'JagoPdfThumb.cs'
$out = if ($OutPath) { $OutPath } else { Join-Path $dir 'JagoPdfThumb.dll' }
$icon = Join-Path $root 'build\icon.png'

& $csc /nologo /target:library /platform:anycpu /optimize+ `
  "/out:$out" `
  /r:System.Drawing.dll `
  "/resource:$icon,JagoPdfThumb.icon.png" `
  "$src"

if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Write-Host "OK: $out"
