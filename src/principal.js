// Bloop — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Bloop
'use strict'
const { app, BrowserWindow, WebContentsView, Menu, Tray, clipboard, globalShortcut, ipcMain, nativeImage, net, screen, session, shell } = require('electron')
const fs = require('fs')
const path = require('path')
const { CATALOGUE: PROPOSEES, COMPTES, completer, valide, nouveauSite, nouveauCompte } = require('../version-kde/qml/Catalogue.js')
const { EN } = require('../version-kde/donnees/anglais.js')
const saisie = require('../version-kde/qml/Saisie.js')
const majs = require('./maj')

let CATALOGUE, IA // les IA proposées, plus les sites et comptes ajoutés
const ESSAI = app.isPackaged ? '' : process.env.ONDINE_ADRESSE_ESSAI || '' // remplace tous les sites pendant les essais
const WINDOWS = process.platform === 'win32' || (ESSAI && process.env.ONDINE_ESSAI_WINDOWS === '1')
const adresse = cle => ESSAI || IA[cle].url
const SITES_MAX = 4 // sites gardés ouverts en même temps, pour ménager la mémoire
const QUESTION_MAX = 3 // IA à qui poser la même question d'un coup
const TAILLES = { normale: [640, 824], grande: [840, 944], geante: [1060, 1064] }
const RACCOURCIS = { ouvrir: 'Control+Alt+B', question: 'Control+Alt+J' }
const LISIBLES = /\.(pdf|png|jpe?g|gif|webp|txt|md|csv|json|docx|xlsx|pptx|odt|ods|odp|mp3|wav|mp4|webm|zip)$/i // le reste (programmes, scripts…) ne s'ouvre pas d'un clic
const image = nom => path.join(__dirname, '..', 'ressources', nom)

let maj, fen, plateau, guet, zone = null, permission = null, minuteurRepli, minuteurAnnonce, dernierClic = 0, dernierEchap = 0, menuOuvert = false, minuteurAvis, glisse = false, priseCote = ''
const vues = new Map()       // cle -> { vue, pret, panne }
const nettoyages = new Set() // IA dont la session est en train d'être effacée
const annexes = new Set()    // fenêtres de connexion ouvertes par un site
const EN_HAUT = { ecran: null, x: 0.5, y: 0 } // place de la barre : écran, puis proportion de la largeur et de la hauteur libres
let reglages = { ias: [], dehors: {}, permissions: {}, place: EN_HAUT, maj: true, persos: [], taille: 'normale', zoom: 1, epingle: false, langue: 'auto', raccourcis: { ...RACCOURCIS } }
// onglet : une IA, 'autres' (en ajouter une), 'question', 'reglages' ou 'choix'. avis : bandeau de l'île. rempli : texte repris dans la page « question ».
const etat = { forme: 'languette', onglet: 'choix', annonce: '', annonceDe: null, avis: null, rempli: { n: 0, texte: '' }, pris: [] }
const PAGES = ['autres', 'question', 'reglages', 'choix']
function composer () {
  CATALOGUE = [...PROPOSEES, ...reglages.persos.map(completer)]
  IA = Object.fromEntries(CATALOGUE.map(i => [i.cle, i]))
}
composer()

// ---- langue : le français est la langue d'origine, l'anglais vient de anglais.js
function anglais () {
  if (reglages.langue !== 'auto') return reglages.langue === 'en'
  return !(ESSAI ? 'fr' : app.getPreferredSystemLanguages()[0] || app.getLocale()).toLowerCase().startsWith('fr')
}
const t = (s, ...valeurs) => valeurs.reduce((r, v, i) => r.replaceAll('%' + (i + 1), () => v), (anglais() && EN[s]) || s)

// ---- réglages
// L'application s'appelait Ondine jusqu'à la 2.4.1 : qui l'utilisait déjà garde son dossier, donc ses réglages et ses connexions.
function dossierDonnees (racine) {
  const ancien = path.join(racine, 'Ondine'), nouveau = path.join(racine, 'Bloop')
  const utilise = d => fs.existsSync(path.join(d, 'reglages.json'))
  return utilise(ancien) && !utilise(nouveau) ? ancien : nouveau
}
if (app.isPackaged) app.setPath('userData', dossierDonnees(app.getPath('appData')))
const fichier = () => path.join(app.getPath('userData'), 'reglages.json')
function lire () {
  try {
    const r = JSON.parse(fs.readFileSync(fichier(), 'utf8'))
    const persos = (Array.isArray(r.persos) ? r.persos : []).filter(valide)
    reglages.persos = persos
    composer()
    const garder = (nom, l) => l.includes(r[nom]) ? r[nom] : reglages[nom]
    const touches = n => typeof r.raccourcis?.[n] === 'string' ? r.raccourcis[n] : RACCOURCIS[n]
    reglages = { persos, taille: garder('taille', Object.keys(TAILLES)), zoom: zoomLu(r.zoom), epingle: r.epingle === true, langue: garder('langue', ['auto', 'fr', 'en']), raccourcis: { ouvrir: touches('ouvrir'), question: touches('question') }, ias: (Array.isArray(r.ias) ? r.ias : []).filter(c => Object.hasOwn(IA, c)), dehors: dehorsLu(r.dehors), permissions: { ...r.permissions }, place: placeLue(r.place), maj: r.maj !== false }
  } catch {} // premier démarrage, ou fichier illisible : on repose la question
}
// Avant la 2.2, un seul réglage valait pour toutes les IA autres que Muse et Claude.
function dehorsLu (d) {
  const { autres, ...reste } = { ...d }
  return autres ? { ...Object.fromEntries(PROPOSEES.filter(i => i.cle !== 'muse' && i.cle !== 'claude').map(i => [i.cle, true])), ...reste } : reste
}
const zoomLu = z => Number.isFinite(z) ? Math.min(2, Math.max(0.5, Math.round(z * 10) / 10)) : 1
const borner = n => Math.min(1, Math.max(0, n))
const placeLue = p => Number.isFinite(p?.x) && Number.isFinite(p?.y) ? { ecran: p.ecran ?? null, x: borner(p.x), y: borner(p.y) } : EN_HAUT
function ecrire () {
  fs.mkdirSync(path.dirname(fichier()), { recursive: true })
  fs.writeFileSync(fichier() + '.tmp', JSON.stringify(reglages, null, 2))
  fs.renameSync(fichier() + '.tmp', fichier())
}
const premier = () => reglages.ias.length === 0

