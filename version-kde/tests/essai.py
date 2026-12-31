#!/usr/bin/env python3
# Bloop — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Bloop
"""Essais de bout en bout de Bloop, dans un HOME jetable.
usage : essai.py <build> <sortie> <relais|config|web|navigateur|autres|options|panne|maj|question|ajouts|divers|deplacer|site|captures-jour|captures-nuit>
« site » charge les vraies pages publiques de muse.ai et claude.ai ; les autres cas restent hors ligne."""
import http.server, json, os, shutil, socket, subprocess, sys, tempfile, threading, time

BUILD, SORTIE, CAS = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2]), sys.argv[3]
VRAI = os.path.expanduser('~')
os.makedirs(SORTIE, exist_ok=True)
T = tempfile.mkdtemp(prefix='bloop-')
H, SOCK = T + '/home', T + '/s'
os.makedirs(H + '/.config'); os.makedirs(H + '/.local/share'); os.makedirs(T + '/bin'); os.makedirs(H + '/projets/meteo')
if os.path.isdir(VRAI + '/.local/share/fonts'):
    os.symlink(VRAI + '/.local/share/fonts', H + '/.local/share/fonts')
theme = f"{VRAI}/.local/share/color-schemes/ArchEpureTahoe{'' if CAS.endswith('nuit') else 'Jour'}.colors"
if os.path.exists(theme):
    open(H + '/.config/kdeglobals', 'w').write(open(theme).read() + '\n[General]\nfixed=JetBrains Mono,10\n')
env = {k: v for k, v in os.environ.items() if not k.startswith('XDG_') or k == 'XDG_DATA_DIRS'}
env.update(HOME=H, XDG_RUNTIME_DIR=T, BLOOP_SOCKET=SOCK, BLOOP_ESSAI='1', QT_FORCE_STDERR_LOGGING='1', QT_QPA_PLATFORM='offscreen',
           QT_QUICK_BACKEND='rhi', QT_QPA_PLATFORMTHEME='', LANG='fr_FR.UTF-8')
if CAS in ('web', 'navigateur', 'autres', 'options', 'question', 'ajouts', 'divers') or CAS.startswith('captures'):
    class Page(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            if self.path in ('/rapport.pdf', '/coupe'):
                self.send_response(200); self.send_header('Content-Disposition', 'attachment'); self.send_header('Content-Length', '4' if self.path == '/rapport.pdf' else '99999'); self.end_headers(); self.wfile.write(b'%PDF'); return
            self.send_response(403 if self.path == '/controle' else 200); self.send_header('Content-Type', 'text/html; charset=utf-8'); self.end_headers()
            self.wfile.write('''<title>Local</title><body style="font:18px sans-serif;padding:40px">Page locale d’essai<div id="fil"></div><form onsubmit="fil.textContent += '[' + t.value + ']'; t.value = ''; return false"><textarea id="t" style="width:300px;height:60px"></textarea><button type="submit" aria-label="Envoyer">↑</button></form></body>'''.encode())
        def log_message(self, *a): pass
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Page)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    env['BLOOP_MUSE_URL'] = env['BLOOP_CLAUDE_URL'] = env['BLOOP_AUTRE_URL'] = f'http://127.0.0.1:{srv.server_port}/'
elif CAS == 'panne':
    env['BLOOP_MUSE_URL'] = 'http://127.0.0.1:47999/'
    # Données d'Ondine, l'ancien nom de Bloop, avec des réglages d'avant les options d'onglet
    os.makedirs(H + '/.config/ondine'); open(H + '/.config/ondine/ondine.conf', 'w').write('[ias]\nliste=chatgpt, duck\n')
    os.makedirs(H + '/.local/share/ondine/QtWebEngine/muse'); open(H + '/.local/share/ondine/QtWebEngine/muse/temoin', 'w').write('x')
    os.makedirs(H + '/.config/autostart'); open(H + '/.config/autostart/ondine.desktop', 'w').write('[Desktop Entry]\nExec=ondine\n')
if CAS == 'navigateur':
    os.makedirs(H + '/.local/share/applications')
    open(H + '/.local/share/applications/faux.desktop', 'w').write(f'[Desktop Entry]\nName=Faux\nExec={T}/bin/faux-chrome --drapeau @@u %U @@\n[Desktop Action x]\nExec=autre\n')
    for n, c in (('xdg-settings', 'echo faux.desktop'), ('faux-chrome', f'echo "$@" >> {T}/appels')):
        open(f'{T}/bin/{n}', 'w').write('#!/bin/sh\n' + c + '\n'); os.chmod(f'{T}/bin/{n}', 0o755)
    env['PATH'] = T + '/bin:' + env['PATH']
