// Ondine — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Ondine
#pragma once
#include <QColor>
#include <QFileSystemWatcher>
#include <QObject>
#include <QTimer>

// Couleurs du jeu de couleurs KDE actif (ArchEpure Tahoe jour ou nuit), relues dès qu'il change.
class Theme : public QObject
{
    Q_OBJECT
    Q_PROPERTY(QColor fond MEMBER m_fond NOTIFY change)
    Q_PROPERTY(QColor surface MEMBER m_surface NOTIFY change)
    Q_PROPERTY(QColor relief MEMBER m_relief NOTIFY change)
    Q_PROPERTY(QColor texte MEMBER m_texte NOTIFY change)
    Q_PROPERTY(QColor texteDoux MEMBER m_texteDoux NOTIFY change)
    Q_PROPERTY(QColor accent MEMBER m_accent NOTIFY change)
    Q_PROPERTY(QColor positif MEMBER m_positif NOTIFY change)
    Q_PROPERTY(QColor attention MEMBER m_attention NOTIFY change)
    Q_PROPERTY(QColor negatif MEMBER m_negatif NOTIFY change)
    Q_PROPERTY(QColor selection MEMBER m_selection NOTIFY change)
    Q_PROPERTY(QColor surSelection MEMBER m_surSelection NOTIFY change)
    Q_PROPERTY(bool sombre MEMBER m_sombre NOTIFY change)
    Q_PROPERTY(QString mono MEMBER m_mono NOTIFY change)
public:
    explicit Theme(QObject *parent = nullptr);
signals:
    void change();
private:
    void lire();
    void surveiller();
    QString m_fichier;
    QFileSystemWatcher m_veille;
    QTimer m_delai;
    QColor m_fond, m_surface, m_relief, m_texte, m_texteDoux, m_accent, m_positif, m_attention, m_negatif, m_selection, m_surSelection;
    bool m_sombre = false;
    QString m_mono;
};
