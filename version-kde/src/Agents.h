// Ondine — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Ondine
#pragma once
#include <QAbstractListModel>
#include <QDateTime>
#include <QJsonObject>
#include <QLocalServer>
#include <QLocalSocket>
#include <QPointer>
#include <QTimer>
#include <QVariantMap>

// Résumé d'une ligne d'un appel d'outil, puis tout son contenu sans rien couper (ce que l'on autorise).
QString decrireOutil(const QString &outil, const QJsonObject &entree);
QString detaillerOutil(const QJsonObject &entree);

// Sessions de Claude Code lancées dans des terminaux, suivies grâce à leurs hooks.
class Agents : public QAbstractListModel
{
    Q_OBJECT
    Q_PROPERTY(int nombre READ nombre NOTIFY resumeChange)
    Q_PROPERTY(int actifs READ actifs NOTIFY resumeChange)
    Q_PROPERTY(QString resume READ resume NOTIFY resumeChange)
    Q_PROPERTY(QVariantMap demande READ demande NOTIFY demandeChange)
public:
    enum Role { Agent = Qt::UserRole + 1, Projet, Dossier, Etat, Detail };
    explicit Agents(QObject *parent = nullptr);
    ~Agents() override;
    bool ecouter(QString *erreur);
    int rowCount(const QModelIndex &p = {}) const override { return p.isValid() ? 0 : int(m_s.size()); }
    QVariant data(const QModelIndex &i, int role) const override;
    QHash<int, QByteArray> roleNames() const override;
    int nombre() const { return int(m_s.size()); }
    int actifs() const;
    QString resume() const;
    QVariantMap demande() const { return m_d.isEmpty() ? QVariantMap() : m_d.first().vue; }
    Q_INVOKABLE void repondre(const QString &id, const QString &option);
signals:
    void resumeChange();
    void demandeChange();
    void sessionFinie(const QString &agent, const QString &projet);
    void commande(const QJsonObject &c);
private:
    struct Session { QString id, agent, dossier, etat, detail; QDateTime vu; };
    struct Demande { QVariantMap vue; QString session; QPointer<QLocalSocket> prise; };
    void ligne(QLocalSocket *s, const QByteArray &l);
    void evenement(QLocalSocket *s, const QString &agent, const QJsonObject &e);
    int trouver(const QString &id) const;
    void noter(const QString &id, const QString &agent, const QString &dossier, const QString &etat, const QString &detail);
    void oublier(const QString &id);
    void retirerDemandes(const std::function<bool(const Demande &)> &si);
    QLocalServer m_srv;
    QTimer m_menage;
    QList<Session> m_s;
    QList<Demande> m_d;
    int m_no = 0;
};
