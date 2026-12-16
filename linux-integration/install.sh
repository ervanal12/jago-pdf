#!/usr/bin/env bash
# Built with Clone Twist skill — dibuat oleh Ervan Alfian
# Memasang menu klik kanan Jago PDF di Nautilus (GNOME), Dolphin (KDE), Nemo (Cinnamon) dan Thunar (XFCE).
# Pemakaian: ./install.sh [/jalur/ke/Jago-PDF.AppImage]   (kosongkan jika dipasang lewat .deb)
set -euo pipefail
BIN="${1:-$(command -v jago-pdf || true)}"
[ -n "$BIN" ] || { echo "Berkas aplikasi tidak ditemukan. Beri jalurnya: ./install.sh /jalur/Jago-PDF.AppImage"; exit 1; }
BIN="$(readlink -f "$BIN")"; chmod +x "$BIN"
# bersihkan menu versi lama (nama "Cetakin") bila ada
rm -f "$HOME"/.local/share/nautilus/scripts/Cetakin\ -* "$HOME/.local/share/kio/servicemenus/cetakin-pdf.desktop" "$HOME"/.local/share/nemo/actions/cetakin-*.nemo_action
MIMES_IMG="image/jpeg;image/png"; MIMES_ALL="application/pdf;image/jpeg;image/png"
ACTIONS=("merge|Gabungkan jadi satu PDF|$MIMES_ALL" "convert|Ubah gambar ke PDF|$MIMES_IMG" "compress|Kompres PDF|application/pdf")

# Nautilus: skrip menerima semua berkas terpilih
NS="$HOME/.local/share/nautilus/scripts"; mkdir -p "$NS"
for a in "${ACTIONS[@]}"; do IFS='|' read -r id label _ <<<"$a"
  printf '#!/usr/bin/env bash\nexec "%s" --no-sandbox --cmd=%s "$@"\n' "$BIN" "$id" > "$NS/Jago PDF - $label"; chmod +x "$NS/Jago PDF - $label"; done

# Dolphin (KDE)
KD="$HOME/.local/share/kio/servicemenus"; mkdir -p "$KD"
{ echo "[Desktop Entry]"; echo "Type=Service"; echo "ServiceTypes=KonqPopupMenu/Plugin"; echo "MimeType=$MIMES_ALL"; echo "Actions=$(printf '%s;' $(for a in "${ACTIONS[@]}"; do echo "${a%%|*}"; done))"; echo "X-KDE-Submenu=Jago PDF"
  for a in "${ACTIONS[@]}"; do IFS='|' read -r id label _ <<<"$a"; printf '\n[Desktop Action %s]\nName=%s\nExec="%s" --no-sandbox --cmd=%s %%F\n' "$id" "$label" "$BIN" "$id"; done; } > "$KD/jago-pdf.desktop"

# Nemo (Cinnamon)
NM="$HOME/.local/share/nemo/actions"; mkdir -p "$NM"
for a in "${ACTIONS[@]}"; do IFS='|' read -r id label mimes <<<"$a"
  printf '[Nemo Action]\nName=Jago PDF: %s\nComment=%s\nExec="%s" --no-sandbox --cmd=%s %%F\nSelection=NotNone\nExtensions=pdf;jpg;jpeg;png;\nMimetypes=%s\n' "$label" "$label" "$BIN" "$id" "$mimes" > "$NM/jago-$id.nemo_action"; done

# Thunar (XFCE): tambahkan lewat Edit > Configure custom actions bila belum ada
UCA="$HOME/.config/Thunar/uca.xml"
if [ -d "$HOME/.config/Thunar" ]; then
  [ -f "$UCA" ] || printf '<?xml version="1.0" encoding="UTF-8"?>\n<actions>\n</actions>\n' > "$UCA"
  if ! grep -q jago-merge "$UCA"; then
    python3 - "$UCA" "$BIN" <<'PY'
import sys,re
p,b=sys.argv[1:3]; s=open(p).read()
def act(i,n,c,pat): return f'<action><icon>application-pdf</icon><name>{n}</name><unique-id>jago-{i}</unique-id><command>"{b}" --no-sandbox --cmd={c} %F</command><description>{n}</description><patterns>{pat}</patterns><other-files/><image-files/></action>\n'
add=act('merge','Jago PDF: Gabungkan jadi satu PDF','merge','*.pdf;*.jpg;*.jpeg;*.png')+act('convert','Jago PDF: Ubah gambar ke PDF','convert','*.jpg;*.jpeg;*.png')+act('compress','Jago PDF: Kompres PDF','compress','*.pdf')
open(p,'w').write(s.replace('</actions>',add+'</actions>'))
PY
  fi
fi
echo "Selesai. Mulai ulang pengelola berkas (mis. 'nautilus -q' / 'nemo -q') agar menu klik kanan muncul."