journal = open(f'{SORTIE}/{CAS}.log', 'w')
def lancer(): return subprocess.Popen([BUILD + '/bloop'], env=env, stdout=journal, stderr=journal, cwd=H)
if CAS == 'maj':
    # Bloop installé dans le HOME jetable, et un faux GitHub qui propose une petite version 9.9.9
    import io, tarfile
    subprocess.run(['openssl', 'genpkey', '-algorithm', 'ed25519', '-out', T + '/cle'], check=True); subprocess.run(['openssl', 'pkey', '-in', T + '/cle', '-pubout', '-out', T + '/cle.pub'], check=True); env['BLOOP_MAJ_CLE'] = T + '/cle.pub'
    for n in ('bloop', 'bloop-relais'): os.makedirs(H + '/.local/bin', exist_ok=True); shutil.copy2(f'{BUILD}/{n}', H + '/.local/bin/')
    BUILD = H + '/.local/bin'; offre = {'version': '9.9.9', 'aide': 0, 'fausse': False, 'demandes': []}
    class Depot(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            offre['demandes'].append(self.path); v = offre['version']; cmake = f'cmake_minimum_required(VERSION 3.22)\nproject(bloop VERSION {v} LANGUAGES NONE)\ninstall(PROGRAMS bloop bloop-relais DESTINATION bin)\n'
            if offre.get('absente') and self.path == '/signature': self.send_response(404); self.end_headers(); return
            if self.path == '/derniere': c = json.dumps({'tag_name': 'v9.0.0'}).encode()
            elif self.path == '/cmake': c = cmake.encode()
            else:
                b = io.BytesIO(); t = tarfile.open(fileobj=b, mode='w:gz')
                for n, x in (('version-kde/CMakeLists.txt', cmake), ('version-kde/bloop', f'#!/bin/sh\n[ "$1" = --help ] && exit {offre["aide"]}\necho lancee > {T}/nouvelle\n'), ('version-kde/bloop-relais', '#!/bin/sh\n'), ('README.md', 'non')):
                    i = tarfile.TarInfo('Bloop-9.0.0/' + n); i.size = len(x.encode()); i.mode = 0o755; t.addfile(i, io.BytesIO(x.encode()))
                t.close(); offre['archive'] = c = b.getvalue()
                if self.path == '/signature':
                    open(T + '/a', 'wb').write(c); subprocess.run(['openssl', 'pkeyutl', '-sign', '-inkey', T + '/cle', '-rawin', '-in', T + '/a', '-out', T + '/a.sig'], check=True); c = open(T + '/a.sig', 'rb').read()
                    if offre['fausse']: c = bytes([c[0] ^ 1]) + c[1:]
                    offre['garde'] = offre['archive']
                else: c = offre['garde']
            self.send_response(200); self.end_headers(); self.wfile.write(c)
        def log_message(self, *a): pass
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Depot); threading.Thread(target=srv.serve_forever, daemon=True).start()
    env['BLOOP_MAJ_URL'] = f'http://127.0.0.1:{srv.server_port}'
app = lancer()

def cmd(c, **k):
    s = socket.socket(socket.AF_UNIX); s.connect(SOCK)
    s.sendall((json.dumps({'commande': c, **k}) + '\n').encode()); time.sleep(.15); s.close()
