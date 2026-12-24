#!/bin/bash
# A throwaway copy of Fluent Explorer for automated tests, on Linux, isolated from the user's own:
# its own HOME (made-up pictures, empty settings), runtime folder, fake gsettings, a virtual screen
# (Xvfb) and Chrome DevTools on 127.0.0.1:$FX_CDP. Nothing of the user's is read or written.
#
#   bash _tools/harness/harness.sh start [app args...]   # e.g. start --fresh /path  (waits for a window)
#   python3 _tools/harness/drive.py explorer 'return document.title'
#   bash _tools/harness/harness.sh shot wallpaper out.png
#   FX_A11Y=1 ... start, then: bash _tools/harness/harness.sh a11y   # what screen readers / agents see
#   bash _tools/harness/harness.sh cmd state             # fluent-explorer --cmd, against the copy
#   bash _tools/harness/harness.sh run /some/folder      # a second launch into the running copy
#   bash _tools/harness/harness.sh stop                  # kills it (by PID) and deletes the copy
#
# Needs: xvfb-run, node, python3 with `websocket-client`, and an installed Fluent for its
# node_modules ($FX_INSTALL, default ~/.local/share/win-explorer). FX_SAVED=N pre-fills N made-up
# pictures into "Saved for later". FX_A11Y=1 also starts an accessibility bus (AT-SPI) for it.
# FX_NO_EMOJI=1 gives it only the DejaVu fonts, like a fresh container: no emoji font at all.
# The copy lives in /tmp/fx-harness-<uid> (made 0700 in one step; refused if someone else's).
# DevTools listens on 127.0.0.1 only, while a test runs: on a machine shared with other users,
# they could connect to it then (ponytail: --remote-debugging-pipe or a network namespace if so).
set -euo pipefail
R="${FX_HARNESS:-/tmp/fx-harness-$(id -u)}"
case "$R" in */..*|*/./*) echo "FX_HARNESS must not contain . or .. parts" >&2; exit 64;; /tmp/?*) ;; *) echo "FX_HARNESS must be a folder under /tmp" >&2; exit 64;; esac
INSTALL="${FX_INSTALL:-$HOME/.local/share/win-explorer}"
CDP="${FX_CDP:-9335}"
SRC="$(cd "$(dirname "$0")/../.." && pwd)"
HERE="$(cd "$(dirname "$0")" && pwd)"

pids() { grep -lzx "HOME=$R/home" /proc/[0-9]*/environ 2>/dev/null | cut -d/ -f3 || true; }
# A variable of the running copy's app (DISPLAY, XAUTHORITY: set by xvfb-run for it).
envof() { for p in $(pids); do d=$(tr '\0' '\n' < "/proc/$p/environ" 2>/dev/null | sed -n "s/^$1=//p"); [ -n "$d" ] && { echo "$d"; return; }; done; }
stop() {
  for p in $(pids); do kill "$p" 2>/dev/null || true; done
  sleep 1
  for p in $(pids); do kill -9 "$p" 2>/dev/null || true; done
  rm -rf -- "$R"
}

case "${1:-}" in
  start)
    shift
    stop
    curl -s -m 2 "127.0.0.1:$CDP/json/version" >/dev/null 2>&1 && { echo "port $CDP is already in use: set FX_CDP" >&2; exit 1; }
    (umask 077; mkdir -- "$R") || { echo "$R exists and is not ours to replace" >&2; exit 1; }
    mkdir -p "$R/app" "$R/home/Pictures/a" "$R/home/Pictures/b" "$R/home/Videos" "$R/home/Documents" "$R/bin"
    mkdir -p -m 700 "$R/run"
    # The code as it is in this checkout (tracked and new files), without macOS ._ files.
    if git -C "$SRC" rev-parse --git-dir >/dev/null 2>&1; then
      (cd "$SRC" && git ls-files -co --exclude-standard -z | tar cf - --null -T - 2>/dev/null) | (cd "$R/app" && tar xf -)
    else # a plain copy of a checkout (no .git): everything but installed modules
      (cd "$SRC" && tar cf - --exclude=./node_modules --exclude=./.git .) | (cd "$R/app" && tar xf -)
    fi
    find "$R/app" -name '._*' -delete
    ln -s "$INSTALL/node_modules" "$R/app/node_modules"
    cat > "$R/bin/gsettings" <<'G'
