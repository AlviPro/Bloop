// Bloop — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Bloop
'use strict'
// Suite des essais : questions, sites et comptes ajoutés, tailles, raccourcis, langue, autorisations, téléchargements.
const fs = require('fs'), path = require('path')
const { globalShortcut, shell, clipboard, session } = require('electron')
module.exports = async ({ o, w, ui, texte, clic, bouton, onglets, site, pret, photo, ok, pause, attendre, T }) => {
  const enregistre = () => JSON.parse(fs.readFileSync(path.join(T, 'Bloop', 'reglages.json')))
  const taper = async (id, valeur) => { await ui(`(c => { c.value = ${JSON.stringify(valeur)}; c.dispatchEvent(new Event('input')) })(document.getElementById(${JSON.stringify(id)}))`) }
  const touche = (vue, keyCode, modifiers = []) => { vue.sendInputEvent({ type: 'keyDown', keyCode, modifiers }); vue.sendInputEvent({ type: 'keyUp', keyCode, modifiers }) }
  ok('tous les textes sont traduits', !require('./textes').manquants().length, require('./textes').manquants())

  // Un site ajouté, puis un deuxième compte
  o.actions.onglet('autres'); await pause(250)
  await taper('site-adresse', 'pas une adresse'); ok('adresse invalide refusée', await ui("document.getElementById('ajouter-site').disabled"))
  await taper('site-adresse', 'http://exemple.fr'); ok('adresse non chiffrée refusée', await ui("document.getElementById('ajouter-site').disabled"))
  await taper('site-nom', 'Mon site'); await taper('site-adresse', 'www.exemple.fr/chat'); await photo('17-site'); await clic('#ajouter-site'); await pret('site1')
  ok('site ajouté, avec son onglet', o.etat.onglet === 'site1' && (await texte()).includes('Mon site') && enregistre().persos[0].url === 'https://www.exemple.fr/chat', enregistre().persos)
  await site('site1', "localStorage.setItem('k', 'site')")
  o.actions.compte({ cle: 'mistral', nom: 'Travail' }); await pret('mistral2')
  await site('mistral2', "localStorage.setItem('k', 'travail')")
  o.actions.onglet('mistral'); await pret('mistral')
  ok('deuxième compte : connexion séparée', await site('mistral', "localStorage.getItem('k')") === 'mistral' && (await onglets()).includes('mistral2'))
  await ui("document.querySelector('[data-onglet=mistral]').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))"); await pause(150)
  await photo('18-options'); await bouton('Autre compte'); await taper('compte', 'Perso'); await photo('18-compte'); await clic('#ajouter-compte'); await pret('mistral3')
  ok('compte ajouté depuis les options', (await texte()).includes('Perso') && o.reglages().persos.length === 3, o.reglages().persos)
  await o.actions.oublier('mistral3'); await o.actions.oublier('site1')
  ok("oublier efface l'onglet et la connexion", !(await onglets()).includes('site1') && o.reglages().persos.length === 1)
  o.actions.site({ nom: 'Autre', adresse: 'exemple.org' }); await pret('site1'); ok('un nouveau site repart sans ancienne connexion', await site('site1', "localStorage.getItem('k')") === null)
  await o.actions.oublier('site1')

  // Une question pour plusieurs IA
  o.actions.onglet('question'); await pause(300)
  await taper('question', 'Bonjour "à tous"\nligne 2'); await clic('[data-qui=muse]'); await clic('[data-qui=mistral2]')
  ok('le texte tapé reste quand on coche une IA', await ui("document.getElementById('question').value").then(v => v.includes('ligne 2')))
  await photo('19-question')
  const choisies = await ui("[...document.querySelectorAll('.puce.prise')].map(p => p.dataset.qui)")
  ok('au plus trois IA à la fois', choisies.length === 3 && await ui("document.querySelectorAll('.puce').length === 3 || !!document.querySelector('.puce:disabled')"), choisies)
  await clic('#envoyer')
  const recu = async c => { for (let i = 0; i < 40; i++) { const f = o.vues.get(c)?.pret && await site(c, "document.getElementById('fil').textContent"); if (f) return f; await pause(200) } return '' }
  const recus = await Promise.all(choisies.map(recu))
  ok('la question arrive dans chaque IA, envoyée une fois', recus.every(r => r === '[Bonjour "à tous"\nligne 2]'), recus)
  await o.actions.question({ texte: 'à relire', ias: ['mistral'], envoyer: false }); await pause(900)
  ok("sans « Envoyer tout de suite », elle est seulement écrite", await site('mistral', "t.value + '|' + fil.textContent").then(r => r.startsWith('à relire|') && !r.includes('[à relire]')))

  await site('mistral', `(() => { const f = document.querySelector('form'), d = document.createElement('div'); d.id = 'lent'; d.contentEditable = 'true'; d.style = 'width:300px;height:40px'
    f.replaceWith(d); d.addEventListener('beforeinput', ev => { ev.preventDefault(); setTimeout(() => { d.textContent += ev.data }, 200) }) })()`)
  await o.actions.question({ texte: 'une fois', ias: ['mistral'], envoyer: false }); await pause(500)
  ok("un éditeur lent ne reçoit pas le texte en double", await site('mistral', "document.getElementById('lent').textContent") === 'une fois', await site('mistral', "document.getElementById('lent').textContent"))
  o.actions.onglet('mistral'); o.actions.recharger(); await pret('mistral')

  // Menu du clic droit
  const vue = o.vues.get('mistral').vue.webContents
  const menus = []; const { Menu } = require('electron'); const vrai = Menu.buildFromTemplate
  Menu.buildFromTemplate = m => { menus.push(m); const r = vrai.call(Menu, m); r.popup = f => f.callback?.(); return r }
  vue.emit('context-menu', {}, { x: 5, y: 5, dictionarySuggestions: ['bonjour'], misspelledWord: 'bonjuor', linkURL: 'https://exemple.fr', mediaType: 'image', hasImageContents: true, srcURL: '', isEditable: true, selectionText: 'du texte', editFlags: { canCut: true, canCopy: true, canPaste: true } })
  const noms = menus.at(-1).map(l => l.label ?? '—')
  ok('clic droit : corrections, copier, coller, image, lien', ['bonjour', 'Copier', 'Coller', 'Copier le lien', "Enregistrer l'image…", 'Demander à une autre IA'].every(n => noms.includes(n)), noms)
  menus.at(-1).find(l => l.label === 'Demander à une autre IA').click(); await pause(250)
  ok('le texte sélectionné arrive dans la question', o.etat.onglet === 'question' && await ui("document.getElementById('question').value") === 'du texte')
  Menu.buildFromTemplate = vrai

  // Échap, zoom, taille, épingle
  o.actions.onglet('mistral'); await pause(300); vue.focus()
  touche(vue, 'Escape'); await pause(200); ok('Échap va au site', o.etat.forme === 'panneau')
  await pause(1000); touche(vue, 'Escape'); touche(vue, 'Escape'); await pause(250); ok("deux fois Échap ferme l'île", o.etat.forme !== 'panneau')
  o.actions.ouvrir(); await pause(250)
  touche(vue, '=', ['control']); await pause(200); ok('Ctrl + agrandit le texte', process.platform === 'darwin' || (o.reglages().zoom === 1.1 && Math.abs(vue.getZoomFactor() - 1.1) < 0.01), [o.reglages().zoom, vue.getZoomFactor()])
  o.actions.zoom(9); ok('le zoom reste dans ses limites', o.reglages().zoom === 2); o.actions.zoom(1)
  o.actions.taille('grande'); await pause(300); const g = o.fenetre().getBounds()
  ok("l'île s'agrandit, le site suit", g.width === 840 && o.vues.get('mistral').vue.getBounds().width === 788 && enregistre().taille === 'grande', g)
  o.actions.taille('normale'); await pause(200)
  await clic('#epingle'); await pause(1600); o.fenetre().emit('blur'); await pause(300); ok("épinglée, elle reste ouverte quand on clique ailleurs", o.etat.forme === 'panneau')
  await clic('#epingle'); await pause(1600); o.fenetre().isFocused = () => false; o.fenetre().emit('blur'); await pause(300); delete o.fenetre().isFocused; ok('sans épingle, elle se referme', o.etat.forme !== 'panneau')

  // Fichier tiré sur la barre
  o.actions.survol(true); await pause(150)
  await ui("(() => { const d = new DataTransfer(); d.items.add(new File(['x'], 'x.txt')); document.dispatchEvent(new DragEvent('dragenter', { dataTransfer: d, bubbles: true })) })()"); await pause(300)
  ok("un fichier tiré sur la barre ouvre l'île", o.etat.forme === 'panneau' && o.etat.onglet === 'mistral', o.etat)

  // Autorisations accordées, puis retirées
  await site('mistral', "Notification.requestPermission().then(r => { window.n = r }); 1"); await pause(300); await bouton('Autoriser')
  o.actions.onglet('reglages'); await pause(250); await photo('20-reglages')
  ok("l'autorisation est listée", (await texte()).includes('Mistral · Notifications'))
  await clic('[data-droit="mistral:notifications"]'); ok('elle se retire', !o.reglages().permissions['mistral:notifications'] && !enregistre().permissions['mistral:notifications'] && !o.vues.has('mistral'))
  o.reglages().permissions['mistral:media:audio'] = true; await o.actions.deconnecter('mistral'); ok('se déconnecter les efface aussi', !o.reglages().permissions['mistral:media:audio'])
  await pret('mistral')

  // Raccourcis, sans toucher à ceux de l'ordinateur
  const vraiPrendre = globalShortcut.register, pris = {}; globalShortcut.register = (a, f) => { if (a === 'Control+Shift+K') return false; pris[a] = f; return true }
  o.actions.onglet('reglages'); await pause(200); await clic('#raccourci-ouvrir')
  const combine = c => ui(`window.dispatchEvent(new KeyboardEvent('keydown', ${JSON.stringify(c)}))`).then(() => pause(250))
  await combine({ key: 'k', code: 'KeyK' }); ok('une touche seule ne suffit pas', o.reglages().raccourcis.ouvrir === 'Control+Alt+B')
  await combine({ key: 'l', code: 'KeyL', ctrlKey: true, shiftKey: true }); ok('raccourci changé et enregistré', enregistre().raccourcis.ouvrir === 'Control+Shift+L' && !!pris['Control+Shift+L'], o.reglages().raccourcis)
  pris['Control+Shift+L'](); await pause(250); ok("il ferme l'île ouverte", o.etat.forme !== 'panneau'); pris['Control+Shift+L'](); await pause(250); ok("puis l'ouvre", o.etat.forme === 'panneau')
  const lire = clipboard.readText; clipboard.readText = () => 'texte choisi'; pris['Control+Alt+J'](); clipboard.readText = lire; await pause(250)
  ok('le second raccourci reprend le texte sélectionné', o.etat.onglet === 'question' && await ui("document.getElementById('question').value") === 'texte choisi')
  o.actions.onglet('reglages'); o.actions.raccourci({ nom: 'ouvrir', touches: 'Control+Shift+K' }); await pause(250); ok('raccourci déjà pris : signalé', (await texte()).includes('déjà utilisé par une autre application'))
  globalShortcut.register = vraiPrendre

  // Téléchargements
  const montres = []; const vraiDossier = shell.showItemInFolder, vraiOuvrir = shell.openPath; shell.showItemInFolder = f => montres.push(['dossier', f]); shell.openPath = async f => { montres.push(['ouvrir', f]); return '' }
  o.actions.onglet('mistral'); await pret('mistral'); const s = session.fromPartition('persist:mistral'); s.on('will-download', (_e, d) => d.setSavePath(path.join(T, d.getFilename())))
  const m = o.vues.get('mistral').vue.webContents, base = process.env.ONDINE_ADRESSE_ESSAI
  m.downloadURL(base + 'rapport.pdf'); await attendre(() => o.etat.avis); await pause(250); await photo('21-telecharge')
  ok("téléchargement terminé : annoncé dans l'île", (await texte()).includes('Téléchargé · rapport.pdf'), await texte())
  await bouton('Voir le dossier'); ok('« Voir le dossier » montre le fichier', montres[0]?.[1] === path.join(T, 'rapport.pdf') && !o.etat.avis, montres)
  m.downloadURL(base + 'coupe'); await attendre(() => o.etat.avis); await pause(200); ok('téléchargement interrompu : signalé', (await texte()).includes("Le téléchargement de coupe n'a pas abouti"), await texte())
  o.actions.avis('fermer'); shell.showItemInFolder = vraiDossier; shell.openPath = vraiOuvrir

  // Anglais
  o.actions.onglet('reglages'); await pause(200); await clic('[data-valeur=en]'); await photo('22-anglais')
  ok('interface en anglais', /Settings|My AIs/.test(await texte()) && (await texte()).includes('Automatic updates') === !!(await ui("!!document.querySelector('#maj')")) && !(await texte()).includes('Mes IA'), await texte())
  o.actions.onglet('question'); await pause(200); await photo('23-anglais-question'); ok('page question en anglais', (await texte()).includes('What do you want to ask?'))
  o.actions.langue('fr'); o.actions.onglet('reglages'); await pause(200); ok('retour en français', (await texte()).includes('Mes IA'))
}
