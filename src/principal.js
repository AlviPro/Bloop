'use strict'
const { app, BrowserWindow, WebContentsView, Menu, Tray, clipboard, ipcMain, nativeImage, screen, session, shell } = require('electron')
const fs = require('fs')
const path = require('path')
const { CATALOGUE, COMPTES } = require('./catalogue')

const IA = Object.fromEntries(CATALOGUE.map(i => [i.cle, i]))
const ESSAI = app.isPackaged ? '' : process.env.ONDINE_ADRESSE_ESSAI || '' // remplace tous les sites pendant les essais
const WINDOWS = process.platform === 'win32' || (ESSAI && process.env.ONDINE_ESSAI_WINDOWS === '1')
const adresse = cle => ESSAI || IA[cle].url
const groupe = cle => cle === 'muse' || cle === 'claude' ? cle : 'autres'
const image = nom => path.join(__dirname, '..', 'ressources', nom)

let fen, plateau, guet, zone = null, permission = null, minuteurRepli, minuteurAnnonce, dernierClic = 0, glisse = false
const vues = new Map()       // cle -> { vue, pret, panne }
const annexes = new Set()    // fenêtres de connexion ouvertes par un site
const EN_HAUT = { ecran: null, x: 0.5, y: 0 } // place de la barre : écran, puis proportion de la largeur et de la hauteur libres
let reglages = { ias: [], dehors: {}, permissions: {}, place: EN_HAUT }
const etat = { forme: 'languette', onglet: 'choix', autre: null, grille: true, annonce: '', annonceDe: 'muse' }

