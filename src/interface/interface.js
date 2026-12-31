// Bloop — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Bloop
'use strict'
const $ = id => document.getElementById(id)
const agir = window.ondine.agir
let e = null            // dernier état reçu
let prises = null       // sélection en cours sur la page de choix
let visee = null         // IA choisie dans « Autres IA », pas encore validée
let menuDe = null        // IA dont les options sont affichées (clic droit sur sa goutte)
let confirme = false     // « Se déconnecter » attend sa confirmation
let classement = false   // les onglets se déplacent en les faisant glisser
let dessine = ''        // évite de redessiner une page inchangée
let capture = null      // raccourci dont on attend les nouvelles touches
let aQui = null         // IA cochées sur la page « question »
let direct = true       // la question est envoyée, pas seulement écrite
let rempli = 0          // dernier texte repris par la page « question »
let compteDe = null     // IA pour laquelle on ajoute un autre compte
const saisies = {}      // texte tapé dans chaque champ : la page peut être redessinée pendant la frappe

// Le français est la langue d'origine ; %1, %2… sont remplacés par les valeurs.
const t = (s, ...valeurs) => valeurs.reduce((r, v, i) => r.replaceAll('%' + (i + 1), () => v), (e?.anglais && EN[s]) || s)

// Crée un élément ; les textes passent par textContent, jamais par du HTML.
function h (balise, options = {}, ...enfants) {
  const el = document.createElement(balise)
  for (const [k, v] of Object.entries(options)) k === 'clic' ? el.addEventListener('click', v) : k === 'classe' ? el.className = v : k in el ? el[k] = v : el.setAttribute(k, v)
  el.append(...enfants.filter(x => x || x === 0))
  return el
}
function champ (id, options = {}, balise = 'input') {
  const c = h(balise, { id, classe: 'champ', spellcheck: false, ...options })
  c.value = saisies[id] ?? ''
  c.addEventListener('input', () => { saisies[id] = c.value })
  return c
}
const bouton = (texte, clic, classe = '', plus = {}) => h('button', { classe: 'bouton ' + classe, clic, ...plus }, texte)

const teinte = couleur => ({ style: `--teinte: ${TEINTES[couleur][2]}` })
let numero = 0
function goutte (couleur, taille, humeur = 'veille') {
  const t = TEINTES[couleur], id = 'g' + ++numero, joue = ['orange', 'rouge', 'rose', 'ambre'].includes(couleur) ? '#ffc3a8' : '#f0a8c8'
  const boite = document.createElement('template') // texte constant : aucune donnée extérieure
  boite.innerHTML = `<svg class="goutte ${humeur}" viewBox="0 0 100 100" width="${taille}" height="${taille}" aria-hidden="true">
    <defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="34" y1="6" x2="66" y2="96"><stop stop-color="${t[0]}"/><stop offset=".45" stop-color="${t[1]}"/><stop offset="1" stop-color="${t[2]}"/></linearGradient></defs>
    <g class="corps"><path d="M50 4C55 22 88 38 88 62C88 82 71 96 50 96S12 82 12 62C12 38 45 22 50 4Z" fill="url(#${id})" stroke="#fff" stroke-opacity=".75" stroke-width="2.5"/>
    <path d="M15 74C36 62 60 88 85 74C80 88 66 94 50 94S20 88 15 74Z" fill="#fff" opacity=".2"/>
    <rect x="27" y="38" width="8" height="14" rx="4" fill="#fff" opacity=".55" transform="rotate(28 31 45)"/>
    <g class="oeil"><rect x="29.5" y="52" width="11" height="16" rx="5.5" fill="#26304a"/><circle cx="37" cy="57" r="2" fill="#fff"/></g>
    <g class="oeil"><rect x="59.5" y="52" width="11" height="16" rx="5.5" fill="#26304a"/><circle cx="67" cy="57" r="2" fill="#fff"/></g>
    <rect x="18" y="69" width="10" height="6" rx="3" fill="${joue}" opacity=".7"/><rect x="72" y="69" width="10" height="6" rx="3" fill="${joue}" opacity=".7"/>
    <path d="M44 74Q50 78 56 74" fill="none" stroke="#26304a" stroke-width="3" stroke-linecap="round"/></g></svg>`
  return boite.content.firstChild
}
function vagues () {
  const NS = 'http://www.w3.org/2000/svg'
  for (const [teinte, niveau, creux, duree, phase] of [['--v1', 36, 16, 23, 0], ['--v2', 55, 13, 17, 2], ['--v3', 74, 10, 13, 4]]) {
    const svg = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path')
    let d = 'M0 104'
    for (let i = 0; i <= 80; i++) {
      const a = i / 80 * 4 * Math.PI + phase
      d += `L${i * 2.5} ${(niveau + Math.sin(a) * creux + Math.sin(2 * a + 1) * creux * 0.25).toFixed(2)}`
    }
    p.setAttribute('d', d + 'L200 104Z'); p.style.fill = `var(${teinte})`
    svg.setAttribute('viewBox', '0 0 200 100'); svg.setAttribute('preserveAspectRatio', 'none'); svg.style.animationDuration = duree + 's'
    svg.append(p); $('vagues').append(svg)
  }
}

