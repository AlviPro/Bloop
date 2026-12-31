// Bloop — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Bloop
import QtQuick
import QtQuick.Controls.Basic

TextField {
    color: Theme.texte
    placeholderTextColor: Theme.texteDoux
    selectionColor: Theme.selection; selectedTextColor: "white"
    selectByMouse: true
    background: Rectangle { radius: 12; color: Theme.surface; border.width: 1; border.color: parent.activeFocus ? Theme.accent : Qt.alpha(Theme.texteDoux, 0.4) }
    Accessible.name: placeholderText
}
