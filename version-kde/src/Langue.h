// Bloop — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Bloop
#pragma once
#include <QFile>
#include <QHash>
#include <QJsonDocument>
#include <QJsonObject>
#include <QLocale>
#include <QTranslator>

// Le français est la langue d'origine. L'anglais vient de donnees/anglais.js, commun aux deux versions de Bloop.
class Langue : public QTranslator
{
public:
    Langue()
    {
        QFile f(":/donnees/anglais.js");
        if (!f.open(QIODevice::ReadOnly))
            return;
        const QByteArray b = f.readAll();
        const qsizetype debut = b.indexOf("{\n"), fin = b.indexOf("\n}");
        const QJsonObject o = QJsonDocument::fromJson(b.mid(debut, fin + 2 - debut)).object();
        for (auto i = o.begin(); i != o.end(); ++i)
            m_mots[i.key()] = i->toString();
    }
    static bool anglais(const QString &choix)
    {
        return choix == "en" || (choix != "fr" && !QLocale::system().uiLanguages().value(0).startsWith("fr"));
    }
    bool isEmpty() const override { return false; }
    QString translate(const char *, const char *texte, const char *, int) const override { return m_mots.value(QString::fromUtf8(texte)); }
private:
    QHash<QString, QString> m_mots;
};
