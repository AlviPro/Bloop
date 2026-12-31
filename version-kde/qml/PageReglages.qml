// Bloop — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Bloop
import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Layouts
import "Ias.js" as Ias

ScrollView {
    id: r
    property var mesIas: []
    signal retirer(string cle)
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
                readonly property string nom: Ias.trouver(modelData).nom
                Layout.fillWidth: true
                spacing: 6
                Interrupteur {
                    Layout.fillWidth: true
                    titre: "Ouvrir " + ligne.nom + " dans le navigateur"
                    detail: ({ gemini: "Conseillé : Gemini demande un compte Google.", claude: "Utile si tu te connectes avec Google ou Apple." })[ligne.modelData] ?? "Avec ta connexion habituelle, au lieu de l'île."
                    actif: Ias.dehors(Ile.navigateur, ligne.modelData)
                    onClicked: Ile.setDehors(ligne.modelData, !actif)
                }
                Bouton { text: "Supprimer"; enabled: r.mesIas.length > 1; encre: Theme.negatif; aide: "Supprimer l'onglet " + ligne.nom + " (sa connexion est conservée)"; onClicked: r.retirer(ligne.modelData) }
            }
        }
        Interrupteur {
            Layout.fillWidth: true
            titre: "Suivre Claude Code"
            detail: "Ajoute des hooks à ~/.claude/settings.json, après une sauvegarde."
            actif: Integrations.claude
            onClicked: Integrations.basculer("claude", !actif)
        }
        Interrupteur {
            Layout.fillWidth: true
            titre: "Barre en haut, au milieu"
            detail: actif ? "Pour la déplacer : survole-la, puis fais glisser la pastille. Contre un côté de l'écran, elle passe à la verticale." : "Tu l'as déplacée. Un clic la ramène en haut."
            actif: Ile.place.x === 0.5 && Ile.place.y === 0
            onClicked: if (!actif) Ile.place = Qt.point(0.5, 0)
        }
        Interrupteur {
            Layout.fillWidth: true
            titre: "Lancer Bloop au démarrage"
            actif: Ile.demarrageAuto
            onClicked: Ile.demarrageAuto = !actif
        }
        RowLayout {
            Layout.fillWidth: true
            visible: Maj.possible
            spacing: 6
            Interrupteur {
                Layout.fillWidth: true
                titre: "Mises à jour automatiques"
                detail: "Bloop " + Maj.version + " · " + ({
                    cherche: "Recherche…", ajour: "Tu as la dernière version.", dispo: "La version " + Maj.nouvelle + " est disponible.",
                    prepare: "La version " + Maj.nouvelle + " se prépare en arrière-plan. Cela prend quelques minutes.",
                    prete: "La version " + Maj.nouvelle + " est installée. Elle servira au prochain démarrage de Bloop.",
                    erreur: "Mise à jour impossible : " + Maj.probleme + "."
                }[Maj.etape] ?? "Préparées en arrière-plan, à partir de GitHub.")
                actif: Maj.automatique
                onClicked: Maj.automatique = !actif
            }
            Bouton {
                text: ({ dispo: "Installer", prete: "Redémarrer", erreur: "Réessayer" })[Maj.etape] ?? "Vérifier"
                enabled: Maj.etape !== "cherche" && Maj.etape !== "prepare"
                encre: Theme.accent
                aide: Maj.etape === "prete" ? "Redémarrer Bloop avec la nouvelle version" : ""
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