const ia = cle => e.catalogue.find(i => i.cle === cle)
const restantes = () => e.catalogue.filter(i => !e.ias.includes(i.cle))
const couleurDe = nom => nom === 'autres' ? 'verte' : ia(nom)?.couleur ?? 'bleue'

function carte (i, options, coche) {
  return h('button', { classe: 'carte', ...teinte(i.couleur), ...options }, goutte(i.couleur, 40),
    h('span', { classe: 'mots' }, h('b', {}, i.nom), h('span', {}, t(i.par)), h('span', {}, t(i.note))), coche && h('span', { classe: 'coche' }, '✓'))
}
function pageChoix () {
  prises ??= new Set(e.ias)
  const compte = h('span', { classe: 'sous', role: 'status' })
  const valider = bouton(e.premier ? t('Commencer') : t('Enregistrer'), () => { const l = [...prises]; prises = null; agir('choisir', l) }, 'plein', { id: 'valider' })
  const maj = () => {
    valider.disabled = !prises.size
    compte.textContent = prises.size ? t(prises.size > 1 ? '%1 IA choisies' : '%1 IA choisie', prises.size) : t('Choisis au moins une IA')
  }
  maj()
  return [
    h('h1', {}, e.premier ? t('Bienvenue ! Quelles IA utilises-tu ?') : t('Quelles IA utilises-tu ?')),
    h('p', { classe: 'sous' }, t('Coche celles que tu possèdes : chacune aura son onglet et sa goutte. Tu pourras changer dans les réglages.')),
    h('div', { classe: 'grille' }, ...e.catalogue.map(i => {
      const c = carte(i, { role: 'checkbox', 'aria-checked': prises.has(i.cle), 'data-cle': i.cle }, true)
      c.classList.toggle('prise', prises.has(i.cle))
      c.addEventListener('click', () => {
        prises.has(i.cle) ? prises.delete(i.cle) : prises.add(i.cle)
        c.classList.toggle('prise', prises.has(i.cle)); c.setAttribute('aria-checked', prises.has(i.cle)); maj()
      })
      return c
    })),
    h('div', { classe: 'pied' }, compte, !e.premier && bouton(t('Annuler'), () => { prises = null; agir('onglet', 'reglages') }, 'doux'), valider)
  ]
}
// « Autres IA » : on touche une goutte, on valide, et l'IA reçoit son propre onglet.
function pageAutres () {
  const apercu = h('div', { classe: 'apercu', role: 'status' })
  const valider = bouton(t('Valider'), () => agir('ajouter', visee), 'plein', { id: 'valider' })
  const tuiles = restantes().map(i => h('button', { classe: 'tuile', role: 'radio', 'data-cle': i.cle, ...teinte(i.couleur), clic: () => { visee = i.cle; maj() } },
    goutte(i.couleur, 58), h('b', {}, i.nom), h('span', {}, t(i.par))))
  const oublier = bouton(t('Oublier ce site'), () => { const c = visee; visee = null; agir('oublier', c) }, 'negatif', { id: 'oublier' })
  const nom = champ('site-nom', { placeholder: t('Nom'), 'aria-label': t('Nom du site'), maxLength: 24 }), url = champ('site-adresse', { placeholder: 'https://…', 'aria-label': t('Adresse du site') })
  const creer = bouton(t('Ajouter'), () => { agir('site', { nom: nom.value, adresse: url.value }); saisies['site-nom'] = saisies['site-adresse'] = '' }, 'accent', { id: 'ajouter-site' })
  const juger = () => { creer.disabled = !nouveauSite(nom.value, url.value, e.persos) }
  url.addEventListener('input', juger); url.addEventListener('keydown', ev => { if (ev.key === 'Enter' && !creer.disabled) creer.click() })
  juger()
  const maj = () => {
    const i = visee && ia(visee)
    oublier.hidden = !e.persos.some(p => p.cle === visee)
    for (const t of tuiles) { const oui = t.dataset.cle === visee; t.classList.toggle('prise', oui); t.setAttribute('aria-checked', oui) }
    valider.disabled = !i
    apercu.replaceChildren(...(i ? [goutte(i.couleur, 34), h('span', {}, h('b', {}, i.nom), t('%1 · onglet à goutte %2', t(i.note), t(i.couleur)))] : [h('span', {}, t('Touche une goutte pour la choisir'))]))
  }
  maj()
  return [
    h('h1', {}, t('Quelle IA veux-tu ajouter ?')),
    h('p', { classe: 'sous' }, t('Elle aura son propre onglet, avec une goutte à sa couleur.')),
    h('div', { classe: 'grille galerie', role: 'radiogroup', 'aria-label': t('IA à ajouter') }, ...tuiles),
    h('div', { classe: 'reglage' }, h('b', {}, t('Un autre site')), nom, url, creer),
    h('div', { classe: 'pied' }, apercu, oublier, valider)
  ]
}
function reglage (titre, detail, actif, clic) {
  return h('button', { classe: 'reglage', role: 'switch', 'aria-checked': !!actif, clic }, h('span', {}, h('b', {}, titre), detail && h('small', {}, detail)), h('i'))
}
const NAVIGATEUR = { claude: 'Utile si tu te connectes avec Google ou Apple.', gemini: 'Conseillé : Gemini demande un compte Google.' }
function reglageMaj () {
  const m = e.maj, n = m.nouvelle
  const [detail, action] = {
    '': ['', t('Vérifier')], cherche: [t('Recherche…')], ajour: [t('Tu as la dernière version.'), t('Vérifier')],
    dispo: [t('La version %1 est disponible.', n), t('Télécharger')], telecharge: [t('Téléchargement de la version %1 : %2 %', n, m.part)],
    prete: [t('La version %1 est prête.', n) + ' ' + (m.mode === 'motdepasse' ? t("Le mot de passe de l'ordinateur sera demandé.") : m.auto ? t("Elle s'installera à la fermeture de Bloop, ou tout de suite.") : t('Bloop va redémarrer.')), t('Installer')],
    erreur: [t("La mise à jour n'a pas abouti. Vérifie ta connexion, puis réessaie."), t('Réessayer')]
  }[m.etape]
  return [
    h('div', { classe: 'reglage' }, h('span', { role: 'status' }, h('b', {}, 'Bloop ' + m.version), detail && h('small', {}, detail)), action && bouton(action, () => agir('maj'), 'accent', { id: 'maj' })),
    reglage(t('Mises à jour automatiques'), m.mode === 'page' ? t('Bloop te prévient quand une nouvelle version est disponible.') : m.mode === 'motdepasse' ? t("Téléchargées toutes seules, puis installées d'un clic.") : t('Téléchargées, puis installées à la fermeture de Bloop.'), m.auto, () => agir('majAuto', !m.auto))]
}
// Quelques boutons côte à côte, dont un seul est actif
const segments = (nom, options, actuel, clic) => h('div', { classe: 'segments', role: 'radiogroup', 'aria-label': nom }, ...options.map(([v, texte]) =>
  bouton(texte, () => clic(v), v === actuel ? 'plein' : 'doux', { role: 'radio', 'aria-checked': v === actuel, 'data-valeur': v })))
