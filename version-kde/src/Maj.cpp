// Bloop — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Bloop
#include "Maj.h"
#include <QCoreApplication>
#include <QDir>
#include <QDirIterator>
#include <QFileInfo>
#include <QJsonDocument>
#include <QJsonObject>
#include <QNetworkReply>
#include <QProcess>
#include <QRegularExpression>
#include <QSaveFile>
#include <QSettings>
#include <QStandardPaths>
#include <QVersionNumber>
#include <cstdio>

static bool essai() { return qEnvironmentVariableIsSet("BLOOP_ESSAI"); }

// Les essais automatiques remplacent GitHub par un serveur local.
static QUrl adresse(const char *chemin, const QString &site)
{
    const QString local = essai() ? qEnvironmentVariable("BLOOP_MAJ_URL") : QString();
    return QUrl(local.isEmpty() ? site : local + chemin);
}

static QString versionDe(const QByteArray &cmake)
{
    static const QRegularExpression re("project\\(bloop VERSION (\\d+\\.\\d+\\.\\d+)");
    return re.match(QString::fromUtf8(cmake)).captured(1);
}

Maj::Maj(QObject *parent) : QObject(parent)
{
    // Relevé tout de suite : une fois le programme remplacé, le système ne donne plus son vrai chemin.
    m_programme = QCoreApplication::applicationFilePath();
    const QFileInfo bin(QCoreApplication::applicationDirPath());
    m_prefixe = bin.path();
    m_possible = bin.fileName() == "bin" && bin.isWritable(); // pas depuis un dossier de compilation, ni une installation du système
    m_dossier = QStandardPaths::writableLocation(QStandardPaths::GenericCacheLocation) + "/bloop/maj";
    m_reseau.setTransferTimeout(60000);
    if (!m_possible || essai())
        return;
    const auto passage = [this] { if (automatique()) chercher(false); };
    connect(&m_depart, &QTimer::timeout, this, passage);
    connect(&m_reprise, &QTimer::timeout, this, passage);
    m_depart.setSingleShot(true);
    m_depart.start(30 * 1000);
    m_reprise.start(6 * 3600 * 1000);
}

Maj::~Maj()
{
    if (m_processus) { // fermeture pendant la compilation : on recommencera
        m_processus->disconnect(this);
        m_processus->kill();
        m_processus->waitForFinished(2000);
    }
}

QString Maj::version() const { return QCoreApplication::applicationVersion(); }
bool Maj::automatique() const { return QSettings("bloop", "bloop").value("maj/automatique", true).toBool(); }

void Maj::setAutomatique(bool oui)
{
    QSettings r("bloop", "bloop");
    r.setValue("maj/automatique", oui);
    r.sync();
    emit change();
    if (oui)
        chercher(false);
}

void Maj::passer(const QString &etape, const QString &probleme)
{
    m_etape = etape;
    m_probleme = probleme;
    if (!probleme.isEmpty())
        qWarning("Bloop : mise à jour impossible (%s)", qPrintable(probleme));
    emit change();
}

void Maj::agir()
{
    if (m_etape == "prete")
        redemarrer();
    else if (m_etape == "dispo")
        preparer();
    else
        chercher(true);
}

void Maj::lire(const QUrl &url, std::function<void(const QByteArray &)> suite)
{
    QNetworkRequest q(url);
    q.setHeader(QNetworkRequest::UserAgentHeader, "Bloop");
    QNetworkReply *r = m_reseau.get(q);
    connect(r, &QNetworkReply::finished, this, [this, r, suite] {
        r->deleteLater();
        if (r->error() == QNetworkReply::ContentNotFoundError)
            return passer("erreur", tr("cette version n'est pas encore prête pour KDE"));
        if (r->error() != QNetworkReply::NoError)
            return passer("erreur", tr("GitHub ne répond pas : vérifie ta connexion"));
        suite(r->readAll());
    });
}

