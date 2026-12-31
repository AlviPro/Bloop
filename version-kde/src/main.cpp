// Bloop — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Bloop
#include "Agents.h"
#include "Commun.h"
#include "Ile.h"
#include "Integrations.h"
#include "Langue.h"
#include "Maj.h"
#include "Raccourcis.h"
#include "Theme.h"
#include <QAction>
#include <QApplication>
#include <QJsonArray>
#include <QJsonDocument>
#include <QLibrary>
#include <QLocalSocket>
#include <QMenu>
#include <QMouseEvent>
#include <QNetworkAccessManager>
#include <QNetworkReply>
#include <QQmlApplicationEngine>
#include <QQmlContext>
#include <QQmlNetworkAccessManagerFactory>
#include <QQuickItem>
#include <QQuickStyle>
#include <QQuickWindow>
#include <QSystemTrayIcon>
#include <cstdio>

// Seules les vues web ont besoin du réseau : on le coupe pour le reste de l'interface.
class SansReseau : public QNetworkAccessManager
{
public:
    using QNetworkAccessManager::QNetworkAccessManager;
protected:
    QNetworkReply *createRequest(Operation, const QNetworkRequest &, QIODevice *) override
    {
        return QNetworkAccessManager::createRequest(GetOperation, QNetworkRequest(QUrl("data:,")), nullptr);
    }
};
class UsineSansReseau : public QQmlNetworkAccessManagerFactory
{
public:
    QNetworkAccessManager *create(QObject *parent) override { return new SansReseau(parent); }
};

// Pour les essais : un élément visible retrouvé par son nom, où qu'il soit.
static QQuickItem *chercher(QQuickItem *i, const QString &nom)
{
    if (!i->isVisible())
        return nullptr;
    if (i->objectName() == nom)
        return i;
    for (QQuickItem *e : i->childItems())
        if (QQuickItem *r = chercher(e, nom))
            return r;
    return nullptr;
}

