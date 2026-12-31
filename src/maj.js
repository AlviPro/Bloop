// Bloop — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Bloop
'use strict'
// Mises à jour, prises dans les Releases GitHub du projet. Trois façons de faire, selon l'installation :
//   'seule'    Windows et AppImage : téléchargée en arrière-plan, installée à la fermeture ou d'un clic
//   'motdepasse' paquet .deb : téléchargée en arrière-plan, installée d'un clic, avec le mot de passe de l'ordinateur
//   'page'     Mac (le système refuse de remplacer une application non signée) et le reste : on ouvre la page de téléchargement
const PAGE = 'https://github.com/AlviPro/Bloop/releases/latest'
const DERNIERE = 'https://api.github.com/repos/AlviPro/Bloop/releases/latest'
const TOUTES_LES = 6 * 3600 * 1000

function plusRecente (a, b) { // a est-elle après b ?
  const [x, y] = [a, b].map(v => String(v).replace(/^v/, '').split('.').map(Number))
  if (x.length !== 3 || x.some(Number.isNaN)) return false
  const n = x.findIndex((c, i) => c !== y[i])
  return n >= 0 && x[n] > y[n]
}

// outil : electron-updater, ou null pour le mode 'page'. lireDerniere : renvoie le numéro de la dernière version publiée.
function creer ({ mode, version, outil, lireDerniere, ouvrirPage, auto, permis, change, annoncer }) {
  const etat = { mode, version, etape: '', nouvelle: '', part: 0 } // etape : '', 'cherche', 'ajour', 'dispo', 'telecharge', 'prete' ou 'erreur'
  let annoncee = '', depart, reprise
  const passer = (etape, plus = {}) => {
    Object.assign(etat, { etape }, plus)
    if ((etape === 'prete' || etape === 'dispo') && annoncee !== etat.nouvelle) {
      annoncee = etat.nouvelle
      annoncer(etape === 'prete' ? `Bloop ${etat.nouvelle} est prête` : `Bloop ${etat.nouvelle} est disponible`)
    }
    change()
  }
  const rater = err => { console.warn('Mise à jour :', err?.message ?? err); passer('erreur') }
  const regler = () => { if (outil) { outil.autoDownload = auto(); outil.autoInstallOnAppQuit = auto() && mode === 'seule' } }
  if (outil) {
    outil.allowDowngrade = false
    outil.on('update-available', i => passer(outil.autoDownload ? 'telecharge' : 'dispo', { nouvelle: i.version, part: 0 }))
    outil.on('update-not-available', () => passer('ajour'))
    outil.on('download-progress', p => { const part = Math.floor(p.percent); if (part !== etat.part) passer('telecharge', { part }) })
    outil.on('update-downloaded', i => passer('prete', { nouvelle: i.version }))
    outil.on('error', rater)
  }
  async function chercher () {
    if (['cherche', 'telecharge', 'prete'].includes(etat.etape)) return
    passer('cherche')
    regler()
    try {
      if (outil) { await outil.checkForUpdates(); return } // la suite arrive par ses évènements
      const n = String(await lireDerniere()).replace(/^v/, '')
      if (plusRecente(n, version)) passer('dispo', { nouvelle: n }); else passer('ajour')
    } catch (err) { rater(err) }
  }
  return {
    etat, chercher, regler,
    // Bouton des réglages : il fait avancer la mise à jour d'une étape.
    agir () {
      if (etat.etape === 'prete') { try { outil.quitAndInstall(true, true) } catch (err) { rater(err) } } else if (etat.etape === 'dispo') {
        if (!outil) return ouvrirPage(PAGE)
        passer('telecharge', { part: 0 })
        outil.downloadUpdate().catch(rater)
      } else chercher()
    },
    surveiller (delai = 30000) { // aucun contact avant le premier choix des IA, ni si les mises à jour automatiques sont coupées
      const passage = () => { if (auto() && permis()) chercher() }
      depart = setTimeout(passage, delai)
      reprise = setInterval(passage, TOUTES_LES)
    },
    arreter () { clearTimeout(depart); clearInterval(reprise) } // un minuteur encore actif empêche de se fermer sous Windows et Mac
  }
}
module.exports = { creer, plusRecente, DERNIERE }