const ligne = (titre, detail, ...reste) => h('div', { classe: 'reglage' }, h('span', {}, h('b', {}, titre), detail && h('small', {}, detail)), ...reste)
const MAC = navigator.platform.startsWith('Mac')
const lisible = r => r.split('+').map(x => ({ Control: 'Ctrl', Super: MAC ? 'Cmd' : 'Super', Alt: MAC ? 'Option' : 'Alt', Shift: t('Maj') })[x] ?? x).join(' + ')
function reglageRaccourci (nom, titre) {
  const r = e.raccourcis[nom], pris = e.pris.includes(nom)
  if (capture === nom) return ligne(titre, t('Appuie sur les touches, avec Ctrl ou Alt. Échap pour annuler.'), bouton(t('Annuler'), () => finCapture(), 'doux'))
  return ligne(titre, !r ? t('Aucun raccourci') : pris ? t('%1 : déjà utilisé par une autre application.', lisible(r)) : lisible(r),
    r && bouton(t('Retirer'), () => agir('raccourci', { nom, touches: '' }), 'doux'),
    bouton(t('Changer'), () => { capture = nom; agir('capturer', true); redessiner() }, 'accent', { id: 'raccourci-' + nom }))
}
function finCapture (touches) {
  const nom = capture
  capture = null
  if (touches) agir('raccourci', { nom, touches }); else agir('capturer', false)
  redessiner()
}
window.addEventListener('keydown', ev => { // avant tout autre usage du clavier
  if (!capture) return
  ev.preventDefault(); ev.stopImmediatePropagation()
  if (ev.key === 'Escape') return finCapture()
  const touche = /^Key[A-Z]$/.test(ev.code) ? (/^[a-z]$/i.test(ev.key) ? ev.key.toUpperCase() : ev.code[3]) : /^Digit\d$/.test(ev.code) ? ev.code[5] : /^F\d+$/.test(ev.key) ? ev.key : ev.code === 'Space' ? 'Space' : ''
  const mods = [ev.ctrlKey && 'Control', ev.altKey && 'Alt', ev.shiftKey && 'Shift', ev.metaKey && 'Super'].filter(Boolean)
  if (touche && mods.some(m => m !== 'Shift')) finCapture([...mods, touche].join('+'))
}, true)
const DROITS = { 'media:audio': 'Micro', 'media:video': 'Caméra', 'media:audio+video': 'Micro et caméra', notifications: 'Notifications', geolocation: 'Position', 'clipboard-read': 'Presse-papiers' }
function pageReglages () {
  const nav = (nom, titre, detail) => reglage(titre, detail, e.dehors[nom], () => agir('dehors', { nom, oui: !e.dehors[nom] }))
  return [h('div', { classe: 'reglages' },
    ligne(t('Mes IA'), e.ias.map(c => ia(c).nom).join(', '), bouton(t('Modifier'), () => agir('onglet', 'choix'), 'accent')),
    ligne(t('Place de la barre'), t('Survole la barre, puis fais glisser la pastille où tu veux. Contre le bord gauche ou droit, elle passe à la verticale.'), e.deplacee && bouton(t('Remettre en haut'), () => agir('recentrer'), 'accent')),
    ligne(t("Taille de l'île"), '', segments(t("Taille de l'île"), [['normale', t('Normale')], ['grande', t('Grande')], ['geante', t('Très grande')]], e.taille, v => agir('taille', v))),
    ligne(t('Taille du texte des sites'), t('Aussi avec Ctrl et +, − ou 0, dans un site.'),
      bouton('−', () => agir('zoom', e.zoom - 0.1), 'accent', { 'aria-label': t('Réduire') }), h('span', { classe: 'mesure', role: 'status' }, Math.round(e.zoom * 100) + ' %'), bouton('+', () => agir('zoom', e.zoom + 0.1), 'accent', { 'aria-label': t('Agrandir') })),
    reglageRaccourci('ouvrir', t('Raccourci : ouvrir ou fermer Bloop')),
    reglageRaccourci('question', t('Raccourci : demander à propos du texte sélectionné ou copié')),
    ligne(t('Langue'), '', segments(t('Langue'), [['auto', t('Automatique')], ['fr', 'Français'], ['en', 'English']], e.langue, v => agir('langue', v))),
    reglage(t('Lancer Bloop au démarrage'), '', e.auto, () => agir('auto', !e.auto)),
    ...(e.maj ? reglageMaj() : []),
    ...e.permissions.map(k => { const [c, ...d] = k.split(':'); return ligne(`${ia(c).nom} · ${t(DROITS[d.join(':')] ?? d[0])}`, t('Autorisation accordée.'), bouton(t('Retirer'), () => agir('interdire', k), 'negatif', { 'data-droit': k })) }),
    ...e.ias.map(c => nav(c, t('Ouvrir %1 dans le navigateur', ia(c).nom), t(NAVIGATEUR[ia(c).base ?? c] ?? "Avec ta connexion habituelle, au lieu de l'île."))))]
}
// Une question pour une ou plusieurs IA
function pageQuestion () {
  if (e.rempli.n !== rempli) { rempli = e.rempli.n; saisies.question = e.rempli.texte }
  const possibles = e.ias.filter(c => !e.dehors[c])
  aQui ??= new Set(possibles.slice(0, 1))
  for (const c of aQui) if (!possibles.includes(c)) aQui.delete(c)
  const envoyer = bouton(t('Envoyer'), () => {
    const q = { texte: saisies.question, ias: [...aQui], envoyer: direct }
    saisies.question = ''
    agir('question', q)
  }, 'plein', { id: 'envoyer' })
  const maj = () => { envoyer.disabled = !aQui.size || !(saisies.question ?? '').trim() }
  const zone = champ('question', { placeholder: t('Écris ta question…'), 'aria-label': t('Ta question') }, 'textarea')
  zone.addEventListener('input', maj)
  zone.addEventListener('keydown', ev => { if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey) && !envoyer.disabled) envoyer.click() })
  maj()
  return [
    h('h1', {}, t('Que veux-tu demander ?')),
    h('p', { classe: 'sous' }, t('Choisis une à %1 IA : ta question est écrite dans chacune.', e.questionMax)),
    zone,
    h('div', { classe: 'puces' }, ...possibles.map(c => {
      const oui = aQui.has(c)
      return h('button', { classe: 'puce' + (oui ? ' prise' : ''), role: 'checkbox', 'aria-checked': oui, 'data-qui': c, ...teinte(ia(c).couleur), disabled: !oui && aQui.size >= e.questionMax, clic: () => { oui ? aQui.delete(c) : aQui.add(c); redessiner() } }, goutte(ia(c).couleur, 24), ia(c).nom)
    })),
    reglage(t('Envoyer tout de suite'), t("Sinon, la question est seulement écrite : tu la relis avant de l'envoyer."), direct, () => { direct = !direct; redessiner() }),
    h('div', { classe: 'pied' }, h('span', { classe: 'sous' }, t('Ctrl + Entrée pour envoyer')), envoyer)
  ]
}
function pageSite () {
  const g = e.onglet, i = ia(g), v = e.vue
  const versNavigateur = () => { agir('lancer') }
  let dedans = null, classe = ''
  if (e.dehors[g]) {
    classe = 'nu'
    dedans = h('div', { classe: 'centre' }, goutte(i.couleur, 104), h('h1', {}, t("%1 s'ouvre dans ton navigateur", i.nom)), h('p', { classe: 'sous' }, t('Il y utilise la connexion de ton navigateur.')),
      bouton(t('Ouvrir %1', i.nom), versNavigateur, 'plein'), bouton(t("Afficher dans l'île"), () => agir('dehors', { nom: g, oui: false }), 'doux'))
  } else if (v?.panne) {
    dedans = h('div', { classe: 'centre' }, goutte(i.couleur, 92), h('h1', {}, t('%1 ne répond pas', i.nom)), h('p', { classe: 'sous' }, v.panne), bouton(t('Réessayer'), () => agir('recharger'), 'plein'))
  } else if (!v?.pret) {
    dedans = h('div', { classe: 'centre' }, goutte(i.couleur, 92, 'pense'), h('h1', {}, t("%1 s'ouvre…", i.nom)), h('div', { classe: 'piste' }, h('i')))
  }
  return [h('div', { id: 'zone', classe, ...teinte(i.couleur) }, dedans),
    e.permission && h('div', { classe: 'bande question', role: 'alert' }, h('span', {}, e.permission), bouton(t('Refuser'), () => agir('repondre', false), 'negatif'), bouton(t('Autoriser'), () => agir('repondre', true), 'plein')),
    v?.connexion && v.pret && !v.panne && h('div', { classe: 'bande' }, t("Un lien ou un code reçu par e-mail ? Copie-le, puis colle-le ici (pour un code, clique d'abord dans son champ). Si Google refuse la connexion, passe par le navigateur."),
      h('div', {}, bouton(t('Coller le lien ou le code'), () => agir('coller'), 'plein'), bouton(t('Passer par le navigateur'), () => { versNavigateur(); agir('dehors', { nom: g, oui: true }) }, 'accent')))]
}
function epingle () {
  const b = document.createElement('template') // texte constant
  b.innerHTML = '<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M5 1.5h6l-1 1.5v4l2.5 2.5h-9L6 7V3zM8 9.5v5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/></svg>'
  return b.content.firstChild
}
function barre () {
  const o = (nom, texte) => h('button', { classe: `onglet${e.onglet === nom ? ' actif' : ''}`, ...teinte(couleurDe(nom)), 'data-onglet': nom, title: texte, 'aria-label': texte, clic: () => agir('onglet', nom) }, goutte(couleurDe(nom), 30), h('span', {}, texte))
  const icone = (t, aide, clic) => bouton(t, clic, 'icone', { title: aide, 'aria-label': aide })
  return [
    e.premier && h('span', { classe: 'onglet' }, goutte('bleue', 30), goutte('orange', 30), goutte('verte', 30)),
    !e.premier && h('div', { id: 'onglets' }, ...e.ias.map(c => o(c, ia(c).nom)), restantes().length && o('autres', t('Autres IA'))),
    h('span', { classe: 'vide' }),
    e.vue && icone('⟳', t('Recharger la page'), () => agir('recharger')),
    ia(e.onglet) && !e.dehors[e.onglet] && icone('↗', t('Ouvrir dans le navigateur'), () => agir('lancer')),
    !e.premier && icone('✎', t('Poser une question'), () => agir('onglet', 'question')),
    !e.premier && h('button', { classe: 'bouton icone' + (e.epingle ? ' fixe' : ''), title: t(e.epingle ? "Épinglée : l'île reste ouverte" : "Garder l'île ouverte"), 'aria-label': t("Garder l'île ouverte"), 'aria-pressed': !!e.epingle, id: 'epingle', clic: () => agir('epingler', !e.epingle) }, epingle()),
    !e.premier && icone('⚙', t('Réglages'), () => agir('onglet', 'reglages')),
    icone('✕', t('Fermer (Échap)'), () => agir('fermer'))
  ]
}
// Options d'un onglet, sous la rangée : par-dessus, elles seraient cachées par le site.
function options () {
  if (classement) return [h('span', { classe: 'mot' }, t('Fais glisser les gouttes pour les reclasser.')), bouton(t('Terminé'), () => { classement = false; redessiner() }, 'plein')]
  const i = menuDe && e.ias.includes(menuDe) && ia(menuDe)
  if (!i) return []
  const fermer = () => { menuDe = compteDe = null; confirme = false }
  if (confirme) {
    return [goutte(i.couleur, 26), h('span', { classe: 'mot' }, t('Te déconnecter de %1 ? Il faudra te reconnecter.', i.nom)),
      bouton(t('Annuler'), () => { confirme = false; redessiner() }, 'doux'), bouton(t('Déconnecter'), () => { fermer(); redessiner(); agir('deconnecter', i.cle) }, 'plein', { id: 'deconnecter' })]
  }
  if (compteDe) {
    const valider = () => { fermer(); agir('compte', { cle: i.base ?? i.cle, nom: saisies.compte ?? '' }); saisies.compte = '' }
    const nom = champ('compte', { placeholder: t('Son nom, par exemple Travail'), 'aria-label': t('Nom du compte'), maxLength: 24 })
    nom.addEventListener('keydown', ev => { if (ev.key === 'Enter') valider() })
    return [goutte(i.couleur, 26), h('b', {}, t('Autre compte %1', ia(i.base ?? i.cle).nom)), nom, bouton(t('Annuler'), () => { compteDe = null; redessiner() }, 'doux'), bouton(t('Ajouter'), valider, 'plein', { id: 'ajouter-compte' })]
  }
  const seule = e.ias.length < 2, ailleurs = e.dehors[i.cle]
  return [goutte(i.couleur, 26), h('b', { classe: 'mot' }, i.nom),
    bouton(t('Reclasser'), () => { fermer(); classement = true; redessiner() }, '', { disabled: seule }),
    !i.ajoute && bouton(t('Autre compte'), () => { compteDe = i.cle; redessiner(); $('compte').focus() }, '', { title: t('Un deuxième onglet, avec sa propre connexion') }),
    bouton(t('Se déconnecter'), () => { confirme = true; redessiner() }, '', { disabled: !!ailleurs, title: ailleurs ? t("Cette IA s'ouvre dans ton navigateur : déconnecte-toi là-bas.") : t('Pour changer de compte') }),
    bouton(t('Supprimer'), () => { fermer(); redessiner(); agir('retirer', i.cle) }, 'negatif', { disabled: seule, title: seule ? t('Il faut garder au moins une IA') : t("Supprimer l'onglet") })]
}
// Quand les onglets ne tiennent plus, « Autres IA » se réduit à un +, puis seul l'actif garde son nom ; au-delà, la rangée défile.
function rangerOnglets (defile) {
  const r = $('onglets')
  if (!r) return
  for (const c of ['courts', 'serres']) if (r.scrollWidth > r.clientWidth) r.classList.add(c)
  r.scrollLeft = defile
  const a = r.querySelector('.actif')
  if (a) r.scrollLeft = Math.min(a.offsetLeft - r.offsetLeft, Math.max(r.scrollLeft, a.offsetLeft - r.offsetLeft + a.offsetWidth - r.clientWidth))
  r.addEventListener('wheel', ev => { r.scrollLeft += ev.deltaY || ev.deltaX; ev.preventDefault() }, { passive: false })
}
function mesurer () {
  const z = $('zone')
  if (!z || e?.forme !== 'panneau') return agir('zone', null)
  // Position dans la fenêtre sans l'animation d'ouverture.
  let x = 0, y = 0
  for (let n = z; n; n = n.offsetParent) { x += n.offsetLeft + (n === z ? 0 : n.clientLeft); y += n.offsetTop + (n === z ? 0 : n.clientTop) }
  agir('zone', { x, y, width: z.offsetWidth, height: z.offsetHeight })
}
function bandeau () {
  const a = e.avis
  return a && h('div', { classe: 'bande question', id: 'avis', role: 'status' }, h('span', {}, a.texte), a.lisible && bouton(t('Ouvrir'), () => agir('avis', 'ouvrir'), 'plein'),
    a.fichier && bouton(t('Voir le dossier'), () => agir('avis', 'dossier'), 'accent'), bouton('✕', () => agir('avis', 'fermer'), 'icone', { 'aria-label': t('Fermer') }))
}
let dernier = ''
function recevoir (n) {
  e = n
  if (tenu?.leve) return // on redessine une fois l'onglet lâché
  const cle = JSON.stringify(n)
  if (cle === dessine) return
  dessine = cle
  document.body.className = n.forme + ' ' + n.cote
  if (n.onglet !== 'choix') prises = null
  if (n.onglet !== 'autres') visee = null
  if (n.forme !== 'panneau') { menuDe = compteDe = null; confirme = classement = false; if (capture) finCapture() }
  if (n.onglet !== 'question') aQui = null
  document.documentElement.lang = n.anglais ? 'en' : 'fr'
  $('pastille').setAttribute('aria-label', t('Ouvrir Bloop'))
  if (n.forme === 'pastille') {
    const de = n.annonce ? n.annonceDe : n.onglet, nom = ia(n.onglet)?.nom
    $('pastille').replaceChildren(goutte(couleurDe(de), 32), n.cote && !n.annonce
      ? h('span', { classe: 'empile' }, nom || 'Bloop') // à la verticale : un nom court, en lettres empilées
      : h('span', {}, n.annonce || (nom ? t('Demander à %1', nom) : t('Ouvrir Bloop'))))
  }
  if (n.forme !== 'panneau') return agir('zone', null)
  const vise = document.activeElement?.classList.contains('champ') ? document.activeElement : null, curseur = vise && [vise.id, vise.selectionStart, vise.selectionEnd]
  const defile = $('page').querySelector('.grille, .reglages')?.scrollTop ?? 0
  const rangee = $('onglets')?.scrollLeft ?? 0
  $('barre').replaceChildren(...barre().filter(Boolean))
  $('barre').classList.toggle('classement', classement)
  $('options').replaceChildren(...options().filter(Boolean))
  rangerOnglets(rangee)
  const page = n.premier || n.onglet === 'choix' ? pageChoix() : n.onglet === 'reglages' ? pageReglages() : n.onglet === 'autres' ? pageAutres() : n.onglet === 'question' ? pageQuestion() : pageSite()
  $('page').replaceChildren(...[bandeau(), ...page].filter(Boolean))
  const retrouve = curseur && $(curseur[0])
  if (retrouve) { retrouve.focus(); retrouve.setSelectionRange(curseur[1], curseur[2]) } else if (n.onglet === 'question' && dernier !== 'question') $('question').focus()
  dernier = n.onglet
  const d = $('page').querySelector('.grille, .reglages'); if (d) d.scrollTop = defile
  mesurer()
}
const redessiner = () => { dessine = ''; recevoir(e) }

