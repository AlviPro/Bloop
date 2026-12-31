// Bloop — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Bloop
#include "Ile.h"
#include <KWindowEffects>
#include <QClipboard>
#include <QCoreApplication>
#include <QDBusConnection>
#include <QDBusMessage>
#include <QDesktopServices>
#include <QDir>
#include <QFile>
#include <QGuiApplication>
#include <QJsonArray>
#include <QJsonDocument>
#include <QJsonObject>
#include <QPainterPath>
#include <QProcess>
#include <QRegion>
#include <QSaveFile>
#include <QScreen>
#include <QRegularExpression>
#include <QSettings>
#include <QStandardPaths>
#include <QUrl>
#include <climits>

static QRegion arrondi(const QRectF &r, qreal rayon)
{
    QPainterPath p;
    p.addRoundedRect(r, rayon, rayon);
    return QRegion(p.toFillPolygon().toPolygon());
}

void Ile::zone(QQuickWindow *f, qreal x, qreal y, qreal l, qreal h, qreal rayon)
{
    if (!f || l < 1 || h < 1)
        return;
    // La zone cliquable déborde un peu pour que la languette au repos reste facile à viser.
    // Le reste de la surface, qui couvre l'écran, laisse passer les clics.
    f->setMask(QRect(qFloor(x) - 6, qFloor(y) - 6, qCeil(l) + 12, qCeil(h) + 12));
    KWindowEffects::enableBlurBehind(f, true, arrondi(QRectF(x + 1, y + 1, l - 2, h - 2), qMax(0., rayon - 1)));
}

// Écran prioritaire selon Plasma ; Qt sous Wayland n'en connaît pas toujours l'ordre.
static QScreen *ecranPrincipal()
{
    QFile f(QStandardPaths::writableLocation(QStandardPaths::GenericConfigLocation) + "/kwinoutputconfig.json");
    if (f.open(QIODevice::ReadOnly)) {
        QStringList noms; // index de sortie → connecteur
        QJsonArray configs;
        for (const QJsonValue &bloc : QJsonDocument::fromJson(f.readAll()).array()) {
            if (bloc["name"].toString() == "outputs")
                for (const QJsonValue &o : bloc["data"].toArray())
                    noms << o["connectorName"].toString();
            else if (bloc["name"].toString() == "setups")
                configs = bloc["data"].toArray();
        }
        const auto ecrans = QGuiApplication::screens();
        for (const QJsonValue &c : std::as_const(configs)) {
            QStringList actifs;
            QString premier;
            int mini = INT_MAX; // KWin numérote selon les cas à partir de 0 ou de 1
            for (const QJsonValue &o : c["outputs"].toArray()) {
                if (!o["enabled"].toBool())
                    continue;
                const QString nom = noms.value(o["outputIndex"].toInt(-1));
                actifs << nom;
                if (const int rang = o["priority"].toInt(INT_MAX); rang < mini) {
                    mini = rang;
                    premier = nom;
                }
            }
            // Seule la disposition qui correspond aux écrans branchés compte.
            if (actifs.size() != ecrans.size()
                || !std::all_of(ecrans.begin(), ecrans.end(), [&](QScreen *e) { return actifs.contains(e->name()); }))
                continue;
            for (QScreen *e : ecrans)
                if (e->name() == premier)
                    return e;
        }
    }
    return QGuiApplication::primaryScreen();
}

void Ile::afficher(QQuickWindow *f)
{
    m_fenetre = f;
    m_replacer.setSingleShot(true);
    m_replacer.setInterval(1500); // laisser KWin finir de réorganiser les écrans
    connect(&m_replacer, &QTimer::timeout, this, &Ile::placer);
    auto plusTard = [this] { m_replacer.start(); };
    connect(qGuiApp, &QGuiApplication::screenAdded, this, plusTard);
    connect(qGuiApp, &QGuiApplication::screenRemoved, this, [this, plusTard](QScreen *parti) {
        if (parti == m_ecran) {
            m_ecran = nullptr;
            emit ecranChange();
        }
        plusTard();
    });
    connect(qGuiApp, &QGuiApplication::primaryScreenChanged, this, plusTard);
    placer();
}

void Ile::placer()
{
    if (!m_fenetre)
        return;
    QScreen *e = ecranPrincipal();
    if (m_fenetre->isVisible() && m_ecran == e && m_fenetre->screen() == e)
        return;
    m_fenetre->hide(); // une surface « layer-shell » ne change pas d'écran une fois affichée
    m_ecran = e;
    emit ecranChange(); // LayerShellQt a sa propre propriété « screen », liée dans Main.qml
    m_fenetre->setScreen(e);
    m_fenetre->show();
}

void Ile::ouvrirLien(const QString &lien)
{
    const QUrl u(lien);
    if (u.scheme() == "https" || u.scheme() == "http")
        QDesktopServices::openUrl(u);
}

