#!/bin/sh
# Bloop — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Bloop
# Compile et installe Bloop dans ~/.local, sans droits d'administrateur.
# Paquets nécessaires (KDE neon / Ubuntu) : cmake g++ qt6-base-dev qt6-declarative-dev kf6-kwindowsystem-dev layer-shell-qt qml6-module-qtwebengine
set -e
cd "$(dirname "$0")"
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release -DCMAKE_INSTALL_PREFIX="$HOME/.local"
cmake --build build --parallel 4
# Bloop s'appelait Ondine : l'ancienne version s'arrête, puis laisse la place. Bloop reprend ses données à son démarrage.
ancien="$HOME/.local/bin/ondine"
if [ -x "$ancien" ]; then
  "$ancien" quitter 2>/dev/null || true
  n=0; while pgrep -u "$(id -u)" -x ondine >/dev/null && [ $n -lt 10 ]; do sleep 1; n=$((n + 1)); done
  if pgrep -u "$(id -u)" -x ondine >/dev/null; then echo "Ondine tourne encore : quitte-la, puis relance ce script." >&2; exit 1; fi
fi
cmake --install build
rm -f "$ancien" "$HOME/.local/share/applications/ondine.desktop" "$HOME/.local/share/icons/hicolor/scalable/apps/ondine.svg"
grep -qs ondine-relais "$HOME/.claude/settings.json" || rm -f "$HOME/.local/bin/ondine-relais"
command -v kbuildsycoca6 >/dev/null && kbuildsycoca6 2>/dev/null || true
echo "Bloop est installée : cherche « Bloop » dans le lanceur, ou tape bloop."
