// Ondine — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Ondine
#include "Agents.h"
#include "Commun.h"
#include <QFileInfo>
#include <QJsonDocument>

static QString nomAgent(const QString &a)
{
    return a == "claude" ? QStringLiteral("Claude Code") : a;
}

QString decrireOutil(const QString &outil, const QJsonObject &in)
{
    for (const char *cle : {"command", "cmd", "file_path", "path", "pattern", "query", "url", "description"}) {
        QString v = in[QLatin1String(cle)].toString();
        if (v.isEmpty())
            continue;
        if (v.startsWith('/') && !v.contains(' '))
            v = QFileInfo(v).fileName();
        return outil + " · " + v.simplified().left(160);
    }
    return outil;
}

QString detaillerOutil(const QJsonObject &in)
{
    const QString c = in["command"].toString();
    if (!c.isEmpty() && in.size() == (in.contains("description") ? 2 : 1))
        return c;
    QStringList l;
    for (auto i = in.begin(); i != in.end(); ++i)
        l << i.key() + " : " + (i->isString() ? i->toString()
              : QString::fromUtf8(QJsonDocument(QJsonObject{{"v", *i}}).toJson(QJsonDocument::Compact)).mid(5).chopped(1));
    return l.join('\n');
}

Agents::Agents(QObject *parent) : QAbstractListModel(parent), m_srv(this), m_menage(this)
{
    connect(&m_srv, &QLocalServer::newConnection, this, [this] {
        while (QLocalSocket *s = m_srv.nextPendingConnection()) {
            connect(s, &QLocalSocket::readyRead, this, [this, s] {
                while (s->canReadLine())
                    ligne(s, s->readLine());
                if (s->bytesAvailable() > 32 * 1024 * 1024)
                    s->abort();
            });
            connect(s, &QLocalSocket::disconnected, this, [this, s] {
                // Répondu dans le terminal, ou délai dépassé : la carte n'a plus d'objet.
                retirerDemandes([s](const Demande &d) { return d.prise == s; });
                s->deleteLater();
            });
        }
    });
    // Un terminal fermé brutalement n'envoie pas SessionEnd.
    connect(&m_menage, &QTimer::timeout, this, [this] {
        const QDateTime limite = QDateTime::currentDateTime().addSecs(-6 * 3600);
        for (int i = int(m_s.size()) - 1; i >= 0; --i)
            if (m_s[i].vu < limite)
                oublier(m_s[i].id);
    });
    m_menage.start(10 * 60 * 1000);
}

Agents::~Agents()
{
    // Les sockets appartiennent à m_srv, détruit après m_d : leurs signaux ne doivent plus nous atteindre.
    for (QLocalSocket *s : m_srv.findChildren<QLocalSocket *>())
        s->disconnect(this);
}

bool Agents::ecouter(QString *erreur)
{
    m_srv.setSocketOptions(QLocalServer::UserAccessOption);
    if (m_srv.listen(cheminSocket()))
        return true;
    // main() a déjà vérifié que personne ne répond : c'est le reste d'un arrêt brutal.
    QLocalServer::removeServer(cheminSocket());
    if (m_srv.listen(cheminSocket()))
        return true;
    *erreur = m_srv.errorString();
    return false;
}

QHash<int, QByteArray> Agents::roleNames() const
{
    return {{Agent, "agent"}, {Projet, "projet"}, {Dossier, "dossier"}, {Etat, "etat"}, {Detail, "detail"}};
}

QVariant Agents::data(const QModelIndex &i, int role) const
{
    if (i.row() < 0 || i.row() >= m_s.size())
        return {};
    const Session &s = m_s.at(i.row());
    switch (role) {
    case Agent: return nomAgent(s.agent);
    case Projet: return QFileInfo(s.dossier).fileName();
    case Dossier: return s.dossier;
    case Etat: return s.etat;
    case Detail: return s.detail;
    }
    return {};
}

int Agents::actifs() const
{
    return int(std::count_if(m_s.begin(), m_s.end(), [](const Session &s) { return s.etat == "travaille"; }));
}

QString Agents::resume() const
{
    const Session *der = nullptr;
    for (const Session &s : m_s)
        if (s.etat == "travaille" && (!der || s.vu > der->vu))
            der = &s;
    return der ? nomAgent(der->agent) + " · " + (der->detail.isEmpty() ? QFileInfo(der->dossier).fileName() : der->detail) : QString();
}

int Agents::trouver(const QString &id) const
{
    for (int i = 0; i < m_s.size(); ++i)
        if (m_s[i].id == id)
            return i;
    return -1;
}

