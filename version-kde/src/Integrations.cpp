// Bloop — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Bloop
#include "Integrations.h"
#include <QCoreApplication>
#include <QDateTime>
#include <QDir>
#include <QFile>
#include <QFileInfo>
#include <QJsonArray>
#include <QJsonDocument>
#include <QRegularExpression>
#include <QSaveFile>

QString Integrations::fichier(const QString &agent)
{
    return QDir::homePath() + '/' + '.' + agent + "/settings.json";
}

static bool aNous(const QJsonValue &hook)
{
    const QString c = hook["command"].toString();
    return c.contains("bloop-relais") || c.contains("ondine-relais"); // Ondine : l'ancien nom de Bloop
}

bool Integrations::installe(const QString &agent) const
{
    QFile f(fichier(agent));
    return f.open(QIODevice::ReadOnly) && f.readAll().contains("bloop-relais");
}

QJsonObject Integrations::sansNous(QJsonObject racine)
{
    if (!racine["hooks"].isObject())
        return racine;
    QJsonObject hooks = racine["hooks"].toObject();
    for (const QString &ev : hooks.keys()) {
        if (!hooks[ev].isArray())
            continue;
        QJsonArray groupes;
        for (const QJsonValue &g : hooks[ev].toArray()) {
            QJsonArray reste;
            bool retire = false;
            for (const QJsonValue &h : g["hooks"].toArray()) {
                if (aNous(h))
                    retire = true;
                else
                    reste.append(h);
            }
            if (!retire) {
                groupes.append(g);
            } else if (!reste.isEmpty()) {
                QJsonObject o = g.toObject();
                o["hooks"] = reste;
                groupes.append(o);
            }
        }
        if (groupes.isEmpty())
            hooks.remove(ev);
        else
            hooks[ev] = groupes;
    }
    if (hooks.isEmpty())
        racine.remove("hooks");
    else
        racine["hooks"] = hooks;
    return racine;
}

bool Integrations::echec(const QString &m)
{
    m_message = m;
    emit change();
    return false;
}

bool Integrations::basculer(const QString &agent, bool oui)
{
    const QString chemin = fichier(agent);
    QJsonObject racine;
    QFile f(chemin);
    const bool existait = f.exists();
    if (existait) {
        if (!f.open(QIODevice::ReadOnly))
            return echec(tr("Lecture impossible : %1").arg(chemin));
        const QByteArray brut = f.readAll();
        f.close();
        QJsonParseError e;
        const QJsonDocument d = QJsonDocument::fromJson(brut, &e);
        if (!brut.trimmed().isEmpty() && !d.isObject())
            return echec(tr("%1 n'est pas un JSON lisible : je n'y ai pas touché.").arg(chemin));
        racine = d.object();
        if (racine.contains("hooks") && !racine["hooks"].isObject())
            return echec(tr("Les hooks de %1 ont une forme inattendue : je n'y ai pas touché.").arg(chemin));
    } else if (!oui) {
        return true;
    }

    racine = sansNous(racine);
    if (oui) {
        const QString relais = QCoreApplication::applicationDirPath() + "/bloop-relais";
        if (!QFileInfo(relais).isExecutable())
            return echec(tr("Relais introuvable : %1").arg(relais));
        static const QRegularExpression simple("^[\\w./-]+$");
        const QString exe = simple.match(relais).hasMatch() ? relais : '"' + relais + '"';
        const QList<QPair<QString, int>> evs{{"SessionStart", 5}, {"UserPromptSubmit", 5}, {"PreToolUse", 5},
                                       {"PermissionRequest", 120}, {"PostToolUse", 5}, {"Stop", 5}, {"SessionEnd", 3},
                                       {"Notification", 5}};
        QJsonObject hooks = racine["hooks"].toObject();
        for (const auto &[ev, secondes] : evs) {
            if (hooks.contains(ev) && !hooks[ev].isArray())
                return echec(tr("Les hooks de %1 ont une forme inattendue : je n'y ai pas touché.").arg(chemin));
            QJsonArray g = hooks[ev].toArray();
            g.append(QJsonObject{{"matcher", "*"},
                                 {"hooks", QJsonArray{QJsonObject{{"type", "command"},
                                                                  {"command", exe + ' ' + agent + ' ' + ev},
                                                                  {"timeout", secondes}}}}});
            hooks[ev] = g;
        }
        racine["hooks"] = hooks;
    }

    QString copie;
    if (existait) {
        const QString dossier = QDir::homePath() + "/Sauvegardes/Bloop";
        copie = dossier + '/' + agent + "-settings-" + QDateTime::currentDateTime().toString("yyyy-MM-dd-HHmmss-zzz") + ".json";
        if (!QDir().mkpath(dossier) || !QFile::copy(chemin, copie))
            return echec(tr("Sauvegarde impossible : je n'ai rien modifié."));
    }
    QDir().mkpath(QFileInfo(chemin).path());
    QSaveFile s(chemin);
    if (!s.open(QIODevice::WriteOnly) || s.write(QJsonDocument(racine).toJson()) < 0 || !s.commit())
        return echec(tr("Écriture impossible : %1").arg(chemin));
    m_message = (oui ? tr("Suivi activé pour les prochaines sessions.") : tr("Suivi désactivé."))
              + (copie.isEmpty() ? QString() : tr(" Sauvegarde : %1").arg(copie));
    emit change();
    return true;
}
