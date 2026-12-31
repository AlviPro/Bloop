// Bloop — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Bloop
#pragma once
#include <QNetworkAccessManager>
#include <QObject>
#include <QTimer>
#include <functional>

class QProcess;

// Mises à jour : la dernière version publiée sur GitHub est téléchargée, compilée en arrière-plan, essayée,
// puis mise à la place de l'installée. Elle sert dès le prochain démarrage de Bloop ; l'ancienne est gardée de côté.
class Maj : public QObject
{
    Q_OBJECT
    Q_PROPERTY(bool possible READ possible CONSTANT)
    Q_PROPERTY(QString version READ version CONSTANT)
    Q_PROPERTY(QString etape MEMBER m_etape NOTIFY change) // "", cherche, ajour, dispo, prepare, prete ou erreur
    Q_PROPERTY(QString nouvelle MEMBER m_nouvelle NOTIFY change)
    Q_PROPERTY(QString probleme MEMBER m_probleme NOTIFY change)
    Q_PROPERTY(bool automatique READ automatique WRITE setAutomatique NOTIFY change)
public:
    explicit Maj(QObject *parent = nullptr);
    ~Maj() override;
    bool possible() const { return m_possible; }
    QString version() const;
    bool automatique() const;
    void setAutomatique(bool oui);
    Q_INVOKABLE void agir(); // bouton des réglages : fait avancer d'une étape
    void chercher(bool demande);
signals:
    void change();
    void annonce(const QString &texte);
private:
    void passer(const QString &etape, const QString &probleme = {});
    void lire(const QUrl &adresse, std::function<void(const QByteArray &)> suite);
    void lancer(const QString &programme, const QStringList &arguments, std::function<void()> suite, const QString &sinon);
    void preparer();
    void compiler(const QByteArray &archive, const QByteArray &signature);
    void installer();
    void redemarrer();
    QString m_etape, m_nouvelle, m_probleme, m_etiquette, m_programme, m_prefixe, m_dossier;
    bool m_possible = false;
    QNetworkAccessManager m_reseau;
    QTimer m_depart, m_reprise;
    QProcess *m_processus = nullptr;
};
