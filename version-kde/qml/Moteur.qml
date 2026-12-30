// Ondine — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Ondine
import QtQuick
import QtWebEngine

// Démarre le moteur web à l'avance : un profil temporaire suffit, sans page ni connexion à un site.
Item {
    WebEngineProfilePrototype { id: profil }
    Component.onCompleted: profil.instance()
    property Component page: Qt.createComponent("SiteWeb.qml", Component.Asynchronous)
}
