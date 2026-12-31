// Bloop — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Bloop
import QtQuick
import "Ias.js" as Ias

// Affiché dès le clic, jusqu'à ce que le site ait de quoi remplir la page.
Rectangle {
    id: a
    property string nom
    property string couleur: "verte"
    property int progres: 0
    radius: 16
    color: Theme.surface
    Column {
        anchors.centerIn: parent
        spacing: 14
        Goutte { anchors.horizontalCenter: parent.horizontalCenter; width: 92; height: 92; couleur: a.couleur; humeur: "pense" }
        Text { anchors.horizontalCenter: parent.horizontalCenter; text: qsTr("%1 s'ouvre…").arg(a.nom); color: Theme.texte; font.pointSize: 14; font.weight: Font.DemiBold }
        Rectangle {
            anchors.horizontalCenter: parent.horizontalCenter
            width: 200; height: 5; radius: 2.5; color: Qt.alpha(Theme.texte, 0.12)
            Rectangle {
                width: parent.width * Math.max(5, a.progres) / 100; height: parent.height; radius: 2.5; color: Ias.foncee(a.couleur)
                Behavior on width { NumberAnimation { duration: 200 } }
            }
        }
    }
}
