// Bloop — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Bloop
// Partagé par les deux versions : écrit une question dans le champ de discussion d'un site, puis l'envoie si demandé.
// Le code tourne dans la page. Il renvoie 'ok', ou '' tant qu'aucun champ n'est prêt (page en cours d'ouverture, connexion à faire).
var SCRIPT = `(function (texte, envoyer) {
  if (document.readyState !== 'complete') return ''
  var champ = Array.from(document.querySelectorAll('textarea, [contenteditable=""], [contenteditable=true], [contenteditable=plaintext-only]')).filter(function (e) {
    var r = e.getBoundingClientRect()
    return r.width > 120 && r.height > 10 && !e.disabled && !e.readOnly && getComputedStyle(e).visibility !== 'hidden'
  }).sort(function (a, b) { return b.getBoundingClientRect().bottom - a.getBoundingClientRect().bottom })[0]
  if (!champ) return ''
  var lire = function () { return champ.value === undefined ? champ.textContent : champ.value }
  var avant = lire(), debut = texte.split('\\n')[0].trim()
  // Certains éditeurs n'affichent le texte qu'un instant plus tard : on le constate à l'appel suivant, sans l'écrire deux fois.
  var deja = window.bloopDepot === texte && avant.indexOf(debut) >= 0
  window.bloopDepot = texte
  if (!deja) {
  champ.focus()
  document.execCommand('insertText', false, texte)
  if (lire() === avant && champ.value !== undefined) {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(champ, avant + texte)
    champ.dispatchEvent(new Event('input', { bubbles: true }))
  }
  if (lire() === avant) return ''
  }
  delete window.bloopDepot
  if (envoyer) setTimeout(function () {
    var b = null
    for (var n = champ, i = 0; n && i < 7 && !b; n = n.parentElement, i++) {
      b = Array.from(n.querySelectorAll('button')).find(function (x) {
        var nom = (x.getAttribute('aria-label') || '') + ' ' + (x.dataset.testid || '')
        return !x.disabled && (x.type === 'submit' && x.form && x.form.contains(champ) && x.hasAttribute('type') || /send|submit|envoyer/i.test(nom))
      })
    }
    if (b) return b.click()
    var t = { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true }
    champ.dispatchEvent(new KeyboardEvent('keydown', t)); champ.dispatchEvent(new KeyboardEvent('keyup', t))
  }, 600)
  return 'ok'
})`
// Vrai si un texte commencé attend dans la page : elle ne doit pas être fermée.
var BROUILLON = `Array.from(document.querySelectorAll('textarea, [contenteditable=""], [contenteditable=true]')).some(function (e) { return (e.value || e.innerText || '').trim() !== '' })`
function code(texte, envoyer) { return SCRIPT + '(' + JSON.stringify(texte) + ', ' + !!envoyer + ')' }
if (typeof module !== 'undefined') module.exports = { code }