void Maj::chercher(bool demande)
{
    if (!m_possible || m_etape == "cherche" || m_etape == "prepare" || m_etape == "prete")
        return;
    passer("cherche");
    lire(adresse("/derniere", "https://api.github.com/repos/AlviPro/Bloop/releases/latest"), [this, demande](const QByteArray &json) {
        m_etiquette = QJsonDocument::fromJson(json)["tag_name"].toString();
        static const QRegularExpression simple("^v\\d+\\.\\d+\\.\\d+$");
        if (!simple.match(m_etiquette).hasMatch())
            return passer("erreur", tr("réponse inattendue de GitHub"));
        // Cette version a son propre numéro : une publication qui ne la change pas ne fait rien recompiler.
        lire(adresse("/cmake", "https://raw.githubusercontent.com/AlviPro/Bloop/" + m_etiquette + "/version-kde/CMakeLists.txt"), [this, demande](const QByteArray &cmake) {
            const QString n = versionDe(cmake);
            if (n.isEmpty())
                return passer("erreur", tr("réponse inattendue de GitHub"));
            if (QVersionNumber::fromString(n) <= QVersionNumber::fromString(version()))
                return passer("ajour");
            m_nouvelle = n;
            // Une version qui n'a pas pu être compilée n'est retentée que sur un clic.
            if (automatique() && (demande || QSettings("bloop", "bloop").value("maj/ratee").toString() != n))
                return preparer();
            passer("dispo");
            if (!demande)
                emit annonce(tr("Bloop %1 est disponible").arg(n));
        });
    });
}

void Maj::preparer()
{
    for (const char *outil : {"cmake", "g++", "make", "tar", "openssl"})
        if (QStandardPaths::findExecutable(outil).isEmpty())
            return passer("erreur", tr("il manque l'outil « %1 »").arg(outil));
    passer("prepare");
    const QString base = "https://github.com/AlviPro/Bloop/releases/download/" + m_etiquette + "/bloop-kde.tar.gz";
    lire(adresse("/signature", base + ".sig"), [this, base](const QByteArray &signature) {
        lire(adresse("/archive", base), [this, signature](const QByteArray &a) { compiler(a, signature); });
    });
}

void Maj::lancer(const QString &programme, const QStringList &arguments, std::function<void()> suite, const QString &sinon)
{
    m_processus = new QProcess(this);
    QProcessEnvironment env = QProcessEnvironment::systemEnvironment();
    env.insert("DESTDIR", m_dossier + "/pret"); // seul « cmake --install » s'en sert
    env.insert("QT_QPA_PLATFORM", "offscreen"); // pour l'essai du nouveau programme
    m_processus->setProcessEnvironment(env);
    m_processus->setProcessChannelMode(QProcess::MergedChannels);
    m_processus->setStandardOutputFile(m_dossier + "/journal.txt", QIODevice::Append);
    connect(m_processus, &QProcess::finished, this, [this, suite, sinon](int code, QProcess::ExitStatus fin) {
        m_processus->deleteLater();
        m_processus = nullptr;
        if (fin == QProcess::NormalExit && code == 0)
            return suite();
        QSettings("bloop", "bloop").setValue("maj/ratee", m_nouvelle);
        passer("erreur", sinon);
    });
    // Priorité la plus basse : la compilation ne doit pas gêner. « nice » est toujours là, son absence serait vue comme un échec.
    connect(m_processus, &QProcess::errorOccurred, this, [this, sinon](QProcess::ProcessError e) {
        if (e != QProcess::FailedToStart)
            return;
        m_processus->deleteLater();
        m_processus = nullptr;
        passer("erreur", sinon);
    });
    m_processus->start("nice", QStringList{"-n", "19", programme} + arguments);
}