// ---- lancement automatique
const autoLinux = () => path.join(app.getPath('appData'), 'autostart', 'ondine-bureau.desktop')
const auto = () => process.platform === 'linux' ? fs.existsSync(autoLinux()) : app.getLoginItemSettings().openAtLogin
function mettreAuto (oui, programme = process.env.APPIMAGE || process.execPath) {
  if (process.platform !== 'linux') return app.setLoginItemSettings({ openAtLogin: oui })
  if (!oui) return fs.rmSync(autoLinux(), { force: true })
  const exe = programme.replace(/(["`$\\])/g, '\\\\$1').replace(/%/g, '%%')
  fs.mkdirSync(path.dirname(autoLinux()), { recursive: true })
  fs.writeFileSync(autoLinux(), `[Desktop Entry]\nType=Application\nName=Bloop\nExec="${exe}" --ozone-platform=x11\nX-GNOME-Autostart-enabled=true\n`)
}

// ---- fenêtre
// La barre du haut mesure 92×7 (voir style.css). Windows refuse les fenêtres aussi petites et les agrandit :
// là-bas, elle est dessinée dans une fenêtre plus grande, invisible et traversée par la souris.
const BARRE = [92, 7]
const PASTILLE = [300, 56]
const FENETRE_BARRE = WINDOWS ? [200, 48] : [92, 8]
const PRES_DU_BORD = 48 // le pointeur à cette distance d'un côté de l'écran, la pastille passe à la verticale
// Contre le bord gauche ou droit, la barre et la pastille sont verticales : mêmes tailles, côtés échangés.
const cote = () => ({ 0: 'gauche', 1: 'droite' })[reglages.place.x] ?? ''
const tourner = t => cote() ? [t[1], t[0]] : t
function place (forme) {
  const p = reglages.place
  const e = (screen.getAllDisplays().find(d => d.id === p.ecran) || screen.getPrimaryDisplay()).workArea // écran débranché : le principal
  const [l, h] = { languette: tourner([BARRE[0], 8]), pastille: tourner(PASTILLE), panneau: [TAILLES[reglages.taille][0], Math.min(TAILLES[reglages.taille][1], e.height - 8)] }[forme]
  const largeur = Math.min(l, e.width)
  // Les mêmes proportions pour les trois formes : aucune ne sort de l'écran, et la pastille recouvre toujours la barre.
  const r = { x: Math.round(e.x + (e.width - largeur) * p.x), y: Math.round(e.y + (e.height - h) * p.y), width: largeur, height: h }
  if (forme !== 'languette') return r
  const [fl, fh] = tourner(FENETRE_BARRE), c = cote()
  if (c) return { x: c === 'droite' ? r.x + r.width - fl : r.x, y: r.y - (fh - r.height) / 2, width: fl, height: fh }
  return { x: r.x - (fl - r.width) / 2, y: r.y, width: fl, height: fh }
}
function cadreBarre (b) { // la barre dessinée dans la fenêtre b
  const [l, h] = tourner(BARRE), c = cote()
  return c ? [c === 'droite' ? b.x + b.width - l : b.x, b.y + (b.height - h) / 2, l, h] : [b.x + (b.width - l) / 2, b.y, l, h]
}
function former (forme) {
  etat.forme = forme
  const p = place(forme)
  fen.setBounds(p)
  const b = fen.getBounds()
  if (b.width !== p.width || (cote() && b.height !== p.height)) { // agrandie par le système : on la recale
    const part = { gauche: 0, droite: 1 }[cote()] ?? 0.5
    fen.setPosition(Math.round(p.x + (p.width - b.width) * part), cote() ? Math.round(p.y + (p.height - b.height) / 2) : p.y)
  }
  if (WINDOWS) guetter()
  disposer(); diffuser()
}
// Windows : la fenêtre de la barre ignore la souris, on suit donc le pointeur pour savoir s'il est dessus.
const dansCadre = (p, x, y, l, h) => p.x >= x && p.x < x + l && p.y >= y && p.y < y + h
function guetter () {
  fen.setIgnoreMouseEvents(etat.forme === 'languette')
  clearInterval(guet)
  if (etat.forme === 'panneau') return
  guet = setInterval(() => {
    if (fen.isDestroyed()) return clearInterval(guet)
    suivre(screen.getCursorScreenPoint())
  }, 80)
}
function suivre (pointeur) {
  if (glisse) return
  const b = fen.getBounds()
  if (etat.forme === 'languette' && dansCadre(pointeur, ...cadreBarre(b))) actions.survol(true)
  else if (etat.forme === 'pastille' && !etat.annonce && !dansCadre(pointeur, b.x, b.y, b.width, b.height)) actions.survol(false)
}
const repos = () => etat.annonce ? 'pastille' : 'languette'
function courante () { // IA dont le site doit être à l'écran
  if (etat.forme !== 'panneau') return null
  return IA[etat.onglet] && !reglages.dehors[etat.onglet] ? etat.onglet : null
}
function ouvrir (onglet) {
  if (premier()) onglet = 'choix'
  if (onglet) etat.onglet = onglet
  clearTimeout(minuteurRepli)
  if (glisse) actions.lacher()
  etat.annonce = ''
  charger()
  former('panneau')
  fen.show(); fen.focus()
  viser()
}
function fermer () {
  if (etat.forme !== 'panneau') return
  if (['choix', 'autres', 'question'].includes(etat.onglet) && !premier()) etat.onglet = premierOnglet()
  former(repos())
  fen.blur()
}
const basculer = () => etat.forme === 'panneau' ? fermer() : ouvrir()
function annoncer (texte, cle) {
  if (etat.forme === 'panneau' || !fen || fen.isDestroyed()) return
  Object.assign(etat, { annonce: texte, annonceDe: cle })
  former('pastille')
  clearTimeout(minuteurAnnonce)
  minuteurAnnonce = setTimeout(() => { etat.annonce = ''; if (etat.forme === 'pastille' && !glisse) former('languette') }, 6000)
}
// Bandeau dans l'île ; replié, la pastille l'annonce aussi.
function aviser (texte, cle, fichier = '') {
  etat.avis = { texte, fichier: !!fichier, lisible: LISIBLES.test(fichier) }
  etat.avis.chemin = fichier
  annoncer(texte, cle)
  clearTimeout(minuteurAvis)
  minuteurAvis = setTimeout(() => { etat.avis = null; diffuser() }, 30000)
  diffuser()
}
const premierOnglet = () => reglages.ias[0]

// ---- sites
function dans (cle, u) { // le site de l'IA et les pages de connexion restent dans l'île
  let l
  try { l = new URL(u) } catch { return false }
  if (ESSAI && l.origin === new URL(ESSAI).origin) return true
  return l.protocol === 'https:' && [...IA[cle].domaines, ...COMPTES].some(d => l.hostname === d || l.hostname.endsWith('.' + d))
}
const connexion = u => /^https:\/\/((auth|accounts?|accountscenter|login|signin)\.|[^/]+\/([^?#]*\/)?(log-?in|sign-?in|sign_in|auth|magic-link)\b)/.test(u)
const dehors = u => { if (/^https?:\/\//.test(u)) shell.openExternal(u) }

function preparerSession (cle) {
  const s = session.fromPartition('persist:' + cle)
  if (s.ondine) return s
  s.ondine = true
  const cleDe = (nom, d) => cle + ':' + nom + (d?.mediaTypes?.length ? ':' + [...d.mediaTypes].sort().join('+') : '')
  const sures = ['clipboard-sanitized-write', 'storage-access', 'top-level-storage-access']
  const noms = { notifications: '%1 veut t\'envoyer des notifications', geolocation: '%1 veut connaître ta position', 'clipboard-read': '%1 veut lire ton presse-papiers' }
  s.setPermissionRequestHandler((_wc, nom, rappel, d) => {
    if (!dans(cle, d.requestingUrl || '')) return rappel(false)
    if (sures.includes(nom)) return rappel(true)
    const k = cleDe(nom, d)
    if (reglages.permissions[k]) return rappel(true)
    const media = { audio: '%1 veut utiliser ton micro', video: '%1 veut utiliser ta caméra', 'audio+video': '%1 veut utiliser ton micro et ta caméra' }[[...(d.mediaTypes || [])].sort().join('+')]
    const quoi = nom === 'media' ? media : noms[nom]
    if (!quoi || permission) return rappel(false)
    permission = { cle, k, rappel, texte: t(quoi, new URL(d.requestingUrl).hostname) }
    if (etat.forme !== 'panneau') annoncer(t('%1 demande une autorisation', IA[cle].nom), cle)
    diffuser()
  })
  s.setPermissionCheckHandler((_wc, nom, origine, d) => dans(cle, origine) && (sures.includes(nom) ||
    Object.keys(reglages.permissions).some(k => k === cle + ':' + nom || (nom === 'media' && k.startsWith(cle + ':media:') && k.includes(d?.mediaType)))))
  s.on('will-download', (_e, d) => {
    let reprises = 0
    const rate = () => aviser(t("Le téléchargement de %1 n'a pas abouti", d.getFilename()), cle)
    d.on('updated', (_e2, suite) => { // coupure : une reprise, puis on le dit
      if (suite !== 'interrupted') return
      setImmediate(() => { if (d.canResume() && !reprises++) d.resume(); else { rate(); d.cancel() } }) // pas pendant l'évènement lui-même
    })
    d.once('done', (_e2, fin) => {
      if (fin === 'completed') aviser(t('Téléchargé · %1', d.getFilename()), cle, d.getSavePath())
      else if (fin === 'interrupted') rate()
    })
  })
  return s
}
function repondre (oui) {
  const p = permission
  if (!p) return
  permission = null
  if (oui) { reglages.permissions[p.k] = true; ecrire() }
  p.rappel(oui)
  diffuser()
}

function creer (cle) {
  const vue = new WebContentsView({ webPreferences: { session: preparerSession(cle), sandbox: true, contextIsolation: true, nodeIntegration: false } })
  const v = { vue, pret: false, panne: '' }
  const c = vue.webContents
  vues.set(cle, v)
  vue.setBorderRadius(16)
  vue.setVisible(false)
  fen.contentView.addChildView(vue)
  const maj = () => { if (vues.get(cle) === v) { disposer(); diffuser() } }
  const montrer = () => { if (!v.pret) { v.pret = true; maj(); if (courante() === cle) viser() } }
  c.on('dom-ready', () => { c.setZoomFactor(reglages.zoom); montrer() })
  c.on('context-menu', (_e, p) => menuSite(c, p))
  v.lent = setTimeout(montrer, 5000)
  c.on('did-navigate', maj)
  c.on('did-navigate-in-page', maj)
  c.on('did-fail-load', (_e, code, texte, _u, principal) => { if (principal && code !== -3) { v.panne = texte || t('Site injoignable'); maj() } })
  c.on('render-process-gone', (_e, d) => { if (d.reason !== 'clean-exit') { v.panne = t("La page s'est arrêtée."); maj() } })
  c.on('input-event', (_e, i) => { if (i.type === 'mouseDown' || i.type === 'mouseUp') dernierClic = Date.now() })
  // Échap va d'abord au site, qui peut fermer sa propre fenêtre ; une deuxième pression rapprochée ferme l'île.
  c.on('before-input-event', (e, i) => {
    if (i.type !== 'keyDown') return
    if (i.key === 'Escape' && !i.isAutoRepeat) {
      if (Date.now() - dernierEchap < 1000) { e.preventDefault(); dernierEchap = 0; fermer() } else dernierEchap = Date.now()
    }
    const pas = (process.platform === 'darwin' ? i.meta : i.control) && !i.alt && { '+': 0.1, '=': 0.1, '-': -0.1, 0: 0 }[i.key]
    if (typeof pas === 'number') { e.preventDefault(); actions.zoom(pas ? reglages.zoom + pas : 1) }
  })
  // Un lien vers un autre site part dans le navigateur, sauf au milieu d'une connexion.
  c.on('will-navigate', e => {
    if (!/^https?:/.test(e.url)) e.preventDefault()
    else if (!dans(cle, e.url) && !connexion(c.getURL())) { e.preventDefault(); dehors(e.url) }
  })
  c.setWindowOpenHandler(({ url }) => {
    if (url && url !== 'about:blank' && !dans(cle, url)) { dehors(url); return { action: 'deny' } }
    return { action: 'allow', overrideBrowserWindowOptions: { width: 500, height: 680, alwaysOnTop: true, autoHideMenuBar: true, title: IA[cle].nom, icon: image('icone.png') } }
  })
  c.on('did-create-window', f => {
    annexes.add(f); f.ondine = cle
    f.once('closed', () => { annexes.delete(f); if (etat.forme === 'panneau') fen.focus() })
    f.webContents.setWindowOpenHandler(({ url }) => { dehors(url); return { action: 'deny' } })
  })
  c.loadURL(adresse(cle)).catch(() => {}) // l'échec est traité par did-fail-load
}
function liberer (cle) {
  const v = vues.get(cle)
  if (!v) return
  if (permission?.cle === cle) repondre(false)
  clearTimeout(v.lent)
  vues.delete(cle)
  fen.contentView.removeChildView(v.vue)
  v.vue.webContents.close()
}
// Menu du clic droit dans un site
function menuSite (c, p) {
  const o = [], ligne = (label, click, enabled = true) => o.push({ label, click, enabled }), trait = () => { if (o.length && o.at(-1).type !== 'separator') o.push({ type: 'separator' }) }
  for (const mot of p.dictionarySuggestions.slice(0, 5)) ligne(mot, () => c.replaceMisspelling(mot))
  if (p.misspelledWord) ligne(t('Ajouter au dictionnaire'), () => c.session.addWordToSpellCheckerDictionary(p.misspelledWord))
  trait()
  if (/^https?:/.test(p.linkURL)) { ligne(t('Ouvrir le lien dans le navigateur'), () => dehors(p.linkURL)); ligne(t('Copier le lien'), () => clipboard.writeText(p.linkURL)); trait() }
  if (p.mediaType === 'image' && p.hasImageContents) { ligne(t("Copier l'image"), () => c.copyImageAt(p.x, p.y)); ligne(t("Enregistrer l'image…"), () => { dernierClic = Date.now(); c.downloadURL(p.srcURL) }); trait() }
  if (p.isEditable) ligne(t('Couper'), () => c.cut(), p.editFlags.canCut)
  if (p.isEditable || p.selectionText) ligne(t('Copier'), () => c.copy(), p.editFlags.canCopy)
  if (p.isEditable) ligne(t('Coller'), () => c.paste(), p.editFlags.canPaste)
  if (p.selectionText.trim()) ligne(t('Demander à une autre IA'), () => poser(p.selectionText))
  trait()
  ligne(t('Tout sélectionner'), () => c.selectAll())
  ligne(t('Recharger la page'), recharger)
  menuOuvert = true
  const m = Menu.buildFromTemplate(o)
  m.popup({ window: fen, callback: () => { menuOuvert = false; clearTimeout(minuteurRepli) } })
  return m
}

function charger (cle = etat.onglet) {
  if (!IA[cle] || reglages.dehors[cle] || nettoyages.has(cle)) return
  const v = vues.get(cle)
  if (v) { vues.delete(cle); vues.set(cle, v) } else creer(cle) // la plus récente en dernier
  for (const c of [...vues.keys()].slice(0, -SITES_MAX)) liberer(c)
}
function disposer () {
  const cle = courante()
  for (const [k, v] of vues) {
    const visible = k === cle && v.pret && !v.panne && !!zone
    if (zone) v.vue.setBounds(zone) // même cachée : une question peut y être déposée
    v.vue.setVisible(visible)
  }
}
function viser () {
  const v = vues.get(courante())
  if (v?.pret && !v.panne) v.vue.webContents.focus()
  else fen.webContents.focus()
}
function recharger () {
  const cle = courante()
  if (cle) { liberer(cle); creer(cle); disposer() }
}
function coller () {
  const cle = courante(), v = vues.get(cle), t = clipboard.readText().trim()
  if (!v) return
  if (/^https:\/\/\S+$/.test(t)) { if (dans(cle, t)) v.vue.webContents.loadURL(t).catch(() => {}) } else if (t) { v.vue.webContents.focus(); v.vue.webContents.paste() }
}

// ---- question posée à une ou plusieurs IA
function poser (texte) { // ouvre la page « question », avec ce texte
  if (premier()) return ouvrir()
  if (texte?.trim()) etat.rempli = { n: etat.rempli.n + 1, texte: texte.trim().slice(0, 20000) }
  ouvrir('question')
}
async function deposer (cle, texte, envoyer) {
  let vu = 0
  for (const debut = Date.now(); Date.now() - debut < 25000;) {
    await new Promise(ok => setTimeout(ok, 600))
    const v = vues.get(cle)
    if (!v || v.panne) break
    if (!v.pret || v.vue.webContents.isLoadingMainFrame() || ++vu < 2) continue // le temps que la page s'installe
    if (await v.vue.webContents.executeJavaScript(saisie.code(texte, envoyer), true).catch(() => '') === 'ok') return true
  }
  clipboard.writeText(texte)
  aviser(t("%1 n'est pas prête : ta question est copiée, colle-la toi-même.", IA[cle]?.nom ?? cle), cle)
  return false
}

// ---- raccourcis clavier, valables partout
function raccourcir () {
  globalShortcut.unregisterAll()
  const faire = { ouvrir: basculer, question: () => poser(clipboard.readText(process.platform === 'linux' ? 'selection' : 'clipboard') || clipboard.readText()) }
  etat.pris = Object.keys(faire).filter(n => {
    if (!reglages.raccourcis[n]) return false
    try { return !globalShortcut.register(reglages.raccourcis[n], faire[n]) } catch { return true }
  })
}
async function vider (cle) { // efface la session d'une IA dans l'île
  const s = preparerSession(cle)
  await s.clearStorageData()
  await Promise.all([s.clearCache(), s.clearAuthCache(), s.cookies.flushStore()])
}
function oublierPermissions (cle) { for (const k of Object.keys(reglages.permissions)) if (k.startsWith(cle + ':')) delete reglages.permissions[k] }
function ajouterPerso (p) {
  if (!p) return
  reglages.persos.push(p)
  composer(); ecrire()
  actions.ajouter(p.cle)
}

// ---- ce que l'interface peut demander
const actions = {
  question ({ texte, ias, envoyer }) {
    const cles = reglages.ias.filter(c => Array.isArray(ias) && ias.includes(c) && !reglages.dehors[c]).slice(0, QUESTION_MAX)
    if (typeof texte !== 'string' || !texte.trim() || !cles.length) return
    for (const c of [...cles].reverse()) charger(c)
    ouvrir(cles[0])
    return Promise.all(cles.map(c => deposer(c, texte.trim(), envoyer)))
  },
  site ({ nom, adresse }) { ajouterPerso(nouveauSite(String(nom), String(adresse), reglages.persos)) },
  compte ({ cle, nom }) { ajouterPerso(nouveauCompte(cle, String(nom), reglages.persos)) },
  async oublier (cle) { // un site ou un compte ajouté : retiré pour de bon, avec sa connexion
    if (!reglages.persos.some(p => p.cle === cle) || (reglages.ias.includes(cle) && reglages.ias.length < 2)) return
    actions.retirer(cle)
    liberer(cle)
    for (const f of annexes) if (f.ondine === cle) f.destroy()
    reglages.persos = reglages.persos.filter(p => p.cle !== cle)
    delete reglages.dehors[cle]
    oublierPermissions(cle); composer(); ecrire(); diffuser()
    try { await vider(cle) } catch (e) { console.warn('Session non effacée :', e.message) }
  },
  interdire (k) { // retire une autorisation ; le site est fermé, pour couper un micro encore ouvert
    if (!Object.hasOwn(reglages.permissions, k)) return
    delete reglages.permissions[k]
    ecrire(); liberer(k.split(':')[0]); diffuser()
  },
  taille (nom) { if (Object.hasOwn(TAILLES, nom)) { reglages.taille = nom; ecrire(); former(etat.forme) } },
  zoom (z) {
    reglages.zoom = zoomLu(z)
    for (const v of vues.values()) v.vue.webContents.setZoomFactor(reglages.zoom)
    ecrire(); diffuser()
  },
  epingler (oui) { reglages.epingle = !!oui; ecrire(); diffuser() },
  langue (l) { if (['auto', 'fr', 'en'].includes(l)) { reglages.langue = l; ecrire(); menuPlateau(); diffuser() } },
  capturer (oui) { if (oui) globalShortcut.unregisterAll(); else raccourcir(); diffuser() }, // pendant qu'on tape un nouveau raccourci
  raccourci ({ nom, touches }) {
    if (!Object.hasOwn(RACCOURCIS, nom) || typeof touches !== 'string') return
    reglages.raccourcis[nom] = touches
    ecrire(); raccourcir(); diffuser()
  },
  avis (quoi) {
    const f = etat.avis?.chemin
    if (quoi === 'dossier' && f) shell.showItemInFolder(f)
    if (quoi === 'ouvrir' && etat.avis?.lisible) shell.openPath(f)
    etat.avis = null; diffuser()
  },
  deposer () { if (etat.forme !== 'panneau') { dernierClic = Date.now(); ouvrir(IA[etat.onglet] ? null : premierOnglet()) } }, // un fichier survole la barre

  zone (r) { zone = r && { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) }; disposer() },
  survol (oui) { if (etat.forme !== 'panneau' && !glisse) former(oui || etat.annonce ? 'pastille' : 'languette') },
  glisser (prise) { // prise : point de la pastille tenu par la souris
    if (etat.forme !== 'pastille' || !Number.isFinite(prise?.x) || !Number.isFinite(prise?.y)) return
    const avant = cote()
    if (!glisse) { glisse = true; priseCote = avant }
    const s = screen.getCursorScreenPoint(), d = screen.getDisplayNearestPoint(s), e = d.workArea
    const bord = s.x - e.x < PRES_DU_BORD ? 0 : e.x + e.width - s.x <= PRES_DU_BORD ? 1 : null
    // La prise a été mesurée dans l'autre sens si la pastille a tourné depuis.
    const [px, py] = (bord === null) === !priseCote ? [prise.x, prise.y] : [prise.y, prise.x]
    const [l, h] = bord === null ? PASTILLE : [PASTILLE[1], PASTILLE[0]]
    const x = bord ?? Math.min(0.9999, Math.max(0.0001, (s.x - px - e.x) / Math.max(1, e.width - l))) // 0 et 1 veulent dire « verticale »
    reglages.place = { ecran: d.id, x, y: borner((s.y - py - e.y) / Math.max(1, e.height - h)) }
    fen.setBounds(place('pastille'))
    if (cote() !== avant) diffuser()
  },
  lacher () {
    if (!glisse) return
    glisse = false
    // Tout près d'un bord ou du milieu, la barre s'y colle.
    const e = screen.getDisplayMatching(fen.getBounds()).workArea, p = reglages.place
    const coller = (n, libre, reperes) => reperes.find(r => Math.abs(n - r) * libre < 16) ?? n
    const x = cote() ? p.x : coller(p.x, e.width - PASTILLE[0], [0, 0.5, 1])
    let y = p.y, libre = e.height - (cote() ? PASTILLE[0] : PASTILLE[1])
    if (!cote() && (x === 0 || x === 1)) { // elle tourne en se collant : son milieu reste à la même hauteur
      const milieu = y * libre + PASTILLE[1] / 2
      libre = e.height - PASTILLE[0]
      y = borner((milieu - PASTILLE[0] / 2) / Math.max(1, libre))
    }
    reglages.place = { ...p, x, y: coller(y, libre, [0, 1]) }
    ecrire()
    if (etat.forme !== 'pastille') return
    diffuser()
    const b = place('pastille')
    former(dansCadre(screen.getCursorScreenPoint(), b.x, b.y, b.width, b.height) ? 'pastille' : repos())
  },
  recentrer () { reglages.place = EN_HAUT; ecrire(); former(etat.forme) },
  ouvrir () { ouvrir(etat.annonce && etat.annonceDe === 'reglages' ? 'reglages' : etat.annonce ? (premier() || reglages.ias.includes(etat.annonceDe) ? etat.annonceDe : null) : null) },
  fermer,
  onglet (nom) {
    if (![...reglages.ias, ...PAGES].includes(nom) || premier()) return
    ouvrir(nom)
  },
  retirer (cle) { // la connexion est gardée : l'IA se retrouve telle quelle si on la rajoute
    const n = reglages.ias.indexOf(cle)
    if (n < 0 || reglages.ias.length < 2) return
    reglages.ias = reglages.ias.filter(c => c !== cle)
    ecrire(); liberer(cle); menuPlateau()
    if (etat.onglet === cle) ouvrir(reglages.ias[Math.min(n, reglages.ias.length - 1)]); else diffuser()
  },
  classer (liste) {
    if (!Array.isArray(liste)) return
    const ordre = [...new Set(liste)].filter(c => reglages.ias.includes(c))
    reglages.ias = [...ordre, ...reglages.ias.filter(c => !ordre.includes(c))]
    ecrire(); menuPlateau(); diffuser()
  },
  // Efface la session de cette IA dans l'île (cookies, stockage, cache), puis rouvre son site pour changer de compte.
  async deconnecter (cle) {
    if (!reglages.ias.includes(cle) || reglages.dehors[cle] || nettoyages.has(cle)) return
    nettoyages.add(cle)
    oublierPermissions(cle); ecrire()
    try {
      for (const f of annexes) if (f.ondine === cle) f.destroy()
      const c = vues.get(cle)?.vue.webContents
      const fini = c && new Promise(ok => { c.once('destroyed', ok); setTimeout(ok, 2000) }) // une page encore ouverte pourrait réécrire sa session
      liberer(cle)
      ouvrir(cle)
      await fini
      await vider(cle)
    } catch (e) { console.warn('Déconnexion incomplète :', e.message) } finally { nettoyages.delete(cle) }
    if (etat.onglet === cle) { charger(); disposer(); diffuser() }
  },
  ajouter (cle) { if (Object.hasOwn(IA, cle) && !reglages.ias.includes(cle)) actions.choisir([...reglages.ias, cle]) },
  choisir (liste) {
    if (!Array.isArray(liste)) return
    // Les onglets déjà là gardent leur place ; les nouveaux arrivent à la suite.
    const nouvelles = CATALOGUE.map(i => i.cle).filter(c => liste.includes(c) && !reglages.ias.includes(c))
    const ias = [...reglages.ias.filter(c => liste.includes(c)), ...nouvelles]
    if (!ias.length) return
    reglages.ias = ias
    ecrire()
    for (const c of [...vues.keys()]) if (!ias.includes(c)) liberer(c)
    menuPlateau()
    ouvrir(nouvelles[0] ?? premierOnglet())
  },
  dehors ({ nom, oui }) {
    if (!reglages.ias.includes(nom)) return
    reglages.dehors[nom] = !!oui
    ecrire()
    if (oui) liberer(nom); else charger()
    disposer(); diffuser()
  },
  lancer () { const c = etat.onglet; if (IA[c]) { dehors(adresse(c)); fermer() } },
  auto (oui) { mettreAuto(!!oui); diffuser() },
  majAuto (oui) { reglages.maj = !!oui; ecrire(); maj?.regler(); if (oui) maj?.chercher(); diffuser() },
  maj () { maj?.agir() },
  recharger, coller, repondre
}
function diffuser () {
  if (!fen || fen.isDestroyed()) return
  const cle = courante(), v = vues.get(cle)
  fen.webContents.send('etat', {
    ...etat, avis: etat.avis && { ...etat.avis, chemin: undefined }, permissions: Object.keys(reglages.permissions).filter(k => IA[k.split(':')[0]]), persos: reglages.persos, anglais: anglais(), langue: reglages.langue, taille: reglages.taille, zoom: reglages.zoom, epingle: reglages.epingle, raccourcis: reglages.raccourcis, questionMax: QUESTION_MAX, maj: maj && { ...maj.etat, auto: reglages.maj }, cote: cote(), premier: premier(), ias: reglages.ias, dehors: reglages.dehors, auto: auto(), deplacee: reglages.place.x !== EN_HAUT.x || reglages.place.y !== EN_HAUT.y || (reglages.place.ecran !== null && reglages.place.ecran !== screen.getPrimaryDisplay().id), catalogue: CATALOGUE,
    vue: v ? { cle, pret: v.pret, panne: v.panne, connexion: connexion(v.vue.webContents.getURL()) } : null,
    permission: permission && permission.cle === cle ? permission.texte : ''
  })
}

function menuPlateau () {
  if (plateau?.isDestroyed()) return
  const o = reglages.ias.map(c => ({ label: IA[c].nom, click: () => ouvrir(c) }))
  plateau?.setContextMenu(Menu.buildFromTemplate([{ label: t('Ouvrir Bloop'), click: () => ouvrir() }, ...o,
    ...(premier() ? [] : [{ label: t('Poser une question'), click: () => poser() }]),
    ...(maj?.etat.etape === 'prete' ? [{ label: t('Installer Bloop %1', maj.etat.nouvelle), click: () => maj.agir() }] : []),
    { label: t('Réglages'), click: () => ouvrir('reglages') }, { type: 'separator' }, { label: t('Quitter'), click: () => app.quit() }]))
}

// ---- mises à jour
function preparerMaj (mode, outil, lireDerniere) {
  maj?.arreter()
  maj = majs.creer({
    mode, outil, lireDerniere, version: app.getVersion(), ouvrirPage: dehors, auto: () => reglages.maj, permis: () => !premier(),
    change: () => { menuPlateau(); diffuser() }, annoncer: (s, n) => annoncer(t(s, n), 'reglages')
  })
  return maj
}
function modeMaj () {
  if (process.platform === 'win32' || (process.platform === 'linux' && process.env.APPIMAGE)) return 'seule'
  if (process.platform !== 'linux') return 'page'
  try { return fs.readFileSync(path.join(process.resourcesPath, 'package-type'), 'utf8').trim() === 'deb' ? 'motdepasse' : 'page' } catch { return 'page' }
}
async function derniereVersion () {
  const r = await net.fetch(majs.DERNIERE, { headers: { Accept: 'application/vnd.github+json' } })
  if (!r.ok) throw new Error('GitHub répond ' + r.status)
  return (await r.json()).tag_name
}
function suivreMaj () {
  const mode = modeMaj(), outil = mode === 'page' ? null : require('electron-updater').autoUpdater
  // Une AppImage dont le nom contient la version change de nom : le lancement au démarrage doit suivre.
  outil?.on('appimage-filename-updated', chemin => { if (auto()) mettreAuto(true, chemin) })
  preparerMaj(mode, outil, derniereVersion).surveiller()
}
function demarrer () {
  lire()
  if (app.isPackaged && process.platform === 'linux' && auto()) mettreAuto(true) // le programme a pu changer de place, par exemple avec son nom
  if (!premier()) etat.onglet = premierOnglet()
  // Le menu n'est visible que sur Mac, où copier et coller en dépendent.
  Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }]) : null)
  fen = new BrowserWindow({
    ...place('languette'), title: 'Bloop', icon: image('icone.png'), show: false, frame: false, transparent: true, hasShadow: false,
    resizable: false, maximizable: false, minimizable: false, fullscreenable: false, skipTaskbar: true, alwaysOnTop: true,
    ...(process.platform === 'win32' ? { thickFrame: false, roundedCorners: false } : {}), // ni bordure ni arrondi ajoutés par Windows
    webPreferences: { preload: path.join(__dirname, 'pont.js'), sandbox: true, contextIsolation: true, nodeIntegration: false }
  })
  fen.setAlwaysOnTop(true, 'floating')
  fen.setVisibleOnAllWorkspaces(true)
  fen.webContents.on('will-navigate', e => e.preventDefault())
  fen.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  // Un message peut encore arriver pendant la fermeture, une fois la fenêtre détruite.
  ipcMain.on('action', (e, nom, valeur) => { if (!fen.isDestroyed() && e.sender === fen.webContents && Object.hasOwn(actions, nom)) actions[nom](valeur) })
  // Un clic ailleurs referme l'île, sauf si le site vient d'ouvrir une fenêtre (choix d'un fichier, connexion).
  fen.on('blur', () => {
    if (Date.now() - dernierClic < 1500 || reglages.epingle || menuOuvert) return
    minuteurRepli = setTimeout(() => { if (!fen.isDestroyed() && !fen.isFocused() && !annexes.size && !premier()) fermer() }, 150)
  })
  fen.on('focus', () => clearTimeout(minuteurRepli))
  for (const n of ['display-metrics-changed', 'display-added', 'display-removed']) screen.on(n, () => former(etat.forme))
  fen.loadFile(path.join(__dirname, 'interface', 'index.html'))
  fen.webContents.once('did-finish-load', () => { if (premier()) ouvrir('choix'); else { former('languette'); fen.showInactive() } })
  try {
    plateau = new Tray(nativeImage.createFromPath(image('plateau.png')))
    plateau.setToolTip('Bloop')
    plateau.on('click', () => { if (process.platform !== 'darwin') basculer() })
    menuPlateau()
  } catch (e) { console.warn('Icône de la barre système indisponible :', e.message) }
  raccourcir()
  if (app.isPackaged) suivreMaj()
}

// Sous Wayland, une application ne peut pas choisir sa place à l'écran : on passe par XWayland.
// L'option n'est lue qu'au tout début, d'où la relance quand elle manque (le raccourci installé la fournit).
if (process.platform === 'linux' && process.env.WAYLAND_DISPLAY && process.env.DISPLAY && !ESSAI && !process.argv.some(a => a.startsWith('--ozone-platform='))) {
  // Pas app.relaunch : une AppImage est démontée dès que la première instance se ferme.
  require('child_process').spawn(process.env.APPIMAGE || process.execPath, [...process.argv.slice(1), '--ozone-platform=x11'], { detached: true, stdio: 'ignore' }).unref()
  app.exit()
} else if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', (_e, argv) => { if (fen) argv.includes('--basculer') ? basculer() : ouvrir() })
  app.on('activate', () => { if (fen) ouvrir() })
  app.on('window-all-closed', () => app.quit())
  app.on('will-quit', () => globalShortcut.unregisterAll())
  app.on('quit', () => maj?.arreter())
  if (process.platform === 'darwin') app.dock?.hide()
  app.whenReady().then(demarrer)
}
module.exports = { preparerMaj, dossierDonnees, actions, etat, vues, reglages: () => reglages, permission: () => permission, fenetre: () => fen } // pour essais/essai.js
