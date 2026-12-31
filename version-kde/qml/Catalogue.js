// Bloop — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Bloop
// Partagé par les deux versions de Bloop (Electron et KDE) : les IA proposées, leurs couleurs, et les ajouts de l'utilisateur.
// Lu par Node, par une page web et par QML : pas de syntaxe propre à l'un d'eux.

// Palette des gouttes : clair, moyen, foncé. Le vert est réservé à l'onglet « Autres IA ».
var TEINTES = {
    bleue: ["#b9d8ff", "#62a2f5", "#3b7de0"], orange: ["#ffd9ae", "#f9a05c", "#e8713a"], verte: ["#c5f0cb", "#63c98a", "#2f9e68"],
    grise: ["#e6e9ee", "#a9b1bd", "#757e8c"], violette: ["#dccbff", "#a07cf0", "#7550cf"], rouge: ["#ffc9c4", "#f0706a", "#cc4145"],
    turquoise: ["#bdf2ee", "#45c2bd", "#1f928f"], rose: ["#ffd0e6", "#f383b5", "#d1558d"], brune: ["#ead3c0", "#b98a67", "#8a5f41"],
    jaune: ["#fff0ad", "#f3c93c", "#c79a10"], lilas: ["#f0d5fa", "#cf93e6", "#a763c2"], indigo: ["#c9ceff", "#6f78e8", "#484fc0"],
    azur: ["#cbeeff", "#5cc3f0", "#2795c9"], anis: ["#e5f5b0", "#a9cf4b", "#7a9f22"], prune: ["#efc3dc", "#b0588f", "#823768"],
    ambre: ["#ffe3a6", "#eea52e", "#bf7a0e"], marine: ["#b9cbe8", "#4f74b3", "#2f5190"]
}
// Connexions déléguées, communes à la plupart des sites.
var COMPTES = ['accounts.google.com', 'appleid.apple.com', 'login.live.com', 'login.microsoftonline.com', 'github.com']
// « domaines » : seuls sites autorisés à s'afficher dans l'île, avec les comptes ci-dessus. « couleur » : une par IA.
var CATALOGUE = [
  { cle: 'muse', nom: 'Muse', par: 'Meta', note: 'Ton agent personnel', couleur: 'bleue', url: 'https://muse.ai/', domaines: ['muse.ai', 'meta.ai', 'meta.com', 'facebook.com', 'instagram.com'] },
  { cle: 'claude', nom: 'Claude', par: 'Anthropic', note: 'Écriture, code et analyse', couleur: 'orange', url: 'https://claude.ai/', domaines: ['claude.ai', 'claude.com', 'anthropic.com'] },
  { cle: 'chatgpt', nom: 'ChatGPT', par: 'OpenAI', note: 'La plus utilisée, polyvalente', couleur: 'grise', url: 'https://chatgpt.com/', domaines: ['chatgpt.com', 'openai.com'] },
  { cle: 'gemini', nom: 'Gemini', par: 'Google', note: 'Compte Google : navigateur conseillé', couleur: 'violette', url: 'https://gemini.google.com/', domaines: ['google.com'] },
  { cle: 'mistral', nom: 'Mistral', par: 'Mistral AI', note: "L'IA française", couleur: 'rouge', url: 'https://chat.mistral.ai/', domaines: ['mistral.ai'] },
  { cle: 'perplexity', nom: 'Perplexity', par: 'Perplexity', note: 'Recherche web avec sources', couleur: 'turquoise', url: 'https://www.perplexity.ai/', domaines: ['perplexity.ai'] },
  { cle: 'copilot', nom: 'Copilot', par: 'Microsoft', note: 'Avec un compte Microsoft', couleur: 'rose', url: 'https://copilot.microsoft.com/', domaines: ['copilot.com', 'microsoft.com', 'live.com', 'microsoftonline.com', 'bing.com'] },
  { cle: 'grok', nom: 'Grok', par: 'xAI', note: "Relié à l'actualité de X", couleur: 'brune', url: 'https://grok.com/', domaines: ['grok.com', 'x.ai', 'x.com'] },
  { cle: 'duck', nom: 'Duck.ai', par: 'DuckDuckGo', note: 'Anonyme, sans compte', couleur: 'jaune', url: 'https://duck.ai/', domaines: ['duck.ai', 'duckduckgo.com'] },
  { cle: 'lumo', nom: 'Lumo', par: 'Proton', note: 'Axée sur la confidentialité', couleur: 'lilas', url: 'https://lumo.proton.me/', domaines: ['proton.me'] },
  { cle: 'qwen', nom: 'Qwen', par: 'Alibaba (Chine)', note: 'Discussion et agents', couleur: 'indigo', url: 'https://chat.qwen.ai/', domaines: ['qwen.ai'] },
  { cle: 'kimi', nom: 'Kimi', par: 'Moonshot (Chine)', note: 'Documents et agents', couleur: 'azur', url: 'https://www.kimi.com/', domaines: ['kimi.com', 'moonshot.cn'] },
  { cle: 'zai', nom: 'Z.ai', par: 'Z.ai (Chine)', note: 'Modèles GLM', couleur: 'anis', url: 'https://chat.z.ai/', domaines: ['z.ai'] },
  { cle: 'poe', nom: 'Poe', par: 'Quora', note: 'Plusieurs IA réunies', couleur: 'prune', url: 'https://poe.com/', domaines: ['poe.com', 'quora.com'] },
  { cle: 'huggingchat', nom: 'HuggingChat', par: 'Hugging Face', note: 'Modèles ouverts', couleur: 'ambre', url: 'https://huggingface.co/chat/', domaines: ['huggingface.co'] },
  { cle: 'metaai', nom: 'Meta AI', par: 'Meta', note: 'Assistant grand public de Meta', couleur: 'marine', url: 'https://www.meta.ai/', domaines: ['meta.ai', 'meta.com', 'facebook.com', 'instagram.com'] }
]

