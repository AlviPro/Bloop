// Bloop — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Bloop
import QtQuick
import QtQuick.Layouts

// Une ligne de réglage avec, à droite, ce qu'on y met : boutons, valeurs…
Rectangle {
    id: c
    property string titre
    property string detail: ""
    default property alias contenu: droite.data
    implicitHeight: Math.max(textes.implicitHeight, droite.implicitHeight) + 22
    radius: 14
    color: Theme.sombre ? Qt.alpha(Theme.relief, 0.55) : Qt.alpha(Theme.surface, 0.65)
    RowLayout {
        anchors { fill: parent; leftMargin: 14; rightMargin: 10 }
        spacing: 10
        ColumnLayout {
            id: textes
            Layout.fillWidth: true
            spacing: 2
            Text { Layout.fillWidth: true; text: c.titre; color: Theme.texte; font.weight: Font.DemiBold; wrapMode: Text.Wrap }
            Text { Layout.fillWidth: true; visible: c.detail; text: c.detail; textFormat: Text.PlainText; color: Theme.texteDoux; font.pointSize: 9; wrapMode: Text.Wrap }
        }
        RowLayout { id: droite; spacing: 2 }
    }
}
