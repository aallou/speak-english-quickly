import sys
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gen import D, C
OUT = sys.argv[1]

# 1. Vue d'ensemble
d = D('vue-ensemble', 1240, 700, "1 · Vue d'ensemble")
d.node('learner', "Apprenant\n(navigateur)", 110, 70, 180, 56, 'actor')
d.node('learnerm', "Apprenant\n(mobile, V3)", 530, 70, 180, 56, 'actor', dashed=True)
d.node('admin', "Administrateur", 930, 70, 180, 56, 'actor')
d.node('web', "**Site web**\nNext.js · apps/web", 90, 200, 220, 64, 'app')
d.node('mob', "**App mobile**\nExpo · apps/mobile (V3)", 510, 200, 220, 64, 'app', dashed=True)
d.node('bo', "**Back-office**\n(pages admin du site web)", 910, 200, 220, 64, 'app')
d.group('scw', "Hébergé chez Scaleway (Paris, UE)", 20, 345, 900, 325)
d.node('api', "**API**\nFastify · apps/api\n(Zod, Prisma, @speakloop/core)", 310, 390, 300, 80, 'svc')
d.node('pg', "PostgreSQL\nutilisateurs, contenu,\nprogression", 50, 530, 200, 100, 'data', cyl=True)
d.node('s3', "Object Storage\naudios, enregistrements\n(privé)", 360, 530, 200, 100, 'data', cyl=True)
d.node('mail', "Email transactionnel\ncodes de connexion", 670, 550, 210, 60, 'svc')
d.node('sentry', "Sentry (UE)\nerreurs", 990, 400, 200, 56, 'ext')
d.node('stripe', "Stripe (V2)\nRevenueCat (V3)\npaiements", 990, 540, 200, 70, 'ext', dashed=True)
d.edge('learner', 'web'); d.edge('learnerm', 'mob', dashed=True); d.edge('admin', 'bo')
d.edge('web', 'api', 'HTTPS · JSON /v1'); d.edge('mob', 'api', 'même API', dashed=True); d.edge('bo', 'api', '/v1/admin')
d.edge('api', 'pg', 'Prisma'); d.edge('api', 's3', 'URL signées'); d.edge('api', 'mail', 'SMTP / API')
d.edge('api', 'sentry', dashed=True); d.edge('api', 'stripe', dashed=True)
d.text("Le navigateur lit les audios directement dans l'Object Storage, avec une URL signée valable 1 h.", 20, 672, 900, 22, size=12, align='left', color=C['grey'])
d.save(f'{OUT}/01-vue-ensemble.drawio.svg')

# 2. Monorepo
d = D('monorepo', 1100, 620, "2 · Monorepo : applications et paquets partagés")
d.node('web', "**apps/web**\nNext.js 16, React 19", 90, 80, 200, 60, 'app')
d.node('api', "**apps/api**\nFastify 5", 450, 80, 200, 60, 'app')
d.node('mob', "**apps/mobile**\nExpo (V3)", 810, 80, 200, 60, 'app', dashed=True)
d.node('client', "**api-client**\nclient typé de l'API", 40, 260, 180, 66)
d.node('i18n', "**i18n**\nFR / EN", 250, 260, 180, 66)
d.node('tokens', "**ui-tokens**\ncouleurs, typo", 620, 260, 180, 66)
d.node('db', "**db**\nPrisma, migrations,\nimport du contenu", 860, 260, 180, 66)
d.node('core', "**core**\ntypes, schémas Zod,\nrègles métier", 420, 420, 200, 70)
d.node('content', "**content/**\nJSON des unités\net du test", 880, 420, 160, 70, 'data')
d.node('config', "**config**\nTypeScript et ESLint communs à tout le dépôt", 40, 530, 560, 44, 'note')
d.edge('web', 'client'); d.edge('web', 'i18n'); d.edge('web', 'tokens')
d.edge('api', 'core'); d.edge('api', 'db')
d.edge('mob', 'client', dashed=True); d.edge('mob', 'i18n', dashed=True); d.edge('mob', 'tokens', dashed=True)
d.edge('client', 'core'); d.edge('db', 'core'); d.edge('content', 'db', 'import')
d.text("Une flèche = « dépend de ». core est aussi utilisé directement par le web et le mobile (flèches omises). Le web et le mobile ne parlent jamais à la base : ils passent par l'API.", 40, 580, 1020, 34, size=12, align='left', color=C['grey'])
d.save(f'{OUT}/02-monorepo.drawio.svg')