// Un ajout est soit un site ({ cle, nom, couleur, url }), soit un autre compte d'une IA ({ cle, nom, couleur, base }).
function hote(url) { const m = /^https:\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)+)(?::\d+)?(?:\/\S*)?$/i.exec(url); return m ? m[1].toLowerCase().replace(/^www\./, '') : '' }
function completer(p) {
    const base = CATALOGUE.find(i => i.cle === p.base)
    if (base) return Object.assign({}, base, { cle: p.cle, nom: p.nom, couleur: p.couleur, base: p.base })
    return { cle: p.cle, nom: p.nom, par: hote(p.url), note: 'Ton site', couleur: p.couleur, url: p.url, domaines: [hote(p.url)], ajoute: true }
}
function valide(p) {
    return !!p && /^[a-z]+\d+$/.test(p.cle) && typeof p.nom === 'string' && p.nom.length > 0 && p.couleur in TEINTES
        && (p.base ? CATALOGUE.some(i => i.cle === p.base) : typeof p.url === 'string' && hote(p.url) !== '')
}
function libre(debut, n, ajouts) { while (ajouts.some(p => p.cle === debut + n)) n++; return debut + n }
function teinteLibre(ajouts, sauf) {
    // Les plus reconnaissables d'abord ; le bleu et l'orange, pris par Muse et Claude, en dernier.
    const l = ['violette', 'turquoise', 'jaune', 'rose', 'anis', 'azur', 'brune', 'lilas', 'ambre', 'indigo', 'prune', 'rouge', 'grise', 'marine', 'bleue', 'orange'].filter(c => c !== sauf)
    return l.find(c => !ajouts.some(p => p.couleur === c)) || l[0]
}
function nouveauSite(nom, adresse, ajouts) { // null si l'adresse ne convient pas
    const url = /^[a-z]+:\/\//i.test(adresse.trim()) ? adresse.trim() : 'https://' + adresse.trim()
    if (!hote(url)) return null
    return { cle: libre('site', 1, ajouts), nom: nom.trim().slice(0, 24) || hote(url).split('.')[0], couleur: teinteLibre(ajouts, ''), url: url }
}
function nouveauCompte(base, nom, ajouts) {
    const i = CATALOGUE.find(x => x.cle === base)
    if (!i) return null
    const cle = libre(base, 2, ajouts)
    return { cle: cle, nom: nom.trim().slice(0, 24) || i.nom + ' ' + cle.slice(base.length), couleur: teinteLibre(ajouts, i.couleur), base: base }
}
if (typeof module !== 'undefined') module.exports = { TEINTES, COMPTES, CATALOGUE, completer, valide, nouveauSite, nouveauCompte }
