; Built with Clone Twist skill — dibuat oleh Ervan Alfian
; Menu klik kanan Windows untuk PDF / JPG / PNG + "Kirim ke" (tanpa batas jumlah berkas).
; Berkas yang dipilih beberapa sekaligus dikumpulkan oleh aplikasi (single-instance) lalu diproses bersamaan.
!macro KtVerb EXT KEY LABEL CMD
  WriteRegStr SHCTX "Software\Classes\SystemFileAssociations\${EXT}\shell\JagoPDF\shell\${KEY}" "MUIVerb" "${LABEL}"
  WriteRegStr SHCTX "Software\Classes\SystemFileAssociations\${EXT}\shell\JagoPDF\shell\${KEY}\command" "" '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" --cmd=${CMD} "%1"'
!macroend
!macro KtMenu EXT
  WriteRegStr SHCTX "Software\Classes\SystemFileAssociations\${EXT}\shell\JagoPDF" "MUIVerb" "Jago PDF"
  WriteRegStr SHCTX "Software\Classes\SystemFileAssociations\${EXT}\shell\JagoPDF" "SubCommands" ""
  WriteRegStr SHCTX "Software\Classes\SystemFileAssociations\${EXT}\shell\JagoPDF" "Icon" '"$INSTDIR\${APP_EXECUTABLE_FILENAME}"'
!macroend
!macro customInstall
  ; bersihkan menu versi lama (nama "Cetakin") bila pernah terpasang
  DeleteRegKey SHCTX "Software\Classes\SystemFileAssociations\.pdf\shell\CetakinPDF"
  DeleteRegKey SHCTX "Software\Classes\SystemFileAssociations\.jpg\shell\CetakinPDF"
  DeleteRegKey SHCTX "Software\Classes\SystemFileAssociations\.jpeg\shell\CetakinPDF"
  DeleteRegKey SHCTX "Software\Classes\SystemFileAssociations\.png\shell\CetakinPDF"
  Delete "$SENDTO\Cetakin - Gabungkan jadi PDF.lnk"
  Delete "$SENDTO\Cetakin - Gambar ke PDF.lnk"
  Delete "$SENDTO\Cetakin - Kompres PDF.lnk"
  !insertmacro KtMenu ".pdf"
  !insertmacro KtVerb ".pdf" "1merge" "Gabungkan jadi satu PDF" "merge"
  !insertmacro KtVerb ".pdf" "2compress" "Kompres PDF" "compress"
  !insertmacro KtVerb ".pdf" "3open" "Buka dengan Jago PDF" "open"
  !insertmacro KtMenu ".jpg"
  !insertmacro KtVerb ".jpg" "1merge" "Gabungkan jadi satu PDF" "merge"
  !insertmacro KtVerb ".jpg" "2convert" "Ubah ke PDF" "convert"
  !insertmacro KtMenu ".jpeg"
  !insertmacro KtVerb ".jpeg" "1merge" "Gabungkan jadi satu PDF" "merge"
  !insertmacro KtVerb ".jpeg" "2convert" "Ubah ke PDF" "convert"
  !insertmacro KtMenu ".png"
  !insertmacro KtVerb ".png" "1merge" "Gabungkan jadi satu PDF" "merge"
  !insertmacro KtVerb ".png" "2convert" "Ubah ke PDF" "convert"
  CreateShortCut "$SENDTO\Jago PDF - Gabungkan jadi PDF.lnk" "$INSTDIR\${APP_EXECUTABLE_FILENAME}" "--cmd=merge"
  CreateShortCut "$SENDTO\Jago PDF - Gambar ke PDF.lnk" "$INSTDIR\${APP_EXECUTABLE_FILENAME}" "--cmd=convert"
  CreateShortCut "$SENDTO\Jago PDF - Kompres PDF.lnk" "$INSTDIR\${APP_EXECUTABLE_FILENAME}" "--cmd=compress"
  ; Daftarkan ekstensi pratinjau thumbnail halaman 1 PDF di Windows Explorer
  StrCpy $0 "$INSTDIR\resources\win-thumb\JagoPdfThumb.dll"
  WriteRegStr SHCTX "Software\Classes\CLSID\{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}" "" "Jago PDF Thumbnail Provider"
  WriteRegDWORD SHCTX "Software\Classes\CLSID\{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}" "DisableProcessIsolation" 0
  WriteRegStr SHCTX "Software\Classes\CLSID\{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}\InprocServer32" "" "mscoree.dll"
  WriteRegStr SHCTX "Software\Classes\CLSID\{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}\InprocServer32" "ThreadingModel" "Both"
  WriteRegStr SHCTX "Software\Classes\CLSID\{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}\InprocServer32" "Class" "JagoPdfThumb.PdfThumbnailProvider"
  WriteRegStr SHCTX "Software\Classes\CLSID\{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}\InprocServer32" "Assembly" "JagoPdfThumb, Version=0.0.0.0, Culture=neutral, PublicKeyToken=null"
  WriteRegStr SHCTX "Software\Classes\CLSID\{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}\InprocServer32" "RuntimeVersion" "v4.0.30319"
  WriteRegStr SHCTX "Software\Classes\CLSID\{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}\InprocServer32" "CodeBase" "file:///$0"
  WriteRegStr SHCTX "Software\Classes\.pdf\ShellEx\{E357FCCD-A995-4576-B01F-234630154E96}" "" "{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}"
  WriteRegStr SHCTX "Software\Classes\.pdf" "TypeOverlay" ""
  System::Call 'shell32.dll::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
!macroend
!macro customUnInstall
  DeleteRegKey SHCTX "Software\Classes\SystemFileAssociations\.pdf\shell\CetakinPDF"
  DeleteRegKey SHCTX "Software\Classes\SystemFileAssociations\.jpg\shell\CetakinPDF"
  DeleteRegKey SHCTX "Software\Classes\SystemFileAssociations\.jpeg\shell\CetakinPDF"
  DeleteRegKey SHCTX "Software\Classes\SystemFileAssociations\.png\shell\CetakinPDF"
  Delete "$SENDTO\Cetakin - Gabungkan jadi PDF.lnk"
  Delete "$SENDTO\Cetakin - Gambar ke PDF.lnk"
  Delete "$SENDTO\Cetakin - Kompres PDF.lnk"
  DeleteRegKey SHCTX "Software\Classes\SystemFileAssociations\.pdf\shell\JagoPDF"
  DeleteRegKey SHCTX "Software\Classes\SystemFileAssociations\.jpg\shell\JagoPDF"
  DeleteRegKey SHCTX "Software\Classes\SystemFileAssociations\.jpeg\shell\JagoPDF"
  DeleteRegKey SHCTX "Software\Classes\SystemFileAssociations\.png\shell\JagoPDF"
  Delete "$SENDTO\Jago PDF - Gabungkan jadi PDF.lnk"
  Delete "$SENDTO\Jago PDF - Gambar ke PDF.lnk"
  Delete "$SENDTO\Jago PDF - Kompres PDF.lnk"
  DeleteRegKey SHCTX "Software\Classes\CLSID\{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}"
  DeleteRegKey SHCTX "Software\Classes\.pdf\ShellEx\{E357FCCD-A995-4576-B01F-234630154E96}"
  DeleteRegValue SHCTX "Software\Classes\.pdf" "TypeOverlay"
  System::Call 'shell32.dll::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
!macroend
