# Bloop

[English](README.en.md)

Tes IA dans une petite île en haut de l'écran, sur **Windows, Mac et Linux**.

Créé par [AlviPro](https://github.com/AlviPro).

## Télécharger

Bloop s'appelait **Ondine** : jusqu'à la version 2.4.1, les fichiers et l'application installée portent encore l'ancien nom.

**Version 2.6.0** : clique sur ton système, le téléchargement démarre tout de suite.

| Ton ordinateur | Télécharger | Ensuite |
|---|---|---|
| **Windows** 10 ou 11 (64 bits) | [**Bloop pour Windows**](https://github.com/AlviPro/Bloop/releases/download/v2.6.0/Bloop-2.6.0-Windows-Installeur.exe) | Lance-le. Si « Windows a protégé votre ordinateur » s'affiche : *Informations complémentaires › Exécuter quand même*. |
| **Mac** Apple Silicon (M1 et après) | [**Bloop pour Mac M1 et après**](https://github.com/AlviPro/Bloop/releases/download/v2.6.0/Bloop-2.6.0-Mac-arm64.dmg) | Glisse Bloop dans *Applications*. Au premier lancement, autorise-la dans *Réglages Système › Confidentialité et sécurité › Ouvrir quand même*. |
| **Mac** Intel | [**Bloop pour Mac Intel**](https://github.com/AlviPro/Bloop/releases/download/v2.6.0/Bloop-2.6.0-Mac-x64.dmg) | Idem. |
| **Linux** Ubuntu, Debian, KDE neon, Mint | [**Bloop en .deb**](https://github.com/AlviPro/Bloop/releases/download/v2.6.0/Bloop-2.6.0-Linux-amd64.deb) | `sudo apt install ./Bloop-*-Linux-amd64.deb` |
| **Linux**, les autres | [**Bloop en AppImage**](https://github.com/AlviPro/Bloop/releases/download/v2.6.0/Bloop-2.6.0-Linux-x86_64.AppImage) | Rends-le exécutable, puis lance-le. |

Chaque fichier pèse environ 100 à 125 Mo. **« Cette application ne peut pas s'exécuter sur votre PC » ?** Le fichier est sans doute incomplet :
supprime-le et reprends-le avec le lien ci-dessus. Le bouton *Code › Download ZIP* donne le code source, pas l'application.

Les avertissements de Windows et de macOS viennent de l'absence de certificat payant : l'application n'est pas signée.
Les anciennes versions sont dans les [Releases](https://github.com/AlviPro/Bloop/releases).

<img src="ressources/apercu.png" width="420" alt="Premier démarrage : choix des IA que l'on utilise">

Au premier démarrage, Bloop demande **quelles IA tu utilises** et n'affiche que celles-là.
Chacune a son onglet et sa goutte de couleur : bleue pour Muse, orange pour Claude, grise pour ChatGPT…

ChatGPT, Claude, Copilot, Duck.ai, Gemini, Grok, HuggingChat, Kimi, Lumo, Meta AI, Mistral, Muse, Perplexity, Poe, Qwen, Z.ai.

## Utiliser

- **Ouvrir** : passe la souris sur la languette en haut de l'écran, puis clique. L'icône de la barre système fonctionne aussi.
- **Déplacer** : survole la barre, puis fais glisser la pastille où tu veux, même sur un autre écran. Bloop retient sa place ; ⚙ › *Remettre en haut* la ramène.
  Contre le bord gauche ou droit de l'écran, la barre et la pastille passent toutes seules à la verticale.
- **Fermer** : Échap, ou un clic ailleurs. Dans un site, Échap lui est d'abord destiné : appuie deux fois. La punaise garde l'île ouverte.
- **Raccourcis** : `Ctrl + Alt + B` ouvre ou ferme Bloop, `Ctrl + Alt + J` pose une question sur le texte copié (sous Linux, sur le texte sélectionné). ⚙ permet de les changer.
  Linux sous Wayland peut les bloquer : crée alors un raccourci du système vers la commande `ondine-bureau --basculer`.
- **Poser une question à plusieurs IA** : ✎, écris-la, coche jusqu'à trois IA. Bloop l'écrit dans chaque site, puis l'envoie si tu le veux.
  Il faut être connecté à ces IA. Si un site change et que Bloop n'y trouve plus le champ, la question est copiée : colle-la.
- **Taille** : ⚙ › *Taille de l'île* ; le texte des sites grossit avec `Ctrl` et `+`.
- **Fichiers** : tire-en un sur la barre, l'île s'ouvre et tu le déposes dans le site.
- **Un autre site** : en bas de *Autres IA*, donne son nom et son adresse `https://`. **Un deuxième compte** : clic droit sur une goutte › *Autre compte*.
- **Langue** : français ou anglais, selon ton ordinateur ou au choix dans ⚙.
- **Ajouter une IA** : onglet *Autres IA*, touche une goutte, puis *Valider*. Un nouvel onglet apparaît, à sa couleur.
- **Clic droit sur une goutte** : *Reclasser*, *Se déconnecter* (pour changer de compte) ou *Supprimer* l'onglet.
- **Reclasser les onglets** : garde le clic gauche appuyé sur une goutte, puis fais-la glisser.
- **Supprimer** garde la connexion ; **se déconnecter** l'efface de cet ordinateur, pour cette IA seulement.
- **Se connecter** : chaque IA garde sa propre connexion. Pour un lien ou un code reçu par e-mail, copie-le puis *Coller le lien ou le code*.
- **Google refuse la connexion ?** C'est fréquent dans une application. *Passer par le navigateur* utilise ta connexion habituelle.

## Mises à jour

À partir de la version 2.6.0, Bloop cherche les nouvelles versions tout seul, peu après son démarrage puis toutes les six heures.

- **Windows** et **AppImage** : téléchargée en arrière-plan, la nouvelle version s'installe à la fermeture de Bloop, ou tout de suite avec ⚙ › *Installer*.
- **.deb** : téléchargée en arrière-plan, elle s'installe avec ⚙ › *Installer* ; le mot de passe de l'ordinateur est demandé.
- **Mac** : Bloop te prévient et ouvre la page de téléchargement. macOS refuse qu'une application non signée se remplace elle-même.

⚙ › *Mises à jour automatiques* coupe cette recherche. Avant la 2.6.0, il faut installer la nouvelle version à la main, une dernière fois.

## Vie privée

Bloop affiche les vrais sites des IA : ce que tu y écris part chez elles, selon leurs règles. Elle ne lit pas tes mots de passe
et ne contacte aucun site avant ton choix. En dehors des sites que tu ouvres, elle n'interroge que GitHub,
pour ses mises à jour : comme pour toute visite, GitHub voit ton adresse IP. Tu peux couper cette recherche dans ⚙. Réglages et connexions restent sur ton ordinateur :
`%APPDATA%\Bloop` (Windows), `~/Library/Application Support/Bloop` (Mac), `~/.config/Bloop` (Linux),
ou le dossier `Ondine` au même endroit si tu utilisais déjà l'application sous ce nom.
Micro, caméra, position et notifications demandent ton accord, que ⚙ permet de retirer. Pour corriger l'orthographe sous Windows et Linux,
le moteur Chromium télécharge ses dictionnaires auprès de Google ; ton texte n'est pas envoyé.

## Développer

Il faut [Node.js](https://nodejs.org) 22.12 ou plus récent.

    npm install
    npm start
    npm test
    npm run installeurs

- `src/principal.js` : fenêtre, sites, autorisations, réglages
- `version-kde/qml/Catalogue.js` : liste des IA et palette, communes aux deux versions ; ajoute une ligne pour en proposer une autre
- `version-kde/qml/Saisie.js` : écrit une question dans un site ; `version-kde/donnees/anglais.js` : traduction. Communs eux aussi
- `src/maj.js` : mises à jour, à partir des *Releases*
- `src/interface/` : ce qui est dessiné dans l'île
- `essais/` : essais de bout en bout, avec un profil jetable ; `node essais/textes.js` liste les textes sans traduction
- `version-kde/` : la version d'origine, native (C++/QML), réservée à KDE Plasma 6 sous Wayland

Chaque système fabrique son propre installeur. `.github/workflows/installeurs.yml` le fait pour les trois :
à la main depuis l'onglet *Actions*, ou en poussant une étiquette `v2.4.1`, ce qui publie aussi la version
dans les *Releases* et met à jour les liens de téléchargement de cette page.
La version KDE est signée à part, avec une clé gardée hors de GitHub : `outils/signer-kde.sh v2.7.0`.
Pense à mettre l'adresse de ton dépôt dans `homepage` (`package.json`).

## Origine

Idée inspirée de [Coucou](https://github.com/Louis-CFM/coucou) de Louis Raillé. Le code est écrit à neuf ; le nom, le personnage,
l'icône et les sons de Coucou ne sont pas utilisés. Bloop n'est affiliée à aucune des IA citées ; leurs noms appartiennent à leurs propriétaires.

© 2026 [AlviPro](https://github.com/AlviPro) — licence [MIT](LICENSE).
