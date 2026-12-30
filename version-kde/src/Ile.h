#pragma once
#include <QObject>
#include <QPointF>
#include <QPointer>
#include <QQuickWindow>
#include <QScreen>
#include <QTimer>
#include <QUrl>

// Ce que QML ne sait pas faire : zone cliquable et flou KWin aux coins arrondis, démarrage automatique.
class Ile : public QObject
{
    Q_OBJECT
    Q_PROPERTY(bool demarrageAuto READ demarrageAuto WRITE setDemarrageAuto NOTIFY demarrageAutoChange)
    // Site ouvert dans une fenêtre du navigateur plutôt que dans l'île.
    Q_PROPERTY(bool museDehors READ museDehors NOTIFY dehorsChange)
    Q_PROPERTY(bool claudeDehors READ claudeDehors NOTIFY dehorsChange)
    Q_PROPERTY(bool autresDehors READ autresDehors NOTIFY dehorsChange)
    Q_PROPERTY(QUrl adresseMuse READ adresseMuse CONSTANT)
    Q_PROPERTY(QUrl adresseClaude READ adresseClaude CONSTANT)
    // Place de l'île : proportion de la largeur et de la hauteur libres, (0.5, 0) = en haut au milieu.
    Q_PROPERTY(QPointF place READ place WRITE setPlace NOTIFY placeChange)
    Q_PROPERTY(QScreen *ecran MEMBER m_ecran NOTIFY ecranChange)
public:
    using QObject::QObject;
    Q_INVOKABLE void zone(QQuickWindow *f, qreal x, qreal y, qreal l, qreal h, qreal rayon);
    Q_INVOKABLE void afficher(QQuickWindow *f);
    Q_INVOKABLE void ecrireEssai(const QString &chemin, const QString &texte);
    Q_INVOKABLE void ouvrirLien(const QString &lien);
    bool museDehors() const { return dehors("muse"); }
    bool claudeDehors() const { return dehors("claude"); }
    bool autresDehors() const { return dehors("autres"); }
    Q_INVOKABLE QUrl adresseAutre(const QString &site) const;
    Q_INVOKABLE void setDehors(const QString &site, bool oui);
    Q_INVOKABLE void ouvrirFenetre(const QUrl &adresse);
    Q_INVOKABLE QString pressePapiers() const;
    QUrl adresseMuse() const;
    QUrl adresseClaude() const;
    QPointF place() const;
    void setPlace(const QPointF &p);
    bool demarrageAuto() const;
    void setDemarrageAuto(bool oui);
signals:
    void demarrageAutoChange();
    void ecranChange();
    void placeChange();
    void dehorsChange();
    void demandeOuverture(const QString &page);
    void demandeFermeture();
    void demandeBascule();
    void essaiAutre(const QString &cle);
    void essaiPage(const QString &site, const QString &js, const QString &sortie);
private:
    static bool dehors(const QString &site);
    void placer();
    QPointer<QQuickWindow> m_fenetre;
    QTimer m_replacer;
    QScreen *m_ecran = nullptr;
};
