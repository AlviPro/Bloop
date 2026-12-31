// Bloop — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Bloop
import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Layouts
import "Ias.js" as Ias

// Choix d'une IA à ajouter : on touche une goutte, on valide, et elle reçoit son propre onglet.
Item {
    id: page
    property var mesIas: []
    property string visee: ""     // choisie, pas encore validée
    property var ajouts: []         // sites et comptes ajoutés
    readonly property var ia: Ias.trouver(visee)
    readonly property var restantes: (ajouts, Ias.toutes()).filter(i => !mesIas.includes(i.cle))
    signal ajouter(string cle)
    signal creer(string nom, string adresse)
    signal oublier(string cle)
    function creerSite() { if (Ias.nouveauSite(nomSite.text, urlSite.text)) { creer(nomSite.text, urlSite.text); nomSite.clear(); urlSite.clear() } }
    function valider() { const c = visee; visee = ""; if (c) ajouter(c) }
    onVisibleChanged: if (!visible) visee = ""

    // Le premier usage du moteur web fige l'île : on le prépare pendant que la galerie est affichée, sans contacter aucun site.
    Loader { id: moteur }
    Timer {
        interval: 300 // après l'animation d'ouverture
        running: page.visible && !moteur.item
        onTriggered: moteur.source = "Moteur.qml"
    }

    ColumnLayout {
        anchors.fill: parent
        spacing: 8
        Text {
            Layout.fillWidth: true; Layout.leftMargin: 4
            text: qsTr("Quelle IA veux-tu ajouter ?"); color: Theme.texte; font.pointSize: 14; font.weight: Font.DemiBold
        }
        Text {
            Layout.fillWidth: true; Layout.leftMargin: 4; wrapMode: Text.Wrap; color: Theme.texteDoux; font.pointSize: 9.5
            text: qsTr("Elle aura son propre onglet, avec une goutte à sa couleur.")
        }
        GridView {
            id: cartes
            Layout.fillWidth: true; Layout.fillHeight: true
            clip: true
            cellWidth: Math.floor(width / 4); cellHeight: 136
            model: page.restantes
            boundsBehavior: Flickable.StopAtBounds
            ScrollBar.vertical: ScrollBar { policy: ScrollBar.AsNeeded }
            delegate: AbstractButton {
                id: carte
                required property var modelData
                readonly property bool prise: page.visee === modelData.cle
                readonly property color teinte: Ias.foncee(modelData.couleur)
                width: cartes.cellWidth - 8; height: cartes.cellHeight - 8
                Accessible.role: Accessible.RadioButton
                Accessible.name: modelData.nom
                Accessible.checked: prise
                HoverHandler { cursorShape: Qt.PointingHandCursor }
                onClicked: page.visee = modelData.cle
                background: Rectangle {
                    radius: 18
                    color: Theme.sombre ? Qt.alpha(Theme.texte, 0.08) : Qt.alpha(Theme.surface, 0.7)
                    Rectangle {
                        anchors.fill: parent; radius: parent.radius
                        color: Qt.alpha(carte.teinte, carte.prise ? 0.26 : carte.hovered ? 0.18 : 0.1)
                        border.width: carte.visualFocus || carte.prise ? 2 : 0
                        border.color: carte.visualFocus ? Theme.accent : carte.teinte
                    }
                }
                contentItem: Item {
                    Column {
                        anchors.centerIn: parent
                        width: parent.width
                        spacing: 1
                        Goutte { anchors.horizontalCenter: parent.horizontalCenter; width: 58; height: 58; couleur: carte.modelData.couleur; anime: carte.hovered || carte.prise }
                        Text { width: parent.width; topPadding: 5; horizontalAlignment: Text.AlignHCenter; text: carte.modelData.nom; color: Theme.texte; font.weight: Font.DemiBold; elide: Text.ElideRight }
                        Text { width: parent.width; horizontalAlignment: Text.AlignHCenter; text: qsTr(carte.modelData.par); color: Theme.texteDoux; font.pointSize: 8.5; elide: Text.ElideRight }
                    }
                }
            }
        }
        RowLayout {
            Layout.fillWidth: true; Layout.leftMargin: 4; Layout.rightMargin: 4
            spacing: 8
            Text { text: qsTr("Un autre site"); color: Theme.texte; font.weight: Font.DemiBold }
            Champ { id: nomSite; Layout.preferredWidth: 130; maximumLength: 24; placeholderText: qsTr("Nom"); onAccepted: page.creerSite() }
            Champ { id: urlSite; Layout.fillWidth: true; placeholderText: "https://…"; Accessible.name: qsTr("Adresse du site"); onAccepted: page.creerSite() }
            Bouton { text: qsTr("Ajouter"); encre: Theme.accent; enabled: (page.ajouts, !!Ias.nouveauSite(nomSite.text, urlSite.text)); onClicked: page.creerSite() }
        }
        RowLayout {
            Layout.fillWidth: true; Layout.leftMargin: 4; Layout.rightMargin: 4; Layout.preferredHeight: 38
            spacing: 10
            Goutte { visible: !!page.ia; Layout.preferredWidth: 34; Layout.preferredHeight: 34; couleur: page.ia?.couleur ?? "verte" }
            ColumnLayout {
                Layout.fillWidth: true
                spacing: 0
                Text { visible: !!page.ia; text: page.ia?.nom ?? ""; color: Theme.texte; font.weight: Font.DemiBold }
                Text {
                    Layout.fillWidth: true; elide: Text.ElideRight; color: Theme.texteDoux; font.pointSize: 9
                    text: page.ia ? qsTr("%1 · onglet à goutte %2").arg(qsTr(page.ia.note)).arg(qsTr(page.ia.couleur)) : qsTr("Touche une goutte pour la choisir")
                }
            }
            Bouton { objectName: "oublier"; visible: page.ajouts.some(p => p.cle === page.visee); text: qsTr("Oublier ce site"); encre: Theme.negatif; onClicked: { const c = page.visee; page.visee = ""; page.oublier(c) } }
            Bouton { objectName: "valider"; text: qsTr("Valider"); plein: true; enabled: !!page.ia; onClicked: page.valider() }
        }
    }
}
