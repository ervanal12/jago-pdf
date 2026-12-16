@echo off
rem Built with Clone Twist skill - dibuat oleh Ervan Alfian
rem Pasang menu klik kanan "Jago PDF" untuk PDF/JPG/PNG + menu "Kirim ke". Tidak perlu hak admin.
rem Jalankan SETELAH folder aplikasi ditaruh di lokasi tetap (mis. C:\Jago PDF).
setlocal
set "EXE=%~dp0Jago PDF.exe"
if not exist "%EXE%" set "EXE=%~dp0..\Jago PDF.exe"
if not exist "%EXE%" (echo "Jago PDF.exe" tidak ditemukan di folder ini. & pause & exit /b 1)
for %%I in ("%EXE%") do set "EXE=%%~fI"
rem bersihkan menu versi lama (nama "Cetakin") bila ada
for %%E in (.pdf .jpg .jpeg .png) do reg delete "HKCU\Software\Classes\SystemFileAssociations\%%E\shell\CetakinPDF" /f >nul 2>&1
powershell -NoProfile -Command "Remove-Item ([Environment]::GetFolderPath('SendTo')+'\Cetakin - *.lnk') -ErrorAction SilentlyContinue"
for %%E in (.pdf .jpg .jpeg .png) do call :menu %%E
call :verb .pdf 1merge "Gabungkan jadi satu PDF" merge
call :verb .pdf 2compress "Kompres PDF" compress
call :verb .pdf 3open "Buka dengan Jago PDF" open
for %%E in (.jpg .jpeg .png) do (
  call :verb %%E 1merge "Gabungkan jadi satu PDF" merge
  call :verb %%E 2convert "Ubah ke PDF" convert
)
call :lnk "Jago PDF - Gabungkan jadi PDF" merge
call :lnk "Jago PDF - Gambar ke PDF" convert
call :lnk "Jago PDF - Kompres PDF" compress
echo.
echo Selesai. Klik kanan berkas PDF/JPG/PNG: menu "Jago PDF" (di Windows 11 pilih dulu "Tampilkan opsi lainnya").
pause
exit /b 0
:menu
set "K=HKCU\Software\Classes\SystemFileAssociations\%1\shell\JagoPDF"
reg add "%K%" /v MUIVerb /d "Jago PDF" /f >nul
reg add "%K%" /v SubCommands /d "" /f >nul
reg add "%K%" /v Icon /d "\"%EXE%\"" /f >nul
exit /b 0
:verb
reg add "HKCU\Software\Classes\SystemFileAssociations\%~1\shell\JagoPDF\shell\%~2" /v MUIVerb /d "%~3" /f >nul
reg add "HKCU\Software\Classes\SystemFileAssociations\%~1\shell\JagoPDF\shell\%~2\command" /ve /d "\"%EXE%\" --cmd=%~4 \"%%1\"" /f >nul
exit /b 0
:lnk
powershell -NoProfile -Command "$s=(New-Object -ComObject WScript.Shell).CreateShortcut([Environment]::GetFolderPath('SendTo')+'\%~1.lnk'); $s.TargetPath='%EXE%'; $s.Arguments='--cmd=%2'; $s.Save()"
exit /b 0
