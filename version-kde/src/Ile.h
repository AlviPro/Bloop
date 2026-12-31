// Bloop — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Bloop
#pragma once
#include <QObject>
#include <QPointF>
#include <QPointer>
#include <QQuickWindow>
#include <QScreen>
#include <QTimer>
#include <QUrl>
#include <QVariantMap>

// Ce que QML ne sait pas faire : zone cliquable et flou KWin aux coins arrondis, démarrage automatique.
class Ile : public QObject
{
    Q_OBJECT
    Q_PROPERTY(bool demarrageAuto READ demarrageAuto WRITE setDemarrageAuto NOTIFY demarrageAutoChange)
    // Site ouvert dans une fenêtre du navigateur plutôt que dans l'île.
    Q_PROPERTY(QVariantMap navigateur READ navigateur NOTIFY dehorsChange) // IA -> oui ou non
    // IA qui ont un onglet, dans l'ordre.
    Q_PROPERTY(QStringList ias READ ias WRITE setIas NOTIFY iasChange)
    Q_PROPERTY(QUrl adresseMuse READ adresseMuse CONSTANT)
    Q_PROPERTY(QUrl adresseClaude READ adresseClaude CONSTANT)
    // Place de l'île : proportion de la largeur et de la hauteur libres, (0.5, 0) = en haut au milieu.
    Q_PROPERTY(QPointF place READ place WRITE setPlace NOTIFY placeChange)
    // Réglages simples : taille, zoom, epingle, langue, persos (sites et comptes ajoutés, en JSON).
    Q_PROPERTY(QVariantMap options READ options NOTIFY optionsChange)
    Q_PROPERTY(QScreen *ecran MEMBER m_ecran NOTIFY ecranChange)
public:
    using QObject::QObject;
    Q_INVOKABLE void zone(QQuickWindow *f, qreal x, qreal y, qreal l, qreal h, qreal rayon);
    Q_INVOKABLE void afficher(QQuickWindow *f);
    Q_INVOKABLE void ecrireEssai(const QString &chemin, const QString &texte);
    Q_INVOKABLE void ouvrirLien(const QString &lien);
    QVariantMap navigateur() const;
    QStringList ias() const;
    void setIas(const QStringList &l);
    // Dossier de session d'une page. Se déconnecter en donne un neuf : l'ancien est effacé une fois la page fermée.
    Q_INVOKABLE QString session(const QString &nom) const;
    Q_INVOKABLE void oublierSession(const QString &nom);
    static void effacerSessions();
    void reprendreOndine();
    Q_INVOKABLE QUrl adresseAutre(const QString &site) const;
    Q_INVOKABLE void setDehors(const QString &site, bool oui);
    Q_INVOKABLE void ouvrirFenetre(const QUrl &adresse);
    Q_INVOKABLE QString pressePapiers() const;
    Q_INVOKABLE QString selection() const; // texte sélectionné dans une autre application, sinon le dernier copié
    Q_INVOKABLE void copier(const QString &texte);
    Q_INVOKABLE bool lisible(const QString &chemin) const;
    Q_INVOKABLE void ouvrirFichier(const QString &chemin);
    Q_INVOKABLE void montrerFichier(const QString &chemin);
    QVariantMap options() const;
    Q_INVOKABLE void regler(const QString &nom, const QVariant &valeur);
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
    void iasChange();
    void optionsChange();
    void demandeQuestion();
    void essaiAction(const QString &nom, const QVariantList &valeurs);
    void demandeOuverture(const QString &page);
    void demandeFermeture();
    void demandeBascule();
    void essaiAutre(const QString &cle);
    void essaiValider();
    void essaiRetirer(const QString &cle);
    void essaiPage(const QString &site, const QString &js, const QString &sortie);
private:
    void placer();
    QPointer<QQuickWindow> m_fenetre;
    QTimer m_replacer;
    QScreen *m_ecran = nullptr;
};