// ---- options et ordre des onglets
let tenu = null // onglet sous le bouton de la souris : { el, x, prise, leve, bouge }
const ongletDe = ev => { const o = ev.target.closest?.('[data-onglet]'); return o && o.dataset.onglet !== 'autres' ? o : null }
const ordre = () => [...document.querySelectorAll('[data-onglet]')].map(o => o.dataset.onglet).filter(c => c !== 'autres')
function lever () {
  clearTimeout(tenu.minuteur)
  tenu.leve = true
  tenu.el.classList.add('tenu')
  $('barre').setPointerCapture(tenu.pointeur)
}
function lacherOnglet (garder) {
  if (!tenu) return
  const t = tenu
  tenu = null
  clearTimeout(t.minuteur)
  if (!t.leve) return
  if (!t.bouge) classement = true // clic long sans bouger : on passe en mode reclassement
  else if (garder) { const o = ordre(); e = { ...e, ias: o }; agir('classer', o) }
  menuDe = null
  redessiner()
}
const b = $('barre')
b.addEventListener('contextmenu', ev => {
  ev.preventDefault()
  const o = ongletDe(ev)
  if (!o || tenu?.leve) return
  menuDe = menuDe === o.dataset.onglet ? null : o.dataset.onglet
  compteDe = null
  confirme = classement = false
  redessiner()
})
b.addEventListener('pointerdown', ev => {
  const el = ongletDe(ev)
  if (ev.button !== 0 || !el || e.ias.length < 2) return
  tenu = { el, x: ev.clientX, prise: ev.clientX - el.getBoundingClientRect().left, pointeur: ev.pointerId, minuteur: setTimeout(lever, 400) }
})
b.addEventListener('pointermove', ev => {
  if (!tenu) return
  const loin = Math.abs(ev.clientX - tenu.x) > 5
  if (!tenu.leve) {
    if (!loin) return
    if (!classement) return lacherOnglet() // geste trop court : un clic ordinaire
    lever()
  }
  if (!tenu.bouge && !loin) return
  tenu.bouge = true
  const { el } = tenu, r = el.parentElement, cadre = r.getBoundingClientRect()
  if (ev.clientX < cadre.left + 24) r.scrollLeft -= 12
  else if (ev.clientX > cadre.right - 24) r.scrollLeft += 12
  el.style.transform = ''
  const voisins = [...r.querySelectorAll('[data-onglet]:not(.tenu)')]
  const suivant = voisins.find(o => { const c = o.getBoundingClientRect(); return o.dataset.onglet === 'autres' || ev.clientX < c.left + c.width / 2 }) ?? null
  if (el.nextElementSibling !== suivant) r.insertBefore(el, suivant)
  el.style.transform = `translateX(${ev.clientX - tenu.prise - el.getBoundingClientRect().left}px)`
})
b.addEventListener('pointerup', () => { if (tenu?.leve) finGeste = Date.now(); lacherOnglet(true) })
b.addEventListener('pointercancel', () => lacherOnglet(false))
let finGeste = 0
b.addEventListener('click', ev => { // ni la fin d'un geste ni le mode reclassement ne changent d'onglet
  if (ev.detail && (Date.now() - finGeste < 300 || (classement && ongletDe(ev)))) { ev.stopPropagation(); ev.preventDefault() } else if (ongletDe(ev) || ev.target.closest('.onglet')) { menuDe = compteDe = null; confirme = false; if ($('options').firstChild && !classement) redessiner() }
}, true)
window.addEventListener('blur', () => { if (menuDe) { menuDe = compteDe = null; confirme = false; redessiner() } }) // clic dans le site