void Agents::noter(const QString &id, const QString &agent, const QString &dossier, const QString &etat, const QString &detail)
{
    int i = trouver(id);
    if (i < 0) {
        beginInsertRows({}, 0, 0);
        m_s.prepend({id, agent, dossier, etat, detail, QDateTime::currentDateTime()});
        endInsertRows();
    } else {
        Session &s = m_s[i];
        if (!dossier.isEmpty())
            s.dossier = dossier;
        s.etat = etat;
        s.detail = detail;
        s.vu = QDateTime::currentDateTime();
        emit dataChanged(index(i), index(i));
    }
    emit resumeChange();
}

void Agents::oublier(const QString &id)
{
    const int i = trouver(id);
    if (i < 0)
        return;
    beginRemoveRows({}, i, i);
    m_s.removeAt(i);
    endRemoveRows();
    emit resumeChange();
}

void Agents::retirerDemandes(const std::function<bool(const Demande &)> &si)
{
    if (m_d.removeIf(si) > 0)
        emit demandeChange();
}

void Agents::ligne(QLocalSocket *s, const QByteArray &l)
{
    const QJsonObject o = QJsonDocument::fromJson(l).object();
    if (o.contains("commande"))
        emit commande(o);
    else if (o.contains("evenement"))
        evenement(s, o["agent"].toString(), o["evenement"].toObject());
}

void Agents::evenement(QLocalSocket *prise, const QString &agent, const QJsonObject &e)
{
    const QString id = e["session_id"].toString();
    const QString quoi = e["hook_event_name"].toString();
    const QString dossier = e["cwd"].toString();
    const QString outil = e["tool_name"].toString();
    const QJsonObject in = e["tool_input"].toObject();
    if (id.isEmpty()) {
        prise->disconnectFromServer();
        return;
    }

    if (quoi == "SessionEnd") {
        retirerDemandes([&](const Demande &d) { return d.session == id; });
        oublier(id);
    } else if (quoi == "SessionStart") {
        noter(id, agent, dossier, "repos", tr("Session ouverte"));
    } else if (quoi == "UserPromptSubmit") {
        noter(id, agent, dossier, "travaille", e["prompt"].toString().simplified().left(160));
    } else if (quoi == "PreToolUse") {
        noter(id, agent, dossier, "travaille", decrireOutil(outil, in));
    } else if (quoi == "PostToolUse") {
        noter(id, agent, dossier, "travaille", decrireOutil(outil, in));
    } else if (quoi == "Notification") {
        const int i = trouver(id);
        if (i >= 0 && m_s[i].etat != "fini")
            noter(id, agent, dossier, "attend", e["message"].toString().simplified().left(160));
    } else if (quoi == "Stop") {
        noter(id, agent, dossier, "fini", e["last_assistant_message"].toString().simplified().left(160));
        emit sessionFinie(nomAgent(agent), QFileInfo(dossier).fileName());
    } else if (quoi == "PermissionRequest") {
        // Une question ou un plan demande plus qu'un oui/non : on renvoie au terminal.
        if (outil == "AskUserQuestion" || outil == "ExitPlanMode") {
            noter(id, agent, dossier, "attend", tr("Attend ta réponse dans le terminal"));
            prise->disconnectFromServer();
            return;
        }
        noter(id, agent, dossier, "attend", decrireOutil(outil, in));
        const QVariantList options{QVariantMap{{"id", "deny"}, {"nom", tr("Refuser")}, {"genre", "reject_once"}},
                                   QVariantMap{{"id", "allow"}, {"nom", tr("Autoriser")}, {"genre", "allow_once"}}};
        m_d.append({{{"id", QString("agent-%1").arg(++m_no)}, {"agent", nomAgent(agent)}, {"projet", QFileInfo(dossier).fileName()},
                     {"titre", outil}, {"detail", detaillerOutil(in)}, {"options", options}}, id, prise});
        emit demandeChange();
    }
}

void Agents::repondre(const QString &id, const QString &option)
{
    for (int i = 0; i < m_d.size(); ++i) {
        if (m_d[i].vue["id"].toString() != id)
            continue;
        const Demande d = m_d.takeAt(i);
        if (d.prise && (option == "allow" || option == "deny")) {
            d.prise->write(QJsonDocument(QJsonObject{{"decision", option}}).toJson(QJsonDocument::Compact) + '\n');
            d.prise->flush();
        }
        if (d.prise)
            d.prise->disconnectFromServer();
        if (const int k = trouver(d.session); k >= 0 && option != "terminal")
            noter(d.session, m_s[k].agent, {}, "travaille", m_s[k].detail);
        emit demandeChange();
        return;
    }
}
