// Bloop — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Bloop
import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Layouts
import "Ias.js" as Ias

ScrollView {
    id: r
    property var mesIas: []
    signal retirer(string cle)
    signal zoomer(real pas)
    contentWidth: availableWidth
    clip: true
    ColumnLayout {
        width: r.availableWidth
        spacing: 8
        Repeater {
            model: r.mesIas
            RowLayout {
                id: ligne
                required property string modelData
                readonly property string nom: Ias.trouver(modelData)?.nom ?? ""
                Layout.fillWidth: true
                spacing: 6
                Interrupteur {
                    Layout.fillWidth: true
                    titre: qsTr("Ouvrir %1 dans le navigateur").arg(ligne.nom)
                    detail: ({ gemini: qsTr("Conseillé : Gemini demande un compte Google."), claude: qsTr("Utile si tu te connectes avec Google ou Apple.") })[Ias.trouver(ligne.modelData)?.base ?? ligne.modelData] ?? qsTr("Avec ta connexion habituelle, au lieu de l'île.")
                    actif: Ias.dehors(Ile.navigateur, ligne.modelData)
                    onClicked: Ile.setDehors(ligne.modelData, !actif)
                }
                Bouton { text: qsTr("Supprimer"); enabled: r.mesIas.length > 1; encre: Theme.negatif; aide: qsTr("Supprimer l'onglet %1 (sa connexion est conservée)").arg(ligne.nom); onClicked: r.retirer(ligne.modelData) }
            }
        }
        Choix {
            Layout.fillWidth: true
            titre: qsTr("Taille de l'île")
            Repeater {
                model: [["normale", qsTr("Normale")], ["grande", qsTr("Grande")], ["geante", qsTr("Très grande")]]
                Bouton {
                    required property var modelData
                    objectName: "taille-" + modelData[0]
                    text: modelData[1]; plein: Ile.options.taille === modelData[0]; onClicked: Ile.regler("taille", modelData[0])
                }
            }
        }
        Choix {
            Layout.fillWidth: true
            titre: qsTr("Taille du texte des sites"); detail: qsTr("Aussi avec Ctrl et +, − ou 0, dans un site.")
            Bouton { text: "−"; encre: Theme.accent; aide: qsTr("Réduire"); onClicked: r.zoomer(-0.1) }
            Text { Layout.preferredWidth: 48; horizontalAlignment: Text.AlignHCenter; text: Math.round(Ile.options.zoom * 100) + " %"; color: Theme.texte }
            Bouton { text: "+"; encre: Theme.accent; aide: qsTr("Agrandir"); onClicked: r.zoomer(0.1) }
        }
        RowLayout {
            Layout.fillWidth: true
            spacing: 6
            Interrupteur {
                Layout.fillWidth: true
                titre: qsTr("Raccourcis clavier")
                detail: !actif ? qsTr("Ouvrir Bloop ou poser une question, depuis n'importe quelle application.")
                    : qsTr("Ouvrir ou fermer : %1 · Question sur le texte sélectionné : %2").arg(Raccourcis.ouvrir || qsTr("aucun")).arg(Raccourcis.question || qsTr("aucun"))
                actif: Raccourcis.actifs
                onClicked: Raccourcis.actifs = !actif
            }
            Bouton { visible: Raccourcis.actifs; text: qsTr("Changer"); encre: Theme.accent; aide: qsTr("Ouvre les raccourcis de KDE"); onClicked: Raccourcis.modifier() }
        }
        Choix {
            Layout.fillWidth: true
            titre: qsTr("Langue")
            Repeater {
                model: [["auto", qsTr("Automatique")], ["fr", "Français"], ["en", "English"]]
                Bouton { required property var modelData; text: modelData[1]; plein: Ile.options.langue === modelData[0]; onClicked: Ile.regler("langue", modelData[0]) }
            }
        }
        Interrupteur {
            Layout.fillWidth: true
            titre: qsTr("Suivre Claude Code")
            detail: qsTr("Ajoute des hooks à ~/.claude/settings.json, après une sauvegarde.")
            actif: Integrations.claude
            onClicked: Integrations.basculer("claude", !actif)
        }
        Interrupteur {
            Layout.fillWidth: true
            titre: qsTr("Barre en haut, au milieu")
            detail: actif ? qsTr("Pour la déplacer : survole-la, puis fais glisser la pastille. Contre un côté de l'écran, elle passe à la verticale.") : qsTr("Tu l'as déplacée. Un clic la ramène en haut.")
            actif: Ile.place.x === 0.5 && Ile.place.y === 0
            onClicked: if (!actif) Ile.place = Qt.point(0.5, 0)
        }
        Interrupteur {
            Layout.fillWidth: true
            titre: qsTr("Lancer Bloop au démarrage")
            actif: Ile.demarrageAuto
            onClicked: Ile.demarrageAuto = !actif
        }
        RowLayout {
            Layout.fillWidth: true
            visible: Maj.possible
            spacing: 6
            Interrupteur {
                Layout.fillWidth: true
                titre: qsTr("Mises à jour automatiques")
                detail: "Bloop " + Maj.version + " · " + ({
                    cherche: qsTr("Recherche…"), ajour: qsTr("Tu as la dernière version."), dispo: qsTr("La version %1 est disponible.").arg(Maj.nouvelle),
                    prepare: qsTr("La version %1 se prépare en arrière-plan. Cela prend quelques minutes.").arg(Maj.nouvelle),
                    prete: qsTr("La version %1 est installée. Elle servira au prochain démarrage de Bloop.").arg(Maj.nouvelle),
                    erreur: qsTr("Mise à jour impossible : %1.").arg(Maj.probleme)
                }[Maj.etape] ?? qsTr("Préparées en arrière-plan, à partir de GitHub."))
                actif: Maj.automatique
                onClicked: Maj.automatique = !actif
            }
            Bouton {
                text: ({ dispo: qsTr("Installer"), prete: qsTr("Redémarrer"), erreur: qsTr("Réessayer") })[Maj.etape] ?? qsTr("Vérifier")
                enabled: Maj.etape !== "cherche" && Maj.etape !== "prepare"
                encre: Theme.accent
                aide: Maj.etape === "prete" ? qsTr("Redémarrer Bloop avec la nouvelle version") : ""
                onClicked: Maj.agir()
            }
        }
        Text {
            Layout.fillWidth: true; Layout.margins: 6
            visible: Integrations.message.length > 0
            text: Integrations.message; textFormat: Text.PlainText
            color: Theme.texteDoux; font.pointSize: 9; wrapMode: Text.Wrap
        }
    }
}
