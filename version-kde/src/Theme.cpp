// Ondine — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Ondine
#include "Theme.h"
#include <QFile>
#include <QFileInfo>
#include <QHash>
#include <QStandardPaths>
#include <QTextStream>

Theme::Theme(QObject *parent) : QObject(parent)
{
    const QString config = QStandardPaths::writableLocation(QStandardPaths::GenericConfigLocation);
    m_fichier = config + "/kdeglobals";
    m_delai.setSingleShot(true);
    m_delai.setInterval(250);
    connect(&m_delai, &QTimer::timeout, this, [this] { surveiller(); lire(); });
    connect(&m_veille, &QFileSystemWatcher::fileChanged, this, [this] { m_delai.start(); });
    connect(&m_veille, &QFileSystemWatcher::directoryChanged, this, [this] {
        // KConfig remplace le fichier : la surveillance de l'ancien est alors perdue.
        if (m_veille.files().isEmpty())
            m_delai.start();
    });
    if (QFileInfo::exists(config))
        m_veille.addPath(config);
    surveiller();
    lire();
}

void Theme::surveiller()
{
    if (m_veille.files().isEmpty() && QFileInfo::exists(m_fichier))
        m_veille.addPath(m_fichier);
}

void Theme::lire()
{
    QHash<QString, QString> v;
    QFile f(m_fichier);
    if (f.open(QIODevice::ReadOnly | QIODevice::Text)) {
        QTextStream flux(&f);
        QString groupe;
        while (!flux.atEnd()) {
            const QString l = flux.readLine().trimmed();
            if (l.startsWith('['))
                groupe = l;
            else if (const int i = l.indexOf('='); i > 0)
                v.insert(groupe + l.left(i), l.mid(i + 1));
        }
    }
    // Valeurs de repli : ArchEpure Tahoe Jour.
    auto couleur = [&v](const char *cle, QColor repli) {
        const QStringList c = v.value(QString::fromLatin1(cle)).split(',');
        return c.size() >= 3 ? QColor(c[0].toInt(), c[1].toInt(), c[2].toInt()) : repli;
    };
    m_fond = couleur("[Colors:Window]BackgroundNormal", QColor(243, 245, 249));
    m_surface = couleur("[Colors:View]BackgroundNormal", QColor(255, 255, 255));
    m_relief = couleur("[Colors:Button]BackgroundNormal", QColor(226, 231, 239));
    m_texte = couleur("[Colors:Window]ForegroundNormal", QColor(42, 47, 58));
    m_texteDoux = couleur("[Colors:Window]ForegroundInactive", QColor(93, 101, 116));
    m_accent = couleur("[Colors:Window]DecorationFocus", QColor(42, 102, 184));
    m_positif = couleur("[Colors:Window]ForegroundPositive", QColor(35, 112, 63));
    m_attention = couleur("[Colors:Window]ForegroundNeutral", QColor(138, 80, 5));
    m_negatif = couleur("[Colors:Window]ForegroundNegative", QColor(179, 48, 58));
    m_selection = couleur("[Colors:Selection]BackgroundNormal", QColor(47, 102, 171));
    m_surSelection = couleur("[Colors:Selection]ForegroundNormal", QColor(255, 255, 255));
    m_sombre = m_fond.lightnessF() < 0.5;
    m_mono = v.value("[General]fixed").section(',', 0, 0);
    if (m_mono.isEmpty())
        m_mono = QStringLiteral("monospace");
    emit change();
}
