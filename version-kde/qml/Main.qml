import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Effects
import QtQuick.Layouts
import org.kde.layershell 1.0 as LayerShell

Window {
    id: f
    // La surface couvre l'écran (hors barres) et l'île se déplace dedans ; KWin impose la vraie taille.
    width: 1280
    height: 900
    color: "transparent"
    flags: Qt.FramelessWindowHint
    title: "Ondine"

    LayerShell.Window.scope: "ondine"
    LayerShell.Window.screen: Ile.ecran
    LayerShell.Window.layer: LayerShell.Window.LayerTop
    LayerShell.Window.anchors: LayerShell.Window.AnchorTop | LayerShell.Window.AnchorBottom | LayerShell.Window.AnchorLeft | LayerShell.Window.AnchorRight
    LayerShell.Window.exclusionZone: 0
    LayerShell.Window.keyboardInteractivity: ouvert ? LayerShell.Window.KeyboardInteractivityOnDemand : LayerShell.Window.KeyboardInteractivityNone
    Component.onCompleted: Ile.afficher(f)
    onVisibleChanged: if (visible) Qt.callLater(tracer)

    property bool ouvert: false
    property point place: Ile.place
    property bool glisse: false // l'île est en train d'être déplacée
    readonly property real hautPanneau: Math.min(800, height - 40)
    readonly property bool dialogue: (pageMuse.item?.site?.dialogue || webClaude.item?.site?.dialogue || pageAutres.site?.dialogue) ?? false
    readonly property bool dehors: onglet === "claude" ? Ile.claudeDehors : onglet === "muse" && Ile.museDehors
    readonly property Loader web: onglet === "claude" ? webClaude : pageMuse
    readonly property Item site: onglet === "autres" ? (pageAutres.surSite ? pageAutres.site : null) : dehors || onglet === "reglages" ? null : web.item?.site ?? null
    readonly property url adresse: onglet === "claude" ? Ile.adresseClaude : onglet === "autres" ? pageAutres.ia?.url ?? "" : Ile.adresseMuse
    property string onglet: "muse"
    property string annonce: ""
    property string annonceDe: "claude"
    // Couleur de la goutte : celle de l'IA dont il est question.
    readonly property string couleur: ({ claude: "orange", autres: "verte" })[aDemande ? "claude" : annonce ? annonceDe : occupe ? "claude" : onglet] ?? "bleue"
    readonly property var demande: Agents.demande
    readonly property bool aDemande: !!demande.id
    readonly property bool occupe: Agents.actifs > 0
    // languette | pastille | carte | panneau
    readonly property string forme: ouvert ? "panneau" : aDemande ? "carte"
        : (glisse || occupe || annonce || survol.hovered || depot.containsDrag) ? "pastille" : "languette"
    readonly property string humeur: aDemande ? "alerte" : annonce ? "content" : occupe ? "pense" : "veille"

    function ouvrir(page) {
        if (page === "agents") { onglet = "claude"; pageClaude.sessions = true }
        else if (page) { onglet = page; if (page === "claude") pageClaude.sessions = false }
        ouvert = true
        annonce = ""
        if (onglet === "autres") pageAutres.viser()
        else if (onglet !== "reglages" && !dehors) {
            web.active = true // chargé à la première ouverture seulement
            if (web.item?.site) Qt.callLater(web.item.site.viser)
        }
        f.requestActivate()
    }
    // Un onglet réglé sur le navigateur ouvre directement sa fenêtre.
    function choisir(nom) {
        onglet = nom
        if (dehors) lancer(nom)
    }
    function lancer(nom) {
        Ile.ouvrirFenetre(nom === "claude" ? Ile.adresseClaude : Ile.adresseMuse)
        fermer()
    }
    function passerDehors(nom) {
        Ile.setDehors(nom, true)
        lancer(nom)
    }
    function revenirDedans(nom) {
        Ile.setDehors(nom, false)
        ouvrir(nom)
    }
    function fermer() { ouvert = false }
    // Tout près d'un bord ou du milieu, l'île s'y colle.
    function lacher() {
        if (!glisse) return
        const coller = (n, libre, reperes) => reperes.find(r => Math.abs(n - r) * libre < 16) ?? n
        Ile.place = Qt.point(coller(place.x, width - ile.width, [0, 0.5, 1]), coller(place.y, height - ile.height, [0, 1]))
        glisse = false
    }
    Connections { target: Ile; function onPlaceChange() { f.place = Ile.place } }
    function annoncer(t, de) { if (!ouvert) { annonceDe = de; annonce = t; finAnnonce.restart() } }
    function tracer() { Ile.zone(f, ile.x, ile.y, ile.width, ile.height, ile.radius) }
    // Un clic ailleurs referme le panneau, sauf pendant le choix d'un fichier.
    onActiveChanged: if (!active && ouvert && !f.dialogue) replis.restart(); else replis.stop()
    onOngletChanged: if (ouvert) ouvrir("")
    Timer { id: replis; interval: 150; onTriggered: if (!f.active && !f.dialogue) f.fermer() }
    Timer { id: finAnnonce; interval: 6000; onTriggered: f.annonce = "" }
    Shortcut { sequence: "Escape"; onActivated: f.fermer() }

    Connections {
        target: Ile
        function onDemandeOuverture(page) { f.ouvrir(page) }
        function onDemandeFermeture() { f.fermer() }
        function onDemandeBascule() { f.ouvert ? f.fermer() : f.ouvrir("") }
    }
    Connections { target: Agents; function onSessionFinie(agent, projet) { f.annoncer(agent + " a terminé · " + projet, "claude") } }

    // Ombre évidée sous l'île, pour ne pas griser le verre translucide.
    Item {
        id: ombre
        readonly property int bord: 34
        x: ile.x - bord; y: ile.y - bord; width: ile.width + 2 * bord; height: ile.height + 2 * bord
        visible: f.forme !== "languette"
        layer.enabled: visible
        layer.effect: MultiEffect { maskEnabled: true; maskInverted: true; maskSource: trou; maskThresholdMin: 0.5; maskSpreadAtMin: 1 }
        RectangularShadow {
            x: ombre.bord; y: ombre.bord; width: ile.width; height: ile.height
            radius: ile.radius; blur: 22; spread: 0; offset.y: 5
            color: Qt.rgba(0.08, 0.12, 0.25, Theme.sombre ? 0.5 : 0.26)
        }
    }
    Item {
        id: trou
        anchors.fill: ombre
        layer.enabled: true
        visible: false
        Rectangle { x: ombre.bord; y: ombre.bord; width: ile.width; height: ile.height; radius: ile.radius }
    }

    Rectangle {
        id: ile
        objectName: "ile"
        // Mêmes proportions pour toutes les formes : rien ne sort de l'écran, et la pastille recouvre toujours la languette.
        property real marge: f.forme === "languette" ? 0 : 6
        x: marge + Math.max(0, f.width - 2 * marge - width) * f.place.x
        y: marge + Math.max(0, f.height - 2 * marge - height) * f.place.y
        width: ({ languette: 92, pastille: 300, carte: 460, panneau: 620 })[f.forme]
        height: f.forme === "languette" ? 7 : f.forme === "pastille" ? 46
              : f.forme === "carte" ? carte.implicitHeight + 36 : f.hautPanneau
        radius: f.forme === "languette" ? 3.5 : f.forme === "pastille" ? 23 : 26
        // Assez opaque pour rester lisible sur une fenêtre de teinte opposée ; KWin floute ce qui passe derrière.
        color: Qt.alpha(Theme.fond, f.forme === "languette" ? 0.85 : Theme.sombre ? 0.86 : 0.89)
        border.width: 1
        border.color: Qt.rgba(1, 1, 1, Theme.sombre ? 0.13 : 0.6)
        Behavior on width { NumberAnimation { duration: 260; easing.type: Easing.OutCubic } }
        Behavior on height { NumberAnimation { duration: 260; easing.type: Easing.OutCubic } }
        Behavior on radius { NumberAnimation { duration: 260 } }
        Behavior on marge { NumberAnimation { duration: 200 } }
        onWidthChanged: f.tracer()
        onHeightChanged: f.tracer()
        onXChanged: f.tracer()
        onYChanged: f.tracer()
        onRadiusChanged: f.tracer()

        Item {
            anchors { fill: parent; margins: f.forme === "languette" ? 0 : -6 } // jusqu'au bord de l'écran, où était la languette
            HoverHandler {
                id: survol
                onPointChanged: goutte.regard = Qt.point(
                    Math.max(-1, Math.min(1, (point.position.x - 36) / 160)), Math.max(-1, Math.min(1, (point.position.y - 30) / 160)))
                onHoveredChanged: if (!hovered) goutte.regard = Qt.point(0, 0)
            }
        }

        // Vagues, découpées aux coins de l'île
        Item {
            id: decor
            anchors { fill: parent; margins: 1 }
            layer.enabled: true
            layer.effect: MultiEffect { maskEnabled: true; maskSource: masque; maskThresholdMin: 0.5; maskSpreadAtMin: 1 }
            Vagues {
                anchors { left: parent.left; right: parent.right; bottom: parent.bottom }
                height: f.forme === "panneau" ? 130 : f.forme === "carte" ? 70 : parent.height
                sombre: Theme.sombre
                opacity: f.forme === "languette" ? 1 : f.forme === "pastille" ? 0.6 : 0.75
                anime: f.forme !== "languette"
            }
        }
        Item {
            id: masque
            anchors.fill: decor
            layer.enabled: true
            visible: false
            Rectangle { anchors.fill: parent; radius: Math.max(0, ile.radius - 1) }
        }

        // ---- pastille
        MouseArea {
            anchors.fill: parent
            enabled: !f.ouvert && !f.aDemande
            cursorShape: f.glisse ? Qt.ClosedHandCursor : Qt.PointingHandCursor
            // Un clic ouvre l'île ; au-delà de quelques pixels, le geste la déplace.
            property point prise
            property point depart
            property bool bouge: false
            onPressed: m => { bouge = false; prise = Qt.point(m.x, m.y); depart = mapToItem(f.contentItem, m.x, m.y) }
            onPositionChanged: m => {
                if (!pressed) return
                const p = mapToItem(f.contentItem, m.x, m.y)
                if (!bouge && Math.hypot(p.x - depart.x, p.y - depart.y) <= 5) return
                bouge = f.glisse = true
                const part = (n, libre) => Math.max(0, Math.min(1, (n - ile.marge) / Math.max(1, libre - 2 * ile.marge)))
                f.place = Qt.point(part(p.x - prise.x, f.width - ile.width), part(p.y - prise.y, f.height - ile.height))
            }
            onReleased: f.lacher()
            onCanceled: f.lacher()
            onClicked: if (!bouge) f.ouvrir(Agents.actifs > 0 ? "agents" : f.annonce ? f.annonceDe : "")
            Accessible.role: Accessible.Button
            Accessible.name: "Ouvrir Ondine"
        }
        RowLayout {
            anchors { fill: parent; leftMargin: 10; rightMargin: 18 }
            visible: opacity > 0
            opacity: f.forme === "pastille" ? 1 : 0
            Behavior on opacity { NumberAnimation { duration: 140 } }
            spacing: 10
            Goutte { id: goutte; Layout.preferredWidth: 32; Layout.preferredHeight: 32; humeur: f.humeur; couleur: f.couleur }
            Text {
                Layout.fillWidth: true
                textFormat: Text.PlainText; elide: Text.ElideRight
                color: Theme.texte; font.weight: Font.Medium
                text: depot.containsDrag ? "Ouverture…"
                    : f.annonce ? f.annonce
                    : Agents.actifs > 0 ? Agents.resume : ({ claude: "Demander à Claude", autres: "Demander à " + (pageAutres.ia?.nom ?? "une autre IA") })[f.onglet] ?? "Demander à Muse"
            }
        }

        // ---- carte d'autorisation
        Demande {
            id: carte
            x: 20; y: 18
            width: 420
            visible: f.forme === "carte"
            demande: f.demande
            onRepondu: (id, option) => Agents.repondre(id, option)
        }

        // ---- panneau
        ColumnLayout {
            x: 16; y: 12
            width: 588; height: f.hautPanneau - 28
            visible: f.forme === "panneau"
            opacity: ile.height > f.hautPanneau * 0.6 ? 1 : 0
            Behavior on opacity { NumberAnimation { duration: 130 } }
            spacing: 10
            RowLayout {
                Layout.fillWidth: true
                spacing: 4
                Onglet {
                    text: "Muse"; actif: f.onglet === "muse"
                    onClicked: f.choisir("muse")
                }
                Onglet {
                    text: "Claude"; couleur: "orange"; actif: f.onglet === "claude"
                    humeur: f.aDemande ? "alerte" : f.occupe ? "pense" : "veille"
                    onClicked: f.choisir("claude")
                }
                Onglet {
                    text: "Autres IA"; couleur: "verte"; actif: f.onglet === "autres"
                    onClicked: {
                        if (f.onglet === "autres") pageAutres.grille = true // un second clic revient au choix
                        f.choisir("autres")
                    }
                }
                Item { Layout.fillWidth: true }
                Bouton {
                    visible: !!f.site; text: "⟳"; font.pointSize: 12; leftPadding: 10; rightPadding: 10
                    encre: Theme.texteDoux; aide: "Recharger la page"
                    onClicked: f.site?.recharger()
                }
                Bouton {
                    visible: f.onglet !== "reglages" && (f.onglet !== "autres" || pageAutres.surSite); text: "↗"; font.pointSize: 12; leftPadding: 10; rightPadding: 10
                    encre: Theme.texteDoux; aide: "Ouvrir dans le navigateur"
                    onClicked: { Ile.ouvrirLien(f.adresse.toString()); f.fermer() }
                }
                Bouton {
                    text: "⚙"; font.pointSize: 12; leftPadding: 10; rightPadding: 10; aide: "Réglages"
                    encre: f.onglet === "reglages" ? Theme.accent : Theme.texteDoux
                    onClicked: f.onglet = "reglages"
                }
                Bouton { text: "✕"; leftPadding: 10; rightPadding: 10; encre: Theme.texteDoux; aide: "Fermer (Échap)"; onClicked: f.fermer() }
            }
            Rectangle {
                Layout.fillWidth: true
                visible: f.aDemande && f.onglet !== "reglages"
                implicitHeight: interne.implicitHeight + 24
                radius: 16
                color: Qt.alpha(Theme.fond, 0.92)
                border.width: 1; border.color: Qt.alpha(Theme.attention, 0.5)
                Demande {
                    id: interne
                    x: 12; y: 12; width: parent.width - 24
                    demande: f.demande
                    onRepondu: (id, option) => Agents.repondre(id, option)
                }
            }
            Item {
                Layout.fillWidth: true; Layout.fillHeight: true
                Loader {
                    id: pageMuse
                    anchors.fill: parent
                    active: false
                    visible: f.onglet === "muse"
                    sourceComponent: PageWeb {
                        cle: "muse"; nom: "Muse"; adresse: Ile.adresseMuse
                        domaines: ["muse.ai", "meta.ai", "meta.com", "facebook.com", "instagram.com"]
                    }
                    onLoaded: item.site?.viser()
                }
                PageClaude {
                    id: pageClaude
                    anchors.fill: parent
                    visible: f.onglet === "claude"
                    onVersReglages: f.onglet = "reglages"
                    Loader {
                        id: webClaude
                        anchors.fill: parent
                        active: false
                        sourceComponent: PageWeb {
                            cle: "claude"; nom: "Claude"; couleur: "orange"; adresse: Ile.adresseClaude
                            domaines: ["claude.ai", "claude.com", "anthropic.com", "accounts.google.com", "appleid.apple.com"]
                        }
                        onLoaded: item.site?.viser()
                    }
                }
                PageAutres {
                    id: pageAutres
                    anchors.fill: parent
                    visible: f.onglet === "autres"
                    onVersFenetre: adresse => { Ile.ouvrirFenetre(adresse); f.fermer() }
                }
                Connections {
                    target: pageAutres.site
                    function onAnnonce(t) { f.annoncer(t, "autres") }
                    function onVersNavigateur() { Ile.ouvrirFenetre(pageAutres.ia.url); f.fermer() }
                }
                Connections { target: Ile; function onEssaiAutre(cle) { f.ouvrir("autres"); pageAutres.choisir(cle) } }
                PageDehors {
                    anchors { left: parent.left; right: parent.right; verticalCenter: parent.verticalCenter; margins: 30 }
                    visible: f.dehors && !(f.onglet === "claude" && pageClaude.terminaux)
                    nom: f.onglet === "claude" ? "Claude" : "Muse"; couleur: f.onglet === "claude" ? "orange" : "bleue"
                    onOuvrir: f.lancer(f.onglet)
                    onRevenir: f.revenirDedans(f.onglet)
                }
                // Libère la mémoire du site qui passe dans le navigateur ; sa session dans l'île est conservée.
                Connections {
                    target: Ile
                    function onDehorsChange() {
                        if (Ile.museDehors) pageMuse.active = false
                        if (Ile.claudeDehors) webClaude.active = false
                        if (Ile.autresDehors) pageAutres.liberer()
                    }
                }
                Connections { target: pageMuse.item?.site ?? null; function onVersNavigateur() { Qt.callLater(f.passerDehors, "muse") } }
                Connections { target: webClaude.item?.site ?? null; function onVersNavigateur() { Qt.callLater(f.passerDehors, "claude") } }
                Connections { target: pageMuse.item?.site ?? null; function onAnnonce(t) { f.annoncer(t, "muse") } }
                Connections { target: webClaude.item?.site ?? null; function onAnnonce(t) { f.annoncer(t, "claude") } }
                PageReglages { anchors.fill: parent; visible: f.onglet === "reglages" }
            }
        }

        DropArea {
            id: depot
            anchors.fill: parent
            keys: ["text/uri-list"]
            // Une fois l'île ouverte, c'est la page web qui reçoit le fichier.
            enabled: !f.ouvert
            onEntered: if (!f.ouvert) f.ouvrir(f.onglet === "reglages" ? "muse" : "")
        }
    }
}
