import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Layouts

// Onglet reconnaissable à sa goutte.
AbstractButton {
    id: o
    property bool actif
    property string couleur: "bleue"
    property string humeur: "veille"
    implicitHeight: 42
    implicitWidth: ligne.implicitWidth + 28
    Accessible.role: Accessible.PageTab
    Accessible.name: text
    HoverHandler { cursorShape: Qt.PointingHandCursor }
    background: Rectangle {
        radius: height / 2
        color: o.actif ? (Theme.sombre ? Qt.alpha(Theme.relief, 0.9) : Qt.alpha(Theme.surface, 0.9))
                       : Qt.alpha(Theme.texte, o.hovered ? 0.08 : 0)
        border.width: o.visualFocus || o.actif ? 2 : 0
        border.color: o.visualFocus ? Theme.accent : ({ orange: "#f08a4b", verte: "#3fb277" })[o.couleur] ?? "#4f90ec"
    }
    contentItem: Item {
        RowLayout {
            id: ligne
            anchors.centerIn: parent
            spacing: 7
            Goutte { Layout.preferredWidth: 30; Layout.preferredHeight: 30; couleur: o.couleur; humeur: o.humeur; anime: o.actif || o.humeur !== "veille" }
            Text { text: o.text; color: o.actif ? Theme.texte : Theme.texteDoux; font.pointSize: 11; font.weight: o.actif ? Font.DemiBold : Font.Medium }
        }
    }
}
