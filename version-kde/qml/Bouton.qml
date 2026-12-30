// Ondine — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Ondine
import QtQuick
import QtQuick.Controls.Basic

Button {
    id: b
    property color teinte: "transparent"
    property color encre: Theme.texte
    property bool plein: false
    property string aide
    implicitHeight: 32
    leftPadding: 14; rightPadding: 14; topPadding: 0; bottomPadding: 0
    font.weight: plein ? Font.DemiBold : Font.Medium
    opacity: enabled ? 1 : 0.45
    HoverHandler { cursorShape: Qt.PointingHandCursor }
    Accessible.name: aide || text
    ToolTip.visible: hovered && aide.length > 0
    ToolTip.delay: 600
    ToolTip.text: aide
    contentItem: Text {
        text: b.text; font: b.font; color: b.plein ? Theme.surSelection : b.encre
        horizontalAlignment: Text.AlignHCenter; verticalAlignment: Text.AlignVCenter
        elide: Text.ElideRight
    }
    background: Rectangle {
        radius: height / 2
        color: b.plein ? Theme.selection : b.teinte
        border.width: b.visualFocus ? 2 : 0
        border.color: Theme.accent
        Rectangle {
            anchors.fill: parent; radius: parent.radius
            color: b.plein ? "white" : Theme.texte
            opacity: b.down ? 0.16 : b.hovered ? 0.08 : 0
        }
    }
}
