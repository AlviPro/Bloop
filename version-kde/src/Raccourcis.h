// Bloop — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Bloop
#pragma once
#include <QObject>

// Raccourcis clavier valables partout, confiés à KDE : ils se modifient dans Configuration du système › Raccourcis.
class Raccourcis : public QObject
{
    Q_OBJECT
    Q_PROPERTY(bool actifs READ actifs WRITE setActifs NOTIFY change)
    Q_PROPERTY(QString ouvrir MEMBER m_ouvrir NOTIFY change) // touches actuelles, vide si KDE les a refusées
    Q_PROPERTY(QString question MEMBER m_question NOTIFY change)
public:
    using QObject::QObject;
    ~Raccourcis() override;
    void demarrer();
    bool actifs() const;
    void setActifs(bool oui);
    Q_INVOKABLE void modifier();
signals:
    void change();
    void presse(const QString &action);
private slots:
    void recu(const QString &composant, const QString &action, qlonglong moment);
    void touchesChangees(const QStringList &id);
private:
    void prendre();
    void lacher();
    QString m_ouvrir, m_question;
    bool m_pris = false;
};
