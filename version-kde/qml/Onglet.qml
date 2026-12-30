// Ondine — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Ondine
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
    property bool remue: false    // la goutte se dandine : on peut déplacer l'onglet
    property bool tenu: false     // en train d'être déplacé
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
        Rectangle { anchors.fill: parent; z: -1; radius: height / 2; visible: o.tenu; color: Theme.fond; border.width: 2; border.color: Ias.foncee(o.couleur) }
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
            Goutte {
                id: petite
                Layout.preferredWidth: 30; Layout.preferredHeight: 30; couleur: o.couleur; humeur: o.humeur; anime: o.actif || o.humeur !== "veille"
                scale: o.tenu ? 1.15 : 1
                SequentialAnimation {
                    running: o.remue && !o.tenu && o.visible
                    loops: Animation.Infinite
                    onRunningChanged: if (!running) petite.rotation = 0
                    NumberAnimation { target: petite; property: "rotation"; to: 7; duration: 160 }
                    NumberAnimation { target: petite; property: "rotation"; to: -7; duration: 320 }
                    NumberAnimation { target: petite; property: "rotation"; to: 0; duration: 160 }
                }
            }
            Text { visible: text.length > 0; text: o.serre ? o.court : o.text; color: o.actif ? Theme.texte : Theme.texteDoux; font.pointSize: 11; font.weight: o.actif ? Font.DemiBold : Font.Medium }
        }
    }
}