void Maj::compiler(const QByteArray &archive, const QByteArray &signature)
{
    QDir(m_dossier).removeRecursively();
    QDir().mkpath(m_dossier + "/source");
    QFile cle(essai() ? qEnvironmentVariable("BLOOP_MAJ_CLE") : QString(":/donnees/cle-publique.pem"));
    if (!cle.open(QIODevice::ReadOnly))
        return passer("erreur", tr("la signature n'a pas pu être vérifiée"));
    const auto ecrire = [this](const QString &nom, const QByteArray &contenu) {
        QSaveFile f(m_dossier + nom);
        return f.open(QIODevice::WriteOnly) && f.write(contenu) == contenu.size() && f.commit();
    };
    if (!ecrire("/source.tar.gz", archive) || !ecrire("/source.sig", signature) || !ecrire("/cle.pem", cle.readAll()))
        return passer("erreur", tr("pas assez de place sur le disque"));
    const QString source = m_dossier + "/source/version-kde", build = m_dossier + "/build", rate = tr("la compilation a échoué, ta version actuelle est gardée");
    // Rien n'est ouvert ni compilé sans la signature de la clé du projet, qui n'est pas sur GitHub.
    lancer("openssl", {"pkeyutl", "-verify", "-pubin", "-inkey", m_dossier + "/cle.pem", "-rawin", "-in", m_dossier + "/source.tar.gz", "-sigfile", m_dossier + "/source.sig"}, [=, this] {
    lancer("tar", {"-xzf", m_dossier + "/source.tar.gz", "-C", m_dossier + "/source", "--strip-components=1", "--wildcards", "*/version-kde/*"}, [=, this] {
        QFile c(source + "/CMakeLists.txt");
        if (!c.open(QIODevice::ReadOnly) || versionDe(c.readAll()) != m_nouvelle)
            return passer("erreur", tr("le code reçu n'est pas celui annoncé"));
        lancer("cmake", {"-S", source, "-B", build, "-DCMAKE_BUILD_TYPE=Release", "-DCMAKE_INSTALL_PREFIX=" + m_prefixe}, [=, this] {
            lancer("cmake", {"--build", build, "--parallel", "2"}, [=, this] {
                lancer("cmake", {"--install", build}, [=, this] {
                    lancer(m_dossier + "/pret" + m_prefixe + "/bin/bloop", {"--help"}, [this] { installer(); }, tr("la nouvelle version ne démarre pas, l'actuelle est gardée"));
                }, rate);
            }, rate);
        }, rate);
    }, tr("le téléchargement est incomplet"));
    }, tr("la signature de cette version n'est pas valable : rien n'a été installé"));
}

// Chaque fichier est copié à côté de l'ancien, puis le remplace d'un coup : une coupure ne laisse jamais un programme incomplet.
void Maj::installer()
{
    const QString pret = m_dossier + "/pret", avant = QStandardPaths::writableLocation(QStandardPaths::GenericDataLocation) + "/bloop/version-precedente";
    QStringList fichiers;
    for (QDirIterator i(pret + m_prefixe, QDir::Files, QDirIterator::Subdirectories); i.hasNext();)
        fichiers << i.next().mid(pret.size());
    QDir(avant).removeRecursively();
    QDir().mkpath(avant);
    const auto nettoyer = [&] { for (const QString &f : fichiers) QFile::remove(f + ".nouveau"); };
    for (const QString &f : fichiers) {
        QDir().mkpath(QFileInfo(f).path());
        QFile::remove(f + ".nouveau");
        if ((QFile::exists(f) && !QFile::copy(f, avant + '/' + QFileInfo(f).fileName())) || !QFile::copy(pret + f, f + ".nouveau")) {
            nettoyer();
            return passer("erreur", tr("pas assez de place sur le disque"));
        }
    }
    for (const QString &f : fichiers)
        if (std::rename(QFile::encodeName(f + ".nouveau").constData(), QFile::encodeName(f).constData()) != 0) {
            nettoyer();
            return passer("erreur", tr("les fichiers n'ont pas pu être remplacés"));
        }
    QDir(m_dossier).removeRecursively();
    QSettings("bloop", "bloop").remove("maj/ratee");
    if (!essai())
        QProcess::startDetached("kbuildsycoca6", {});
    passer("prete");
    emit annonce(tr("Bloop %1 est prête").arg(m_nouvelle));
}

void Maj::redemarrer()
{
    // La nouvelle attend la fin de celle-ci, sinon elle croirait que Bloop tourne déjà.
    const QString attendre = "while kill -0 \"$1\" 2>/dev/null; do sleep 0.2; done; exec \"$2\"";
    if (QProcess::startDetached("sh", {"-c", attendre, "bloop", QString::number(QCoreApplication::applicationPid()), m_programme}))
        QCoreApplication::quit();
}
