import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Effects
import QtQuick.Layouts
import org.kde.layershell 1.0 as LayerShell
import "Ias.js" as Ias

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
    readonly property bool dialogue: site?.dialogue ?? false
    // Une IA ajoutée depuis « Autres IA » a son onglet, comme Muse et Claude.
    readonly property var mesIas: Ile.ias.filter((c, i, l) => Ias.CATALOGUE.some(x => x.cle === c) && l.indexOf(c) === i)
    property var ouvertes: []     // IA ajoutées dont le site est chargé, la plus récente en dernier
    readonly property int ouvertesMax: 3 // pour ménager la mémoire
    readonly property var ia: Ias.trouver(onglet) // null dans « Autres IA » et les réglages
    readonly property bool dehors: !!ia && Ias.dehors(Ile.navigateur, onglet)
    readonly property bool ajoutee: mesIas.includes(onglet)
    readonly property Loader web: onglet === "muse" ? pageMuse : onglet === "claude" ? webClaude
        : sites.count ? sites.itemAt(Ias.CATALOGUE.findIndex(i => i.cle === onglet)) : null
    readonly property Item site: dehors ? null : web?.item?.site ?? null
    function adresseDe(cle) { return cle === "muse" ? Ile.adresseMuse : cle === "claude" ? Ile.adresseClaude : Ile.adresseAutre(Ias.trouver(cle).url) }
    property string onglet: "muse"
    property string annonce: ""
    property string annonceDe: "claude"
    // Couleur de la goutte : celle de l'IA dont il est question.
    readonly property string couleur: Ias.couleur(aDemande ? "claude" : annonce ? annonceDe : occupe ? "claude" : onglet)
    readonly property var demande: Agents.demande
    readonly property bool aDemande: !!demande.id
    readonly property bool occupe: Agents.actifs > 0
    // languette | pastille | carte | panneau
    readonly property string forme: ouvert ? "panneau" : aDemande ? "carte"
        : (glisse || occupe || annonce || survol.hovered || depot.containsDrag) ? "pastille" : "languette"
    readonly property string humeur: aDemande ? "alerte" : annonce ? "content" : occupe ? "pense" : "veille"

    function ouvrir(page) {
        if (page === "agents") { onglet = "claude"; pageClaude.sessions = true }
        else if (["muse", "claude", "autres", "reglages", ...mesIas].includes(page)) { onglet = page; if (page === "claude") pageClaude.sessions = false }
        ouvert = true
        annonce = ""
        if (ia && !dehors) {
            if (ajoutee) lancement.restart()
            else web.active = true // chargé à la première ouverture seulement
            if (web?.item?.site) Qt.callLater(web.item.site.viser)
        }
        f.requestActivate()
    }
    // Laisse l'écran d'attente se dessiner avant de créer la vue web, qui bloque l'interface un instant.
    Timer {
        id: lancement
        interval: 40
        onTriggered: if (f.ajoutee && !f.dehors) f.ouvertes = [...f.ouvertes.filter(c => c !== f.onglet), f.onglet].slice(-f.ouvertesMax)
    }
    function ajouter(cle) {
        if (!mesIas.includes(cle)) Ile.ias = [...mesIas, cle]
        choisir(cle)
    }
    function retirer(cle) {
        if (onglet === cle) onglet = "muse"
        ouvertes = ouvertes.filter(c => c !== cle)
        Ile.ias = mesIas.filter(c => c !== cle)
    }
    // Un onglet réglé sur le navigateur ouvre directement sa fenêtre.
    function choisir(nom) {
        onglet = nom
        if (dehors) lancer(nom)
    }
    function lancer(nom) {
        Ile.ouvrirFenetre(adresseDe(nom))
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
    onOngletChanged: Qt.callLater(suivre) // une fois à jour ce qui dépend de l'onglet
    function suivre() { if (ouvert) ouvrir("") }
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
                    : Agents.actifs > 0 ? Agents.resume : f.ia ? "Demander à " + f.ia.nom : "Ouvrir Ondine"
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
                Flickable {
                    id: rangee
                    Layout.fillWidth: true
                    implicitHeight: 42
                    contentWidth: onglets.width
                    clip: true
                    interactive: contentWidth > width
                    boundsBehavior: Flickable.StopAtBounds
                    // Quand la place manque : 1, « Autres IA » se réduit à un + ; 2, seul l'onglet actif garde son nom. Au-delà, la rangée défile.
                    readonly property real pleine: {
                        let t = -onglets.spacing
                        for (const o of onglets.children) if (o.largeurPleine && o.visible) t += o.largeurPleine + onglets.spacing
                        return t
                    }
                    readonly property int niveau: pleine <= width ? 0 : pleine - plus.largeurPleine + plus.largeurCourte <= width && !plus.actif ? 1 : 2
                    function montrer() {
                        const o = Array.from(onglets.children).find(x => x.actif)
                        if (o) contentX = Math.max(0, Math.min(o.x, Math.max(contentX, o.x + o.width - width)))
                    }
                    onContentWidthChanged: Qt.callLater(montrer)
                    onWidthChanged: Qt.callLater(montrer)
                    Connections { target: f; function onOngletChanged() { Qt.callLater(rangee.montrer) } }
                    WheelHandler {
                        acceptedDevices: PointerDevice.Mouse | PointerDevice.TouchPad
                        onWheel: e => rangee.contentX = Math.max(0, Math.min(rangee.contentWidth - rangee.width, rangee.contentX - (e.angleDelta.y || e.angleDelta.x) / 2))
                    }
                    Row {
                        id: onglets
                        spacing: 4
                        Onglet {
                            text: "Muse"; actif: f.onglet === "muse"; serre: !actif && rangee.niveau > 1
                            onClicked: f.choisir("muse")
                        }
                        Onglet {
                            text: "Claude"; couleur: "orange"; actif: f.onglet === "claude"; serre: !actif && rangee.niveau > 1
                            humeur: f.aDemande ? "alerte" : f.occupe ? "pense" : "veille"
                            onClicked: f.choisir("claude")
                        }
                        Repeater {
                            model: f.mesIas
                            Onglet {
                                required property string modelData
                                text: Ias.trouver(modelData).nom; couleur: Ias.couleur(modelData)
                                actif: f.onglet === modelData; serre: !actif && rangee.niveau > 1
                                onClicked: f.choisir(modelData)
                            }
                        }
                        Onglet {
                            id: plus
                            visible: pageAutres.restantes.length > 0
                            text: "Autres IA"; court: "+"; couleur: "verte"; actif: f.onglet === "autres"; serre: !actif && rangee.niveau > 0
                            onClicked: f.choisir("autres")
                        }
                    }
                }
                Bouton {
                    visible: !!f.site; text: "⟳"; font.pointSize: 12; leftPadding: 10; rightPadding: 10
                    encre: Theme.texteDoux; aide: "Recharger la page"
                    onClicked: f.site?.recharger()
                }
                Bouton {
                    visible: !!f.ia; text: "↗"; font.pointSize: 12; leftPadding: 10; rightPadding: 10
                    encre: Theme.texteDoux; aide: "Ouvrir dans le navigateur"
                    onClicked: { Ile.ouvrirLien(f.adresseDe(f.onglet).toString()); f.fermer() }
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
                Repeater {
                    id: sites
                    model: Ias.CATALOGUE // tous, pour qu'ajouter un onglet ne recharge pas les autres sites
                    Loader {
                        id: l
                        required property var modelData
                        anchors.fill: parent
                        active: f.ouvertes.includes(modelData.cle)
                        visible: f.onglet === modelData.cle && !f.dehors
                        sourceComponent: PageWeb {
                            cle: "ia-" + l.modelData.cle; nom: l.modelData.nom; couleur: l.modelData.couleur
                            adresse: Ile.adresseAutre(l.modelData.url)
                            domaines: [...l.modelData.domaines, ...Ias.COMPTES]
                        }
                        onLoaded: if (visible) item.site?.viser()
                        Connections {
                            target: l.item?.site ?? null
                            function onAnnonce(t) { f.annoncer(t, l.modelData.cle) }
                            function onVersNavigateur() { Qt.callLater(f.passerDehors, l.modelData.cle) }
                        }
                    }
                }
                Attente {
                    anchors.fill: parent
                    visible: f.ajoutee && !f.dehors && !(f.site?.pret ?? false)
                    nom: f.ia?.nom ?? ""; couleur: Ias.couleur(f.onglet)
                    progres: f.site?.progres ?? 0
                }
                PageAutres {
                    id: pageAutres
                    anchors.fill: parent
                    visible: f.onglet === "autres"
                    mesIas: f.mesIas
                    onAjouter: cle => f.ajouter(cle)
                }
                Connections {
                    target: Ile
                    function onEssaiAutre(cle) { pageAutres.visee = cle }
                    function onEssaiValider() { pageAutres.valider() }
                    function onEssaiRetirer(cle) { f.retirer(cle) }
                }
                PageDehors {
                    anchors { left: parent.left; right: parent.right; verticalCenter: parent.verticalCenter; margins: 30 }
                    visible: f.dehors && !(f.onglet === "claude" && pageClaude.terminaux)
                    nom: f.ia?.nom ?? ""; couleur: Ias.couleur(f.onglet)
                    onOuvrir: f.lancer(f.onglet)
                    onRevenir: f.revenirDedans(f.onglet)
                }
                // Libère la mémoire du site qui passe dans le navigateur ; sa session dans l'île est conservée.
                Connections {
                    target: Ile
                    function onDehorsChange() {
                        const n = Ile.navigateur
                        if (Ias.dehors(n, "muse")) pageMuse.active = false
                        if (Ias.dehors(n, "claude")) webClaude.active = false
                        f.ouvertes = f.ouvertes.filter(c => !Ias.dehors(n, c))
                    }
                }
                Connections { target: pageMuse.item?.site ?? null; function onVersNavigateur() { Qt.callLater(f.passerDehors, "muse") } }
                Connections { target: webClaude.item?.site ?? null; function onVersNavigateur() { Qt.callLater(f.passerDehors, "claude") } }
                Connections { target: pageMuse.item?.site ?? null; function onAnnonce(t) { f.annoncer(t, "muse") } }
                Connections { target: webClaude.item?.site ?? null; function onAnnonce(t) { f.annoncer(t, "claude") } }
                PageReglages { anchors.fill: parent; visible: f.onglet === "reglages"; mesIas: f.mesIas; onRetirer: cle => f.retirer(cle) }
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
