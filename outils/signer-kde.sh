#!/bin/sh
# Bloop — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Bloop
# Signe la version KDE d'une publication et l'ajoute à sa page Releases. À lancer sur l'ordinateur d'AlviPro, une fois la publication en ligne :
#   outils/signer-kde.sh v2.7.0            (ou « --essai » en plus : fabrique et vérifie sans rien envoyer)
# La clé privée n'est jamais sur GitHub : sans elle, les Bloop installées refusent la mise à jour.
set -eu
etiquette="$1"; cle="${BLOOP_CLE:-$HOME/.config/bloop-signature/cle-privee.pem}"
cd "$(dirname "$0")/.."
d=$(mktemp -d); trap 'rm -rf "$d"' EXIT
git archive --format=tar.gz --prefix=Bloop/ -o "$d/bloop-kde.tar.gz" "$etiquette" version-kde
openssl pkeyutl -sign -inkey "$cle" -rawin -in "$d/bloop-kde.tar.gz" -out "$d/bloop-kde.tar.gz.sig"
git show "$etiquette:version-kde/donnees/cle-publique.pem" > "$d/cle.pem"
openssl pkeyutl -verify -pubin -inkey "$d/cle.pem" -rawin -in "$d/bloop-kde.tar.gz" -sigfile "$d/bloop-kde.tar.gz.sig"
tar -tzf "$d/bloop-kde.tar.gz" | grep -q '^Bloop/version-kde/CMakeLists.txt$'
[ "${2:-}" = --essai ] && exit 0
gh release upload "$etiquette" "$d/bloop-kde.tar.gz" "$d/bloop-kde.tar.gz.sig" --clobber --repo AlviPro/Bloop