static void effacer(const QString &session)
{
    static const QRegularExpression simple("^[a-z0-9]+(-[a-z0-9]+)*$");
    if (!simple.match(session).hasMatch()) // jamais le dossier parent
        return;
    for (const auto lieu : {QStandardPaths::AppLocalDataLocation, QStandardPaths::CacheLocation})
        QDir(QStandardPaths::writableLocation(lieu) + "/QtWebEngine/" + session).removeRecursively();
}

QVariantMap Ile::navigateur() const
{
    QSettings r("bloop", "bloop");
    r.beginGroup("navigateur");
    QVariantMap m;
    for (const QString &k : r.childKeys())
        m[k] = r.value(k).toBool();
    return m;
}

QStringList Ile::ias() const
{
    const QSettings r("bloop", "bloop");
    const QStringList l = r.value("onglets/liste").toStringList();
    // Avant, Muse et Claude étaient fixes et seules les IA ajoutées étaient enregistrées.
    return l.isEmpty() ? QStringList{"muse", "claude"} + r.value("ias/liste").toStringList() : l;
}

void Ile::setIas(const QStringList &l)
{
    QSettings r("bloop", "bloop");
    r.setValue("onglets/liste", l);
    r.sync();
    emit iasChange();
}

void Ile::setDehors(const QString &site, bool oui)
{
    QSettings r("bloop", "bloop");
    r.setValue("navigateur/" + site, oui);
    r.sync();
    emit dehorsChange();
}

QString Ile::session(const QString &nom) const
{
    const int n = QSettings("bloop", "bloop").value("sessions/" + nom, 1).toInt();
    return n > 1 ? nom + '-' + QString::number(n) : nom;
}

void Ile::oublierSession(const QString &nom)
{
    QSettings r("bloop", "bloop");
    r.setValue("sessions-a-effacer", r.value("sessions-a-effacer").toStringList() << session(nom));
    r.setValue("sessions/" + nom, r.value("sessions/" + nom, 1).toInt() + 1);
    r.sync();
    // Le moteur web écrit encore un peu après la fermeture de la page ; ce qui resterait part au prochain démarrage.
    QTimer::singleShot(3000, this, [vieille = r.value("sessions-a-effacer").toStringList().last()] { effacer(vieille); });
}

void Ile::effacerSessions()
{
    QSettings r("bloop", "bloop");
    for (const QString &s : r.value("sessions-a-effacer").toStringList())
        effacer(s);
    r.remove("sessions-a-effacer");
}

QPointF Ile::place() const
{
    const QSettings r("bloop", "bloop");
    bool okX = false, okY = false;
    const double x = r.value("place/x", 0.5).toDouble(&okX), y = r.value("place/y", 0).toDouble(&okY);
    return okX && okY && qIsFinite(x) && qIsFinite(y) ? QPointF(qBound(0., x, 1.), qBound(0., y, 1.)) : QPointF(0.5, 0);
}

void Ile::setPlace(const QPointF &p)
{
    QSettings r("bloop", "bloop");
    r.setValue("place/x", p.x());
    r.setValue("place/y", p.y());
    r.sync();
    emit placeChange();
}

QString Ile::pressePapiers() const { return QGuiApplication::clipboard()->text().trimmed(); }

QString Ile::selection() const
{
    const QString s = QGuiApplication::clipboard()->text(QClipboard::Selection).trimmed();
    return (s.isEmpty() ? pressePapiers() : s).left(20000);
}

void Ile::copier(const QString &texte) { QGuiApplication::clipboard()->setText(texte); }

// Seuls les documents s'ouvrent d'un clic : ni programme, ni script.
bool Ile::lisible(const QString &chemin) const
{
    static const QRegularExpression doux("\\.(pdf|png|jpe?g|gif|webp|txt|md|csv|json|docx|xlsx|pptx|odt|ods|odp|mp3|wav|mp4|webm|zip)$", QRegularExpression::CaseInsensitiveOption);
    return doux.match(chemin).hasMatch();
}

void Ile::ouvrirFichier(const QString &chemin)
{
    if (lisible(chemin) && QFileInfo(chemin).isFile())
        QDesktopServices::openUrl(QUrl::fromLocalFile(chemin));
}

void Ile::montrerFichier(const QString &chemin)
{
    QDBusMessage m = QDBusMessage::createMethodCall("org.freedesktop.FileManager1", "/org/freedesktop/FileManager1", "org.freedesktop.FileManager1", "ShowItems");
    m << QStringList{QUrl::fromLocalFile(chemin).toString()} << QString();
    QDBusConnection::sessionBus().send(m);
}

QVariantMap Ile::options() const
{
    const QSettings r("bloop", "bloop");
    const double zoom = r.value("options/zoom", 1).toDouble();
    return {{"taille", r.value("options/taille", "normale").toString()}, {"zoom", zoom >= 0.5 && zoom <= 2 ? zoom : 1.}, {"epingle", r.value("options/epingle", false).toBool()},
            {"langue", r.value("options/langue", "auto").toString()}, {"persos", r.value("options/persos", "[]").toString()}};
}

