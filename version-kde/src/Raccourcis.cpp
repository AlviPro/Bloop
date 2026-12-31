// Bloop — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Bloop
#include "Raccourcis.h"
#include <QDBusConnection>
#include <QDBusMessage>
#include <QDBusMetaType>
#include <QDBusReply>
#include <QKeySequence>
#include <QProcess>
#include <QSettings>
#include <QTimer>

static const QString SERVICE = QStringLiteral("org.kde.kglobalaccel"), CHEMIN = QStringLiteral("/kglobalaccel"), INTERFACE = QStringLiteral("org.kde.KGlobalAccel");

static QDBusMessage demander(const QString &methode, const QVariantList &arguments)
{
    QDBusMessage m = QDBusMessage::createMethodCall(SERVICE, CHEMIN, INTERFACE, methode);
    m.setArguments(arguments);
    return QDBusConnection::sessionBus().call(m, QDBus::Block, 2000);
}

static QStringList identite(const QString &action)
{
    return {"bloop", action, "Bloop", action == "ouvrir" ? Raccourcis::tr("Ouvrir ou fermer Bloop") : Raccourcis::tr("Demander à propos du texte sélectionné")};
}

Raccourcis::~Raccourcis() { lacher(); }
bool Raccourcis::actifs() const { return QSettings("bloop", "bloop").value("raccourcis", true).toBool(); }

void Raccourcis::demarrer()
{
    if (qEnvironmentVariableIsSet("BLOOP_ESSAI")) // les essais ne touchent pas aux raccourcis de la session
        return;
    qDBusRegisterMetaType<QList<int>>();
    QDBusConnection bus = QDBusConnection::sessionBus();
    bus.connect(SERVICE, "/component/bloop", "org.kde.kglobalaccel.Component", "globalShortcutPressed", this, SLOT(recu(QString,QString,qlonglong)));
    bus.connect(SERVICE, CHEMIN, INTERFACE, "yourShortcutsChanged", this, SLOT(touchesChangees(QStringList)));
    if (actifs())
        prendre();
}

void Raccourcis::prendre()
{
    m_pris = true;
    const auto un = [](const QString &action, int touche) {
        const QStringList id = identite(action);
        const auto touches = QVariant::fromValue(QList<int>{int(Qt::CTRL) | int(Qt::ALT) | touche});
        demander("doRegister", {id});
        demander("setShortcut", {id, touches, 8u}); // valeur par défaut
        const QDBusReply<QList<int>> r = demander("setShortcut", {id, touches, 2u}); // active ; un choix fait dans KDE l'emporte
        const int t = r.isValid() ? r.value().value(0) : 0;
        return t ? QKeySequence(QKeyCombination::fromCombined(t)).toString(QKeySequence::NativeText) : QString();
    };
    m_ouvrir = un("ouvrir", Qt::Key_B);
    m_question = un("question", Qt::Key_J);
    emit change();
}

void Raccourcis::lacher()
{
    if (!m_pris)
        return;
    m_pris = false;
    for (const char *a : {"ouvrir", "question"})
        demander("setInactive", {identite(a)});
}

void Raccourcis::setActifs(bool oui)
{
    QSettings("bloop", "bloop").setValue("raccourcis", oui);
    if (!qEnvironmentVariableIsSet("BLOOP_ESSAI"))
        oui ? prendre() : lacher();
    emit change();
}

void Raccourcis::modifier() { QProcess::startDetached("systemsettings", {"kcm_keys"}); }

void Raccourcis::recu(const QString &composant, const QString &action, qlonglong)
{
    if (composant == "bloop")
        emit presse(action);
}

void Raccourcis::touchesChangees(const QStringList &id)
{
    if (id.value(0) == "bloop" && m_pris)
        QTimer::singleShot(0, this, &Raccourcis::prendre); // relit les touches choisies
}