// ---- réglages
const fichier = () => path.join(app.getPath('userData'), 'reglages.json')
function lire () {
  try {
    const r = JSON.parse(fs.readFileSync(fichier(), 'utf8'))
    reglages = { ias: (Array.isArray(r.ias) ? r.ias : []).filter(c => Object.hasOwn(IA, c)), dehors: { ...r.dehors }, permissions: { ...r.permissions }, place: placeLue(r.place) }
  } catch {} // premier démarrage, ou fichier illisible : on repose la question
}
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
function mettreAuto (oui) {
  if (process.platform !== 'linux') return app.setLoginItemSettings({ openAtLogin: oui })
  if (!oui) return fs.rmSync(autoLinux(), { force: true })
  const exe = (process.env.APPIMAGE || process.execPath).replace(/(["`$\\])/g, '\\\\$1').replace(/%/g, '%%')
  fs.mkdirSync(path.dirname(autoLinux()), { recursive: true })
  fs.writeFileSync(autoLinux(), `[Desktop Entry]\nType=Application\nName=Ondine\nExec="${exe}" --ozone-platform=x11\nX-GNOME-Autostart-enabled=true\n`)
}

// ---- fenêtre
// La barre du haut mesure 92×7 (voir style.css). Windows refuse les fenêtres aussi petites et les agrandit :
// là-bas, elle est dessinée dans une fenêtre plus grande, invisible et traversée par la souris.
const BARRE = [92, 7]
const PASTILLE = [300, 56]
const FENETRE_BARRE = WINDOWS ? [200, 48] : [92, 8]
function place (forme) {
  const p = reglages.place
  const e = (screen.getAllDisplays().find(d => d.id === p.ecran) || screen.getPrimaryDisplay()).workArea // écran débranché : le principal
  const [l, h] = { languette: [BARRE[0], 8], pastille: PASTILLE, panneau: [640, Math.min(824, e.height - 8)] }[forme]
  const largeur = Math.min(l, e.width)
  // Les mêmes proportions pour les trois formes : aucune ne sort de l'écran, et la pastille recouvre toujours la barre.
  const r = { x: Math.round(e.x + (e.width - largeur) * p.x), y: Math.round(e.y + (e.height - h) * p.y), width: largeur, height: h }
  if (forme !== 'languette') return r
  return { x: r.x - (FENETRE_BARRE[0] - BARRE[0]) / 2, y: r.y, width: FENETRE_BARRE[0], height: FENETRE_BARRE[1] }
}
function former (forme) {
  etat.forme = forme
  const p = place(forme)
  fen.setBounds(p)
  const b = fen.getBounds()
  if (b.width !== p.width) fen.setPosition(Math.round(p.x + (p.width - b.width) / 2), p.y) // agrandie par le système : on recentre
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
  if (etat.forme === 'languette' && dansCadre(pointeur, b.x + (b.width - BARRE[0]) / 2, b.y, ...BARRE)) actions.survol(true)
  else if (etat.forme === 'pastille' && !etat.annonce && !dansCadre(pointeur, b.x, b.y, b.width, b.height)) actions.survol(false)
}
const repos = () => etat.annonce ? 'pastille' : 'languette'
function courante () { // IA dont le site doit être à l'écran
  if (etat.forme !== 'panneau') return null
  const cle = etat.onglet === 'autres' ? (etat.grille ? null : etat.autre) : IA[etat.onglet] ? etat.onglet : null
  return cle && !reglages.dehors[groupe(cle)] ? cle : null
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
  if (etat.onglet === 'choix' && !premier()) etat.onglet = premierOnglet()
  former(repos())
  fen.blur()
}
const basculer = () => etat.forme === 'panneau' ? fermer() : ouvrir()
function annoncer (texte, cle) {
  if (etat.forme === 'panneau') return
  Object.assign(etat, { annonce: texte, annonceDe: groupe(cle) })
  former('pastille')
  clearTimeout(minuteurAnnonce)
  minuteurAnnonce = setTimeout(() => { etat.annonce = ''; if (etat.forme === 'pastille' && !glisse) former('languette') }, 6000)
}
const premierOnglet = () => groupe(reglages.ias.find(c => c === 'muse') || reglages.ias.find(c => c === 'claude') || 'autres')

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
  const noms = { notifications: "t'envoyer des notifications", geolocation: 'connaître ta position', 'clipboard-read': 'lire ton presse-papiers' }
  s.setPermissionRequestHandler((_wc, nom, rappel, d) => {
    if (!dans(cle, d.requestingUrl || '')) return rappel(false)
    if (sures.includes(nom)) return rappel(true)
    const k = cleDe(nom, d)
    if (reglages.permissions[k]) return rappel(true)
    const media = (d.mediaTypes || []).map(m => m === 'audio' ? 'ton micro' : 'ta caméra').join(' et ')
    const quoi = nom === 'media' ? media && 'utiliser ' + media : noms[nom]
    if (!quoi || permission) return rappel(false)
    permission = { cle, k, rappel, texte: new URL(d.requestingUrl).hostname + ' veut ' + quoi }
    if (etat.forme !== 'panneau') annoncer(IA[cle].nom + ' demande une autorisation', cle)
    diffuser()
  })
  s.setPermissionCheckHandler((_wc, nom, origine, d) => dans(cle, origine) && (sures.includes(nom) ||
    Object.keys(reglages.permissions).some(k => k === cle + ':' + nom || (nom === 'media' && k.startsWith(cle + ':media:') && k.includes(d?.mediaType)))))
  s.on('will-download', (_e, t) => t.once('done', (_e2, fin) => { if (fin === 'completed') annoncer('Téléchargé · ' + t.getFilename(), cle) }))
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
  c.on('dom-ready', montrer)
  v.lent = setTimeout(montrer, 5000)
  c.on('did-navigate', maj)
  c.on('did-navigate-in-page', maj)
  c.on('did-fail-load', (_e, code, texte, _u, principal) => { if (principal && code !== -3) { v.panne = texte || 'Site injoignable'; maj() } })
  c.on('render-process-gone', (_e, d) => { if (d.reason !== 'clean-exit') { v.panne = "La page s'est arrêtée."; maj() } })
  c.on('input-event', (_e, i) => { if (i.type === 'mouseDown' || i.type === 'mouseUp') dernierClic = Date.now() })
  c.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && i.key === 'Escape') { e.preventDefault(); fermer() } })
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
    annexes.add(f)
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
function charger () {
  const cle = etat.onglet === 'autres' ? (etat.grille ? null : etat.autre) : IA[etat.onglet] ? etat.onglet : null
  if (cle && !reglages.dehors[groupe(cle)] && !vues.has(cle)) creer(cle)
}
function disposer () {
  const cle = courante()
  for (const [k, v] of vues) {
    const visible = k === cle && v.pret && !v.panne && !!zone
    if (visible) v.vue.setBounds(zone)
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

// ---- ce que l'interface peut demander
const actions = {
  zone (r) { zone = r && { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) }; disposer() },
  survol (oui) { if (etat.forme !== 'panneau' && !glisse) former(oui || etat.annonce ? 'pastille' : 'languette') },
  glisser (prise) { // prise : point de la pastille tenu par la souris
    if (etat.forme !== 'pastille' || !Number.isFinite(prise?.x) || !Number.isFinite(prise?.y)) return
    glisse = true
    const s = screen.getCursorScreenPoint(), d = screen.getDisplayNearestPoint(s), e = d.workArea
    reglages.place = { ecran: d.id, x: borner((s.x - prise.x - e.x) / Math.max(1, e.width - PASTILLE[0])), y: borner((s.y - prise.y - e.y) / Math.max(1, e.height - PASTILLE[1])) }
    fen.setBounds(place('pastille'))
  },
  lacher () {
    if (!glisse) return
    glisse = false
    // Tout près d'un bord ou du milieu, la barre s'y colle.
    const e = screen.getDisplayMatching(fen.getBounds()).workArea, p = reglages.place
    const coller = (n, libre, reperes) => reperes.find(r => Math.abs(n - r) * libre < 16) ?? n
    reglages.place = { ...p, x: coller(p.x, e.width - PASTILLE[0], [0, 0.5, 1]), y: coller(p.y, e.height - PASTILLE[1], [0, 1]) }
    ecrire()
    if (etat.forme !== 'pastille') return
    const b = place('pastille')
    former(dansCadre(screen.getCursorScreenPoint(), b.x, b.y, b.width, b.height) ? 'pastille' : repos())
  },
  recentrer () { reglages.place = EN_HAUT; ecrire(); former(etat.forme) },
  ouvrir () { ouvrir(etat.annonce ? (premier() || reglages.ias.some(c => groupe(c) === etat.annonceDe) ? etat.annonceDe : null) : null) },
  fermer,
  onglet (nom) {
    if (!['muse', 'claude', 'autres', 'reglages', 'choix'].includes(nom) || premier()) return
    if (nom === 'autres' && etat.onglet === 'autres') etat.grille = true // un second clic revient au choix
    ouvrir(nom)
  },
  grille () { etat.grille = true; ouvrir('autres') },
  autre (cle) {
    if (!reglages.ias.includes(cle) || groupe(cle) !== 'autres') return
    if (reglages.dehors.autres) { dehors(adresse(cle)); return fermer() }
    if (etat.autre !== cle) { if (etat.autre) liberer(etat.autre); etat.autre = cle } // une seule à la fois, pour ménager la mémoire
    etat.grille = false
    ouvrir('autres')
  },
  choisir (liste) {
    const ias = CATALOGUE.map(i => i.cle).filter(c => Array.isArray(liste) && liste.includes(c))
    if (!ias.length) return
    reglages.ias = ias
    ecrire()
    for (const c of [...vues.keys()]) if (!ias.includes(c)) liberer(c)
    if (!ias.includes(etat.autre)) Object.assign(etat, { autre: null, grille: true })
    menuPlateau()
    ouvrir(premierOnglet())
  },
  dehors ({ nom, oui }) {
    if (!['muse', 'claude', 'autres'].includes(nom)) return
    reglages.dehors[nom] = !!oui
    ecrire()
    if (oui) {
      for (const c of [...vues.keys()]) if (groupe(c) === nom) liberer(c)
      if (nom === 'autres') Object.assign(etat, { autre: null, grille: true })
    } else charger()
    disposer(); diffuser()
  },
  lancer () { const c = etat.onglet === 'autres' ? etat.autre : etat.onglet; if (IA[c]) { dehors(adresse(c)); fermer() } },
  auto (oui) { mettreAuto(!!oui); diffuser() },
  recharger, coller, repondre
}
function diffuser () {
  if (!fen || fen.isDestroyed()) return
  const cle = courante(), v = vues.get(cle)
  fen.webContents.send('etat', {
    ...etat, premier: premier(), ias: reglages.ias, dehors: reglages.dehors, auto: auto(), deplacee: reglages.place.x !== EN_HAUT.x || reglages.place.y !== EN_HAUT.y || (reglages.place.ecran !== null && reglages.place.ecran !== screen.getPrimaryDisplay().id), catalogue: CATALOGUE,
    vue: v ? { cle, pret: v.pret, panne: v.panne, connexion: connexion(v.vue.webContents.getURL()) } : null,
    permission: permission && permission.cle === cle ? permission.texte : ''
  })
}

function menuPlateau () {
  const o = [...new Set(reglages.ias.map(groupe))].map(g => ({ label: IA[g]?.nom ?? 'Autres IA', click: () => ouvrir(g) }))
  plateau?.setContextMenu(Menu.buildFromTemplate([{ label: 'Ouvrir Ondine', click: () => ouvrir() }, ...o,
    { label: 'Réglages', click: () => ouvrir('reglages') }, { type: 'separator' }, { label: 'Quitter', click: () => app.quit() }]))
}
function demarrer () {
  lire()
  if (!premier()) etat.onglet = premierOnglet()
  // Le menu n'est visible que sur Mac, où copier et coller en dépendent.
  Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }]) : null)
  fen = new BrowserWindow({
    ...place('languette'), title: 'Ondine', icon: image('icone.png'), show: false, frame: false, transparent: true, hasShadow: false,
    resizable: false, maximizable: false, minimizable: false, fullscreenable: false, skipTaskbar: true, alwaysOnTop: true,
    ...(process.platform === 'win32' ? { thickFrame: false, roundedCorners: false } : {}), // ni bordure ni arrondi ajoutés par Windows
    webPreferences: { preload: path.join(__dirname, 'pont.js'), sandbox: true, contextIsolation: true, nodeIntegration: false }
  })
  fen.setAlwaysOnTop(true, 'floating')
  fen.setVisibleOnAllWorkspaces(true)
  fen.webContents.on('will-navigate', e => e.preventDefault())
  fen.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  ipcMain.on('action', (e, nom, valeur) => { if (e.sender === fen.webContents && Object.hasOwn(actions, nom)) actions[nom](valeur) })
  // Un clic ailleurs referme l'île, sauf si le site vient d'ouvrir une fenêtre (choix d'un fichier, connexion).
  fen.on('blur', () => {
    if (Date.now() - dernierClic < 1500) return
    minuteurRepli = setTimeout(() => { if (!fen.isDestroyed() && !fen.isFocused() && !annexes.size && !premier()) fermer() }, 150)
  })
  fen.on('focus', () => clearTimeout(minuteurRepli))
  for (const n of ['display-metrics-changed', 'display-added', 'display-removed']) screen.on(n, () => former(etat.forme))
  fen.loadFile(path.join(__dirname, 'interface', 'index.html'))
  fen.webContents.once('did-finish-load', () => { if (premier()) ouvrir('choix'); else { former('languette'); fen.showInactive() } })
  try {
    plateau = new Tray(nativeImage.createFromPath(image('plateau.png')))
    plateau.setToolTip('Ondine')
    plateau.on('click', () => { if (process.platform !== 'darwin') basculer() })
    menuPlateau()
  } catch (e) { console.warn('Icône de la barre système indisponible :', e.message) }
}

// Sous Wayland, une application ne peut pas choisir sa place à l'écran : on passe par XWayland.
// L'option n'est lue qu'au tout début, d'où la relance quand elle manque (le raccourci installé la fournit).
if (process.platform === 'linux' && process.env.WAYLAND_DISPLAY && process.env.DISPLAY && !ESSAI && !process.argv.some(a => a.startsWith('--ozone-platform='))) {
  // Pas app.relaunch : une AppImage est démontée dès que la première instance se ferme.
  require('child_process').spawn(process.env.APPIMAGE || process.execPath, [...process.argv.slice(1), '--ozone-platform=x11'], { detached: true, stdio: 'ignore' }).unref()
  app.exit()
} else if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => { if (fen) ouvrir() })
  app.on('activate', () => { if (fen) ouvrir() })
  app.on('window-all-closed', () => app.quit())
  if (process.platform === 'darwin') app.dock?.hide()
  app.whenReady().then(demarrer)
}
module.exports = { actions, etat, vues, reglages: () => reglages, permission: () => permission, fenetre: () => fen } // pour essais/essai.js
