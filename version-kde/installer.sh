#!/bin/sh
# Ondine — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Ondine
# Compile et installe Ondine dans ~/.local, sans droits d'administrateur.
# Paquets nécessaires (KDE neon / Ubuntu) : cmake g++ qt6-base-dev qt6-declarative-dev kf6-kwindowsystem-dev layer-shell-qt qml6-module-qtwebengine
set -e
cd "$(dirname "$0")"
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release -DCMAKE_INSTALL_PREFIX="$HOME/.local"
cmake --build build --parallel 4
cmake --install build
command -v kbuildsycoca6 >/dev/null && kbuildsycoca6 2>/dev/null || true
echo "Ondine est installée : cherche « Ondine » dans le lanceur, ou tape ondine."
