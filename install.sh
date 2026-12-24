#!/bin/bash
set -e
APP="$HOME/.local/share/win-explorer"
APPS="$HOME/.local/share/applications"
echo "╔════════════════════════════════════════════════╗"
echo "║  Fluent Explorer v1.5 — Installer              ║"
echo "║  Faster SMB, fixed history, clipboard interop  ║"
echo "╚════════════════════════════════════════════════╝"

echo "[1/5] Checking Node.js..."
if ! command -v node &>/dev/null; then
  echo "  → Installing Node.js 20..."
  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi
echo "  ✓ Node $(node -v)"

echo "[2/5] Checking system dependencies..."
command -v ffmpeg &>/dev/null || sudo apt-get install -y ffmpeg
command -v smbclient &>/dev/null || sudo apt-get install -y smbclient 2>/dev/null || true
# Gives each window its own class, so the panel shows Explorer and Photos with their own icons.
command -v xdotool &>/dev/null || sudo apt-get install -y xdotool 2>/dev/null || true
# cifs-utils enables the fast kernel SMB mount (optional, falls back to gvfs without it)
command -v mount.cifs &>/dev/null || sudo apt-get install -y cifs-utils 2>/dev/null || true
# Clipboard interop with Nemo/Nautilus (copy-paste files between apps)
if [ "$XDG_SESSION_TYPE" = "wayland" ] || [ -n "$WAYLAND_DISPLAY" ]; then
  command -v wl-copy &>/dev/null || sudo apt-get install -y wl-clipboard 2>/dev/null || true
else
  command -v xclip &>/dev/null || sudo apt-get install -y xclip 2>/dev/null || true
fi
echo "  ✓ ffmpeg, smbclient, cifs-utils, clipboard tools"

echo "[3/5] Copying files..."
DIR="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$APP"
for f in package.json main.js uninstall.sh LICENSE README.md AGENTS.md; do
  [ -f "$DIR/$f" ] && cp "$DIR/$f" "$APP/"
done
# Code folders are replaced whole (they hold no user data), so a file removed from the repo is
# removed here too.
for d in app windows workers assets; do
  rm -rf "$APP/$d.new" && cp -r "$DIR/$d" "$APP/$d.new" && find "$APP/$d.new" -name .DS_Store -delete
  rm -rf "$APP/$d" && mv "$APP/$d.new" "$APP/$d"
done
# The code used to sit loose at the top. Those old copies are set aside, never deleted: main.js
# stays at the top as the entry point the launchers and other tools start.
for f in preload.js thumb-worker.js wallpaper-ui.js wall-layout.js wall-worker.js explorer.html photos.html wallpaper.html icon.svg icon-explorer.png icon-photos.png; do
  [ -f "$APP/$f" ] && { mkdir -p "$APP/.before-folders"; mv -f "$APP/$f" "$APP/.before-folders/"; }
done

echo "[4/5] Installing Electron + sharp..."
cd "$APP"
npm install 2>&1 | tail -5
echo "  ✓ Dependencies installed"

echo "[5/5] Creating launchers..."
cat > "$APP/launch-explorer.sh" << 'EOF'
#!/bin/bash
export FX_CWD="$PWD" # relative paths (`fluent-explorer .`) mean the caller's folder, not this one
cd "$HOME/.local/share/win-explorer"
# Commands for scripts and agents (--cmd, --select-type, --select with several names or a bare
# name) go to the running window through app/cmd.js; anything else starts or wakes the window.
n=0; s=""; for a in "$@"; do [ "$s" = 1 ] && { case "$a" in --*) s=2;; *) n=$((n+1)); [ "$n" = 1 ] && f="$a";; esac; }; [ "$a" = --select ] && s=1; done
case " $* " in *" --cmd "*|*" --select-type "*) exec node app/cmd.js "$@";; esac
case "$f" in /*) p="$f";; *) p="$FX_CWD/$f";; esac # the caller's folder, not this one
if [ "$n" -gt 1 ] || { [ "$n" = 1 ] && [ ! -e "$p" ]; }; then exec node app/cmd.js "$@"; fi
# Named "Fluent Explorer": the name screen readers, voice control and agents see (AT-SPI takes it
# from the program name). The full path stays in front so `pgrep -f win-explorer` still finds it.
exec -a "$PWD/Fluent Explorer" ./node_modules/electron/dist/electron main.js "$@"
EOF
chmod +x "$APP/launch-explorer.sh"

cat > "$APP/launch-photos.sh" << 'EOF'
#!/bin/bash
cd "$HOME/.local/share/win-explorer"
exec -a "$PWD/Fluent Photos" ./node_modules/electron/dist/electron main.js --photos "" "${1:-$HOME/Pictures}" "$@"
EOF
chmod +x "$APP/launch-photos.sh"

# A command on the user's PATH, so other apps can ask the running window to show a file
# (`fluent-explorer --select <file>`) or a picture (`--photos-reuse <folder> <image>`).
mkdir -p "$HOME/.local/bin"
ln -sf "$APP/launch-explorer.sh" "$HOME/.local/bin/fluent-explorer"

ICON="$APP/assets/icon.svg"
command -v rsvg-convert &>/dev/null && rsvg-convert -w 256 -h 256 "$APP/assets/icon.svg" -o "$APP/icon.png" 2>/dev/null && ICON="$APP/icon.png"
mkdir -p "$APPS"

cat > "$APPS/win-explorer.desktop" << EOF
[Desktop Entry]
Name=Fluent Explorer
Comment=Windows 11 Style File Manager
Exec=$APP/launch-explorer.sh %U
Icon=$APP/assets/icon-explorer.png
StartupWMClass=Fluent-Explorer
Terminal=false
Type=Application
Categories=System;FileTools;FileManager;
MimeType=inode/directory;
EOF
chmod +x "$APPS/win-explorer.desktop"

cat > "$APPS/win-photos.desktop" << EOF
[Desktop Entry]
Name=Fluent Photos
Comment=Windows 11 Style Photo Viewer
Exec=$APP/launch-photos.sh %f
Icon=$APP/assets/icon-photos.png
StartupWMClass=Fluent-Photos
Terminal=false
Type=Application
Categories=Graphics;Viewer;Photography;
MimeType=image/jpeg;image/png;image/gif;image/webp;image/bmp;
EOF
chmod +x "$APPS/win-photos.desktop"
update-desktop-database "$APPS" 2>/dev/null || true

echo ""
echo "╔════════════════════════════════════════════════╗"
echo "║  ✓ Installed with sharp thumbnail engine!      ║"
echo "║  📁 Fluent Explorer → App Menu                 ║"
echo "║  🖼️  Fluent Photos   → App Menu                ║"
echo "╚════════════════════════════════════════════════╝"
