// Ondine — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Ondine
// ondine-relais <agent> [événement]
// Lancé par les hooks de Claude Code. Transmet l'événement à Ondine.
// Règle : sans clic humain, rien n'est imprimé, et l'agent pose la question dans son terminal
// exactement comme si Ondine n'existait pas (application fermée, délai dépassé, erreur…).
#include "Commun.h"
#include <QCoreApplication>
#include <QElapsedTimer>
#include <QFile>
#include <QJsonDocument>
#include <QJsonObject>
#include <QLocalSocket>
#include <cstdio>

int main(int argc, char **argv)
{
    QCoreApplication app(argc, argv);
    const QStringList args = app.arguments();
    if (args.size() < 2)
        return 0;
    const QString agent = args.at(1);

    QFile entree;
    if (!entree.open(stdin, QIODevice::ReadOnly))
        return 0;
    QJsonObject charge = QJsonDocument::fromJson(entree.readAll()).object();
    if (charge.isEmpty())
        return 0;
    if (!charge.contains("hook_event_name") && args.size() > 2)
        charge["hook_event_name"] = args.at(2);
    const bool permission = charge.value("hook_event_name").toString() == "PermissionRequest";

    QLocalSocket s;
    s.connectToServer(cheminSocket());
    if (!s.waitForConnected(300))
        return 0;
    s.write(QJsonDocument(QJsonObject{{"agent", agent}, {"evenement", charge}}).toJson(QJsonDocument::Compact) + '\n');
    s.waitForBytesWritten(1000);
    if (!permission) {
        s.disconnectFromServer();
        return 0;
    }

    QElapsedTimer t;
    t.start();
    while (!s.canReadLine()) {
        const int reste = ATTENTE_DECISION_MS - int(t.elapsed());
        if (reste <= 0 || !s.waitForReadyRead(reste))
            return 0;
    }
    const QString choix = QJsonDocument::fromJson(s.readLine()).object().value("decision").toString();
    if (choix != "allow" && choix != "deny")
        return 0;

    QJsonObject reponse;
    QJsonObject decision{{"behavior", choix}};
    if (choix == "deny")
        decision["message"] = QStringLiteral("Refusé depuis Ondine");
    reponse["hookSpecificOutput"] = QJsonObject{{"hookEventName", "PermissionRequest"}, {"decision", decision}};
    std::puts(QJsonDocument(reponse).toJson(QJsonDocument::Compact).constData());
    return 0;
}