def hook(agent, ev, attendre=True, sid='x1', **k):
    p = subprocess.Popen([BUILD + '/bloop-relais', agent, ev], env=env, stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
    p.stdin.write(json.dumps({'session_id': sid, 'cwd': H + '/projets/meteo', 'hook_event_name': ev, **k})); p.stdin.close()
    if attendre:
        p.wait(10); return p.stdout.read().strip()
    return p
nojs = 0
def js(code, attente=10, site='muse'):
    """Exécute du JS dans la page, une fois celle-ci chargée. Un fichier par appel : pas de résultat périmé."""
    global nojs
    fin = time.time() + attente
    while time.time() < fin:
        nojs += 1; f = f'{T}/js{nojs}'
        cmd('js', site=site, js=f"document.readyState==='complete' && location.href!=='about:blank' ? 'R'+({code}) : ''", sortie=f)
        time.sleep(.4)
        if os.path.exists(f) and (r := open(f).read()).startswith('R'): return r[1:]
    return ''
def etat(cible='ile'):
    global nojs
    nojs += 1; f = f'{T}/etat{nojs}'; time.sleep(.6); cmd('etat', sortie=f, cible=cible); time.sleep(.1); return json.load(open(f))
rates = 0
def ok(nom, cond, vu=''):
    global rates
    rates += not cond
    print(('ok    ' if cond else 'ÉCHEC ') + nom + ('' if cond else f'  → {vu!r}'), flush=True)
def photo(n):
    time.sleep(1.1); cmd('capture', chemin=f'{SORTIE}/{CAS}-{n}.png'); time.sleep(.4)
def finit(p, s=5):
    try: p.wait(s); return p.stdout.read().strip()
    except subprocess.TimeoutExpired: p.kill(); return 'BLOQUÉ'

try:
    for _ in range(80):
        if os.path.exists(SOCK): break
        time.sleep(.1)
    ok('démarrage', os.path.exists(SOCK) and app.poll() is None)
    time.sleep(1)
    if CAS == 'relais':
        ok('socket réservé au compte', os.stat(SOCK).st_mode & 0o077 == 0, oct(os.stat(SOCK).st_mode))
        t = time.time(); r = hook('claude', 'PreToolUse', tool_name='Bash', tool_input={'command': 'ls'})
        ok('un événement simple est muet et rapide', r == '' and time.time() - t < .5, (r, time.time() - t))
        for agent in ('claude',):
            for choix in ('allow', 'deny'):
                p = hook(agent, 'PermissionRequest', False, tool_name='Bash', tool_input={'command': 'rm x'})
                time.sleep(.5); bloque = p.poll() is None
                cmd('repondre', option=choix); r = finit(p); d = json.loads(r or '{}')
                v = d.get('hookSpecificOutput', {}).get('decision', {}).get('behavior')
                ok(f'{agent} : {choix} transmis après un clic', bloque and v == choix, r)
        p = hook('claude', 'PermissionRequest', False, tool_name='Bash', tool_input={'command': 'x'}); time.sleep(.4)
        cmd('repondre', option='terminal'); ok('« Voir dans le terminal » ne décide rien', finit(p) == '')
        r = hook('claude', 'PermissionRequest', tool_name='AskUserQuestion', tool_input={})
        ok('une question part au terminal', r == '', r)
        a = hook('claude', 'PermissionRequest', False, tool_name='Bash', tool_input={'command': 'un'}); time.sleep(.3)
        b = hook('claude', 'PermissionRequest', False, sid='x2', tool_name='Bash', tool_input={'command': 'deux'}); time.sleep(.3)
        a.kill(); a.wait(); time.sleep(.3); cmd('repondre', option='allow')
        ok('carte abandonnée retirée, la suivante prend sa place', 'allow' in finit(b))
        p = hook('claude', 'PermissionRequest', False, tool_name='Bash', tool_input={'command': 'x'}); time.sleep(.4)
        cmd('quitter'); ok('Bloop quittée : aucune décision', finit(p) == '')
        app.wait(5); t = time.time()
        ok('Bloop absente : relais muet', hook('claude', 'PermissionRequest', tool_name='Bash') == '' and time.time() - t < .6)
    elif CAS == 'config':
        os.makedirs(H + '/.claude'); fc = H + '/.claude/settings.json'
        orig = {'theme': 'dark', 'hooks': {'Stop': [{'hooks': [{'type': 'command', 'command': 'echo moi'}]}]}}
        json.dump(orig, open(fc, 'w'))
        for _ in range(2): cmd('suivi', agent='claude', oui=True)
        c = json.load(open(fc))
        ok('réglages existants gardés, sans doublon', c['theme'] == 'dark' and len(c['hooks']['Stop']) == 2 and len(c['hooks']['PreToolUse']) == 1, c)
        ok('délai d\'autorisation', c['hooks']['PermissionRequest'][0]['hooks'][0]['timeout'] == 120)
        sv = os.listdir(H + '/Sauvegardes/Bloop')
        ok('sauvegarde fidèle', any(json.load(open(f'{H}/Sauvegardes/Bloop/{x}')) == orig for x in sv), sv)
        cmd('suivi', agent='claude', oui=False); ok('désactivation : retour exact', json.load(open(fc)) == orig)
        open(fc, 'w').write('{ cassé'); cmd('suivi', agent='claude', oui=True)
        ok('JSON illisible laissé intact', open(fc).read() == '{ cassé')
    elif CAS == 'web':
        cmd('ouvrir', page='muse')
        ok('page affichée', js('document.title') == 'Local')
        js("document.cookie='jeton=abc; max-age=99999', localStorage.setItem('k','v'), 1")
        js("navigator.mediaDevices.getUserMedia({audio:true}).then(()=>window.m='oui',()=>window.m='non'), 1"); photo('permission')
        ok('micro : rien sans clic', js('String(window.m)') == 'undefined', js('String(window.m)'))
        cmd('quitter'); app.wait(10); ok('arrêt propre', app.returncode == 0, app.returncode)
        app = lancer(); time.sleep(2); cmd('ouvrir', page='muse')
        r = js("document.cookie+'|'+localStorage.getItem('k')"); ok('connexion conservée après redémarrage', r == 'jeton=abc|v', r)
        cmd('ouvrir', page='claude'); r = js("document.cookie+'|'+localStorage.getItem('k')", site='claude'); ok('Claude et Muse ont des sessions séparées', r == '|null', r)
        js("location.href='/controle'", site='claude'); time.sleep(1); r = js('location.pathname', site='claude')
        ok('une page 403 reste affichée', r == '/controle', r); photo('controle')
    elif CAS == 'navigateur':
        cmd('ouvrir', page='claude'); ok('site chargé dans l\'île', js('document.title', site='claude') == 'Local')
        cmd('dehors', site='claude', oui=True); photo('dehors')
        ok('vue web libérée', js('1', 2, 'claude') == ''); cmd('fenetre'); time.sleep(1)
        a = open(T + '/appels').read().strip() if os.path.exists(T + '/appels') else ''
        ok('fenêtre du navigateur demandée', a == '--drapeau --app=' + env['BLOOP_CLAUDE_URL'], a)
        cmd('quitter'); app.wait(8); app = lancer(); time.sleep(2); cmd('ouvrir', page='claude')
        ok('choix conservé après redémarrage', js('1', 2, 'claude') == '')
        cmd('dehors', site='claude', oui=False); cmd('ouvrir', page='claude'); ok('retour dans l\'île', js('document.title', site='claude') == 'Local')
    elif CAS == 'autres':
        def ajouter(cle): cmd('ouvrir', page='autres'); cmd('autre', cle=cle); cmd('valider')
        cmd('ouvrir', page='autres'); photo('galerie')
        ok('rien de chargé avant le choix', js('1', 1.5, 'ia-chatgpt') == '')
        cmd('valider'); ok('rien à valider sans goutte choisie', etat()['ias'] == 'muse,claude')
        # De vrais clics : la première tuile (ChatGPT), puis Valider.
        e = etat(); cx, cy = e['x'] + 80, e['y'] + 190
        for x, y in ((cx, cy), (e['x'] + e['l'] - 55, e['y'] + e['h'] - 35)):
            if y != cy: photo('choix'); ok("rien n'est ajouté avant de valider", etat()['ias'] == 'muse,claude')
            cmd('souris', geste='bouger', x=x, y=y); cmd('souris', geste='appuyer', x=x, y=y); cmd('souris', geste='relacher', x=x, y=y)
        e = etat(); ok("deux clics suffisent : l'onglet ChatGPT est ajouté et ouvert", e['ias'] == 'muse,claude,chatgpt' and e['onglet'] == 'chatgpt', e)
        ok('ChatGPT chargé', js('document.title', site='ia-chatgpt') == 'Local')
        js("localStorage.setItem('k','chatgpt'), window.garde = 1, 1", site='ia-chatgpt'); photo('site')
        ajouter('mistral'); r = js("String(localStorage.getItem('k'))", site='ia-mistral')
        ok('sessions séparées entre IA', r == 'null', r)
        ok("l'ajout d'un onglet ne recharge pas les autres", js('String(window.garde)', site='ia-chatgpt') == '1')
        ajouter('duck'); js('1', site='ia-duck'); ajouter('gemini'); js('1', site='ia-gemini'); photo('serres')
        ok('trois IA ajoutées chargées au plus', js('1', 1.5, 'ia-chatgpt') == '' and js('1', site='ia-mistral') == '1')
        cmd('ouvrir', page='chatgpt'); r = js("String(localStorage.getItem('k'))", site='ia-chatgpt')
        ok('session retrouvée au retour', r == 'chatgpt', r)
        cmd('dehors', site='chatgpt', oui=True); time.sleep(.5); ok('vue libérée en mode navigateur', js('1', 1.5, 'ia-chatgpt') == ''); photo('dehors')
        cmd('dehors', site='chatgpt', oui=False)
        cmd('ouvrir', page='duck'); cmd('retirer', cle='duck'); e = etat()
        ok('onglet retiré, son voisin est ouvert', e['ias'] == 'muse,claude,chatgpt,mistral,gemini' and e['onglet'] == 'gemini', e)
        cmd('ouvrir', page='reglages'); photo('reglages')
        cmd('quitter'); app.wait(8); ok('arrêt propre', app.returncode == 0, app.returncode)
        app = lancer(); time.sleep(2); ok('onglets conservés après redémarrage', etat()['ias'] == 'muse,claude,chatgpt,mistral,gemini')
        for c in ('perplexity', 'copilot', 'grok', 'lumo', 'qwen', 'kimi', 'zai', 'poe', 'huggingchat', 'metaai', 'duck'): ajouter(c)
        cmd('ouvrir', page='poe'); photo('toutes'); ok('toutes les IA ajoutées', etat()['onglet'] == 'poe' and etat()['ias'].count(',') == 15)
    elif CAS == 'options':
        def souris(g, x, y): cmd('souris', geste=g, x=x, y=y)
        def ou(nom): e = etat(nom); return e['cx'], e['cy']
        def clic(nom, g='gauche'):
            x, y = ou(nom); souris('bouger', x, y)
            if g == 'droit': souris('droit', x, y)
            else: souris('appuyer', x, y); souris('relacher', x, y)
        def glisser(de, vers, dx, attente):
            (x, y), (x2, _) = ou(de), ou(vers); souris('appuyer', x, y); time.sleep(attente)
            for i in range(1, 6): souris('glisser', x + (x2 + dx - x) * i / 5, y)
            photo('glisse'); souris('relacher', x2 + dx, y)
        dossier = H + '/.local/share/bloop/QtWebEngine/'
        for c in ('chatgpt', 'mistral'):
            cmd('ouvrir', page='autres'); cmd('autre', cle=c); cmd('valider')
            js(f"localStorage.setItem('k','{c}'), document.cookie='jeton={c}; max-age=99999', 1", site='ia-' + c)
        clic('onglet-chatgpt', 'droit'); photo('menu')
        ok('clic droit : les trois options', all(ou(n)[0] > 0 for n in ('reclasser', 'deconnexion', 'supprimer')) and etat()['onglet'] == 'mistral')
        clic('deconnexion'); photo('confirmer')
        ok('la déconnexion demande confirmation', ou('deconnecter')[0] > 0 and 'jeton=chatgpt' in js('document.cookie', site='ia-chatgpt'))
        clic('deconnecter'); r = js("String(localStorage.getItem('k'))+'|'+document.cookie", site='ia-chatgpt')
        ok('déconnexion : session vide, site rouvert', r == 'null|' and etat()['onglet'] == 'chatgpt', r)
        r = js("String(localStorage.getItem('k'))", site='ia-mistral'); ok('les autres IA restent connectées', r == 'mistral', r)
        js("localStorage.setItem('k','nouveau'), 1", site='ia-chatgpt'); time.sleep(2)
        ok("l'ancienne session est effacée du disque", not os.path.exists(dossier + 'ia-chatgpt') and os.path.isdir(dossier + 'ia-chatgpt-2') and os.path.isdir(dossier + 'ia-mistral'), os.listdir(dossier))
        glisser('onglet-mistral', 'onglet-muse', -20, .6); e = etat()
        ok("clic long puis glisser : l'onglet change de place", e['ias'] == 'mistral,muse,claude,chatgpt' and e['onglet'] == 'chatgpt', e)
        ok('le mode reclassement ne reste pas actif', ou('termine')[0] < 0)
        clic('onglet-muse', 'droit'); clic('reclasser'); glisser('onglet-muse', 'onglet-chatgpt', 20, 0); e = etat()
        ok('Reclasser : glisser suffit', e['ias'] == 'mistral,claude,chatgpt,muse', e)
        ok('le mode reste actif', ou('termine')[0] > 0); clic('termine'); ok('« Terminé » le quitte', ou('termine')[0] < 0)
        clic('onglet-mistral'); ok("un clic simple change toujours d'onglet", etat()['onglet'] == 'mistral')
        clic('onglet-mistral', 'droit'); clic('supprimer'); e = etat()
        ok("Supprimer retire l'onglet et ouvre son voisin", e['ias'] == 'claude,chatgpt,muse' and e['onglet'] == 'claude', e)
        clic('onglet-muse', 'droit'); clic('supprimer'); ok('Muse peut être supprimée aussi', etat()['ias'] == 'claude,chatgpt')
        cmd('quitter'); app.wait(8); app = lancer(); time.sleep(2); ok('ordre conservé après redémarrage', etat()['ias'] == 'claude,chatgpt')
        cmd('ouvrir', page='chatgpt'); r = js("String(localStorage.getItem('k'))", site='ia-chatgpt'); ok('nouvelle connexion conservée', r == 'nouveau', r)
        cmd('ouvrir', page='autres'); cmd('autre', cle='mistral'); cmd('valider'); r = js("String(localStorage.getItem('k'))", site='ia-mistral')
        ok("l'IA rajoutée est toujours connectée", r == 'mistral', r)
        cmd('ouvrir', page='claude'); js("localStorage.setItem('k','c'), 1", site='claude'); clic('onglet-claude', 'droit'); clic('deconnexion'); clic('deconnecter')
        time.sleep(1); r = js("String(localStorage.getItem('k'))", site='claude'); ok('Claude aussi peut être déconnectée', r == 'null', r)
        cmd('quitter'); app.wait(8); ok('arrêt propre', app.returncode == 0, app.returncode)
    elif CAS == 'deplacer':
        def souris(g, x, y): cmd('souris', geste=g, x=x, y=y)
        def proche(a, b): return abs(a - b) <= 1
        def dedans(e): return e['x'] >= 0 and e['y'] >= 0 and e['x'] + e['l'] <= e['L'] and e['y'] + e['h'] <= e['H']
        def glisser(x, y):  # amène le coin de la pastille en x, y ; la souris la tient en 60, 20
            e = etat(); souris('bouger', e['x'] + 40, e['y'] + 3); e = etat()
            souris('appuyer', e['x'] + 60, e['y'] + 20); souris('glisser', e['x'] + 90, e['y'] + 40); souris('glisser', x + 60, y + 20)
        e = etat(); L, H2 = e['L'], e['H']
        ok('languette en haut au milieu', e['forme'] == 'languette' and proche(e['x'], (L - 92) / 2) and e['y'] == 0 and e['h'] == 7, e)
        glisser(200, 300); e = etat()
        ok('la pastille suit la souris dans les deux sens', e['forme'] == 'pastille' and proche(e['x'], 200) and proche(e['y'], 300), e); photo('pastille')
        souris('relacher', 260, 320); e = etat(); ok("glisser n'ouvre pas le panneau", e['forme'] == 'pastille', e)
        souris('bouger', L - 5, H2 - 5); b = etat()
        ok('la languette reste sous la pastille', b['forme'] == 'languette' and e['x'] <= b['x'] and b['x'] + 92 <= e['x'] + e['l'] and e['y'] <= b['y'] and b['y'] + 7 <= e['y'] + e['h'], (e, b))
        cmd('quitter'); app.wait(8); app = lancer(); time.sleep(2); e = etat()
        ok('place conservée après redémarrage', proche(e['x'], b['x']) and proche(e['y'], b['y']), (b, e))
        souris('bouger', e['x'] + 40, e['y'] + 3); e = etat(); souris('appuyer', e['x'] + 60, e['y'] + 20); souris('relacher', e['x'] + 60, e['y'] + 20); e = etat()
        ok("un simple clic ouvre toujours l'île, dans l'écran", e['forme'] == 'panneau' and dedans(e), e)
        cmd('fermer'); souris('bouger', L - 5, 5); glisser(L + 500, H2 - 60); souris('relacher', L - 20, H2 - 30); souris('bouger', 5, 5); e = etat()
        ok("elle s'arrête au bord et s'y colle", e['forme'] == 'languette' and proche(e['x'] + 7, L) and proche(e['y'] + 92, H2), e)
        cmd('ouvrir', page='reglages'); e = etat(); ok('panneau ouvert dans le coin : rien ne dépasse', e['forme'] == 'panneau' and dedans(e), e); photo('reglages')
        cmd('fermer')
        for nom, px, bord in (('gauche', 10, 0), ('droite', L - 10, 1)):
            e = etat(); souris('bouger', e['x'] + 3, e['y'] + 3); e = etat()
            souris('appuyer', e['x'] + 23, e['y'] + 23); souris('glisser', e['x'] + 40, e['y'] + 45); souris('glisser', 600, 300); e = etat()
            ok(nom + ' : loin du bord, la pastille est horizontale', (e['l'], e['h']) == (300, 46), e)
            souris('glisser', px, 400); e = etat()
            ok(nom + ' : elle devient verticale pendant le geste', (e['l'], e['h']) == (46, 300) and proche(e['x'], L - 52 if bord else 6) and proche(e['y'], 377), e)
            souris('relacher', px, 400); p = etat(); t = etat('texte-pastille')
            ok(nom + ' : les lettres du nom sont empilées et tiennent dans la pastille', t['texte'] == 'B\nl\no\no\np' and proche(t['cx'], p['x'] + 23) and t['ch'] > 60 and t['cy'] - t['ch'] / 2 >= p['y'] + 42 and t['cy'] + t['ch'] / 2 <= p['y'] + 290, (t, p))
            photo('pastille-' + nom); souris('bouger', 640, 5); e = etat(); photo('languette-' + nom)
            ok(nom + ' : la languette est verticale, contre le bord, sous la pastille', e['forme'] == 'languette' and (e['l'], e['h']) == (7, 92) and proche(e['x'], L - 7 if bord else 0) and p['y'] <= e['y'] and e['y'] + 92 <= p['y'] + 300, (e, p))
            cmd('ouvrir', page='reglages'); e = etat(); ok(nom + " : le panneau s'ouvre contre ce bord", e['l'] == 620 and dedans(e), e); cmd('fermer')
        cmd('quitter'); app.wait(8); app = lancer(); time.sleep(2); e = etat(); ok('toujours verticale après redémarrage', (e['l'], e['h']) == (7, 92), e)
        souris('bouger', e['x'] + 3, e['y'] + 3); e = etat(); souris('appuyer', e['x'] + 23, e['y'] + 23); souris('glisser', e['x'] - 20, e['y'] + 23); souris('glisser', 600, 300); souris('relacher', 600, 300); souris('bouger', 5, 5); e = etat()
        ok('éloignée du bord, elle redevient horizontale', (e['l'], e['h']) == (92, 7), e)
    elif CAS == 'maj':
        def attendre(*etapes):
            for _ in range(60):
                e = etat()
                if e['maj'] in etapes: return e
            return e
        prog = H + '/.local/bin/bloop'; origine = open(prog, 'rb').read()
        ok('aucune recherche pendant les essais sans clic', offre['demandes'] == [])
        offre['version'] = etat()['version']; cmd('maj'); e = attendre('ajour', 'erreur'); ok('même version : rien à faire', e['maj'] == 'ajour' and '/archive' not in offre['demandes'], (e, offre['demandes']))
        offre['version'] = '0.0.1'; cmd('maj'); time.sleep(1); ok('jamais de retour en arrière', attendre('ajour', 'erreur')['maj'] == 'ajour')
        offre.update(version='9.9.9', absente=True); cmd('maj'); e = attendre('erreur', 'prete'); ok('version sans signature : rien à installer', e['maj'] == 'erreur' and 'pas encore prête' in e['probleme'], e); offre['absente'] = False
        offre['fausse'] = True; cmd('maj'); e = attendre('erreur', 'prete'); offre['fausse'] = False
        ok('fausse signature refusée, rien compilé', e['maj'] == 'erreur' and "n'est pas valable" in e['probleme'] and open(prog, 'rb').read() == origine and not os.path.exists(H + '/.cache/bloop/maj/source/version-kde'), e)
        offre.update(version='9.9.9', aide=3); cmd('maj'); e = attendre('erreur', 'prete')
        ok("une version qui ne démarre pas n'est pas installée", e['maj'] == 'erreur' and 'ne démarre pas' in e['probleme'] and open(prog, 'rb').read() == origine, e)
        cmd('ouvrir', page='reglages'); photo('erreur'); cmd('fermer')
        cmd('majauto', oui=False); offre['aide'] = 0; cmd('maj'); e = attendre('dispo', 'prete'); ok('réglage coupé : on attend un clic', e['maj'] == 'dispo', e)
        cmd('maj'); e = attendre('prete', 'erreur'); photo('annonce')
        ok('nouvelle version installée et annoncée', e['maj'] == 'prete' and b'nouvelle' in open(prog, 'rb').read() and os.access(prog, os.X_OK) and 'Bloop 9.9.9 est prête' == e['annonce'], e)
        ok("l'ancienne est gardée de côté", open(H + '/.local/share/bloop/version-precedente/bloop', 'rb').read() == origine)
        ok('aucun reste', not [f for f in os.listdir(H + '/.local/bin') if f.endswith('.nouveau')] and not os.path.exists(H + '/.cache/bloop/maj'), os.listdir(H + '/.local/bin'))
        cmd('ouvrir', page='reglages'); photo('prete'); ok('Bloop continue de tourner en attendant', app.poll() is None)
        cmd('maj'); app.wait(10); time.sleep(1.5); ok('« Redémarrer » lance la nouvelle version', app.returncode == 0 and os.path.exists(T + '/nouvelle'), app.returncode)
    elif CAS == 'question':
        def faire(nom, *v): cmd('action', nom=nom, valeurs=list(v))
        cmd('ouvrir', page='autres'); cmd('autre', cle='mistral'); cmd('valider'); js('1', site='ia-mistral')
        cmd('ouvrir', page='question'); time.sleep(.5); photo('page'); ok('page question ouverte', etat()['onglet'] == 'question')
        faire('demander', 'Bonjour "à tous"', ['muse', 'claude', 'mistral'], True); time.sleep(3)
        for s in ('muse', 'claude', 'ia-mistral'): r = js('fil.textContent', site=s); ok(f'{s} : question écrite et envoyée une fois', r == '[Bonjour "à tous"]', r)
        faire('demander', 'à relire', ['muse'], False); time.sleep(2.5); r = js("t.value + '|' + fil.textContent"); ok('sans envoi, elle est seulement écrite', r.startswith('à relire|') and '[à relire]' not in r, r)
        js("document.querySelector('form').remove(), 1", site='claude'); faire('demander', 'perdue ?', ['claude'], True); time.sleep(27)
        e = etat('avis'); ok('aucun champ : la question est copiée, avec un message', e['texte'].startswith("Claude n'est pas prête"), e); photo('copiee')
    elif CAS == 'ajouts':
        def faire(nom, *v): cmd('action', nom=nom, valeurs=list(v))
        def conf(): return open(H + '/.config/bloop/bloop.conf').read()
        site = {'cle': 'site1', 'nom': 'Mon site', 'couleur': 'grise', 'url': 'https://exemple.fr/'}; compte = {'cle': 'claude2', 'nom': 'Travail', 'couleur': 'violette', 'base': 'claude'}
        cmd('ouvrir', page='claude'); js("localStorage.setItem('k','perso'), window.garde = 1, 1", site='claude')
        faire('inscrire', site); ok('site ajouté et ouvert', js('document.title', site='ia-site1') == 'Local' and etat()['onglet'] == 'site1', etat()); js("localStorage.setItem('k','site'), 1", site='ia-site1')
        faire('inscrire', compte); r = js("String(localStorage.getItem('k'))", site='ia-claude2'); ok('deuxième compte : connexion séparée', r == 'null', r); photo('compte')
        ok('ajouter ne recharge pas les autres', js('String(window.garde)', site='claude') == '1')
        e = etat('onglet-claude2'); cmd('souris', geste='droit', x=e['cx'], y=e['cy']); photo('options')
        e = etat('compte'); [cmd('souris', geste=g, x=e['cx'], y=e['cy']) for g in ('appuyer', 'relacher')]; photo('nom')
        cmd('quitter'); app.wait(8); app = lancer(); time.sleep(2); cmd('ouvrir', page='claude2'); ok('ajouts gardés après redémarrage', etat()['ias'] == 'muse,claude,site1,claude2' and js('document.title', site='ia-claude2') == 'Local', etat())
        faire('oublier', 'site1'); e = etat(); ok('oublier : onglet retiré', e['ias'] == 'muse,claude,claude2' and 'site1' not in conf().split('persos')[1].split('\n')[0], (e, conf()))
        time.sleep(3.2); faire('inscrire', site); r = js("String(localStorage.getItem('k'))", site='ia-site1'); ok('et connexion effacée', r == 'null', r)
        cmd('ouvrir', page='autres'); photo('autres')
    elif CAS == 'divers':
        def faire(nom, *v): cmd('action', nom=nom, valeurs=list(v))
        cmd('ouvrir', page='muse'); js('1'); l0 = float(js('innerWidth')); faire('zoomer', 0.1); time.sleep(.6); l1 = float(js('innerWidth')); ok('le texte du site grossit', 1.05 < l0 / l1 < 1.15, (l0, l1))
        js("location.href='/autre', 1"); time.sleep(1.5); l2 = float(js('innerWidth')); ok('le zoom tient après une navigation', abs(l2 - l1) < 3, (l1, l2)); faire('zoomer', 0)
        faire('taille', 'grande'); e = etat(); ok("l'île s'agrandit", e['l'] == 820 and e['x'] >= 0 and e['x'] + e['l'] <= e['L'], e); photo('grande'); faire('taille', 'normale'); ok('puis revient', etat()['l'] == 620)
        cmd('ouvrir', page='reglages'); photo('reglages'); faire('langue', 'en'); photo('anglais'); cmd('ouvrir', page='question'); photo('anglais-question'); cmd('ouvrir', page='muse'); cmd('ouvrir', page='autres'); photo('anglais-autres')
        ok('interface en anglais', etat('onglet-autres')['texte'] == 'Other AIs', etat('onglet-autres')); faire('langue', 'fr'); ok('retour en français', etat('onglet-autres')['texte'] == 'Autres IA')
        cmd('ouvrir', page='muse'); js("location.href='/rapport.pdf', 1"); time.sleep(1.5); e = etat('avis'); ok('téléchargement terminé : annoncé', e['texte'].startswith('Téléchargé · rapport'), e); photo('telecharge')
        js("location.href='/coupe', 1"); time.sleep(2); e = etat('avis'); ok('téléchargement interrompu : signalé', "n'a pas abouti" in e['texte'], e)
        # Mémoire : un site inutilisé est fermé, mais pas s'il contient un texte commencé
        cmd('ouvrir', page='claude'); js("t.value = 'brouillon', 1", site='claude'); cmd('ouvrir', page='muse'); js('1'); cmd('fermer'); faire('inactivite', 0); time.sleep(.3); faire('alleger'); time.sleep(1)
        ok('site inutilisé fermé', js('1', 2) == ''); ok('texte commencé : le site reste ouvert', js('t.value', site='claude') == 'brouillon')
        cmd('ouvrir', page='muse'); ok('il se rouvre au besoin', js('document.title') == 'Local'); faire('alleger'); time.sleep(.5); ok("celui à l'écran n'est jamais fermé", js('1') == '1')
    elif CAS == 'panne':
        cmd('ouvrir', page='muse'); time.sleep(2); photo('panne')
        ok('anciens réglages repris', etat()['ias'] == 'muse,claude,chatgpt,duck', etat()['ias'])
        ok("connexions d'Ondine reprises", os.path.exists(H + '/.local/share/bloop/QtWebEngine/muse/temoin') and not os.path.exists(H + '/.local/share/ondine'))
        auto = H + '/.config/autostart/'
        ok('lancement au démarrage repris', os.listdir(auto) == ['bloop.desktop'] and BUILD + '/bloop' in open(auto + 'bloop.desktop').read(), os.listdir(auto))
    elif CAS == 'site':
        cmd('ouvrir', page='muse'); time.sleep(9)
        r = js("location.host+'|'+document.querySelectorAll('input').length"); ok('muse.ai propose sa connexion', r.startswith('muse.ai|') and r[-1] != '0', r)
        cmd('ouvrir', page='claude'); time.sleep(9)
        r = js("location.host+location.pathname+'|'+document.querySelectorAll('input').length", site='claude'); ok('claude.ai propose sa connexion', r.startswith('claude.ai/login|') and r[-1] != '0', r)
        for c, h in (('chatgpt', 'chatgpt.com'), ('mistral', 'chat.mistral.ai'), ('duck', 'duck.ai')):
            cmd('ouvrir', page='autres'); cmd('autre', cle=c); cmd('valider'); r = js('location.host', 12, 'ia-' + c); ok(c + ' s\'ouvre depuis la grille', r == h, r)
    else:
        photo('1-languette')
        hook('claude', 'UserPromptSubmit', prompt='Corrige le calcul du vent'); hook('claude', 'PreToolUse', tool_name='Edit', tool_input={'file_path': '/a/prevision.py'})
        photo('2-pastille')
        p = hook('claude', 'PermissionRequest', False, tool_name='Bash', tool_input={'command': 'git push origin correctif-vent', 'description': 'Envoyer la branche'})
        photo('3-carte'); cmd('repondre', option='allow'); finit(p)
        hook('claude', 'Stop', sid='x2', last_assistant_message='Les 14 tests passent.'); hook('claude', 'SessionStart', sid='x3')
        cmd('ouvrir', page='agents'); photo('4-agents')
        cmd('ouvrir', page='reglages'); photo('5-reglages')
        cmd('ouvrir', page='muse'); photo('6-muse')
        cmd('ouvrir', page='autres'); photo('9-autres')
        cmd('ouvrir', page='claude'); photo('7-claude')
finally:
    if app.poll() is None:
        app.terminate()
        try: app.wait(4)
        except subprocess.TimeoutExpired: app.kill()
    shutil.rmtree(T, ignore_errors=True)
bruit = ('mise à jour impossible (la nouvelle version ne démarre pas', 'mise à jour impossible (cette version', 'mise à jour impossible (la signature', 'Vulkan', 'GPUInfo', 'js:', 'dbus', 'Failed to connect to the bus',
         # propres au mode sans écran
         'kf.windowsystem: Could not find any platform plugin', 'is not a wayland window', 'systemTrayWindowChanged', 'does not support setting window masks')
texte = [l for l in open(f'{SORTIE}/{CAS}.log').read().splitlines() if l.strip() and ('Ias.js' in l or not any(b in l for b in bruit))]
ok('aucun message d\'erreur Qt/QML', not texte, list(dict.fromkeys(texte))[:12])
sys.exit(bool(rates))
