import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Layouts
import "Ias.js" as Ias

// Onglet reconnaissable à sa goutte.
AbstractButton {
    id: o
    property bool actif
    property string couleur: "bleue"
    property string humeur: "veille"
    property bool serre: false    // manque de place : le nom est remplacé par « court »
    property string court: ""
    readonly property real largeurPleine: 30 + 7 + mesure.implicitWidth + 20
    readonly property real largeurCourte: 30 + (court ? 20 : 0) + 14
    implicitHeight: 42
    implicitWidth: serre ? largeurCourte : largeurPleine
    Accessible.role: Accessible.PageTab
    Accessible.name: text
    HoverHandler { cursorShape: Qt.PointingHandCursor }
    background: Rectangle {
        radius: height / 2
        color: o.actif ? (Theme.sombre ? Qt.alpha(Theme.relief, 0.9) : Qt.alpha(Theme.surface, 0.9))
                       : Qt.alpha(Theme.texte, o.hovered ? 0.08 : 0)
        border.width: o.visualFocus || o.actif ? 2 : 0
        border.color: o.visualFocus ? Theme.accent : Ias.foncee(o.couleur)
    }
    ToolTip.visible: hovered && serre
    ToolTip.delay: 600
    ToolTip.text: text
    Text { id: mesure; visible: false; text: o.text; font.pointSize: 11; font.weight: o.actif ? Font.DemiBold : Font.Medium }
    contentItem: Item {
        RowLayout {
            id: ligne
            anchors.centerIn: parent
            spacing: o.serre ? 3 : 7
            Goutte { Layout.preferredWidth: 30; Layout.preferredHeight: 30; couleur: o.couleur; humeur: o.humeur; anime: o.actif || o.humeur !== "veille" }
            Text { visible: text.length > 0; text: o.serre ? o.court : o.text; color: o.actif ? Theme.texte : Theme.texteDoux; font.pointSize: 11; font.weight: o.actif ? Font.DemiBold : Font.Medium }
        }
    }
}
