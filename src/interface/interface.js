'use strict'
const $ = id => document.getElementById(id)
const agir = window.ondine.agir
let e = null            // dernier état reçu
let prises = null       // sélection en cours sur la page de choix
let dessine = ''        // évite de redessiner une page inchangée

// Crée un élément ; les textes passent par textContent, jamais par du HTML.
function h (balise, options = {}, ...enfants) {
  const el = document.createElement(balise)
  for (const [k, v] of Object.entries(options)) k === 'clic' ? el.addEventListener('click', v) : k === 'classe' ? el.className = v : k in el ? el[k] = v : el.setAttribute(k, v)
  el.append(...enfants.filter(x => x || x === 0))
  return el
}
const bouton = (texte, clic, classe = '', plus = {}) => h('button', { classe: 'bouton ' + classe, clic, ...plus }, texte)

const TEINTES = { bleue: ['#b9d8ff', '#62a2f5', '#3b7de0'], orange: ['#ffd9ae', '#f9a05c', '#e8713a'], verte: ['#c5f0cb', '#63c98a', '#2f9e68'] }
let numero = 0
function goutte (couleur, taille, humeur = 'veille') {
  const t = TEINTES[couleur], id = 'g' + ++numero, joue = couleur === 'orange' ? '#ffc3a8' : '#f0a8c8'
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
const aAutres = () => e.ias.some(c => c !== 'muse' && c !== 'claude')
const couleurDe = nom => ({ claude: 'orange', autres: 'verte' })[nom] ?? 'bleue'

function carte (i, options, coche) {
  return h('button', { classe: `carte ${i.couleur}`, ...options }, h('span', { classe: 'rond' }, i.nom[0]),
    h('span', { classe: 'mots' }, h('b', {}, i.nom), h('span', {}, i.par), h('span', {}, i.note)), coche && h('span', { classe: 'coche' }, '✓'))
}
function pageChoix () {
  prises ??= new Set(e.ias)
  const compte = h('span', { classe: 'sous', role: 'status' })
  const valider = bouton(e.premier ? 'Commencer' : 'Enregistrer', () => { const l = [...prises]; prises = null; agir('choisir', l) }, 'plein', { id: 'valider' })
  const maj = () => {
    valider.disabled = !prises.size
    compte.textContent = prises.size ? `${prises.size} IA choisie${prises.size > 1 ? 's' : ''}` : 'Choisis au moins une IA'
  }
  maj()
  return [
    h('h1', {}, e.premier ? 'Bienvenue ! Quelles IA utilises-tu ?' : 'Quelles IA utilises-tu ?'),
    h('p', { classe: 'sous' }, 'Coche celles que tu possèdes : seules celles-là apparaîtront. Tu pourras changer dans les réglages.'),
    h('div', { classe: 'grille' }, ...e.catalogue.map(i => {
      const c = carte(i, { role: 'checkbox', 'aria-checked': prises.has(i.cle), 'data-cle': i.cle }, true)
      c.classList.toggle('prise', prises.has(i.cle))
      c.addEventListener('click', () => {
        prises.has(i.cle) ? prises.delete(i.cle) : prises.add(i.cle)
        c.classList.toggle('prise', prises.has(i.cle)); c.setAttribute('aria-checked', prises.has(i.cle)); maj()
      })
      return c
    })),
    h('div', { classe: 'pied' }, compte, !e.premier && bouton('Annuler', () => { prises = null; agir('onglet', 'reglages') }, 'doux'), valider)
  ]
}
function pageGrille () {
  return [
    h('h1', {}, 'Quelle IA veux-tu ouvrir ?'),
    h('p', { classe: 'sous' }, e.dehors.autres ? "Elles s'ouvrent dans ton navigateur, avec sa connexion." : "Chacune garde sa propre connexion dans l'île."),
    h('div', { classe: 'grille' }, ...e.catalogue.filter(i => i.couleur === 'verte' && e.ias.includes(i.cle)).map(i => carte(i, { clic: () => agir('autre', i.cle), 'data-cle': i.cle }))),
    h('div', { classe: 'pied' }, bouton('Ajouter une IA', () => agir('onglet', 'choix'), 'accent'))
  ]
}
function reglage (titre, detail, actif, clic) {
  return h('button', { classe: 'reglage', role: 'switch', 'aria-checked': !!actif, clic }, h('span', {}, h('b', {}, titre), detail && h('small', {}, detail)), h('i'))
}
function pageReglages () {
  const nav = (nom, titre, detail) => reglage(titre, detail, e.dehors[nom], () => agir('dehors', { nom, oui: !e.dehors[nom] }))
  return [h('div', { classe: 'reglages' },
    h('div', { classe: 'reglage' }, h('span', {}, h('b', {}, 'Mes IA'), h('small', {}, e.ias.map(c => ia(c).nom).join(', '))), bouton('Modifier', () => agir('onglet', 'choix'), 'accent')),
    e.ias.includes('muse') && nav('muse', 'Ouvrir Muse dans le navigateur', "Avec ta connexion habituelle, au lieu de l'île."),
    e.ias.includes('claude') && nav('claude', 'Ouvrir Claude dans le navigateur', 'Utile si tu te connectes avec Google ou Apple.'),
    aAutres() && nav('autres', 'Ouvrir les autres IA dans le navigateur', 'Conseillé pour Gemini, qui demande un compte Google.'),
    h('div', { classe: 'reglage' }, h('span', {}, h('b', {}, 'Place de la barre'), h('small', {}, "Survole la barre, puis fais glisser la pastille où tu veux.")), e.deplacee && bouton('Remettre en haut', () => agir('recentrer'), 'accent')),
    reglage('Lancer Ondine au démarrage', '', e.auto, () => agir('auto', !e.auto)))]
}
function pageSite () {
  const g = e.onglet, i = ia(g === 'autres' ? e.autre : g), v = e.vue
  const versNavigateur = () => { agir('lancer') }
  const tete = g === 'autres' && h('div', { classe: 'tete' }, bouton('‹  Choisir une autre IA', () => agir('grille'), 'doux'), h('b', {}, i.nom))
  let dedans = null, classe = i.couleur
  if (e.dehors[g]) {
    classe += ' nu'
    dedans = h('div', { classe: 'centre' }, goutte(i.couleur, 104), h('h1', {}, i.nom + " s'ouvre dans ton navigateur"), h('p', { classe: 'sous' }, 'Il y utilise la connexion de ton navigateur.'),
      bouton('Ouvrir ' + i.nom, versNavigateur, 'plein'), bouton("Afficher dans l'île", () => agir('dehors', { nom: g, oui: false }), 'doux'))
  } else if (v?.panne) {
    dedans = h('div', { classe: 'centre' }, goutte(i.couleur, 92), h('h1', {}, i.nom + ' ne répond pas'), h('p', { classe: 'sous' }, v.panne), bouton('Réessayer', () => agir('recharger'), 'plein'))
  } else if (!v?.pret) {
    dedans = h('div', { classe: 'centre' }, goutte(i.couleur, 92, 'pense'), h('h1', {}, i.nom + " s'ouvre…"), h('div', { classe: 'piste' }, h('i')))
  }
  return [tete, h('div', { id: 'zone', classe }, dedans),
    e.permission && h('div', { classe: 'bande question', role: 'alert' }, h('span', {}, e.permission), bouton('Refuser', () => agir('repondre', false), 'negatif'), bouton('Autoriser', () => agir('repondre', true), 'plein')),
    v?.connexion && v.pret && !v.panne && h('div', { classe: 'bande' }, "Un lien ou un code reçu par e-mail ? Copie-le, puis colle-le ici (pour un code, clique d'abord dans son champ). Si Google refuse la connexion, passe par le navigateur.",
      h('div', {}, bouton('Coller le lien ou le code', () => agir('coller'), 'plein'), bouton('Passer par le navigateur', () => { versNavigateur(); agir('dehors', { nom: g, oui: true }) }, 'accent')))]
}
function barre () {
  const o = (nom, texte) => h('button', { classe: `onglet ${couleurDe(nom)}${e.onglet === nom ? ' actif' : ''}`, 'data-onglet': nom, clic: () => agir('onglet', nom) }, goutte(couleurDe(nom), 30), texte)
  const icone = (t, aide, clic) => bouton(t, clic, 'icone', { title: aide, 'aria-label': aide })
  const site = e.onglet === 'muse' || e.onglet === 'claude' || (e.onglet === 'autres' && !e.grille)
  return [
    e.premier && h('span', { classe: 'onglet' }, goutte('bleue', 30), goutte('orange', 30), goutte('verte', 30)),
    ...(e.premier ? [] : [e.ias.includes('muse') && o('muse', 'Muse'), e.ias.includes('claude') && o('claude', 'Claude'), aAutres() && o('autres', 'Autres IA')]),
    h('span', { classe: 'vide' }),
    e.vue && icone('⟳', 'Recharger la page', () => agir('recharger')),
    site && !e.dehors[e.onglet] && icone('↗', 'Ouvrir dans le navigateur', () => agir('lancer')),
    !e.premier && icone('⚙', 'Réglages', () => agir('onglet', 'reglages')),
    icone('✕', 'Fermer (Échap)', () => agir('fermer'))
  ]
}
function mesurer () {
  const z = $('zone')
  if (!z || e?.forme !== 'panneau') return agir('zone', null)
  // Position dans la fenêtre sans l'animation d'ouverture.
  let x = 0, y = 0
  for (let n = z; n; n = n.offsetParent) { x += n.offsetLeft + (n === z ? 0 : n.clientLeft); y += n.offsetTop + (n === z ? 0 : n.clientTop) }
  agir('zone', { x, y, width: z.offsetWidth, height: z.offsetHeight })
}
window.ondine.surEtat(n => {
  e = n
  const cle = JSON.stringify(n)
  if (cle === dessine) return
  dessine = cle
  document.body.className = n.forme
  if (n.onglet !== 'choix') prises = null
  if (n.forme === 'pastille') {
    const de = n.annonce ? n.annonceDe : n.onglet, nom = n.onglet === 'autres' ? ia(n.autre)?.nom ?? 'une autre IA' : ia(n.onglet)?.nom
    $('pastille').replaceChildren(goutte(couleurDe(de), 32), h('span', {}, n.annonce || (nom ? 'Demander à ' + nom : 'Ouvrir Ondine')))
  }
  if (n.forme !== 'panneau') return agir('zone', null)
  const defile = $('page').querySelector('.grille, .reglages')?.scrollTop ?? 0
  $('barre').replaceChildren(...barre().filter(Boolean))
  const page = n.premier || n.onglet === 'choix' ? pageChoix() : n.onglet === 'reglages' ? pageReglages() : n.onglet === 'autres' && n.grille ? pageGrille() : pageSite()
  $('page').replaceChildren(...page.filter(Boolean))
  const d = $('page').querySelector('.grille, .reglages'); if (d) d.scrollTop = defile
  mesurer()
})
window.addEventListener('resize', mesurer)
window.addEventListener('keydown', ev => { if (ev.key === 'Escape') agir('fermer') })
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
vagues()
