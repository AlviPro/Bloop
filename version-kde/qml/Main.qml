// Bloop — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Bloop
import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Effects
import QtQuick.Layouts
import QtQuick.Shapes
import org.kde.layershell 1.0 as LayerShell
import "Ias.js" as Ias

Window {
    id: f
    // La surface couvre l'écran (hors barres) et l'île se déplace dedans ; KWin impose la vraie taille.
    width: 1280
    height: 900
    color: "transparent"
    flags: Qt.FramelessWindowHint
    title: "Bloop"

    LayerShell.Window.scope: "bloop"
    LayerShell.Window.screen: Ile.ecran
    LayerShell.Window.layer: LayerShell.Window.LayerTop
    LayerShell.Window.anchors: LayerShell.Window.AnchorTop | LayerShell.Window.AnchorBottom | LayerShell.Window.AnchorLeft | LayerShell.Window.AnchorRight
    LayerShell.Window.exclusionZone: 0
    LayerShell.Window.keyboardInteractivity: ouvert ? LayerShell.Window.KeyboardInteractivityOnDemand : LayerShell.Window.KeyboardInteractivityNone
    Component.onCompleted: { listerSites(); Ile.afficher(f) }
    onVisibleChanged: if (visible) Qt.callLater(tracer)

    property bool ouvert: false
    property point place: Ile.place
    property bool glisse: false // l'île est en train d'être déplacée
    // Contre le bord gauche ou droit, la languette et la pastille sont verticales.
    readonly property bool vertical: place.x === 0 || place.x === 1
    readonly property int presDuBord: 48 // le pointeur à cette distance d'un côté de l'écran, elle tourne
    readonly property real hautPanneau: Math.min(({ grande: 920, geante: 1040 })[Ile.options.taille] ?? 800, height - 40)
    readonly property bool dialogue: site?.dialogue ?? false
    // Sites et comptes ajoutés par l'utilisateur ; « Ias » les connaît dès que cette valeur change.
    readonly property var ajouts: { let l = []; try { l = JSON.parse(Ile.options.persos) } catch (e) {} return Ias.definir(Array.isArray(l) ? l : []) }
    onAjoutsChanged: listerSites()
    readonly property real largeurPanneau: Math.min(({ grande: 820, geante: 1040 })[Ile.options.taille] ?? 620, width - 12)
    // Les IA qui ont un onglet, dans l'ordre.
    readonly property var mesIas: (ajouts, Ile.ias.filter((c, i, l) => Ias.trouver(c) && l.indexOf(c) === i))
    property var ouvertes: []     // IA ajoutées dont le site est chargé, la plus récente en dernier
    readonly property int ouvertesMax: 3 // pour ménager la mémoire
    readonly property var ia: (ajouts, Ias.trouver(onglet)) // null dans « Autres IA » et les réglages
    readonly property bool dehors: !!ia && Ias.dehors(Ile.navigateur, onglet)
    readonly property bool ajoutee: !!ia && onglet !== "muse" && onglet !== "claude" // sa page est dans « sites »
    readonly property Loader web: chargeurDe(onglet)
    function chargeurDe(cle) {
        if (cle === "muse") return pageMuse
        if (cle === "claude") return webClaude
        for (let i = 0; i < sites.count; ++i) if (modeleSites.get(i).cle === cle) return sites.itemAt(i)
        return null
    }
    // Un site ajouté s'inscrit à la suite : les autres ne sont pas rechargés.
    ListModel { id: modeleSites }
    function listerSites() {
        const la = []
        for (let i = 0; i < modeleSites.count; ++i) la.push(modeleSites.get(i).cle)
        for (const i of Ias.toutes()) if (!["muse", "claude", ...la].includes(i.cle)) modeleSites.append({ cle: i.cle })
    }
    readonly property Item site: dehors ? null : web?.item?.site ?? null
    function adresseDe(cle) { return cle === "muse" ? Ile.adresseMuse : cle === "claude" ? Ile.adresseClaude : Ile.adresseAutre(Ias.trouver(cle).url) }
    property string onglet: mesIas[0]
    property string options: ""      // IA dont les options sont affichées (clic droit sur sa goutte)
    property bool confirme: false    // « Se déconnecter » attend sa confirmation
    property bool classement: false  // les onglets se déplacent en les faisant glisser
    property bool compte: false      // on donne un nom à un deuxième compte
    function replierOptions() { options = ""; compte = false; confirme = false; classement = false }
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
        else if (["autres", "reglages", "question", ...mesIas].includes(page)) { onglet = page; if (page === "claude") pageClaude.sessions = false }
        ouvert = true
        annonce = ""
        noterUsage()
        if (onglet === "question") Qt.callLater(pageQuestion.viser)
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
        onTriggered: if (f.ajoutee && !f.dehors && f.mesIas.includes(f.onglet)) f.ouvertes = [...f.ouvertes.filter(c => c !== f.onglet), f.onglet].slice(-f.ouvertesMax)
    }
    function ajouter(cle) {
        if (!mesIas.includes(cle)) Ile.ias = [...mesIas, cle]
        choisir(cle)
    }
    function decharger(cle) {
        if (cle === "muse") pageMuse.active = false
        else if (cle === "claude") webClaude.active = false
        else ouvertes = ouvertes.filter(c => c !== cle)
    }
    // La connexion est gardée : l'IA se retrouve telle quelle si on la rajoute.
    function retirer(cle) {
        const n = mesIas.indexOf(cle), reste = mesIas.filter(c => c !== cle)
        if (n < 0 || !reste.length) return
        replierOptions()
        if (onglet === cle) onglet = reste[Math.min(n, reste.length - 1)]
        decharger(cle)
        Ile.ias = reste
    }
    function classer(liste) {
        Ile.ias = liste
        onglets.brouillon = null
    }
    // Repart d'une session vide pour cette IA seulement, puis rouvre son site pour changer de compte.
    function deconnecter(cle) {
        replierOptions()
        if (Ias.dehors(Ile.navigateur, cle)) return
        decharger(cle)
        Ile.oublierSession(cle === "muse" || cle === "claude" ? cle : "ia-" + cle)
        if (cle === "claude") pageClaude.sessions = false
        if (onglet !== cle) onglet = cle
        else ouvrir("")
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
    function fermer() {
        noterUsage()
        ouvert = false
        replierOptions()
        if (onglet === "question") onglet = mesIas[0]
    }

    // ---- sites et comptes ajoutés
    function inscrire(p) {
        if (!p) return
        Ile.regler("persos", JSON.stringify([...ajouts, p]))
        ajouter(p.cle)
    }
    function oublier(cle) { // retiré pour de bon, avec sa connexion
        if (!ajouts.some(p => p.cle === cle) || (mesIas.includes(cle) && mesIas.length < 2)) return
        retirer(cle)
        decharger(cle)
        Ile.oublierSession("ia-" + cle)
        Ile.setDehors(cle, false)
        Ile.regler("persos", JSON.stringify(ajouts.filter(p => p.cle !== cle)))
    }

    // ---- question posée à une ou plusieurs IA
    property var depots: [] // { cle, texte, envoyer, vu, debut }
    function demander(texte, ias, envoyer) {
        if (!texte || !ias.length) return
        const ajoutees = ias.filter(c => c !== "muse" && c !== "claude")
        ouvertes = [...ouvertes.filter(c => !ajoutees.includes(c)), ...ajoutees].slice(-ouvertesMax)
        if (ias.includes("muse")) pageMuse.active = true
        if (ias.includes("claude")) webClaude.active = true
        depots = [...depots, ...ias.map(c => ({ cle: c, texte: texte, envoyer: envoyer, vu: 0, debut: Date.now() }))]
        ouvrir(ias[0])
    }
    Timer {
        interval: 600; repeat: true; running: f.depots.length > 0
        onTriggered: { for (const d of f.depots) {
            const s = f.chargeurDe(d.cle)?.item?.site
            if (s?.chargee && ++d.vu >= 2) s.deposer(d.texte, d.envoyer, fait => { if (fait) f.depots = f.depots.filter(x => x !== d) })
            if (Date.now() - d.debut < 25000 && !s?.panne) continue
            f.depots = f.depots.filter(x => x !== d)
            Ile.copier(d.texte)
            f.aviser(qsTr("%1 n'est pas prête : ta question est copiée, colle-la toi-même.").arg(Ias.trouver(d.cle)?.nom ?? d.cle), "", d.cle)
        } }
    }
    // Le texte sélectionné n'est lisible, sous Wayland, qu'une fois l'île au premier plan.
    Timer { id: reprise; interval: 200; onTriggered: { const s = Ile.selection(); if (s) pageQuestion.texte = s; pageQuestion.viser() } }

    // ---- bandeau dans l'île ; repliée, la pastille l'annonce
    property var avis: null // { texte, chemin }
    function aviser(texte, chemin, de) { avis = { texte: texte, chemin: chemin }; annoncer(texte, de); finAvis.restart() }
    Timer { id: finAvis; interval: 30000; onTriggered: f.avis = null }

    function zoomer(pas) { Ile.regler("zoom", pas ? Math.max(0.5, Math.min(2, Math.round((Ile.options.zoom + pas) * 10) / 10)) : 1) }
    Shortcut { sequences: ["Ctrl++", "Ctrl+="]; enabled: !!f.site; onActivated: f.zoomer(0.1) }
    Shortcut { sequence: "Ctrl+-"; enabled: !!f.site; onActivated: f.zoomer(-0.1) }
    Shortcut { sequence: "Ctrl+0"; enabled: !!f.site; onActivated: f.zoomer(0) }

    // ---- mémoire : un site inutilisé depuis longtemps est fermé, sauf s'il contient un texte commencé ou joue un son
    property var usages: ({})
    property int inactivite: 60 * 60 * 1000
    function noterUsage() { usages[onglet] = Date.now() }
    function alleger() {
        for (const c of ["muse", "claude", ...ouvertes]) {
            if ((ouvert && c === onglet) || depots.some(d => d.cle === c) || Date.now() - (usages[c] ?? 0) < inactivite) continue
            chargeurDe(c)?.item?.site?.siLibre(() => { if (!(f.ouvert && c === f.onglet)) f.decharger(c) })
        }
    }
    Timer { interval: 5 * 60 * 1000; repeat: true; running: true; onTriggered: f.alleger() }
    // Tout près d'un bord ou du milieu, l'île s'y colle.
    function lacher() {
        if (!glisse) return
        const coller = (n, libre, reperes) => reperes.find(r => Math.abs(n - r) * libre < 16) ?? n
        const x = vertical ? place.x : coller(place.x, width - 300, [0, 0.5, 1])
        let y = place.y, libre = height - 12 - (vertical ? 300 : 46)
        if (!vertical && (x === 0 || x === 1)) { // elle tourne en se collant : son milieu reste à la même hauteur
            const milieu = y * libre + 23
            libre = height - 12 - 300
            y = Math.max(0, Math.min(1, (milieu - 150) / Math.max(1, libre)))
        }
        Ile.place = Qt.point(x, coller(y, libre, [0, 1]))
        glisse = false
    }
    Connections { target: Ile; function onPlaceChange() { f.place = Ile.place } }
    function annoncer(t, de) { if (!ouvert) { annonceDe = de; annonce = t; finAnnonce.restart() } }
    function tracer() { Ile.zone(f, ile.x, ile.y, ile.width, ile.height, ile.radius) }
    // Un clic ailleurs referme le panneau, sauf pendant le choix d'un fichier.
    onActiveChanged: if (!active && ouvert && !f.dialogue && !Ile.options.epingle) replis.restart(); else replis.stop()
    onOngletChanged: { options = ""; compte = false; confirme = false; Qt.callLater(suivre) } // suivre : une fois à jour ce qui dépend de l'onglet
    function suivre() { if (ouvert) ouvrir("") }
    Timer { id: replis; interval: 150; onTriggered: if (!f.active && !f.dialogue && !Ile.options.epingle) f.fermer() }
    Timer { id: finAnnonce; interval: 6000; onTriggered: f.annonce = "" }
    Shortcut { sequence: "Escape"; onActivated: f.options || f.classement ? f.replierOptions() : f.fermer() }

    Connections {
        target: Ile
        function onDemandeOuverture(page) { f.ouvrir(page) }
        function onDemandeFermeture() { f.fermer() }
        function onDemandeQuestion() { f.ouvrir("question"); reprise.restart() }
        function onEssaiAction(nom, v) { nom === "epingler" ? Ile.regler("epingle", v[0]) : nom === "taille" || nom === "zoom" || nom === "langue" ? Ile.regler(nom, v[0]) : nom === "inactivite" ? f.inactivite = v[0] : f[nom](...v) }
        function onDemandeBascule() { f.ouvert ? f.fermer() : f.ouvrir("") }
    }
    Connections { target: Maj; function onAnnonce(texte) { f.annoncer(texte, "reglages") } }
    Connections { target: Agents; function onSessionFinie(agent, projet) { f.annoncer(qsTr("%1 a terminé · %2").arg(agent).arg(projet), "claude") } }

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
        width: ({ languette: f.vertical ? 7 : 92, pastille: f.vertical ? 46 : 300, carte: 460, panneau: f.largeurPanneau })[f.forme]
        height: f.forme === "languette" ? (f.vertical ? 92 : 7) : f.forme === "pastille" ? (f.vertical ? 300 : 46)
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
            property bool sens: false // la pastille était verticale quand on l'a prise
            onPressed: m => { bouge = false; sens = f.vertical; prise = Qt.point(m.x, m.y); depart = mapToItem(f.contentItem, m.x, m.y) }
            onPositionChanged: m => {
                if (!pressed) return
                const p = mapToItem(f.contentItem, m.x, m.y)
                if (!bouge && Math.hypot(p.x - depart.x, p.y - depart.y) <= 5) return
                bouge = f.glisse = true
                const part = (n, libre) => Math.max(0, Math.min(1, (n - 6) / Math.max(1, libre - 12)))
                const bord = p.x < f.presDuBord ? 0 : p.x >= f.width - f.presDuBord ? 1 : -1, debout = bord >= 0
                const q = debout === sens ? prise : Qt.point(prise.y, prise.x) // prise mesurée dans l'autre sens
                // 0 et 1 veulent dire « verticale » : à l'horizontale, on s'arrête juste avant.
                f.place = Qt.point(debout ? bord : Math.max(0.0001, Math.min(0.9999, part(p.x - q.x, f.width - 300))),
                                   part(p.y - q.y, f.height - (debout ? 300 : 46)))
            }
            onReleased: f.lacher()
            onCanceled: f.lacher()
            onClicked: if (!bouge) f.ouvrir(Agents.actifs > 0 ? "agents" : f.annonce ? f.annonceDe : "")
            Accessible.role: Accessible.Button
            Accessible.name: qsTr("Ouvrir Bloop")
        }
        GridLayout {
            anchors { fill: parent; leftMargin: f.vertical ? 0 : 10; rightMargin: f.vertical ? 0 : 18; topMargin: f.vertical ? 10 : 0; bottomMargin: f.vertical ? 18 : 0 }
            columns: f.vertical ? 1 : 2
            visible: opacity > 0
            opacity: f.forme === "pastille" ? 1 : 0
            Behavior on opacity { NumberAnimation { duration: 140 } }
            rowSpacing: 10; columnSpacing: 10
            Goutte { id: goutte; Layout.alignment: Qt.AlignCenter; Layout.preferredWidth: 32; Layout.preferredHeight: 32; humeur: f.humeur; couleur: f.couleur }
            Item {
                id: cadreTexte
                Layout.fillWidth: true; Layout.fillHeight: true
            Text {
                objectName: "texte-pastille"
                // À la verticale, un nom court s'écrit en lettres empilées ; une annonce, trop longue, reste couchée.
                readonly property bool empile: f.vertical && !depot.containsDrag && !f.annonce && Agents.actifs === 0
                x: (parent.width - width) / 2
                y: empile ? 0 : (parent.height - height) / 2
                width: f.vertical && !empile ? cadreTexte.height : cadreTexte.width
                rotation: f.vertical && !empile ? 90 : 0
                horizontalAlignment: empile ? Text.AlignHCenter : Text.AlignLeft
                textFormat: Text.PlainText; elide: empile ? Text.ElideNone : Text.ElideRight
                color: Theme.texte; font.weight: Font.Medium
                text: empile ? Array.from(f.ia ? f.ia.nom : "Bloop").join("\n")
                    : depot.containsDrag ? qsTr("Ouverture…")
                    : f.annonce ? f.annonce
                    : Agents.actifs > 0 ? Agents.resume : f.ia ? qsTr("Demander à %1").arg(f.ia.nom) : qsTr("Ouvrir Bloop")
            }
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
            width: f.largeurPanneau - 32; height: f.hautPanneau - 28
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
                    Item {
                        id: onglets
                        readonly property int spacing: 4
                        property var brouillon: null // ordre provisoire, pendant qu'on déplace un onglet
                        readonly property var ordre: brouillon ?? f.mesIas
                        property string tenu: ""
                        property real xTenu: 0
                        property int version: 0 // change quand les onglets sont recréés
                        height: 42
                        width: plus.visible ? plus.x + plus.width : plus.x - spacing
                        function largeur(c) { return version >= 0 ? lesOnglets.itemAt(f.mesIas.indexOf(c))?.width ?? 0 : 0 }
                        function xDe(c) {
                            let x = 0
                            for (const o of ordre) { if (o === c) break; x += largeur(o) + spacing }
                            return x
                        }
                        // L'onglet tenu prend la place dont le début est le plus proche de lui.
                        function deplacer(x) {
                            xTenu = Math.max(0, Math.min(plus.x - largeur(tenu), x))
                            const autres = ordre.filter(c => c !== tenu)
                            let k = 0, debut = 0, ecart = Infinity
                            for (let i = 0; i <= autres.length; i++) {
                                if (Math.abs(xTenu - debut) < ecart) { ecart = Math.abs(xTenu - debut); k = i }
                                if (i < autres.length) debut += largeur(autres[i]) + spacing
                            }
                            brouillon = [...autres.slice(0, k), tenu, ...autres.slice(k)]
                        }
                        Repeater {
                            id: lesOnglets
                            model: f.mesIas
                            onItemAdded: onglets.version++
                            Onglet {
                                id: o
                                required property string modelData
                                objectName: "onglet-" + modelData
                                x: tenu ? onglets.xTenu : onglets.xDe(modelData)
                                z: tenu ? 1 : 0
                                Behavior on x { enabled: onglets.tenu !== "" && !o.tenu; NumberAnimation { duration: 140; easing.type: Easing.OutCubic } }
                                text: Ias.trouver(modelData)?.nom ?? ""; couleur: Ias.couleur(modelData)
                                actif: f.onglet === modelData; serre: !actif && rangee.niveau > 1
                                humeur: modelData !== "claude" ? "veille" : f.aDemande ? "alerte" : f.occupe ? "pense" : "veille"
                                remue: f.classement; tenu: onglets.tenu === modelData
                                onClicked: f.choisir(modelData) // au clavier ; la souris passe par la zone ci-dessous
                                // Clic : ouvrir. Clic droit : options. Clic long, ou mode Reclasser : déplacer.
                                MouseArea {
                                    anchors.fill: parent
                                    acceptedButtons: Qt.LeftButton | Qt.RightButton
                                    cursorShape: o.tenu ? Qt.ClosedHandCursor : f.classement ? Qt.OpenHandCursor : Qt.PointingHandCursor
                                    pressAndHoldInterval: 400
                                    preventStealing: o.tenu || f.classement
                                    property real prise
                                    property bool bouge
                                    function lever() { onglets.xTenu = o.x; onglets.tenu = o.modelData }
                                    onPressed: s => { bouge = false; prise = s.x }
                                    onPressAndHold: s => { if (s.button === Qt.LeftButton && f.mesIas.length > 1) lever(); else s.accepted = false }
                                    onPositionChanged: s => {
                                        if (!(pressedButtons & Qt.LeftButton)) return
                                        if (!bouge && Math.abs(s.x - prise) <= 5) return
                                        if (!o.tenu) { if (!f.classement || f.mesIas.length < 2) return; lever() }
                                        bouge = true
                                        const p = mapToItem(onglets, s.x, 0).x, vue = p - rangee.contentX
                                        const fin = Math.max(0, rangee.contentWidth - rangee.width)
                                        if (vue < 24) rangee.contentX = Math.max(0, rangee.contentX - 12)
                                        else if (vue > rangee.width - 24) rangee.contentX = Math.min(fin, rangee.contentX + 12)
                                        onglets.deplacer(p - prise)
                                    }
                                    onReleased: {
                                        if (!o.tenu) return
                                        onglets.tenu = ""
                                        f.options = ""; f.confirme = false
                                        if (bouge) Qt.callLater(f.classer, onglets.ordre)
                                        else f.classement = true // clic long sans bouger
                                    }
                                    onCanceled: if (o.tenu) { onglets.tenu = ""; onglets.brouillon = null }
                                    onClicked: s => {
                                        if (s.button === Qt.RightButton) {
                                            const c = f.options === o.modelData ? "" : o.modelData
                                            f.replierOptions(); f.options = c
                                        } else if (!bouge && !f.classement) { f.options = ""; f.confirme = false; f.choisir(o.modelData) }
                                    }
                                }
                            }
                        }
                        Onglet {
                            id: plus
                            objectName: "onglet-autres"
                            x: onglets.xDe("")
                            visible: pageAutres.restantes.length > 0
                            text: qsTr("Autres IA"); court: "+"; couleur: "verte"; actif: f.onglet === "autres"; serre: !actif && rangee.niveau > 0
                            onClicked: f.choisir("autres")
                        }
                    }
                }
                Bouton {
                    visible: !!f.site; text: "⟳"; font.pointSize: 12; leftPadding: 10; rightPadding: 10
                    encre: Theme.texteDoux; aide: qsTr("Recharger la page")
                    onClicked: f.site?.recharger()
                }
                Bouton {
                    visible: !!f.ia; text: "↗"; font.pointSize: 12; leftPadding: 10; rightPadding: 10
                    encre: Theme.texteDoux; aide: qsTr("Ouvrir dans le navigateur")
                    onClicked: { Ile.ouvrirLien(f.adresseDe(f.onglet).toString()); f.fermer() }
                }
                Bouton {
                    text: "✎"; font.pointSize: 12; leftPadding: 10; rightPadding: 10; aide: qsTr("Poser une question")
                    encre: f.onglet === "question" ? Theme.accent : Theme.texteDoux
                    onClicked: f.onglet = "question"
                }
                Bouton {
                    objectName: "epingle"
                    text: "  "; font.pointSize: 12; leftPadding: 10; rightPadding: 10; Accessible.name: qsTr("Garder l'île ouverte")
                    Shape {
                        anchors.centerIn: parent; width: 16; height: 16; preferredRendererType: Shape.CurveRenderer
                        ShapePath { strokeColor: Ile.options.epingle ? Theme.accent : Theme.texteDoux; strokeWidth: 1.5; fillColor: Ile.options.epingle ? strokeColor : "transparent"; joinStyle: ShapePath.RoundJoin; capStyle: ShapePath.RoundCap
                            PathSvg { path: "M5 1.5h6l-1 1.5v4l2.5 2.5h-9L6 7V3L5 1.5M8 9.5v5" } }
                    }
                    aide: Ile.options.epingle ? qsTr("Épinglée : l'île reste ouverte") : qsTr("Garder l'île ouverte")
                    encre: Ile.options.epingle ? Theme.accent : Theme.texteDoux
                    onClicked: Ile.regler("epingle", !Ile.options.epingle)
                }
                Bouton {
                    text: "⚙"; font.pointSize: 12; leftPadding: 10; rightPadding: 10; aide: qsTr("Réglages")
                    encre: f.onglet === "reglages" ? Theme.accent : Theme.texteDoux
                    onClicked: f.onglet = "reglages"
                }
                Bouton { text: "✕"; leftPadding: 10; rightPadding: 10; encre: Theme.texteDoux; aide: qsTr("Fermer (Échap)"); onClicked: f.fermer() }
            }
            // Options d'un onglet, ou mode reclassement
            Rectangle {
                id: bande
                readonly property var ia: Ias.trouver(f.options)
                readonly property bool ailleurs: !!ia && Ias.dehors(Ile.navigateur, f.options)
                readonly property bool simple: !f.classement && !f.confirme && !f.compte
                readonly property bool seule: f.mesIas.length < 2
                Layout.fillWidth: true
                visible: f.classement || !!ia
                implicitHeight: 50
                radius: 16
                color: Theme.sombre ? Qt.alpha(Theme.relief, 0.65) : Qt.alpha(Theme.surface, 0.95)
                RowLayout {
                    anchors { fill: parent; leftMargin: 14; rightMargin: 10 }
                    spacing: 4
                    Goutte { visible: !f.classement; Layout.preferredWidth: 26; Layout.preferredHeight: 26; Layout.rightMargin: 6; couleur: bande.ia?.couleur ?? "bleue" }
                    Text {
                        Layout.fillWidth: true; wrapMode: Text.Wrap; color: Theme.texte; font.pointSize: 9.5
                        font.weight: f.classement || f.confirme ? Font.Normal : Font.DemiBold
                        text: f.classement ? qsTr("Fais glisser les gouttes pour les reclasser.") : f.confirme ? qsTr("Te déconnecter de %1 ? Il faudra te reconnecter.").arg(bande.ia?.nom)
                            : f.compte ? qsTr("Autre compte %1").arg(Ias.trouver(bande.ia?.base ?? bande.ia?.cle)?.nom) : (bande.ia?.nom ?? "") + (bande.ailleurs ? qsTr(" · ouverte dans ton navigateur") : "")
                    }
                    Champ {
                        id: nomCompte
                        visible: f.compte; Layout.preferredWidth: 220; maximumLength: 24; placeholderText: qsTr("Son nom, par exemple Travail")
                        onVisibleChanged: if (visible) { clear(); forceActiveFocus() }
                        onAccepted: { const b = bande.ia; f.replierOptions(); f.inscrire(Ias.nouveauCompte(b.base ?? b.cle, text)) }
                    }
                    Bouton { visible: f.compte; text: qsTr("Annuler"); encre: Theme.texteDoux; onClicked: f.compte = false }
                    Bouton { visible: f.compte; text: qsTr("Ajouter"); plein: true; onClicked: nomCompte.accepted() }
                    Bouton { objectName: "compte"; visible: bande.simple && !bande.ia?.ajoute; text: qsTr("Autre compte"); aide: qsTr("Un deuxième onglet, avec sa propre connexion"); onClicked: f.compte = true }
                    Bouton { objectName: "termine"; visible: f.classement; text: qsTr("Terminé"); plein: true; onClicked: f.classement = false }
                    Bouton { objectName: "reclasser"; visible: bande.simple; enabled: !bande.seule; text: qsTr("Reclasser"); onClicked: { f.replierOptions(); f.classement = true } }
                    Bouton { objectName: "deconnexion"; visible: bande.simple; enabled: !bande.ailleurs; text: qsTr("Se déconnecter"); aide: qsTr("Pour changer de compte"); onClicked: f.confirme = true }
                    Bouton { objectName: "supprimer"; visible: bande.simple; enabled: !bande.seule; text: qsTr("Supprimer"); encre: Theme.negatif; onClicked: f.retirer(f.options) }
                    Bouton { visible: f.confirme; text: qsTr("Annuler"); encre: Theme.texteDoux; onClicked: f.confirme = false }
                    Bouton { objectName: "deconnecter"; visible: f.confirme; text: qsTr("Déconnecter"); plein: true; onClicked: f.deconnecter(f.options) }
                }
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
            Rectangle {
                objectName: "avis"
                property string text: f.avis?.texte ?? "" // lu par les essais
                Layout.fillWidth: true
                visible: !!f.avis
                implicitHeight: Math.max(48, texteAvis.implicitHeight + 20); radius: 16
                color: Theme.sombre ? Qt.alpha(Theme.relief, 0.65) : Qt.alpha(Theme.surface, 0.95)
                RowLayout {
                    anchors { fill: parent; leftMargin: 14; rightMargin: 8 }
                    Text { id: texteAvis; Layout.fillWidth: true; wrapMode: Text.Wrap; text: f.avis?.texte ?? ""; textFormat: Text.PlainText; color: Theme.texte }
                    Bouton { visible: !!f.avis?.chemin && Ile.lisible(f.avis.chemin); text: qsTr("Ouvrir"); plein: true; onClicked: { Ile.ouvrirFichier(f.avis.chemin); f.avis = null } }
                    Bouton { visible: !!f.avis?.chemin; text: qsTr("Voir le dossier"); encre: Theme.accent; onClicked: { Ile.montrerFichier(f.avis.chemin); f.avis = null } }
                    Bouton { text: "✕"; encre: Theme.texteDoux; aide: qsTr("Fermer"); onClicked: f.avis = null }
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
                        domaines: [...Ias.trouver("muse").domaines, ...Ias.COMPTES]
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
                            domaines: [...Ias.trouver("claude").domaines, ...Ias.COMPTES]
                        }
                        onLoaded: item.site?.viser()
                    }
                }
                Repeater {
                    id: sites
                    model: modeleSites // tous, pour qu'ajouter un onglet ne recharge pas les autres sites
                    Loader {
                        id: l
                        required property string cle
                        readonly property var ia: (f.ajouts, Ias.trouver(cle))
                        anchors.fill: parent
                        active: !!ia && f.ouvertes.includes(cle)
                        visible: f.onglet === cle && !f.dehors
                        sourceComponent: PageWeb {
                            cle: "ia-" + l.cle; nom: l.ia?.nom ?? ""; couleur: l.ia?.couleur ?? "bleue"
                            adresse: Ile.adresseAutre(l.ia?.url ?? "")
                            domaines: [...(l.ia?.domaines ?? []), ...Ias.COMPTES]
                        }
                        onLoaded: if (visible) item.site?.viser()
                        Connections {
                            target: l.item?.site ?? null
                            function onAnnonce(t) { f.annoncer(t, l.cle) }
                            function onTelecharge(t, chemin) { f.aviser(t, chemin, l.cle) }
                            function onVersNavigateur() { Qt.callLater(f.passerDehors, l.cle) }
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
                    mesIas: f.mesIas; ajouts: f.ajouts
                    onAjouter: cle => f.ajouter(cle)
                    onCreer: (nom, adresse) => f.inscrire(Ias.nouveauSite(nom, adresse))
                    onOublier: cle => f.oublier(cle)
                }
                PageQuestion {
                    id: pageQuestion
                    anchors.fill: parent
                    visible: f.onglet === "question"
                    possibles: f.mesIas.filter(c => !Ias.dehors(Ile.navigateur, c))
                    onDemander: (texte, ias, envoyer) => f.demander(texte, ias, envoyer)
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
                Connections { target: pageMuse.item?.site ?? null; function onAnnonce(t) { f.annoncer(t, "muse") } function onTelecharge(t, chemin) { f.aviser(t, chemin, "muse") } }
                Connections { target: webClaude.item?.site ?? null; function onAnnonce(t) { f.annoncer(t, "claude") } function onTelecharge(t, chemin) { f.aviser(t, chemin, "claude") } }
                PageReglages { anchors.fill: parent; visible: f.onglet === "reglages"; mesIas: f.mesIas; onRetirer: cle => f.retirer(cle); onZoomer: pas => f.zoomer(pas) }
            }
        }

        DropArea {
            id: depot
            anchors.fill: parent
            keys: ["text/uri-list"]
            // Une fois l'île ouverte, c'est la page web qui reçoit le fichier.
            enabled: !f.ouvert
            onEntered: if (!f.ouvert) f.ouvrir(f.onglet === "reglages" ? f.mesIas[0] : "")
        }
    }
}
