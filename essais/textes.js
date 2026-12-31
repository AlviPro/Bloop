// Bloop — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Bloop
'use strict'
// Relève les textes affichés par les deux versions, pour vérifier que chacun a sa traduction.
//   node essais/textes.js   affiche ceux qui manquent
const fs = require('fs'), path = require('path')
const { CATALOGUE, TEINTES } = require('../version-kde/qml/Catalogue.js')
const RACINE = path.join(__dirname, '..')
const lire = d => fs.readdirSync(path.join(RACINE, d)).map(f => [f, path.join(RACINE, d, f)]).filter(([f]) => /\.(js|qml|cpp|h)$/.test(f)).map(([f, c]) => [f, fs.readFileSync(c, 'utf8')])
exports.textes = () => {
  const l = new Set([...CATALOGUE.map(i => i.note), ...Object.keys(TEINTES), 'Ton site'])
  const ajouter = s => l.add(s.replace(/\\(['"])/g, '$1'))
  for (const [, s] of [...lire('src'), ...lire('src/interface')]) {
    for (const m of s.matchAll(/\bt\((?:[^'"()]*\? ?)?('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")(?: : ('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"))?/g)) for (const x of [m[1], m[2]]) if (x) ajouter(x.slice(1, -1))
    for (const m of s.matchAll(/'%1 veut (?:[^'\\]|\\.)*'/g)) ajouter(m[0].slice(1, -1))
    for (const m of s.matchAll(/annoncer\(etape === 'prete' \? '([^']*)' : '([^']*)'/g)) { ajouter(m[1]); ajouter(m[2]) }
    for (const bloc of s.matchAll(/const (?:DROITS|NAVIGATEUR) = \{(.*)\}/g)) for (const m of bloc[1].matchAll(/: ('(?:[^'\\]|\\.)*'|"[^"]*")/g)) ajouter(m[1].slice(1, -1))
  }
  for (const [, s] of [...lire('version-kde/qml'), ...lire('version-kde/src')]) for (const m of s.matchAll(/\b(?:qsTr|tr)\("((?:[^"\\]|\\.)*)"/g)) ajouter(m[1])
  return [...l].filter(s => /\p{L}/u.test(s))
}
exports.manquants = () => { const { EN } = require('../version-kde/donnees/anglais.js'); return exports.textes().filter(s => !EN[s]) }
if (require.main === module) console.log(exports.manquants().join('\n') || 'Tout est traduit')
