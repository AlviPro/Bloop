import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Layouts

// Choix d'une autre IA, puis son site. Une seule reste chargée à la fois, pour ménager la mémoire.
Item {
    id: page
    property var ia: null         // celle qui est chargée
    property bool grille: true    // la sélection est affichée
    readonly property Item site: chargeur.item?.site ?? null
    readonly property bool surSite: !grille && ia !== null
    signal versFenetre(url adresse)

    // Connexions déléguées, communes à la plupart des sites.
    readonly property var comptes: ["accounts.google.com", "appleid.apple.com", "login.live.com", "login.microsoftonline.com", "github.com"]
    readonly property var catalogue: [
        { cle: "chatgpt", nom: "ChatGPT", par: "OpenAI", note: "La plus utilisée, polyvalente", url: "https://chatgpt.com/", domaines: ["chatgpt.com", "openai.com"] },
        { cle: "gemini", nom: "Gemini", par: "Google", note: "Compte Google : navigateur conseillé", url: "https://gemini.google.com/", domaines: ["google.com"] },
        { cle: "mistral", nom: "Mistral", par: "Mistral AI", note: "L'IA française", url: "https://chat.mistral.ai/", domaines: ["mistral.ai"] },
        { cle: "perplexity", nom: "Perplexity", par: "Perplexity", note: "Recherche web avec sources", url: "https://www.perplexity.ai/", domaines: ["perplexity.ai"] },
        { cle: "copilot", nom: "Copilot", par: "Microsoft", note: "Avec un compte Microsoft", url: "https://copilot.microsoft.com/", domaines: ["copilot.com", "microsoft.com", "live.com", "microsoftonline.com", "bing.com"] },
        { cle: "grok", nom: "Grok", par: "xAI", note: "Relié à l'actualité de X", url: "https://grok.com/", domaines: ["grok.com", "x.ai", "x.com"] },
        { cle: "duck", nom: "Duck.ai", par: "DuckDuckGo", note: "Anonyme, sans compte", url: "https://duck.ai/", domaines: ["duck.ai", "duckduckgo.com"] },
        { cle: "lumo", nom: "Lumo", par: "Proton", note: "Axée sur la confidentialité", url: "https://lumo.proton.me/", domaines: ["proton.me"] },
        { cle: "qwen", nom: "Qwen", par: "Alibaba (Chine)", note: "Discussion et agents", url: "https://chat.qwen.ai/", domaines: ["qwen.ai"] },
        { cle: "kimi", nom: "Kimi", par: "Moonshot (Chine)", note: "Documents et agents", url: "https://www.kimi.com/", domaines: ["kimi.com", "moonshot.cn"] },
        { cle: "zai", nom: "Z.ai", par: "Z.ai (Chine)", note: "Modèles GLM", url: "https://chat.z.ai/", domaines: ["z.ai"] },
        { cle: "poe", nom: "Poe", par: "Quora", note: "Plusieurs IA réunies", url: "https://poe.com/", domaines: ["poe.com", "quora.com"] },
        { cle: "huggingchat", nom: "HuggingChat", par: "Hugging Face", note: "Modèles ouverts", url: "https://huggingface.co/chat/", domaines: ["huggingface.co"] },
        { cle: "metaai", nom: "Meta AI", par: "Meta", note: "Assistant grand public de Meta", url: "https://www.meta.ai/", domaines: ["meta.ai", "meta.com", "facebook.com", "instagram.com"] }
    ]

    function choisir(cle) {
        const c = catalogue.find(x => x.cle === cle)
        if (!c) return
        if (Ile.autresDehors) return versFenetre(c.url)
        grille = false
        if (ia?.cle !== c.cle) {
            chargeur.active = false
            ia = c
            lancement.restart()
        }
        viser()
    }
    function viser() { if (surSite && site) Qt.callLater(site.viser) }
    function liberer() { lancement.stop(); chargeur.active = false; ia = null; grille = true }

    // Laisse l'écran d'attente se dessiner avant de créer la vue web, qui bloque l'interface un instant.
    Timer { id: lancement; interval: 40; onTriggered: chargeur.active = true }
    // Le premier usage du moteur web fige l'île : on le prépare pendant que la grille est affichée, sans contacter aucun site.
    Loader { id: moteur }
    Timer {
        interval: 300 // après l'animation d'ouverture
        running: page.visible && !moteur.item && !Ile.autresDehors
        onTriggered: moteur.source = "Moteur.qml"
    }

    ColumnLayout {
        anchors.fill: parent
        spacing: 8
        visible: !page.surSite
        Text {
            Layout.fillWidth: true; Layout.leftMargin: 4
            text: "Quelle IA veux-tu ouvrir ?"; color: Theme.texte; font.pointSize: 14; font.weight: Font.DemiBold
        }
        Text {
            Layout.fillWidth: true; Layout.leftMargin: 4; wrapMode: Text.Wrap; color: Theme.texteDoux; font.pointSize: 9.5
            text: Ile.autresDehors ? "Elles s'ouvrent dans ton navigateur, avec sa connexion."
                                   : "Chacune garde sa propre connexion dans l'île."
        }
        GridView {
            id: cartes
            Layout.fillWidth: true; Layout.fillHeight: true
            clip: true
            cellWidth: Math.floor(width / 2); cellHeight: 78
            model: page.catalogue
            boundsBehavior: Flickable.StopAtBounds
            ScrollBar.vertical: ScrollBar { policy: ScrollBar.AsNeeded }
            delegate: AbstractButton {
                id: carte
                required property var modelData
                width: cartes.cellWidth - 8; height: cartes.cellHeight - 8
                Accessible.name: "Ouvrir " + modelData.nom
                HoverHandler { cursorShape: Qt.PointingHandCursor }
                onClicked: page.choisir(modelData.cle)
                background: Rectangle {
                    radius: 16
                    color: Theme.sombre ? Qt.alpha(Theme.texte, carte.hovered ? 0.14 : 0.08) : Qt.alpha(Theme.surface, carte.hovered ? 0.95 : 0.7)
                    border.width: carte.visualFocus || carte.hovered || page.ia?.cle === carte.modelData.cle ? 2 : 0
                    border.color: carte.visualFocus ? Theme.accent : "#3fb277"
                }
                contentItem: Item {
                    Rectangle {
                        id: pastille
                        x: 6; anchors.verticalCenter: parent.verticalCenter
                        width: 38; height: 38; radius: 19
                        color: Qt.alpha("#3fb277", Theme.sombre ? 0.3 : 0.2)
                        Text { anchors.centerIn: parent; text: carte.modelData.nom[0]; color: Theme.texte; font.pointSize: 14; font.weight: Font.DemiBold }
                    }
                    Column {
                        anchors { left: pastille.right; leftMargin: 11; right: parent.right; rightMargin: 4; verticalCenter: parent.verticalCenter }
                        spacing: 1
                        Text { width: parent.width; text: carte.modelData.nom; color: Theme.texte; font.weight: Font.DemiBold; elide: Text.ElideRight }
                        Text { width: parent.width; text: carte.modelData.par; color: Theme.texteDoux; font.pointSize: 8.5; elide: Text.ElideRight }
                        Text { width: parent.width; text: carte.modelData.note; color: Theme.texteDoux; font.pointSize: 8.5; elide: Text.ElideRight }
                    }
                }
            }
        }
    }

    RowLayout {
        id: tete
        width: parent.width; height: 30
        visible: page.surSite
        Bouton { text: "‹  Choisir une autre IA"; implicitHeight: 28; font.pointSize: 9.5; encre: Theme.texteDoux; onClicked: page.grille = true }
        Item { Layout.fillWidth: true }
        Text { Layout.rightMargin: 8; text: page.ia?.nom ?? ""; color: Theme.texte; font.weight: Font.DemiBold }
    }
    Loader {
        id: chargeur
        anchors { fill: parent; topMargin: tete.height + 8 }
        active: false
        visible: page.surSite
        sourceComponent: PageWeb {
            cle: "ia-" + page.ia.cle; nom: page.ia.nom; couleur: "verte"
            adresse: Ile.adresseAutre(page.ia.url)
            domaines: [...page.ia.domaines, ...page.comptes]
        }
        onLoaded: page.viser()
    }
    Attente {
        anchors.fill: chargeur
        visible: page.surSite && !(page.site?.pret ?? false)
        nom: page.ia?.nom ?? ""
        progres: page.site?.progres ?? 0
    }
}
