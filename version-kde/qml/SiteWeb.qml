// Bloop — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Bloop
import QtQuick
import QtQuick.Dialogs
import QtQuick.Effects
import QtQuick.Layouts
import QtWebEngine
import "Saisie.js" as Saisie

// Un site d'IA, affiché avec le profil fourni par PageWeb.
Item {
    id: page
    required property WebEngineProfile profil
    required property string cle
    required property string nom
    required property string couleur
    required property url adresse
    required property var domaines // seuls domaines autorisés dans l'île
    signal annonce(string texte)
    signal versNavigateur()
    signal telecharge(string texte, string chemin)
    readonly property real zoom: Ile.options.zoom
    onZoomChanged: principale.zoomFactor = zoom
    readonly property bool chargee: pret && !principale.loading && !panne
    // Écrit une question dans la page ; suite(vrai) si un champ de discussion était prêt.
    function deposer(texte, envoyer, suite) { principale.runJavaScript(Saisie.code(texte, envoyer), r => suite(r === "ok")) }
    // Vrai si la page peut être fermée sans rien perdre : ni texte commencé, ni son, ni fenêtre de connexion.
    function siLibre(suite) {
        if (annexe.visible || principale.recentlyAudible || principale.loading) return
        principale.runJavaScript(Saisie.BROUILLON, r => { if (r === false) suite() })
    }
    // Pages où l'on se connecte : claude.ai/login, auth.meta.com…
    readonly property bool connexion: (cle === "muse" || cle === "claude"
        ? /^https:\/\/(claude\.ai\/(login|magic-link)|auth\.|accountscenter\.|(www\.)?facebook\.com\/login)/
        : /^https:\/\/((auth|accounts?|login|signin)\.|[^\/]+\/([^?#]*\/)?(log-?in|sign-?in|sign_in|auth)\b)/).test(principale.url.toString())
    readonly property bool dialogue: fichiers.visible
    readonly property var vue: annexe.visible ? annexe : principale
    property string panne: ""
    property var permission: null
    // Premier affichage : vrai dès que la page est assez avancée, en échec, ou trop lente pour être masquée plus longtemps.
    property bool pret: false
    readonly property int progres: principale.loadProgress
    onProgresChanged: if (progres >= 70) pret = true
    onPanneChanged: if (panne) pret = true
    Timer { interval: 5000; running: !page.pret; onTriggered: page.pret = true }

    function viser() { vue.forceActiveFocus() }
    function recharger() { panne = ""; annexe.visible = false; principale.url = adresse }

    // Un lien de connexion copié s'ouvre ici, dans la même session ; un code est collé dans le champ actif.
    function coller() {
        const t = Ile.pressePapiers()
        principale.forceActiveFocus()
        if (/^https:\/\/\S+$/.test(t)) {
            if (maison(t)) principale.url = t
        } else if (t) {
            principale.triggerWebAction(WebEngineView.Paste)
        }
    }

    // Le site et ses pages de connexion s'ouvrent ici ; le reste part dans le navigateur.
    function maison(u) {
        const m = /^https:\/\/([^\/:?#]+)/.exec(u.toString())
if (!m) return false
        const h = m[1].toLowerCase()
        return domaines.some(d => h === d || h.endsWith("." + d))
    }

    Connections {
        target: page.profil
        function onPresentNotification(n) { page.annonce(page.nom + " · " + (n.title || n.message)); n.show() }
        function onDownloadRequested(d) {
            d.stateChanged.connect(() => {
                if (d.state === WebEngineDownloadRequest.DownloadCompleted) page.telecharge(qsTr("Téléchargé · %1").arg(d.downloadFileName), d.downloadDirectory + "/" + d.downloadFileName)
                else if (d.state === WebEngineDownloadRequest.DownloadInterrupted) page.telecharge(qsTr("Le téléchargement de %1 n'a pas abouti").arg(d.downloadFileName), "")
            })
            d.accept()
        }
    }

    component Vue: WebEngineView {
        profile: page.profil
        settings.errorPageEnabled: false
        settings.playbackRequiresUserGesture: true
        onPermissionRequested: p => { if (page.maison(p.origin) || p.origin.toString().startsWith("http://127.0.0.1")) page.permission = p; else p.deny() }
        onFileDialogRequested: r => {
            r.accepted = true
            fichiers.requete = r
            fichiers.fileMode = r.mode === FileDialogRequest.FileModeOpenMultiple ? FileDialog.OpenFiles : FileDialog.OpenFile
            fichiers.open()
        }
        onNewWindowRequested: r => {
            if (page.maison(r.requestedUrl) || r.requestedUrl.toString() === "about:blank") {
                annexe.visible = true
                r.openIn(annexe)
            } else {
                Ile.ouvrirLien(r.requestedUrl.toString())
            }
        }
        onRenderProcessTerminated: (etat, code) => { if (etat !== WebEngineView.NormalTerminationStatus) page.panne = qsTr("La page s'est arrêtée.") }
    }

    Item {
        id: cadre
        anchors.fill: parent
        visible: !page.panne
        layer.enabled: true
        layer.effect: MultiEffect { maskEnabled: true; maskSource: coins; maskThresholdMin: 0.5; maskSpreadAtMin: 1 }
        Rectangle { anchors.fill: parent; color: Theme.surface }
        Vue {
            id: principale
            anchors { fill: parent; bottomMargin: aide.visible ? aide.height : 0 }
            visible: !annexe.visible
            url: page.adresse
            zoomFactor: page.zoom
            onLoadingChanged: i => {
                if (i.status === WebEngineView.LoadSucceededStatus) zoomFactor = page.zoom // chaque site a son zoom dans le moteur
                // Une erreur HTTP a sa propre page (contrôle anti-robot de claude.ai, par exemple) : on la laisse s'afficher.
                if (i.status === WebEngineView.LoadFailedStatus && i.errorCode !== 3 && i.errorDomain !== WebEngineView.HttpStatusCodeDomain)
                    page.panne = i.errorString || qsTr("%1 est injoignable.").arg(page.nom)
            }
        }
        Rectangle {
            id: barre
            width: parent.width; height: 38; color: Theme.fond; visible: annexe.visible
            Text {
                anchors { left: parent.left; leftMargin: 14; right: ailleurs.left; verticalCenter: parent.verticalCenter }
                text: annexe.url.toString().replace(/^https?:\/\/([^\/]+).*/, "$1"); textFormat: Text.PlainText
                color: Theme.texteDoux; elide: Text.ElideRight
            }
            Bouton { id: ailleurs; anchors { right: retour.left; verticalCenter: parent.verticalCenter } text: qsTr("Passer par le navigateur"); encre: Theme.accent; onClicked: page.versNavigateur() }
            Bouton { id: retour; anchors { right: parent.right; verticalCenter: parent.verticalCenter } text: qsTr("Revenir à %1").arg(page.nom); onClicked: annexe.visible = false }
        }
        Vue {
            id: annexe
            anchors { fill: parent; topMargin: barre.height }
            visible: false
            onWindowCloseRequested: visible = false
        }
        Rectangle {
            id: aide
            anchors.bottom: parent.bottom
            width: parent.width; height: consignes.implicitHeight + 24
            visible: page.connexion && !annexe.visible
            color: Theme.fond
            ColumnLayout {
                id: consignes
                anchors { left: parent.left; right: parent.right; margins: 14; verticalCenter: parent.verticalCenter }
                spacing: 8
                Text {
                    Layout.fillWidth: true; wrapMode: Text.Wrap; color: Theme.texte; font.pointSize: 9.5
                    text: page.cle === "claude"
                        ? qsTr("Saisis ton e-mail ci-dessus (l'adresse Gmail si tu utilises Google), puis ouvre l'e-mail reçu dans ton navigateur. Copie le lien, ou le code qu'il affiche, et colle-le ici.")
                        : qsTr("Un lien ou un code reçu dans ton navigateur ? Copie-le et colle-le ici (pour un code, clique d'abord dans son champ).")
                          + (page.cle === "muse" ? "" : qsTr(" Google refuse souvent les connexions depuis une app : dans ce cas, passe par le navigateur."))
                }
                Flow {
                    Layout.fillWidth: true; spacing: 8
                    Bouton { text: qsTr("Coller le lien ou le code"); plein: true; onClicked: page.coller() }
                    Bouton { text: qsTr("Passer par le navigateur"); encre: Theme.accent; onClicked: page.versNavigateur() }
                }
            }
        }
        Rectangle {
            width: parent.width * principale.loadProgress / 100; height: 3
            visible: principale.loading; color: Theme.accent
        }
    }
    Item {
        id: coins
        anchors.fill: parent; layer.enabled: true; visible: false
        Rectangle { anchors.fill: parent; radius: 16 }
    }

    Rectangle {
        anchors { left: parent.left; right: parent.right; bottom: parent.bottom; margins: 10 }
        visible: !!page.permission
        implicitHeight: 56; radius: 16; color: Theme.fond; border.width: 1; border.color: Qt.alpha(Theme.attention, 0.5)
        RowLayout {
            anchors { fill: parent; leftMargin: 14; rightMargin: 10 }
            Text {
                Layout.fillWidth: true; wrapMode: Text.Wrap; color: Theme.texte; textFormat: Text.PlainText
                text: {
                    if (!page.permission) return ""
                    const P = WebEnginePermission.PermissionType
                    const quoi = { [P.MediaAudioCapture]: qsTr("%1 veut utiliser ton micro"), [P.MediaVideoCapture]: qsTr("%1 veut utiliser ta caméra"),
                                   [P.MediaAudioVideoCapture]: qsTr("%1 veut utiliser ton micro et ta caméra"), [P.Notifications]: qsTr("%1 veut t'envoyer des notifications"),
                                   [P.Geolocation]: qsTr("%1 veut connaître ta position"), [P.ClipboardReadWrite]: qsTr("%1 veut lire ton presse-papiers"),
                                   [P.DesktopVideoCapture]: qsTr("%1 veut voir ton écran"), [P.DesktopAudioVideoCapture]: qsTr("%1 veut voir et écouter ton écran") }
                    return (quoi[page.permission.permissionType] ?? qsTr("%1 veut un accès supplémentaire")).arg(page.permission.origin.toString().replace(/^https?:\/\/|\/$/g, ""))
                }
            }
            Bouton { text: qsTr("Refuser"); encre: Theme.negatif; onClicked: { page.permission.deny(); page.permission = null } }
            Bouton { text: qsTr("Autoriser"); plein: true; onClicked: { page.permission.grant(); page.permission = null } }
        }
    }

    ColumnLayout {
        anchors.centerIn: parent; width: parent.width - 60; spacing: 12
        visible: !!page.panne
        Goutte { Layout.alignment: Qt.AlignHCenter; implicitWidth: 92; implicitHeight: 92; couleur: page.couleur; humeur: "alerte" }
        Text { Layout.fillWidth: true; horizontalAlignment: Text.AlignHCenter; text: qsTr("%1 ne répond pas").arg(page.nom); color: Theme.texte; font.pointSize: 14; font.weight: Font.DemiBold }
        Text { Layout.fillWidth: true; horizontalAlignment: Text.AlignHCenter; wrapMode: Text.Wrap; text: page.panne; textFormat: Text.PlainText; color: Theme.texteDoux }
        Bouton { Layout.alignment: Qt.AlignHCenter; text: qsTr("Réessayer"); plein: true; onClicked: page.recharger() }
    }

    FileDialog {
        id: fichiers
        property var requete: null
        onAccepted: requete.dialogAccept(selectedFiles.map(u => decodeURIComponent(u.toString().replace(/^file:\/\//, ""))))
        onRejected: requete.dialogReject()
    }
    Connections {
        target: Ile
        function onEssaiPage(site, js, sortie) { if (site === page.cle) principale.runJavaScript(js, r => Ile.ecrireEssai(sortie, String(r))) }
    }
}
