// Bloop — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Bloop
import QtQuick
import QtQuick.Layouts

// Le site claude.ai et, si le suivi est activé, les sessions Claude Code des terminaux.
Item {
    id: page
    property bool sessions: false
    readonly property bool suivi: Integrations.claude || Agents.nombre > 0
    readonly property bool terminaux: sessions && suivi
    default property alias contenu: site.data
    signal versReglages()

    RowLayout {
        id: tete
        width: parent.width
        visible: page.suivi
        height: visible ? 30 : 0
        spacing: 4
        Repeater {
            model: [{ s: false, nom: "claude.ai" }, { s: true, nom: qsTr("Terminaux") }]
            Bouton {
                required property var modelData
                implicitHeight: 28; font.pointSize: 9.5
                text: modelData.nom + (modelData.s && Agents.nombre ? "  " + Agents.nombre : "")
                teinte: page.terminaux !== modelData.s ? "transparent" : Theme.sombre ? Qt.alpha(Theme.relief, 0.65) : Qt.alpha(Theme.surface, 0.78)
                encre: page.terminaux === modelData.s ? Theme.texte : Theme.texteDoux
                onClicked: page.sessions = modelData.s
            }
        }
        Item { Layout.fillWidth: true }
    }
    Item {
        id: site
        anchors { fill: parent; topMargin: tete.height + (page.suivi ? 8 : 0) }
        visible: !page.terminaux
    }
    PageAgents {
        anchors.fill: site
        visible: page.terminaux
        onVersReglages: page.versReglages()
    }
}
