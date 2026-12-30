// Ondine — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Ondine
import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Layouts

// L'état affiché suit toujours l'état réel : un échec ne laisse pas l'interrupteur dans le faux.
AbstractButton {
    id: r
    property string titre
    property string detail
    property bool actif
    implicitHeight: ligne.implicitHeight + 20
    Accessible.role: Accessible.CheckBox
    Accessible.name: titre
    Accessible.checked: actif
    HoverHandler { cursorShape: Qt.PointingHandCursor }
    background: Rectangle {
        radius: 14; color: Theme.sombre ? Qt.alpha(Theme.relief, 0.55) : Qt.alpha(Theme.surface, 0.65)
        border.width: r.visualFocus ? 2 : 0; border.color: Theme.accent
    }
    contentItem: Item {
        RowLayout {
            id: ligne
            anchors { left: parent.left; right: parent.right; verticalCenter: parent.verticalCenter; leftMargin: 14; rightMargin: 14 }
            spacing: 12
            ColumnLayout {
                Layout.fillWidth: true; spacing: 2
                Text { Layout.fillWidth: true; text: r.titre; color: Theme.texte; font.weight: Font.DemiBold; wrapMode: Text.Wrap }
                Text { Layout.fillWidth: true; visible: r.detail; text: r.detail; color: Theme.texteDoux; font.pointSize: 9; wrapMode: Text.Wrap }
            }
            Rectangle {
                implicitWidth: 42; implicitHeight: 24; radius: 12
                color: r.actif ? Theme.selection : Qt.alpha(Theme.texteDoux, 0.45)
                Behavior on color { ColorAnimation { duration: 150 } }
                Rectangle {
                    width: 18; height: 18; radius: 9; y: 3; color: "white"
                    x: r.actif ? 21 : 3
                    Behavior on x { NumberAnimation { duration: 160; easing.type: Easing.OutCubic } }
                }
            }
        }
    }
}
