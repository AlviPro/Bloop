// Bloop — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Bloop
import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Layouts
import "Ias.js" as Ias

// Une question pour une ou plusieurs IA.
ColumnLayout {
    id: p
    property var possibles: []
    readonly property int maximum: 3
    property var aQui: []
    readonly property var choisies: aQui.filter(c => possibles.includes(c))
    property bool direct: true
    property alias texte: zone.text
    readonly property bool prete: choisies.length > 0 && zone.text.trim() !== ""
    signal demander(string texte, var ias, bool envoyer)
    function viser() { zone.forceActiveFocus() }
    function envoyer() {
        if (!prete) return
        const t = zone.text.trim()
        zone.clear()
        demander(t, possibles.filter(c => choisies.includes(c)), direct)
    }
    spacing: 8
    onVisibleChanged: if (visible && !choisies.length) aQui = possibles.slice(0, 1)
    Text { Layout.leftMargin: 4; text: qsTr("Que veux-tu demander ?"); color: Theme.texte; font.pointSize: 14; font.weight: Font.DemiBold }
    Text { Layout.fillWidth: true; Layout.leftMargin: 4; wrapMode: Text.Wrap; text: qsTr("Choisis une à %1 IA : ta question est écrite dans chacune.").arg(p.maximum); color: Theme.texteDoux; font.pointSize: 9.5 }
    Rectangle {
        Layout.fillWidth: true; Layout.fillHeight: true; Layout.maximumHeight: 320; Layout.minimumHeight: 90
        radius: 16; color: Theme.surface; border.width: 1; border.color: zone.activeFocus ? Theme.accent : Qt.alpha(Theme.texteDoux, 0.4)
        ScrollView {
            anchors { fill: parent; margins: 6 }
            TextArea {
                id: zone
                objectName: "question"
                wrapMode: TextEdit.Wrap; textFormat: TextEdit.PlainText
                color: Theme.texte; placeholderTextColor: Theme.texteDoux; selectionColor: Theme.selection; selectedTextColor: "white"
                placeholderText: qsTr("Écris ta question…")
                background: null
                Keys.onPressed: e => { if ((e.key === Qt.Key_Return || e.key === Qt.Key_Enter) && (e.modifiers & Qt.ControlModifier)) { e.accepted = true; p.envoyer() } }
            }
        }
    }
    Flow {
        Layout.fillWidth: true; spacing: 6
        Repeater {
            model: p.possibles
            AbstractButton {
                id: puce
                required property string modelData
                readonly property bool prise: p.choisies.includes(modelData)
                objectName: "qui-" + modelData
                enabled: prise || p.choisies.length < p.maximum
                opacity: enabled ? 1 : 0.45
                leftPadding: 8; rightPadding: 12; topPadding: 6; bottomPadding: 6
                Accessible.role: Accessible.CheckBox; Accessible.name: Ias.trouver(modelData)?.nom ?? ""; Accessible.checked: prise
                HoverHandler { cursorShape: Qt.PointingHandCursor }
                onClicked: p.aQui = prise ? p.choisies.filter(c => c !== modelData) : [...p.choisies, modelData]
                background: Rectangle {
                    radius: height / 2; color: Theme.sombre ? Qt.alpha(Theme.relief, 0.65) : Qt.alpha(Theme.surface, 0.7)
                    border.width: puce.prise || puce.visualFocus ? 2 : 0; border.color: puce.visualFocus ? Theme.accent : Ias.foncee(Ias.couleur(puce.modelData))
                }
                contentItem: Row {
                    spacing: 6
                    Goutte { width: 24; height: 24; couleur: Ias.couleur(puce.modelData); anime: puce.prise }
                    Text { anchors.verticalCenter: parent.verticalCenter; text: Ias.trouver(puce.modelData)?.nom ?? ""; textFormat: Text.PlainText; color: Theme.texte; font.weight: puce.prise ? Font.DemiBold : Font.Normal }
                }
            }
        }
    }
    Interrupteur {
        Layout.fillWidth: true
        titre: qsTr("Envoyer tout de suite"); detail: qsTr("Sinon, la question est seulement écrite : tu la relis avant de l'envoyer.")
        actif: p.direct; onClicked: p.direct = !p.direct
    }
    RowLayout {
        Layout.fillWidth: true
        Text { Layout.fillWidth: true; Layout.leftMargin: 4; text: qsTr("Ctrl + Entrée pour envoyer"); color: Theme.texteDoux; font.pointSize: 9 }
        Bouton { objectName: "envoyer"; text: qsTr("Envoyer"); plein: true; enabled: p.prete; onClicked: p.envoyer() }
    }
    Item { Layout.fillHeight: true; Layout.preferredHeight: 0 }
}