int main(int argc, char **argv)
{
    // QtWebEngine doit être initialisé avant QApplication. Appel par nom : le paquet de développement
    // de QtWebEngine n'est pas nécessaire pour compiler, seul le module QML l'est pour s'exécuter.
    QLibrary web("Qt6WebEngineQuick", 6);
    if (auto init = reinterpret_cast<void (*)()>(web.resolve("_ZN16QtWebEngineQuick10initializeEv")))
        init();

    QApplication app(argc, argv);
    app.setApplicationName("bloop");
    app.setApplicationDisplayName("Bloop");
    app.setApplicationVersion(BLOOP_VERSION);
    app.setDesktopFileName("bloop");
    app.setQuitOnLastWindowClosed(false);
    app.setWindowIcon(QIcon(":/donnees/bloop.svg"));

    const QString mot = app.arguments().value(1);
    if (mot == "--help" || mot == "-h") {
        std::puts("bloop [ouvrir|fermer|basculer|quitter]\nSans argument : démarre Bloop, ou l'ouvre si elle tourne déjà.");
        return 0;
    }
    {
        QLocalSocket s;
        s.connectToServer(cheminSocket());
        if (s.waitForConnected(300)) {
            s.write(QJsonDocument(QJsonObject{{"commande", mot.isEmpty() ? "ouvrir" : mot}}).toJson(QJsonDocument::Compact) + '\n');
            s.waitForBytesWritten(1000);
            return 0;
        }
        if (mot == "fermer" || mot == "quitter")
            return 0;
    }

    Theme theme;
    Langue langue; // avant ce qui affiche du texte
    Agents agents;
    Integrations integrations;
    Ile ile;
    ile.reprendreOndine();
    Ile::effacerSessions();
    Maj maj;
    Raccourcis raccourcis;
    bool anglais = Langue::anglais(ile.options()["langue"].toString());
    if (anglais)
        app.installTranslator(&langue);
    QString erreur;
    if (!agents.ecouter(&erreur))
        qWarning("Bloop : suivi des agents indisponible (%s)", qPrintable(erreur));

    QQuickStyle::setStyle("Basic");
    QQuickWindow::setDefaultAlphaBuffer(true);
    UsineSansReseau usine;
    QQmlApplicationEngine moteur;
    moteur.setNetworkAccessManagerFactory(&usine);
    QQmlContext *c = moteur.rootContext();
    c->setContextProperty("Theme", &theme);
    c->setContextProperty("Agents", &agents);
    c->setContextProperty("Integrations", &integrations);
    c->setContextProperty("Ile", &ile);
    c->setContextProperty("Maj", &maj);
    c->setContextProperty("Raccourcis", &raccourcis);
    moteur.loadFromModule("Bloop", "Main");
    if (moteur.rootObjects().isEmpty())
        return 1;
    auto *fenetre = qobject_cast<QQuickWindow *>(moteur.rootObjects().first());

    QObject::connect(&agents, &Agents::commande, &ile, [&](const QJsonObject &o) {
        const QString q = o["commande"].toString();
        if (q == "ouvrir")
            emit ile.demandeOuverture(o["page"].toString());
        else if (q == "fermer")
            emit ile.demandeFermeture();
        else if (q == "basculer")
            emit ile.demandeBascule();
        else if (q == "quitter")
            app.quit();
        else if (qEnvironmentVariableIsSet("BLOOP_ESSAI")) { // pilotage par tests/essai.py
            if (q == "capture")
                fenetre->grabWindow().save(o["chemin"].toString());
            else if (q == "js")
                emit ile.essaiPage(o["site"].toString("muse"), o["js"].toString(), o["sortie"].toString());
            else if (q == "repondre")
                agents.repondre(agents.demande()["id"].toString(), o["option"].toString());
            else if (q == "dehors")
                ile.setDehors(o["site"].toString(), o["oui"].toBool());
            else if (q == "autre")
                emit ile.essaiAutre(o["cle"].toString());
            else if (q == "action")
                emit ile.essaiAction(o["nom"].toString(), o["valeurs"].toArray().toVariantList());
            else if (q == "maj")
                maj.agir();
            else if (q == "majauto")
                maj.setAutomatique(o["oui"].toBool());
            else if (q == "valider")
                emit ile.essaiValider();
            else if (q == "retirer")
                emit ile.essaiRetirer(o["cle"].toString());
            else if (q == "fenetre")
                ile.ouvrirFenetre(ile.adresseClaude());
            else if (q == "souris") { // geste simulé, en coordonnées de la fenêtre
                const QPointF p(o["x"].toDouble(), o["y"].toDouble());
                const QString g = o["geste"].toString();
                const auto type = g == "appuyer" ? QEvent::MouseButtonPress : g == "relacher" ? QEvent::MouseButtonRelease : QEvent::MouseMove;
                QMouseEvent e(type, p, fenetre->mapToGlobal(p), type == QEvent::MouseMove ? Qt::NoButton : Qt::LeftButton,
                              g == "appuyer" || g == "glisser" ? Qt::LeftButton : Qt::NoButton, Qt::NoModifier);
                if (g == "droit") {
                    for (const auto t : {QEvent::MouseButtonPress, QEvent::MouseButtonRelease}) {
                        QMouseEvent d(t, p, fenetre->mapToGlobal(p), Qt::RightButton, t == QEvent::MouseButtonPress ? Qt::RightButton : Qt::NoButton, Qt::NoModifier);
                        QCoreApplication::sendEvent(fenetre, &d);
                    }
                    return;
                }
                QCoreApplication::sendEvent(fenetre, &e);
            } else if (q == "etat") {
                const auto *i = fenetre->findChild<QQuickItem *>("ile");
                const auto *c = chercher(fenetre->contentItem(), o["cible"].toString("ile"));
                const QPointF m = c ? c->mapToScene(QPointF(c->width() / 2, c->height() / 2)) : QPointF(-1, -1);
                ile.ecrireEssai(o["sortie"].toString(), QJsonDocument(QJsonObject{{"x", i->x()}, {"y", i->y()}, {"l", i->width()}, {"h", i->height()},
                    {"forme", fenetre->property("forme").toString()}, {"onglet", fenetre->property("onglet").toString()}, {"ias", ile.ias().join(',')},
                    {"cx", m.x()}, {"cy", m.y()}, {"maj", maj.property("etape").toString()}, {"probleme", maj.property("probleme").toString()}, {"version", maj.version()}, {"annonce", fenetre->property("annonce").toString()}, {"ch", c ? c->height() : 0}, {"texte", c ? c->property("text").toString() : QString()}, {"L", fenetre->width()}, {"H", fenetre->height()}}).toJson());
            } else if (q == "suivi")
                integrations.basculer(o["agent"].toString(), o["oui"].toBool());
        }
    });

    QMenu menu;
    const auto remplir = [&] {
        menu.clear();
        menu.addAction("Muse", &ile, [&] { emit ile.demandeOuverture("muse"); });
        menu.addAction("Claude", &ile, [&] { emit ile.demandeOuverture("claude"); });
        menu.addAction(Ile::tr("Autres IA"), &ile, [&] { emit ile.demandeOuverture("autres"); });
        menu.addAction(Ile::tr("Poser une question"), &ile, [&] { emit ile.demandeOuverture("question"); });
        menu.addAction(Ile::tr("Réglages"), &ile, [&] { emit ile.demandeOuverture("reglages"); });
        menu.addSeparator();
        menu.addAction(Ile::tr("Quitter"), &app, &QApplication::quit);
    };
    remplir();
    QObject::connect(&ile, &Ile::optionsChange, &ile, [&] {
        const bool a = Langue::anglais(ile.options()["langue"].toString());
        if (a == anglais)
            return;
        anglais = a;
        a ? app.installTranslator(&langue) : app.removeTranslator(&langue);
        moteur.retranslate();
        remplir();
    });
    QObject::connect(&raccourcis, &Raccourcis::presse, &ile, [&](const QString &action) {
        action == "question" ? emit ile.demandeQuestion() : emit ile.demandeBascule();
    });
    raccourcis.demarrer();
    QSystemTrayIcon plateau(QIcon::fromTheme("bloop", app.windowIcon()));
    plateau.setToolTip("Bloop");
    plateau.setContextMenu(&menu);
    QObject::connect(&plateau, &QSystemTrayIcon::activated, &ile, [&](QSystemTrayIcon::ActivationReason r) {
        if (r == QSystemTrayIcon::Trigger)
            emit ile.demandeBascule();
    });
    plateau.show();
    return app.exec();
}