void Ile::regler(const QString &nom, const QVariant &valeur)
{
    QSettings r("bloop", "bloop");
    r.setValue("options/" + nom, valeur);
    r.sync();
    emit optionsChange();
}

// Commande du navigateur par défaut, s'il sait ouvrir une fenêtre sans onglets (famille Chromium).
static QStringList commandeFenetre()
{
    QProcess p;
    p.start("xdg-settings", {"get", "default-web-browser"});
    if (!p.waitForFinished(3000))
        return {};
    const QString nom = QString::fromUtf8(p.readAllStandardOutput()).trimmed();
    const QString chemin = nom.isEmpty() ? QString() : QStandardPaths::locate(QStandardPaths::ApplicationsLocation, nom);
    QFile f(chemin);
    if (chemin.isEmpty() || !f.open(QIODevice::ReadOnly))
        return {};
    for (const QString &l : QString::fromUtf8(f.readAll()).split('\n')) {
        if (!l.startsWith("Exec="))
            continue;
        QStringList cmd = QProcess::splitCommand(l.mid(5));
        cmd.removeIf([](const QString &a) { return a.startsWith('%') || a.startsWith("@@"); });
        static const QStringList famille{"chrome", "chromium", "brave", "edge", "vivaldi"};
        const bool connu = std::any_of(famille.begin(), famille.end(), [&](const QString &n) { return l.contains(n, Qt::CaseInsensitive); });
        return connu ? cmd : QStringList(); // seule la première ligne Exec est l'action principale
    }
    return {};
}

void Ile::ouvrirFenetre(const QUrl &adresse)
{
    QStringList cmd = commandeFenetre();
    if (!cmd.isEmpty()) {
        const QString exe = cmd.takeFirst();
        if (QProcess::startDetached(exe, cmd << "--app=" + adresse.toString()))
            return;
    }
    ouvrirLien(adresse.toString());
}

// Les essais automatiques remplacent les sites par une page locale.
static QUrl adresse(const char *variable, const char *site)
{
    if (qEnvironmentVariableIsSet("BLOOP_ESSAI") && qEnvironmentVariableIsSet(variable))
        return QUrl(qEnvironmentVariable(variable));
    return QUrl(QString::fromLatin1(site));
}

QUrl Ile::adresseMuse() const { return adresse("BLOOP_MUSE_URL", "https://muse.ai/"); }
QUrl Ile::adresseClaude() const { return adresse("BLOOP_CLAUDE_URL", "https://claude.ai/"); }

QUrl Ile::adresseAutre(const QString &site) const { return adresse("BLOOP_AUTRE_URL", site.toLatin1().constData()); }

void Ile::ecrireEssai(const QString &chemin, const QString &texte)
{
    QFile f(chemin);
    if (qEnvironmentVariableIsSet("BLOOP_ESSAI") && f.open(QIODevice::WriteOnly))
        f.write(texte.toUtf8());
}

static QString fichierAuto()
{
    return QStandardPaths::writableLocation(QStandardPaths::GenericConfigLocation) + "/autostart/bloop.desktop";
}

// Bloop s'appelait Ondine : au premier démarrage, reprend ses réglages, ses connexions et son lancement automatique.
void Ile::reprendreOndine()
{
    for (const auto lieu : {QStandardPaths::GenericConfigLocation, QStandardPaths::GenericDataLocation, QStandardPaths::GenericCacheLocation}) {
        const QString racine = QStandardPaths::writableLocation(lieu);
        if (!QFile::exists(racine + "/bloop") && QFile::exists(racine + "/ondine") && !QDir().rename(racine + "/ondine", racine + "/bloop"))
            qWarning("Bloop : %s/ondine n'a pas pu être repris", qPrintable(racine));
    }
    const QString reglages = QStandardPaths::writableLocation(QStandardPaths::GenericConfigLocation) + "/bloop/";
    if (!QFile::exists(reglages + "bloop.conf"))
        QFile::rename(reglages + "ondine.conf", reglages + "bloop.conf");
    const QString ancienAuto = QFileInfo(fichierAuto()).path() + "/ondine.desktop";
    if (QFile::exists(ancienAuto)) {
        setDemarrageAuto(true);
        if (demarrageAuto())
            QFile::remove(ancienAuto);
    }
}

bool Ile::demarrageAuto() const { return QFile::exists(fichierAuto()); }

void Ile::setDemarrageAuto(bool oui)
{
    if (oui == demarrageAuto())
        return;
    if (oui) {
        QDir().mkpath(QFileInfo(fichierAuto()).path());
        QSaveFile f(fichierAuto());
        if (f.open(QIODevice::WriteOnly)) {
            f.write("[Desktop Entry]\nType=Application\nName=Bloop\nIcon=bloop\nExec=\""
                    + QCoreApplication::applicationFilePath().toUtf8() + "\"\nX-KDE-autostart-phase=2\n");
            f.commit();
        }
    } else {
        QFile::remove(fichierAuto());
    }
    emit demarrageAutoChange();
}
