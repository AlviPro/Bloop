.pragma library
.import "Catalogue.js" as C
// Bloop — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Bloop
// Les IA proposées (Catalogue.js, commun aux deux versions), plus les sites et comptes ajoutés.
var TEINTES = C.TEINTES
var COMPTES = C.COMPTES
var ajouts = []
var liste = C.CATALOGUE
function definir(l) { ajouts = l.filter(C.valide); liste = C.CATALOGUE.concat(ajouts.map(C.completer)); return ajouts }
function nouveauSite(nom, adresse) { return C.nouveauSite(nom, adresse, ajouts) }
function nouveauCompte(base, nom) { return C.nouveauCompte(base, nom, ajouts) }
function toutes() { return liste }
function trouver(cle) { return liste.find(i => i.cle === cle) ?? null }
function couleur(cle) { return cle === "autres" ? "verte" : trouver(cle)?.couleur ?? "bleue" }
function foncee(c) { return (TEINTES[c] ?? TEINTES.bleue)[2] }
// « autres » : ancien réglage, commun à toutes les IA ajoutées ; il vaut tant que l'IA n'a pas le sien.
function dehors(reglages, cle) { return reglages[cle] ?? (cle !== "muse" && cle !== "claude" && trouver(cle) && reglages.autres) ?? false }