# 3. Production
d = D('production', 1240, 640, "3 · Production chez Scaleway (région fr-par)")
d.node('user', "Navigateur\n(puis app mobile)", 20, 280, 170, 60, 'actor')
d.group('scw', "Scaleway · fr-par", 230, 60, 760, 560)
d.node('web', "**Serverless Container**\nweb (Next.js)", 270, 130, 220, 64, 'app')
d.node('api', "**Serverless Container**\napi (Fastify)", 270, 330, 220, 64, 'app')
d.node('pg', "Managed PostgreSQL 17\n(DB-DEV-S au départ)", 610, 110, 190, 100, 'data', cyl=True)
d.node('s3', "Object Storage\nbucket privé des audios", 610, 310, 190, 100, 'data', cyl=True)
d.node('tem', "Transactional Email\n(TEM)", 610, 480, 190, 60, 'svc')
d.node('reg', "Container Registry\nimages Docker", 830, 130, 140, 70, 'svc')
d.node('sec', "Secret Manager\nclés et mots\nde passe", 830, 320, 140, 80, 'svc')
d.node('cockpit', "Cockpit\nlogs, métriques", 830, 480, 140, 60, 'ext')
d.node('gh', "**GitHub**\ndépôt + Actions\n(CI, puis déploiement)", 1030, 125, 190, 80, 'ext')
d.node('sentry', "Sentry (UE)\nerreurs de l'API", 1030, 330, 190, 60, 'ext')
d.edge('user', 'web', 'HTTPS'); d.edge('user', 'api', 'HTTPS /v1')
d.edge('web', 'api', 'rendu serveur'); d.edge('api', 'pg'); d.edge('api', 's3', 'URL signées'); d.edge('api', 'tem')
d.edge('gh', 'reg')
d.text("GitHub Actions construit les images, le Registry les fournit aux deux conteneurs.\nLes secrets sont injectés au démarrage. Coût de départ estimé : 15 à 25 € par mois (ADR 0001).", 240, 570, 740, 40, size=12, align='left', color=C['grey'])
d.save(f'{OUT}/03-production.drawio.svg')

# 4. Stack locale
d = D('stack-locale', 1200, 700, "4 · Stack locale de développement")
d.group('mac', "Ton poste (macOS)", 20, 60, 1160, 620)
d.group('dev', "pnpm dev (Turborepo)", 50, 100, 500, 170)
d.node('next', "**Site web**\nlocalhost:3000", 80, 160, 200, 64, 'app')
d.node('api', "**API**\nlocalhost:4000 (tsx watch)", 320, 160, 200, 64, 'app')
d.group('dc', "Docker Compose (pnpm infra:up)", 660, 100, 500, 420)
d.node('minio', "MinIO (S3 local)\nAPI :9000 · console :9001", 700, 140, 220, 90, 'data', cyl=True)
d.node('pg', "PostgreSQL 17\nlocalhost:5432", 700, 270, 220, 90, 'data', cyl=True)
d.node('mailpit', "Mailpit (emails de test)\nSMTP :1025 · web :8025", 700, 420, 220, 64, 'svc')
d.node('browser', "Navigateur", 80, 330, 200, 56, 'actor')
d.node('scripts', "pnpm db:migrate\npnpm db:import", 320, 450, 200, 64, 'svc')
d.node('content', "content/ (JSON)", 320, 580, 200, 56, 'data')
d.node('kokoro', "Kokoro : génère les audios\nPython 3.11, .venv-audio", 60, 576, 230, 64, 'ext')
d.edge('browser', 'next'); d.edge('next', 'api', '/v1'); d.edge('api', 'minio'); d.edge('api', 'pg'); d.edge('api', 'mailpit', 'codes')
d.edge('browser', 'mailpit', 'lire le code', dashed=True)
d.edge('scripts', 'pg', 'Prisma'); d.edge('content', 'scripts'); d.edge('kokoro', 'content', dashed=True)
d.text("Réglages dans .env (copie de .env.example).\nComptes locaux : ceux de infra/docker-compose.yml.", 700, 540, 460, 44, size=12, align='left', color=C['grey'])
d.save(f'{OUT}/04-stack-locale.drawio.svg')

