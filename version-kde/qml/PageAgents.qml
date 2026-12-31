// Bloop — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Bloop
import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Layouts

Item {
    signal versReglages()
    ListView {
        anchors.fill: parent
        clip: true; spacing: 8
        model: Agents
        boundsBehavior: Flickable.StopAtBounds
        ScrollBar.vertical: ScrollBar { policy: ScrollBar.AsNeeded }
        delegate: Rectangle {
            id: s
            required property string agent
            required property string projet
            required property string dossier
            required property string etat
            required property string detail
            width: ListView.view.width
            height: col.implicitHeight + 22
            radius: 14
            color: Theme.sombre ? Qt.alpha(Theme.relief, 0.55) : Qt.alpha(Theme.surface, 0.65)
            readonly property color teinte: ({ travaille: Theme.accent, attend: Theme.attention, fini: Theme.positif })[etat] ?? Theme.texteDoux
            Goutte {
                x: 10; anchors.verticalCenter: parent.verticalCenter
                width: 38; height: 38; couleur: "orange"
                humeur: ({ travaille: "pense", attend: "alerte", fini: "content" })[s.etat] ?? "dort"
            }
            ColumnLayout {
                id: col
                anchors { left: parent.left; right: parent.right; leftMargin: 60; rightMargin: 14; verticalCenter: parent.verticalCenter }
                spacing: 3
                RowLayout {
                    Layout.fillWidth: true
                    Text { Layout.fillWidth: true; text: s.projet || s.dossier; textFormat: Text.PlainText; color: Theme.texte; font.weight: Font.DemiBold; elide: Text.ElideRight }
                    Text {
                        text: ({ travaille: qsTr("Travaille"), attend: qsTr("T'attend"), fini: qsTr("Terminé") })[s.etat] ?? qsTr("Au repos")
                        color: s.teinte; font.pointSize: 9; font.weight: Font.DemiBold
                    }
                }
                Text { Layout.fillWidth: true; text: s.agent; color: Theme.texteDoux; font.pointSize: 9 }
                Text { Layout.fillWidth: true; visible: s.detail; text: s.detail; textFormat: Text.PlainText; color: Theme.texteDoux; font.pointSize: 9; elide: Text.ElideRight }
            }
        }
    }
    ColumnLayout {
        anchors { left: parent.left; right: parent.right; margins: 20; verticalCenter: parent.verticalCenter }
        visible: Agents.nombre === 0
        spacing: 12
        Goutte { Layout.alignment: Qt.AlignHCenter; implicitWidth: 92; implicitHeight: 92; couleur: "orange"; humeur: "dort" }
        Text {
            Layout.fillWidth: true; horizontalAlignment: Text.AlignHCenter; wrapMode: Text.Wrap
            text: qsTr("Aucune session en cours"); color: Theme.texte; font.pointSize: 14; font.weight: Font.DemiBold
        }
        Text {
            Layout.fillWidth: true; horizontalAlignment: Text.AlignHCenter; wrapMode: Text.Wrap; color: Theme.texteDoux
            text: Integrations.claude
                ? qsTr("Lance Claude Code dans un terminal : la session apparaîtra ici.")
                : qsTr("Active le suivi pour voir ici tes sessions Claude Code et leur répondre sans changer de fenêtre.")
        }
        Bouton {
            Layout.alignment: Qt.AlignHCenter; plein: true
            visible: !Integrations.claude
            text: qsTr("Activer le suivi")
            onClicked: versReglages()
        }
    }
}
