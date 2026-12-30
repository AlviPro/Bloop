// Ondine — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Ondine
import QtQuick
import QtWebEngine

// Chaque site a son profil : les connexions, conservées dans ~/.local/share/ondine, ne se mélangent pas.
Item {
    id: p
    property string cle
    property string nom
    property string couleur: "bleue"
    property url adresse
    property var domaines: []
    readonly property Item site: chargeur.item
    WebEngineProfilePrototype { id: profil; storageName: Ile.session(p.cle) }
    Loader { id: chargeur; anchors.fill: parent }
    // instance() est nul tant que le prototype n'est pas terminé, et une vue sans profil plante.
    Component.onCompleted: chargeur.setSource("SiteWeb.qml", {
        profil: profil.instance(), cle: cle, nom: nom, couleur: couleur, adresse: adresse, domaines: domaines })
}
