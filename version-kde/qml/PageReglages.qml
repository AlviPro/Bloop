import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Layouts

ScrollView {
    id: r
    contentWidth: availableWidth
    clip: true
    ColumnLayout {
        width: r.availableWidth
        spacing: 8
        Interrupteur {
            Layout.fillWidth: true
            titre: "Ouvrir Muse dans le navigateur"
            detail: "Une fenêtre du navigateur, avec ta connexion habituelle, au lieu de l'île."
            actif: Ile.museDehors
            onClicked: Ile.setDehors("muse", !actif)
        }
        Interrupteur {
            Layout.fillWidth: true
            titre: "Ouvrir Claude dans le navigateur"
            detail: "Utile si tu te connectes avec Google ou Apple."
            actif: Ile.claudeDehors
            onClicked: Ile.setDehors("claude", !actif)
        }
        Interrupteur {
            Layout.fillWidth: true
            titre: "Ouvrir les autres IA dans le navigateur"
            detail: "Conseillé pour Gemini, qui demande un compte Google."
            actif: Ile.autresDehors
            onClicked: Ile.setDehors("autres", !actif)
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
            detail: actif ? "Pour la déplacer : survole-la, puis fais glisser la pastille." : "Tu l'as déplacée. Un clic la ramène en haut."
            actif: Ile.place.x === 0.5 && Ile.place.y === 0
            onClicked: if (!actif) Ile.place = Qt.point(0.5, 0)
        }
        Interrupteur {
            Layout.fillWidth: true
            titre: "Lancer Ondine au démarrage"
            actif: Ile.demarrageAuto
            onClicked: Ile.demarrageAuto = !actif
        }
        Text {
            Layout.fillWidth: true; Layout.margins: 6
            visible: Integrations.message.length > 0
            text: Integrations.message; textFormat: Text.PlainText
            color: Theme.texteDoux; font.pointSize: 9; wrapMode: Text.Wrap
        }
    }
}