# 5. Pipeline contenu
d = D('pipeline-contenu', 1110, 400, "5 · Fabrication du contenu et des audios")
steps = [('w', "**1. Rédaction**\nClaude écrit le JSON\n(content/)"), ('v', "**2. Validation**\nschéma + mots cibles\nprésents dans le texte"), ('r', "**3. Relecture**\npar toi"), ('k', "**4. Synthèse vocale**\nKokoro : US af_heart,\nUK bm_fable"), ('t', "**5. Horodatage**\nmots et phrases,\npour chaque accent")]
for i, (k, l) in enumerate(steps):
    d.node(k, l, 20 + i * 215, 90, 190, 84, 'ok' if k == 'r' else 'svc')
for a, b in zip('wvrk', 'vrkt'): d.edge(a, b)
d.node('up', "**6. Envoi**\nMP3 dans l'Object Storage", 880, 250, 190, 70, 'svc')
d.node('imp', "**7. pnpm db:import**\n(idempotent)", 665, 250, 190, 70, 'svc')
d.node('pg', "PostgreSQL", 470, 240, 160, 90, 'data', cyl=True)
d.node('pub', "**8. Publication**\nstatut « published »\ndans le back-office", 235, 250, 190, 70, 'ok')
d.edge('t', 'up'); d.edge('up', 'imp'); d.edge('imp', 'pg'); d.edge('pg', 'pub')
d.text("Étapes 1, 2, 4 et 5 : automatisées. Étape 3 : humaine. Étape 7 : relançable sans perdre la progression des apprenants.", 20, 350, 1070, 24, size=12, align='left', color=C['grey'])
d.save(f'{OUT}/05-pipeline-contenu.drawio.svg')

# séquences
def seq(name, title, actors, msgs, w=1100):
    h = 170 + len(msgs) * 50
    d = D(name, w, h, title)
    xs = {}
    for i, (k, l, kind) in enumerate(actors):
        cx = 130 + i * ((w - 260) / (len(actors) - 1)); xs[k] = cx
        d.node(k, l, cx - 85, 60, 170, 50, kind, cyl=(kind == 'data'))
        d.pline([(cx, 112), (cx, h - 20)], dashed=True, arrow=False, color=C['line'])
    y = 160
    for a, b, label, reply in msgs:
        if a == b:
            x = xs[a]; d.pline([(x, y - 10), (x + 40, y - 10), (x + 40, y + 10), (x + 4, y + 10)], label='', color=C['teal'])
            d.text(label, x + 48, y - 10, 300, 20, size=12, align='left', color=C['teal'])
        else:
            x1, x2 = xs[a], xs[b]; s = 1 if x2 > x1 else -1
            d.pline([(x1 + 4 * s, y), (x2 - 4 * s, y)], label=label, dashed=reply, color=C['grey'] if reply else C['teal'])
        y += 50
    d.save(f'{OUT}/{name}.drawio.svg')

seq('06-ecouter-une-unite', "6 · Séquence : écouter une unité",
    [('nav', "Navigateur", 'actor'), ('api', "API", 'app'), ('pg', "PostgreSQL", 'data'), ('s3', "Object Storage", 'data')],
    [('nav', 'api', "GET /v1/units/:id", False), ('api', 'pg', "unité, droits d'accès, progression", False), ('pg', 'api', "données", True),
     ('api', 'nav', "unité (texte verrouillé), accent choisi (R-07b)", True), ('nav', 'api', "GET /v1/units/:id/audio?accent=uk", False),
     ('api', 'api', "signe une URL valable 1 h", False), ('api', 'nav', "URL signée + horodatages des mots", True),
     ('nav', 's3', "lecture de l'audio (URL signée)", False), ('s3', 'nav', "flux audio", True),
     ('nav', 'api', "POST /v1/progress/listen (écoute ≥ 95 %)", False), ('api', 'pg', "écoutes + 1 ; texte débloqué à 3", False)])

seq('07-connexion-par-code', "7 · Séquence : connexion par code reçu par email",
    [('nav', "Navigateur", 'actor'), ('api', "API", 'app'), ('pg', "PostgreSQL", 'data'), ('mail', "Email (TEM)", 'svc')],
    [('nav', 'api', "POST /v1/auth/request-code { email }", False), ('api', 'pg', "limite 5 par heure ; empreinte du code", False),
     ('api', 'mail', "envoie le code à 6 chiffres", False), ('api', 'nav', "202 : code envoyé", True), ('mail', 'nav', "l'apprenant lit le code", True),
     ('nav', 'api', "POST /v1/auth/verify-code { email, code }", False), ('api', 'pg', "vérifie (5 essais) ; session de 30 jours", False),
     ('api', 'nav', "cookie de session (httpOnly, Secure)", True)])
print('ok')
