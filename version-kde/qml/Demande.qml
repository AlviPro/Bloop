// Bloop — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Bloop
import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Layouts

// Carte d'autorisation, pour les sessions Claude Code des terminaux.
ColumnLayout {
    id: c
    property var demande: ({})
    readonly property string cle: demande.id ?? ""
    signal repondu(string id, string option)
    spacing: 10

    // La carte surgit d'elle-même : on évite qu'un clic déjà parti ne tombe sur « Autoriser ».
    property bool arme: false
    onCleChanged: { arme = false; if (cle) armement.restart() }
    Timer { id: armement; interval: 700; onTriggered: c.arme = true }

    function traduire(o) {
        switch (o.genre) {
        case "allow_once": return qsTr("Autoriser")
        case "allow_always": return qsTr("Toujours autoriser")
        case "reject_once": return qsTr("Refuser")
        case "reject_always": return qsTr("Toujours refuser")
        }
        return o.nom
    }

    Text {
        Layout.fillWidth: true
        text: (c.demande.agent ?? "") + (c.demande.projet ? "  ·  " + c.demande.projet : "")
        textFormat: Text.PlainText
        color: Theme.attention; font.pointSize: 9; font.weight: Font.DemiBold; elide: Text.ElideRight
    }
    Text {
        Layout.fillWidth: true
        text: c.demande.titre ?? ""
        textFormat: Text.PlainText
        color: Theme.texte; font.pointSize: 12; font.weight: Font.DemiBold
        wrapMode: Text.Wrap; maximumLineCount: 3; elide: Text.ElideRight
    }
    Rectangle {
        Layout.fillWidth: true
        visible: (c.demande.detail ?? "").length > 0
        implicitHeight: Math.min(190, detail.implicitHeight + 20)
        radius: 12
        color: Qt.alpha(Theme.surface, 0.85)
        ScrollView {
            id: defile
            anchors { fill: parent; margins: 10 }
            contentWidth: availableWidth
            clip: true
            Text {
                id: detail
                width: defile.availableWidth
                text: c.demande.detail ?? ""
                textFormat: Text.PlainText
                font.family: Theme.mono; font.pointSize: 9.5
                color: Theme.texte; wrapMode: Text.WrapAnywhere
            }
        }
    }
    Flow {
        Layout.fillWidth: true
        spacing: 8
        layoutDirection: Qt.RightToLeft
        Repeater {
            model: [...(c.demande.options ?? [])].sort((a, b) => a.genre === "allow_once" ? -1 : b.genre === "allow_once" ? 1 : 0)
            Bouton {
                required property var modelData
                text: c.traduire(modelData)
                plein: modelData.genre === "allow_once"
                teinte: Qt.alpha(Theme.relief, 0.9)
                encre: modelData.genre.startsWith("reject") ? Theme.negatif : Theme.texte
                enabled: c.arme
                onClicked: c.repondu(c.cle, modelData.id)
            }
        }
        Bouton {
            text: qsTr("Voir dans le terminal")
            encre: Theme.texteDoux
            enabled: c.arme
            onClicked: c.repondu(c.cle, "terminal")
        }
    }
}
