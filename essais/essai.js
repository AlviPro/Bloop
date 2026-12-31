// Bloop — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Bloop
'use strict'
// Essais de bout en bout, avec un profil jetable et une page locale à la place des sites.
//   npm test                          (sous Linux sans écran : npm test -- --ozone-platform=headless --no-sandbox --screen-info={1440x900})
//   ONDINE_CAPTURES=dossier npm test  enregistre aussi des images de l'interface
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path')
const { app, ipcMain, screen } = require('electron')
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'ondine-essai-'))
app.setPath('appData', T); app.setPath('userData', path.join(T, 'Bloop'))
const CAP = process.env.ONDINE_CAPTURES
const pause = ms => new Promise(ok => setTimeout(ok, ms))
let rates = 0
const ok = (nom, vrai, vu = '') => { rates += !vrai; console.log((vrai ? 'ok    ' : 'ÉCHEC ') + nom + (vrai ? '' : ' → ' + JSON.stringify(vu))) }
const PAGE = `<title>Local</title><body style="font:18px sans-serif;padding:40px">Page d’essai<div id="fil"></div>
<form onsubmit="fil.textContent += '[' + t.value + ']'; t.value = ''; return false"><textarea id="t" style="width:300px;height:60px"></textarea><button type="submit" aria-label="Envoyer">↑</button></form>`
const repondeur = (q, r) => {
  if (q.url === '/coupe') { r.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': 99999 }); r.write('debut'); return setTimeout(() => r.destroy(), 200) }
  if (q.url === '/rapport.pdf') { r.setHeader('Content-Disposition', 'attachment'); return r.end('%PDF') }
  r.setHeader('Content-Type', 'text/html; charset=utf-8'); r.end(PAGE)
}
const serveur = http.createServer(repondeur)
const fin = code => { serveur.close(); app.exit(code) }
setTimeout(() => { console.log('ÉCHEC délai dépassé'); fin(1) }, 110000)

serveur.listen(0, '127.0.0.1', async () => {
  process.env.ONDINE_ADRESSE_ESSAI = `http://127.0.0.1:${serveur.address().port}/`
  const o = require('../src/principal.js')
  try {
    await app.whenReady()
    await attendre(() => o.fenetre() && o.etat.forme === 'panneau')
    const w = o.fenetre().webContents
    const erreurs = []
    w.on('console-message', m => { if (m.level === 'error' || m.level === 'warning') erreurs.push(m.message) })
    const ui = code => w.executeJavaScript(code)
    const texte = () => ui('document.body.innerText')
    const clic = async s => { await ui(`document.querySelector(${JSON.stringify(s)}).click()`); await pause(250) }
    const bouton = async t => { await ui(`[...document.querySelectorAll('button')].find(b => b.textContent.includes(${JSON.stringify(t)})).click()`); await pause(250) }
    const onglets = () => ui("[...document.querySelectorAll('[data-onglet]')].map(b => b.dataset.onglet).join()")
    const site = (cle, code) => o.vues.get(cle).vue.webContents.executeJavaScript(code)
    const pret = cle => attendre(() => o.vues.get(cle)?.pret)
    const photo = async n => { if (!CAP) return; await pause(500); fs.mkdirSync(CAP, { recursive: true }); fs.writeFileSync(path.join(CAP, n + '.png'), (await w.capturePage()).toPNG()) }

    // Premier démarrage
    ok('premier démarrage : la question est posée', (await texte()).includes('Bienvenue ! Quelles IA utilises-tu ?'))
    ok('les 16 IA sont proposées, aucune cochée', await ui("document.querySelectorAll('[role=checkbox]').length === 16 && !document.querySelector('.prise')"))
    ok('impossible de valider sans choix', await ui("document.getElementById('valider').disabled"))
    ok('aucun site contacté avant le choix', o.vues.size === 0)
    await photo('1-bienvenue')
    for (const c of ['claude', 'chatgpt', 'mistral']) await clic(`[data-cle=${c}]`)
    await photo('2-choix')
    await clic('#valider'); await pret('claude')
    ok('seuls les onglets choisis apparaissent', await onglets() === 'claude,chatgpt,mistral,autres')
    ok('le choix est enregistré', JSON.parse(fs.readFileSync(path.join(T, 'Bloop', 'reglages.json'))).ias.join() === 'claude,chatgpt,mistral')
    ok("le site s'affiche dans l'île", await site('claude', 'document.title') === 'Local')
    const b = o.vues.get('claude').vue.getBounds(), f = o.fenetre().getBounds()
    ok('le site est bien placé', b.x === 26 && b.width === 588 && b.y > 60 && b.y + b.height <= f.height - 14, b)

    // Un onglet par IA
    await clic('[data-onglet=chatgpt]'); await pret('chatgpt')
    await site('chatgpt', "localStorage.setItem('k', 'chatgpt')")
    ok('avec trois IA, chaque onglet montre son nom', await ui("['claude', 'chatgpt', 'mistral'].every(c => document.querySelector(`[data-onglet=${c}] span`).offsetWidth > 0)"))
    await clic('[data-onglet=mistral]'); await photo('4-ouverture'); await pret('mistral')
    ok('sessions séparées entre IA', await site('mistral', "localStorage.getItem('k')") === null)

    // Autres IA : choisir une goutte, valider, un onglet apparaît
    await clic('[data-onglet=autres]')
    ok('la galerie ne montre que les IA pas encore ajoutées', await ui("document.querySelectorAll('.tuile').length === 13 && !document.querySelector('.tuile[data-cle=chatgpt]')"))
    ok('impossible de valider sans choisir une goutte', await ui("document.getElementById('valider').disabled"))
    await photo('3-galerie')
    await clic('[data-cle=gemini]'); await clic('[data-cle=perplexity]')
    ok('une seule goutte choisie à la fois', await ui("[...document.querySelectorAll('.tuile.prise')].map(b => b.dataset.cle).join()") === 'perplexity')
    ok("rien n'est ajouté avant de valider", o.reglages().ias.join() === 'claude,chatgpt,mistral' && (await texte()).includes('onglet à goutte turquoise'))
    await photo('3-galerie-choix')
    await clic('#valider'); await pret('perplexity')
    ok("l'IA validée a son onglet, ouvert et à la suite", await onglets() === 'claude,chatgpt,mistral,perplexity,autres' && o.etat.onglet === 'perplexity', await onglets())
    ok("l'ajout est enregistré", JSON.parse(fs.readFileSync(path.join(T, 'Bloop', 'reglages.json'))).ias.join() === 'claude,chatgpt,mistral,perplexity')
    const { CATALOGUE } = require('../version-kde/qml/Catalogue.js')
    ok('chaque IA a sa couleur, présente dans la palette', new Set(CATALOGUE.map(i => i.couleur)).size === 16 && await ui(`${JSON.stringify(CATALOGUE.map(i => i.couleur))}.every(c => TEINTES[c] && c !== 'verte')`))
    ok('la goutte de ChatGPT est grise', CATALOGUE.find(i => i.cle === 'chatgpt').couleur === 'grise')
    await photo('3-onglet-ajoute')
    o.actions.ajouter('duck'); await pret('duck')
    ok('quatre sites ouverts au plus, les plus récents', [...o.vues.keys()].join() === 'chatgpt,mistral,perplexity,duck', [...o.vues.keys()])
    o.actions.choisir(CATALOGUE.map(i => i.cle)); await pause(400); await clic('[data-onglet=huggingchat]')
    ok('avec 16 IA, les boutons restent visibles et l’onglet actif aussi', await ui("(() => { const v = s => document.querySelector(s).getBoundingClientRect(); const r = v('#onglets'), a = v('.onglet.actif'); return v('[title^=Fermer]').right <= innerWidth - 10 && a.left >= r.left - 1 && a.right <= r.right + 1 && !document.querySelector('[data-onglet=autres]') })()"))
    await photo('3-tous')
    o.actions.choisir(['claude', 'chatgpt', 'mistral']); await pause(200)
    await clic('[data-onglet=chatgpt]'); await pret('chatgpt')
    ok('session retrouvée au retour', await site('chatgpt', "localStorage.getItem('k')") === 'chatgpt')
    ok("le site n'a pas accès au programme", await site('chatgpt', 'typeof window.ondine + typeof require + typeof process') === 'undefinedundefinedundefined')

    // Options d'un onglet : vrais clics, sur la goutte
    const centre = s => ui(`(() => { const r = document.querySelector(${JSON.stringify(s)}).getBoundingClientRect(); return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) } })()`)
    const geste = (type, p, button = 'left', tenue = false) => w.sendInputEvent({ type, ...p, button, clickCount: 1, modifiers: tenue ? ['leftButtonDown'] : [] })
    const droit = async c => { w.focus(); const p = await centre(`[data-onglet=${c}]`); geste('mouseDown', p, 'right'); geste('mouseUp', p, 'right'); await pause(250) }
    const options = () => ui("document.getElementById('options').innerText")
    const ias = () => o.reglages().ias.join()
    const zoneAvant = o.vues.get('chatgpt').vue.getBounds()
    await droit('chatgpt')
    ok('clic droit : reclasser, se déconnecter, supprimer', /ChatGPT[^]*Reclasser[^]*Se déconnecter[^]*Supprimer/.test(await options()), await options())
    ok('le site laisse la place aux options', o.vues.get('chatgpt').vue.getBounds().y > zoneAvant.y + 30)
    await photo('13-options')
    await bouton('Se déconnecter'); ok('la déconnexion demande confirmation', (await options()).includes('Te déconnecter de ChatGPT ?') && await site('chatgpt', "localStorage.getItem('k')") === 'chatgpt')
    await photo('13-deconnexion')
    await site('chatgpt', "document.cookie = 'jeton=abc; max-age=9999'; window.garde = 1"); await clic('[data-onglet=mistral]'); await pret('mistral')
    await site('mistral', "localStorage.setItem('k', 'mistral')")
    await droit('chatgpt'); await bouton('Se déconnecter'); await clic('#deconnecter')
    await attendre(() => o.vues.get('chatgpt')?.pret)
    ok('déconnexion : session effacée, site rouvert', await site('chatgpt', "String(localStorage.getItem('k')) + document.cookie + window.garde") === 'nullundefined' && o.etat.onglet === 'chatgpt')
    ok('les autres IA restent connectées', await site('mistral', "localStorage.getItem('k')") === 'mistral')
    // Clic long, puis glisser
    const mener = async (de, vers) => { const m = 8; for (let i = 1; i <= m; i++) { geste('mouseMove', { x: Math.round(de.x + (vers.x - de.x) * i / m), y: de.y }, 'left', true); await pause(20) } }
    let de = await centre('[data-onglet=mistral]'), vers = await centre('[data-onglet=claude]')
    geste('mouseDown', de); await pause(550); await mener(de, { x: vers.x - 30, y: vers.y }); await photo('14-glisse'); geste('mouseUp', { x: vers.x - 30, y: vers.y }); await pause(300)
    ok("clic long puis glisser : l'onglet change de place", ias() === 'mistral,claude,chatgpt' && await onglets() === 'mistral,claude,chatgpt,autres', [ias(), await onglets()])
    ok("le geste ne change pas d'onglet", o.etat.onglet === 'chatgpt' && await ui("!document.querySelector('.classement')"))
    ok("l'ordre est enregistré", JSON.parse(fs.readFileSync(path.join(T, 'Bloop', 'reglages.json'))).ias.join() === 'mistral,claude,chatgpt')
    await droit('mistral'); await bouton('Reclasser'); await photo('14-reclasser')
    de = await centre('[data-onglet=mistral]'); vers = await centre('[data-onglet=chatgpt]')
    geste('mouseDown', de); await mener(de, { x: vers.x + 30, y: vers.y }); geste('mouseUp', { x: vers.x + 30, y: vers.y }); await pause(300)
    ok('mode Reclasser : glisser suffit, et le mode reste actif', ias() === 'claude,chatgpt,mistral' && (await options()).includes('Terminé'), ias())
    await ui("document.querySelector('[data-onglet=mistral]').focus(), document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))"); await pause(200)
    ok('les flèches du clavier reclassent aussi', ias() === 'claude,mistral,chatgpt', ias())
    o.actions.classer(['claude', 'chatgpt', 'mistral', 'inconnue', 'claude']); ok('ordre invalide nettoyé', ias() === 'claude,chatgpt,mistral')
    await bouton('Terminé'); ok('« Terminé » quitte le mode', await options() === '')
    de = await centre('[data-onglet=mistral]'); geste('mouseDown', de); geste('mouseUp', de); await pause(300)
    ok("un clic simple change toujours d'onglet", o.etat.onglet === 'mistral')
    await droit('mistral'); await bouton('Supprimer')
    ok("supprimer retire l'onglet et ouvre son voisin", ias() === 'claude,chatgpt' && o.etat.onglet === 'chatgpt' && !o.vues.has('mistral'), ias())
    o.actions.ajouter('mistral'); await pret('mistral'); ok("l'IA rajoutée est toujours connectée", await site('mistral', "localStorage.getItem('k')") === 'mistral')
    o.actions.onglet('chatgpt'); await pret('chatgpt'); await pause(200)

    // Autorisations
    await site('chatgpt', "Notification.requestPermission().then(r => { window.n = r }); 1"); await pause(500)
    ok('notifications : rien sans clic', await site('chatgpt', 'window.n') === undefined && (await texte()).includes("veut t'envoyer des notifications"), await texte())
    await photo('5-autorisation')
    await bouton('Refuser'); ok('le refus est transmis', await site('chatgpt', 'window.n') === 'denied')

    // Réglages, navigateur, changement de choix
    await clic('[title=Réglages]'); await photo('6-reglages')
    await bouton('Ouvrir Claude dans le navigateur')
    ok('mode navigateur : le site est libéré', !o.vues.has('claude') && o.reglages().dehors.claude === true)
    await clic('[data-onglet=claude]'); ok("page « s'ouvre dans ton navigateur »", (await texte()).includes("Claude s'ouvre dans ton navigateur")); await photo('7-dehors')
    await bouton("Afficher dans l'île"); await pret('claude'); ok("retour dans l'île", true)
    await clic('[title=Réglages]'); await bouton('Modifier')
    ok('les choix actuels sont cochés', await ui("[...document.querySelectorAll('.prise')].map(b => b.dataset.cle).join()") === 'claude,chatgpt,mistral')
    await clic('[data-cle=claude]'); await clic('[data-cle=muse]'); await clic('#valider'); await pret('muse')
    ok('le choix se modifie ensuite', !o.vues.has('claude') && await onglets() === 'chatgpt,mistral,muse,autres')

    // Lancement automatique (fichier jetable sous Linux ; ailleurs, on ne touche pas au système)
    if (process.platform === 'linux') {
      const d = path.join(T, 'autostart', 'ondine-bureau.desktop')
      o.actions.auto(true); const cree = fs.existsSync(d); o.actions.auto(false)
      ok('lancement au démarrage : activé puis retiré', cree && !fs.existsSync(d))
    }

    // Ancien nom : le dossier d'Ondine reste utilisé tant qu'il n'y en a pas de nouveau
    const R = path.join(T, 'renommage'), dossier = () => path.basename(o.dossierDonnees(R))
    const remplir = d => { fs.mkdirSync(path.join(R, d), { recursive: true }); fs.writeFileSync(path.join(R, d, 'reglages.json'), '{}') }
    const vus = [dossier()]; remplir('Ondine'); vus.push(dossier()); remplir('Bloop'); vus.push(dossier())
    ok("les réglages d'Ondine sont repris", vus.join() === 'Bloop,Ondine,Bloop', vus)

    // Panne, puis fermeture
    serveur.closeAllConnections(); await new Promise(r => serveur.close(r))
    o.actions.recharger(); await attendre(() => o.vues.get('muse')?.panne); await pause(200)
    ok('site injoignable : message et bouton', (await texte()).includes('Muse ne répond pas')); await photo('8-panne')
    const relance = http.createServer(repondeur); await new Promise(r => relance.listen(new URL(process.env.ONDINE_ADRESSE_ESSAI).port, '127.0.0.1', r)) // le site revient
    o.actions.fermer(); await pause(300)
    ok("l'île se replie en languette", o.etat.forme === 'languette')
    const r = await ui("(() => { const i = document.getElementById('ile'), r = i.getBoundingClientRect(), s = getComputedStyle(i); return { x: r.x, y: r.y, l: r.width, h: r.height, rayon: s.borderRadius, fenetre: innerWidth } })()")
    ok('la barre mesure 92×7, arrondie, centrée en haut', r.l === 92 && r.h === 7 && r.y === 0 && r.rayon === '3.5px' && Math.abs(r.x - (r.fenetre - 92) / 2) < 1, r)
    await photo('10-barre')
    if (process.platform === 'win32' || process.env.ONDINE_ESSAI_WINDOWS === '1') {
      const f2 = o.fenetre().getBounds(), milieu = f2.x + f2.width / 2
      const souris = async y => { screen.getCursorScreenPoint = () => ({ x: milieu, y: f2.y + y }); await pause(300) }
      await souris(30); ok("Windows : rien ne s'ouvre sous la barre", o.etat.forme === 'languette')
      await souris(3); ok('Windows : le survol de la barre ouvre la pastille', o.etat.forme === 'pastille')
      await souris(400); ok('Windows : la pastille se replie ensuite', o.etat.forme === 'languette')
      await souris(3)
    }
    o.actions.survol(true); await photo('9-pastille'); ok('la pastille propose la dernière IA', (await texte()).includes('Demander à Muse'), await texte())

    // Déplacement, avec de vrais évènements de souris et un pointeur simulé
    const e = screen.getPrimaryDisplay().workArea
    const cadre = () => o.fenetre().getBounds()
    const pointer = (x, y) => { screen.getCursorScreenPoint = () => ({ x: Math.round(x), y: Math.round(y) }) }
    const souris = (type, x, y) => w.sendInputEvent({ type, x, y, button: 'left', clickCount: 1, modifiers: type === 'mouseMove' ? ['leftButtonDown'] : [] })
    const glisser = async (x, y) => { // amène le coin de la pastille en x, y ; le pointeur la tient en 60, 28
      const c = cadre(); pointer(c.x + 60, c.y + 28); o.actions.survol(true); await pause(200)
      souris('mouseDown', 60, 28); pointer(x + 60, y + 28); souris('mouseMove', 80, 40); await pause(200)
    }
    const lacher = async () => { souris('mouseUp', 60, 28); await pause(300) }
    const dedans = c => c.x >= e.x && c.y >= e.y && c.x + c.width <= e.x + e.width && c.y + c.height <= e.y + e.height
    const barreVisible = () => { const c = cadre(); const v = o.reglages().place.x; if (o.etat.forme === 'languette' && (v === 0 || v === 1)) return { x: v ? c.x + c.width - 7 : c.x, y: c.y + (c.height - 92) / 2, width: 7, height: 92 }; return o.etat.forme === 'languette' ? { x: c.x + (c.width - 92) / 2, y: c.y, width: 92, height: 7 } : c } // sous Windows, sa fenêtre invisible dépasse
    const enregistree = () => JSON.parse(fs.readFileSync(path.join(T, 'Bloop', 'reglages.json'))).place

    await glisser(e.x + 200, e.y + 300)
    ok('la pastille suit la souris dans les deux sens', Math.abs(cadre().x - e.x - 200) <= 1 && Math.abs(cadre().y - e.y - 300) <= 1, cadre())
    o.actions.survol(false); ok('elle ne se replie pas pendant le geste', o.etat.forme === 'pastille')
    await lacher()
    ok("glisser n'ouvre pas le panneau", o.etat.forme === 'pastille', o.etat.forme)
    ok('la place est enregistrée', enregistree().x > 0 && enregistree().x < 0.5 && enregistree().y > 0, enregistree())
    const tenue = cadre(); o.actions.survol(false); await pause(200)
    const c = cadre(), milieu = c.x + c.width / 2
    ok('la barre reste sous la pastille', milieu - 46 >= tenue.x && milieu + 46 <= tenue.x + tenue.width && c.y >= tenue.y && c.y + 7 <= tenue.y + tenue.height, { c, tenue })
    await photo('11-deplacee')
    o.actions.survol(true); await pause(200); souris('mouseDown', 60, 28); souris('mouseUp', 60, 28); await pause(300)
    ok("un simple clic ouvre toujours l'île", o.etat.forme === 'panneau')
    ok("le panneau tient dans l'écran", dedans(cadre()), cadre())
    o.actions.fermer(); await pause(200)
    await glisser(e.x + e.width + 500, e.y + e.height - 60); await lacher()
    ok("elle s'arrête au bord et s'y colle", enregistree().x === 1 && enregistree().y === 1 && dedans(barreVisible()), { p: enregistree(), c: cadre() })
    o.actions.ouvrir(); await pause(300); ok('panneau ouvert dans le coin : rien ne dépasse', dedans(cadre()), cadre())
    // Contre un côté de l'écran : tout passe à la verticale
    const dessin = () => ui("(() => { const r = document.getElementById('ile').getBoundingClientRect(); return { x: r.x, y: r.y, l: r.width, h: r.height, f: innerWidth } })()")
    const versBord = async (x, y) => { // tire la pastille, quel que soit son sens, jusqu'au pointeur x, y
      const c0 = cadre(); pointer(c0.x + 28, c0.y + 28); o.actions.survol(true); await pause(200)
      souris('mouseDown', 28, 28); pointer(x, y); souris('mouseMove', 40, 45); await pause(250)
    }
    o.actions.fermer(); await pause(200)
    for (const [nom, px, x] of [['gauche', e.x + 10, 0], ['droite', e.x + e.width - 10, 1]]) {
      await versBord(e.x + 600, e.y + 300)
      ok(`${nom} : loin du bord, la pastille est horizontale`, cadre().width === 300 && cadre().height === 56 && !(await ui("document.body.className")).match(/gauche|droite/), cadre())
      pointer(px, e.y + 400); souris('mouseMove', 50, 50); await pause(250)
      ok(`${nom} : elle devient verticale pendant le geste, collée au bord`, cadre().width === 56 && cadre().height === 300 && cadre().x === (x ? e.x + e.width - 56 : e.x) && Math.abs(cadre().y - (e.y + 372)) <= 1, cadre())
      souris('mouseUp', 28, 28); await pause(300); await photo('15-pastille-' + nom)
      const tenue = cadre(), i = await dessin()
      ok(`${nom} : son contenu tient dedans`, i.l < 50 && i.h > 280 && await ui("(() => { const i = document.getElementById('ile').getBoundingClientRect(), t = document.querySelector('#pastille span').getBoundingClientRect(); return t.height > t.width && t.left >= i.left && t.right <= i.right && t.bottom <= i.bottom })()"), i)
      const lettres = await ui("(() => { const s = document.querySelector('#pastille .empile'); return s && { t: s.textContent, o: getComputedStyle(s).textOrientation, coupe: s.scrollHeight > s.clientHeight, h: s.offsetHeight } })()")
      ok(`${nom} : le nom de l'IA est en lettres empilées, en entier`, lettres && lettres.t === 'Muse' && lettres.o === 'upright' && !lettres.coupe && lettres.h > 40, lettres)
      const nomLong = await ui("(() => { const s = document.querySelector('#pastille .empile'), t = s.textContent; s.textContent = 'HuggingChat'; const r = s.scrollHeight <= s.clientHeight; s.textContent = t; return r })()")
      ok(`${nom} : le nom le plus long tient aussi`, nomLong)
      pointer(e.x + 700, e.y + 20); o.actions.survol(false); await pause(250); await photo('15-barre-' + nom)
      const d = await dessin(), v = barreVisible()
      ok(`${nom} : la barre est verticale, contre le bord, sous la pastille`, d.l === 7 && d.h === 92 && (x ? d.x + 7 === d.f : d.x === 0) && dedans(v) && (x ? v.x + 7 === e.x + e.width : v.x === e.x) && v.y >= tenue.y && v.y + 92 <= tenue.y + 300, { d, v })
      o.actions.ouvrir(); await pause(300); ok(`${nom} : le panneau s'ouvre contre ce bord`, dedans(cadre()) && cadre().width === 640, cadre()); o.actions.fermer(); await pause(200)
    }
    await versBord(e.x + 600, e.y + 300); souris('mouseUp', 28, 28); await pause(300)
    ok('éloignée du bord, elle redevient horizontale', cadre().height === 56 || barreVisible().width === 92, cadre())
    o.actions.ouvrir(); await pause(300)
    await clic('[title=Réglages]'); await photo('12-reglages-place'); await bouton('Remettre en haut')
    ok('« Remettre en haut » la ramène', enregistree().x === 0.5 && enregistree().y === 0 && !(await texte()).includes('Remettre en haut'), enregistree())
    await require('./nouveautes')({ o, w, ui, texte, clic, bouton, onglets, site, pret, photo, ok, pause, attendre, T, serveurs: base => `http://127.0.0.1:${relance.address().port}${base}` })
    // Mises à jour, avec un faux outil : rien n'est téléchargé
    const faux = new (require('events'))(); let installe = 0, cherche = 0, telecharge = 0
    Object.assign(faux, { checkForUpdates: async () => { cherche++ }, downloadUpdate: async () => { telecharge++ }, quitAndInstall: () => { installe++ } })
    const { plusRecente } = require('../src/maj.js')
    ok('numéros de version comparés', plusRecente('2.10.0', '2.9.9') && plusRecente('v3.0.0', '2.9.9') && !plusRecente('2.5.1', '2.5.1') && !plusRecente('2.5.0', '2.5.1') && !plusRecente('bizarre', '2.5.1'))
    let m = o.preparerMaj('seule', faux); const ligne = () => ui("document.querySelector('#maj')?.closest('.reglage').innerText ?? ''")
    o.actions.onglet('reglages'); await pause(250); await clic('#maj')
    ok('recherche demandée une seule fois', cherche === 1 && (await texte()).includes('Recherche…') && (m.chercher(), cherche === 1) && faux.autoDownload && faux.autoInstallOnAppQuit)
    faux.emit('update-not-available'); await pause(200); ok('déjà à jour', (await ligne()).includes('Tu as la dernière version'), await ligne())
    await clic('#maj'); faux.emit('update-available', { version: '99.0.0' }); faux.emit('download-progress', { percent: 42.7 }); await pause(200)
    ok('le téléchargement avance', (await texte()).includes('Téléchargement de la version 99.0.0 : 42 %')); await photo('16-maj-telecharge')
    o.actions.fermer(); await pause(200); faux.emit('update-downloaded', { version: '99.0.0' }); await pause(250)
    ok('la pastille annonce la mise à jour', o.etat.forme === 'pastille' && (await texte()).includes('Bloop 99.0.0 est prête'), await texte()); await photo('16-maj-annonce')
    o.actions.ouvrir(); await pause(250); ok("un clic sur l'annonce ouvre les réglages", o.etat.onglet === 'reglages' && (await ligne()).includes('Installer'), await ligne()); await photo('16-maj-prete')
    ok("rien n'est installé sans clic", installe === 0); await clic('#maj'); ok("« Installer » lance l'installation", installe === 1)
    faux.emit('error', new Error('essai')); await pause(200); ok('une erreur laisse réessayer', (await ligne()).includes('Réessayer'), await ligne())
    o.actions.majAuto(false); await pause(200); ok('réglage coupé et enregistré', !faux.autoDownload && !faux.autoInstallOnAppQuit && JSON.parse(fs.readFileSync(path.join(T, 'Bloop', 'reglages.json'))).maj === false)
    const avant = cherche; m.surveiller(10); await pause(150); ok('coupé : aucune recherche automatique', cherche === avant)
    await clic('#maj'); faux.emit('update-available', { version: '99.0.0' }); await pause(200); ok('coupé : le téléchargement attend un clic', telecharge === 0 && (await ligne()).includes('Télécharger')); await clic('#maj'); ok('puis il démarre', telecharge === 1)
    faux.removeAllListeners(); o.actions.majAuto(true); m = o.preparerMaj('motdepasse', faux); m.regler()
    ok('.deb : pas de mot de passe demandé à la fermeture', faux.autoDownload && !faux.autoInstallOnAppQuit)
    m = o.preparerMaj('page', null, async () => 'v99.0.0'); await m.chercher(); await pause(200)
    ok('Mac : la nouvelle version est signalée', (await ligne()).includes('La version 99.0.0 est disponible'), await ligne()); await photo('16-maj-mac')
    m = o.preparerMaj('page', null, async () => { throw new Error('essai : hors ligne') }); m.surveiller(3600000); await m.chercher(); ok('hors ligne : pas de plantage', m.etat.etape === 'erreur')
    ok("aucune erreur dans l'interface", !erreurs.length, erreurs)
    // Pendant la fermeture : un message de l'interface ou une mise à jour arrive après la fenêtre (à garder en dernier)
    let rate = ''
    o.actions.fermer(); await pause(200)
    try { o.fenetre().destroy(); ipcMain.emit('action', { sender: null }, 'zone', null); o.preparerMaj('seule', faux); faux.emit('update-downloaded', { version: '99.0.1' }) } catch (err) { rate = err.message }
    ok('fermeture : les derniers messages sont ignorés sans erreur', !rate, rate)
  } catch (e) { ok('déroulement', false, String(e.stack)) }
  console.log(rates ? `${rates} échec(s)` : 'Tout est bon')
  fin(rates ? 1 : 0)
})
async function attendre (f, ms = 10000) {
  for (const t = Date.now(); Date.now() - t < ms; await pause(50)) if (f()) return true
  throw new Error('attente dépassée : ' + f)
}
// Windows verrouille parfois encore le profil ici ; une erreur ouvrirait une boîte de dialogue qui bloque tout.
app.on('quit', () => { try { fs.rmSync(T, { recursive: true, force: true }) } catch (e) { console.warn('Profil jetable non effacé :', e.code) } })
