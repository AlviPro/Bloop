// Ondine — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Ondine
import QtQuick
import QtQuick.Layouts

// Affichée à la place du site quand il s'ouvre dans le navigateur.
ColumnLayout {
    id: d
    property string nom
    property string couleur
    signal ouvrir()
    signal revenir()
    spacing: 12
    Goutte { Layout.alignment: Qt.AlignHCenter; implicitWidth: 104; implicitHeight: 104; couleur: d.couleur }
    Text { Layout.fillWidth: true; horizontalAlignment: Text.AlignHCenter; text: d.nom + " s'ouvre dans ton navigateur"; color: Theme.texte; font.pointSize: 14; font.weight: Font.DemiBold; wrapMode: Text.Wrap }
    Text { Layout.fillWidth: true; horizontalAlignment: Text.AlignHCenter; text: "Il y utilise la connexion de ton navigateur."; color: Theme.texteDoux; wrapMode: Text.Wrap }
    Bouton { Layout.alignment: Qt.AlignHCenter; plein: true; text: "Ouvrir " + d.nom; onClicked: d.ouvrir() }
    Bouton { Layout.alignment: Qt.AlignHCenter; text: "Afficher dans l'île"; encre: Theme.texteDoux; onClicked: d.revenir() }
}
