#!/bin/bash
set -eo pipefail
APP="$HOME/.local/share/win-explorer"
APPS="$HOME/.local/share/applications"
echo "╔════════════════════════════════════════════════╗"
echo "║  Fluent Explorer v1.5 — Installer              ║"
echo "║  Faster SMB, fixed history, clipboard interop  ║"
echo "╚════════════════════════════════════════════════╝"

echo "[1/5] Checking Node.js..."
if ! command -v npm >/dev/null || ! node -e 'const [major, minor] = process.versions.node.split(".").map(Number); process.exit(!(major > 22 || major === 22 && minor >= 12))' 2>/dev/null; then
  echo "Node.js 22.12+ and npm are required. Install them before running this script." >&2
  exit 1
fi
echo "  ✓ Node $(node -v)"

echo "[2/5] Checking system dependencies..."
command -v ffmpeg &>/dev/null || sudo apt-get install -y ffmpeg
command -v smbclient &>/dev/null || sudo apt-get install -y smbclient 2>/dev/null || true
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
for f in package.json package-lock.json main.js network-credentials.js preload.js explorer.html photos.html icon.svg uninstall.sh LICENSE README.md; do
  [ -f "$DIR/$f" ] && cp "$DIR/$f" "$APP/"
done

echo "[4/5] Installing Electron + sharp..."
cd "$APP"
npm ci
# Electron 45 fetches its pinned binary lazily; do so now, rather than from the desktop launcher.
npm exec -- electron --version
echo "  ✓ Dependencies installed"

echo "[5/5] Creating launchers..."
cat > "$APP/launch-explorer.sh" << 'EOF'
#!/bin/bash
cd "$HOME/.local/share/win-explorer"
./node_modules/.bin/electron main.js "$@"
EOF
chmod +x "$APP/launch-explorer.sh"

cat > "$APP/launch-photos.sh" << 'EOF'
#!/bin/bash
cd "$HOME/.local/share/win-explorer"
./node_modules/.bin/electron main.js --photos "" "${1:-$HOME/Pictures}" "$@"
EOF
chmod +x "$APP/launch-photos.sh"

ICON="$APP/icon.svg"
command -v rsvg-convert &>/dev/null && rsvg-convert -w 256 -h 256 "$APP/icon.svg" -o "$APP/icon.png" 2>/dev/null && ICON="$APP/icon.png"
mkdir -p "$APPS"

cat > "$APPS/win-explorer.desktop" << EOF
[Desktop Entry]
Name=Fluent Explorer
Comment=Windows 11 Style File Manager
Exec=$APP/launch-explorer.sh %U
Icon=$ICON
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
Icon=$ICON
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