#!/bin/sh
f="$(dirname "$0")/../gsettings.txt"
if [ "$1" = get ]; then
  if [ "$3" = picture-uri ]; then v=$(grep -s "picture-uri " "$f" | tail -1 | cut -d' ' -f2-); echo "${v:-''}"; else echo "'zoom'"; fi
  exit 0
fi
echo "$3 $4" >> "$f"
G
    chmod +x "$R/bin/gsettings"
    (cd "$R/app" && NODE_PATH="$INSTALL/node_modules" node "$HERE/fixtures.js" "$R/home" "${FX_SAVED:-0}")
    FC=()
    if [ "${FX_NO_EMOJI:-0}" = 1 ]; then
      # Only DejaVu, as on a fresh Ubuntu container: no emoji font at all.
      printf '%s\n' '<?xml version="1.0"?><!DOCTYPE fontconfig SYSTEM "fonts.dtd"><fontconfig>' \
        '<dir>/usr/share/fonts/truetype/dejavu</dir>' "<cachedir>$R/fc-cache</cachedir></fontconfig>" > "$R/fonts.conf"
      FC=(FONTCONFIG_FILE="$R/fonts.conf")
    fi
    # Started as "Fluent Explorer", like the real launcher (the name agents see over AT-SPI).
    LAUNCH=(xvfb-run -a -s "-screen 0 1600x1000x24" bash -c 'exec -a "$0" "$@"' "$R/app/Fluent Explorer" "$INSTALL/node_modules/electron/dist/electron" main.js --no-sandbox --remote-debugging-port="$CDP" "$@")
    [ "${FX_A11Y:-0}" = 1 ] && LAUNCH=(dbus-run-session -- bash -c '/usr/libexec/at-spi-bus-launcher --launch-immediately & sleep 1; /usr/libexec/at-spi2-registryd & sleep 1; exec "$@"' _ "${LAUNCH[@]}")
    # Fully detached: it must not keep this script's output open (a pipe reading it would wait forever).
    (cd "$R/app" && exec setsid env -i PATH="$R/bin:$PATH" HOME="$R/home" XDG_RUNTIME_DIR="$R/run" LANG="${LANG:-C.UTF-8}" "${FC[@]}" \
      nohup "${LAUNCH[@]}") > "$R/log.txt" 2>&1 < /dev/null &
    for _ in $(seq 1 60); do
      curl -s -m 2 "127.0.0.1:$CDP/json" 2>/dev/null | grep -q '"type": "page"' && { sleep 3; echo "started: $R (DevTools 127.0.0.1:$CDP)"; exit 0; }
      sleep 0.5
    done
    echo "no window after 30 s; log:" >&2; tail -20 "$R/log.txt" >&2; exit 1 ;;
  stop) stop; echo stopped ;;
  run) shift; [ ! -L "$R" ] && [ -O "$R" ] && [ -d "$R/app" ] && [ -n "$(pids)" ] || { echo "not started, or not ours" >&2; exit 1; }
    (cd "$R/app" && env -i PATH="$R/bin:$PATH" HOME="$R/home" XDG_RUNTIME_DIR="$R/run" DISPLAY="$(envof DISPLAY)" XAUTHORITY="$(envof XAUTHORITY)" \
      timeout 20 "$INSTALL/node_modules/electron/dist/electron" main.js --no-sandbox "$@") >> "$R/log.txt" 2>&1 < /dev/null
    echo "ran: $*" ;;
  shot) python3 "$HERE/drive.py" --shot "${2:?page}" "${3:?out.png}" ;;
  cmd) shift; FX_CWD="${FX_CWD:-$PWD}" XDG_RUNTIME_DIR="$R/run" node "$R/app/app/cmd.js" --cmd "$@" ;;
  a11y) shift; DBUS_SESSION_BUS_ADDRESS="$(envof DBUS_SESSION_BUS_ADDRESS)" python3 "$HERE/a11y.py" "$@" ;;
  log) tail -"${2:-40}" "$R/log.txt" ;;
  *) sed -n '2,15p' "$0"; exit 64 ;;
esac
