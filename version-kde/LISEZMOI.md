# Bloop

Un petit compagnon en haut de l'écran, pour KDE Plasma 6 sous Wayland. Un onglet par IA, avec une goutte
à sa couleur : muse.ai et claude.ai au départ, puis celles que tu ajoutes. Il suit les couleurs du thème ArchEpure Tahoe, jour et nuit.

## Installer

    ./installer.sh

## Utiliser

- **Languette** sous la barre du haut : survole-la, puis clique pour ouvrir.
- **Déplacer** : survole la languette, puis fais glisser la pastille où tu veux. Bloop retient sa place ; un réglage (⚙) la ramène en haut. Contre le bord gauche ou droit, elle passe toute seule à la verticale.
- **Muse** et **Claude** : les sites muse.ai et claude.ai dans l'île. Connecte-toi une fois à chacun, la session est conservée. ⟳ recharge, ↗ ouvre ton navigateur, Échap ferme.
- **Autres IA** : touche une goutte, puis *Valider* ; l'IA reçoit son propre onglet et garde sa connexion. La liste et les couleurs sont dans `qml/Ias.js`.
- **Clic droit sur une goutte** : *Reclasser*, *Se déconnecter* (pour changer de compte) ou *Supprimer* l'onglet. Supprimer garde la connexion ; se déconnecter l'efface de cet ordinateur, pour cette IA seulement.
- **Reclasser** : garde le clic gauche appuyé sur une goutte, puis fais-la glisser.
- **Connexion dans l'île** : saisis ton e-mail, ouvre le message reçu dans ton navigateur, copie le lien ou le code, puis « Coller le lien ou le code ».
- **Connexion par le navigateur** : dans ⚙, « Ouvrir Claude (ou Muse) dans le navigateur » utilise une fenêtre de ton navigateur et sa connexion.
- **Claude › Terminaux** : tes sessions lancées dans un terminal. Active le suivi dans les réglages (⚙) ; seules les sessions ouvertes ensuite apparaissent.
- **Autorisations** : la carte s'ouvre seule. Sans clic sous 110 s, Claude Code repose la question dans son terminal.
- **Raccourcis clavier** : `Ctrl + Alt + B` ouvre ou ferme Bloop, `Ctrl + Alt + J` pose une question sur le texte sélectionné. Ils se changent dans Configuration du système › Raccourcis › Bloop.
- **Question à plusieurs IA** : ✎, écris-la, coche jusqu'à trois IA. Si un site n'a pas de champ prêt, la question est copiée.
- **Un autre site, un deuxième compte** : en bas de *Autres IA*, ou clic droit sur une goutte › *Autre compte*.
- **Punaise** : l'île reste ouverte. **⚙** : taille de l'île, taille du texte, langue.
- **Mémoire** : un site inutilisé depuis une heure est fermé, sauf s'il contient un texte commencé ; il se rouvre avec sa connexion.

## Vie privée

Les onglets affichent les vrais sites https://muse.ai (Meta) et https://claude.ai (Anthropic) : ce que tu y
écris part chez eux, comme dans un navigateur. Il en va de même pour chaque IA ajoutée, avec ses propres règles. Bloop ne lit ni n'enregistre ton mot de passe ; les cookies de session sont gardés dans
`~/.local/share/bloop`. Micro, caméra et notifications demandent ton accord. Les liens vers d'autres sites
s'ouvrent dans ton navigateur.
Bloop interroge aussi GitHub, au démarrage puis toutes les six heures, pour ses mises à jour : la nouvelle version est
téléchargée, sa signature vérifiée, compilée en arrière-plan, essayée, puis installée pour le prochain démarrage. Il faut donc garder les paquets
de compilation. L'ancienne reste dans `~/.local/share/bloop/version-precedente`. ⚙ › *Mises à jour automatiques* coupe cette recherche.

Les hooks Claude Code ne sont ajoutés que sur clic, avec une copie dans `~/Sauvegardes/Bloop`.

## Développer

    cmake --build build && python3 tests/essai.py build /tmp/essais relais

Cas : `relais`, `config`, `web`, `navigateur`, `autres`, `options`, `panne`, `deplacer`, `maj`, `question`, `ajouts`, `divers`, `site` (en ligne), `captures-jour`, `captures-nuit`.
Hors écran, la page web apparaît blanche dans les captures : c'est une limite du mode de test.

## Origine

Idée inspirée de [Coucou](https://github.com/Louis-CFM/coucou) de Louis Raillé. Le code de Bloop est écrit
à neuf ; le nom, le personnage, l'icône et les sons de Coucou ne sont pas utilisés.

© 2026 [AlviPro](https://github.com/AlviPro) — licence MIT.
