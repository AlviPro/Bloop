#!/bin/sh
# Bloop — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Bloop
# Retire Bloop. Désactive d'abord le suivi de Claude Code dans Réglages, sinon les hooks
# pointeront vers un relais absent. La session muse.ai reste dans ~/.local/share/bloop.
if grep -qs bloop-relais "$HOME/.claude/settings.json"; then
  echo "Désactive d'abord « Suivre Claude Code » dans les réglages de Bloop." >&2
  exit 1
fi
"$HOME/.local/bin/bloop" quitter 2>/dev/null
rm -f "$HOME/.local/bin/bloop" "$HOME/.local/bin/bloop-relais" \
      "$HOME/.local/share/applications/bloop.desktop" "$HOME/.config/autostart/bloop.desktop" \
      "$HOME/.local/share/icons/hicolor/scalable/apps/bloop.svg"
echo "Bloop est désinstallée."
