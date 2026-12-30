// Ondine — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Ondine
#pragma once
#include <QJsonObject>
#include <QObject>

// Ajoute ou retire les hooks d'Ondine dans la configuration de Claude Code.
// Uniquement sur clic, avec copie de sauvegarde ; les autres réglages ne sont pas touchés.
class Integrations : public QObject
{
    Q_OBJECT
    Q_PROPERTY(bool claude READ claude NOTIFY change)
    Q_PROPERTY(QString message READ message NOTIFY change)
public:
    using QObject::QObject;
    bool claude() const { return installe("claude"); }
    QString message() const { return m_message; }
    Q_INVOKABLE bool basculer(const QString &agent, bool oui);
signals:
    void change();
private:
    static QString fichier(const QString &agent);
    static QJsonObject sansNous(QJsonObject racine);
    bool installe(const QString &agent) const;
    bool echec(const QString &m);
    QString m_message;
};