window.ondine.surEtat(recevoir)
window.addEventListener('resize', mesurer)
window.addEventListener('keydown', ev => {
  if (ev.key === 'Escape') {
    if (!menuDe && !classement) return agir('fermer')
    menuDe = compteDe = null; confirme = classement = false
    return redessiner()
  }
  const o = classement && ongletDe({ target: document.activeElement }), pas = { ArrowLeft: -1, ArrowRight: 1 }[ev.key]
  if (!o || !pas) return
  const l = ordre(), n = l.indexOf(o.dataset.onglet), m = n + pas
  if (m < 0 || m >= l.length) return
  ;[l[n], l[m]] = [l[m], l[n]]
  e = { ...e, ias: l }; agir('classer', l); redessiner()
  document.querySelector(`[data-onglet=${l[m]}]`).focus()
})
document.documentElement.addEventListener('mouseenter', () => { if (e && e.forme === 'languette') agir('survol', true) })
document.documentElement.addEventListener('mouseleave', () => { if (e && e.forme === 'pastille') agir('survol', false) })
// La pastille s'ouvre d'un clic et se déplace en glissant ; quelques pixels de marge séparent les deux gestes.
let prise = null, bouge = false
$('pastille').addEventListener('pointerdown', ev => { bouge = false; if (ev.button === 0) { prise = { x: ev.clientX, y: ev.clientY }; ev.currentTarget.setPointerCapture(ev.pointerId) } })
$('pastille').addEventListener('pointermove', ev => {
  if (!prise) return
  bouge ||= Math.hypot(ev.clientX - prise.x, ev.clientY - prise.y) > 5
  if (bouge) agir('glisser', prise)
})
$('pastille').addEventListener('lostpointercapture', () => { prise = null; if (bouge) agir('lacher') })
$('pastille').addEventListener('click', ev => { if (!bouge || !ev.detail) agir('ouvrir') }) // detail vaut 0 au clavier
// Un fichier tiré sur la barre ouvre l'île ; il se dépose ensuite dans le site.
for (const n of ['dragenter', 'dragover', 'drop']) {
  document.addEventListener(n, ev => {
    if (!ev.dataTransfer?.types.includes('Files')) return
    ev.preventDefault()
    if (n === 'dragenter' && e?.forme !== 'panneau') agir('deposer')
  })
}
vagues()
