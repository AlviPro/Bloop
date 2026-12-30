// Ondine — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Ondine
#pragma once
#include <QDir>
#include <QStandardPaths>
#include <QString>

// Adresse du socket local, partagée par l'application et le relais.
inline QString cheminSocket()
{
    const QString force = qEnvironmentVariable("ONDINE_SOCKET");
    if (!force.isEmpty())
        return force;
    return QStandardPaths::writableLocation(QStandardPaths::RuntimeLocation) + QStringLiteral("/ondine.sock");
}

// Durée pendant laquelle un agent attend un clic avant de reposer la question dans son terminal.
constexpr int ATTENTE_DECISION_MS = 110000;
