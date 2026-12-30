#!/bin/sh
# Ondine — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Ondine
# Retire Ondine. Désactive d'abord le suivi de Claude Code dans Réglages, sinon les hooks
# pointeront vers un relais absent. La session muse.ai reste dans ~/.local/share/ondine.
if grep -qs ondine-relais "$HOME/.claude/settings.json"; then
  echo "Désactive d'abord « Suivre Claude Code » dans les réglages d'Ondine." >&2
  exit 1
fi
"$HOME/.local/bin/ondine" quitter 2>/dev/null
rm -f "$HOME/.local/bin/ondine" "$HOME/.local/bin/ondine-relais" \
      "$HOME/.local/share/applications/ondine.desktop" "$HOME/.config/autostart/ondine.desktop" \
      "$HOME/.local/share/icons/hicolor/scalable/apps/ondine.svg"
echo "Ondine est désinstallée."
