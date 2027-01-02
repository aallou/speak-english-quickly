import type { Locale } from '@speakloop/i18n';
import type { Prose } from './ProsePage';

/**
 * Textes des pages publiques. Les informations entre crochets [À COMPLÉTER] dépendent de
 * l'éditeur du site (société, adresse, contact, prestataire d'email) : à remplir avant la mise en ligne.
 */
type Texts = Record<'method' | 'pricing' | 'legal' | 'privacy' | 'terms', Record<Locale, Prose>>;

const HOST_FR =
  'Scaleway SAS, 8 rue de la Ville l’Évêque, 75008 Paris, France. Les données sont hébergées en France (région Paris).';
const HOST_EN =
  'Scaleway SAS, 8 rue de la Ville l’Évêque, 75008 Paris, France. Data is hosted in France (Paris region).';

export const TEXTS: Texts = {
  method: {
    fr: {
      title: 'La méthode SpeakLoop',
      description:
        'Écouter, répéter, lire, réemployer, parler : pourquoi la méthode SpeakLoop fait passer l’anglais de la compréhension à l’expression orale.',
      intro:
        'Beaucoup d’apprenants comprennent l’anglais mais n’osent pas le parler. SpeakLoop part d’un constat simple : on parle ce qu’on a beaucoup entendu et déjà dit à voix haute. Chaque unité suit donc le même cycle, court et régulier.',
      sections: [
        {
          h: '1. Écouter avant de lire',
          p: [
            'Chaque unité commence par une histoire d’environ deux minutes, lue par une voix anglophone. Le texte reste caché pendant les trois premières écoutes complètes : votre oreille apprend d’abord la musique de la langue, sans vous appuyer sur l’écrit.',
            'Vous réglez la vitesse, vous rejouez une phrase, vous choisissez l’accent américain ou britannique. Une écoute ne compte que si vous l’avez vraiment entendue jusqu’au bout.',
          ],
        },
        {
          h: '2. Le shadowing',
          p: [
            'L’histoire est découpée en phrases. Vous écoutez une phrase, puis vous la répétez aussitôt, en imitant le rythme, l’intonation et les liaisons. C’est l’exercice qui fait le plus progresser la prononciation et l’aisance.',
          ],
        },
        {
          h: '3. Lire en écoutant',
          p: [
            'Le texte s’affiche enfin, surligné mot à mot au rythme de la voix. Vous reliez ce que vous entendez à ce que vous voyez ; un clic sur un mot reprend la lecture à cet endroit.',
          ],
        },
        {
          h: '4. Quinze mots à faire vivre',
          p: [
            'Chaque unité met en avant quinze mots et expressions utiles, avec leur traduction, une définition et un exemple. Vous les prononcez, puis vous les réemployez dans vos propres phrases : un mot est maîtrisé quand vous l’avez utilisé cinq fois.',
            'Un point de grammaire, tiré du texte, est expliqué simplement en français.',
          ],
        },
        {
          h: '5. Parler',
          p: [
            'Quatre questions vous invitent à raconter l’histoire et à parler de votre propre expérience. Vous vous enregistrez, vous vous réécoutez, vous recommencez. Une fiche imprimable résume l’unité.',
          ],
        },
        {
          h: 'Un rythme régulier',
          p: [
            'Une unité demande environ quarante minutes, à répartir sur plusieurs jours si vous le souhaitez. Le tableau de bord suit votre série de jours et votre objectif quotidien : dix à quinze minutes par jour valent mieux qu’une longue séance par semaine.',
            'Tous les trois unités, une révision reprend le vocabulaire et la grammaire du module.',
          ],
        },
      ],
      cta: [
        { label: 'Essayer une unité gratuite', href: '/niveaux' },
        { label: 'Trouver mon niveau', href: '/positionnement' },
      ],
    },
    en: {
      title: 'The SpeakLoop method',
      description:
        'Listen, repeat, read, reuse, speak: why the SpeakLoop method takes your English from understanding to speaking.',
      intro:
        'Many learners understand English but do not dare to speak it. SpeakLoop starts from a simple idea: we speak what we have heard many times and already said out loud. Every unit therefore follows the same short, regular cycle.',
      sections: [
        {
          h: '1. Listen before you read',
          p: [
            'Each unit starts with a story of about two minutes, read by a native English voice. The text stays hidden during the first three full listens: your ear learns the music of the language first, without leaning on the written word.',
            'You set the speed, replay a sentence and choose an American or British accent. A listen only counts if you really heard it to the end.',
          ],
        },
        {
          h: '2. Shadowing',
          p: [
            'The story is split into sentences. You listen to a sentence, then repeat it straight away, copying the rhythm, intonation and linking. It is the exercise that improves pronunciation and fluency the most.',
          ],
        },
        {
          h: '3. Read while listening',
          p: [
            'The text finally appears, highlighted word by word as the voice reads it. You connect what you hear with what you see; click a word to resume playback from there.',
          ],
        },
        {
          h: '4. Fifteen words to bring to life',
          p: [
            'Each unit highlights fifteen useful words and phrases, with a translation, a definition and an example. You say them, then reuse them in your own sentences: a word is mastered once you have used it five times.',
            'One grammar point from the text is explained simply.',
          ],
        },
        {
          h: '5. Speak',
          p: [
            'Four questions invite you to retell the story and talk about your own experience. You record yourself, listen back and try again. A printable sheet sums up the unit.',
          ],
        },
        {
          h: 'A steady rhythm',
          p: [
            'A unit takes about forty minutes, spread over several days if you like. The dashboard tracks your streak and daily goal: ten to fifteen minutes a day beat one long session a week.',
            'After every three units, a review brings back the module’s vocabulary and grammar.',
          ],
        },
      ],
      cta: [
        { label: 'Try a free unit', href: '/niveaux' },
        { label: 'Find my level', href: '/positionnement' },
      ],
    },
  },

  pricing: {
    fr: {
      title: 'Tarifs',
      description:
        'La première unité de chaque niveau est gratuite. Un code d’activation débloque un niveau entier de SpeakLoop.',
      intro: 'Commencez gratuitement, payez seulement le niveau dont vous avez besoin.',
      sections: [
        {
          h: 'Gratuit',
          p: [
            'La première unité de chaque niveau, de A2 à C1, en entier : écoute, shadowing, lecture, vocabulaire et oral. Sans compte pour essayer ; avec un compte gratuit pour garder votre progression et faire le test de positionnement.',
          ],
        },
        {
          h: 'Un niveau complet',
          p: [
            'Un code d’activation débloque toutes les unités d’un niveau pour la durée indiquée avec le code. Vous le saisissez dans votre compte : l’accès est immédiat.',
            'Prix : [À COMPLÉTER : prix par niveau et durée d’accès].',
          ],
        },
        {
          h: 'Écoles et entreprises',
          p: [
            'Nous fournissons des lots de codes pour vos groupes, avec le suivi de leur utilisation. Écrivez-nous : [À COMPLÉTER : adresse de contact].',
          ],
        },
        {
          h: 'Bientôt : l’abonnement',
          p: ['Un abonnement donnant accès à tous les niveaux est prévu après le lancement.'],
        },
      ],
      cta: [
        { label: 'Essayer gratuitement', href: '/niveaux' },
        { label: 'Saisir un code', href: '/activer' },
      ],
    },
    en: {
      title: 'Pricing',
      description:
        'The first unit of every level is free. An activation code unlocks a whole SpeakLoop level.',
      intro: 'Start for free, and only pay for the level you need.',
      sections: [
        {
          h: 'Free',
          p: [
            'The first unit of every level, from A2 to C1, in full: listening, shadowing, reading, vocabulary and speaking. No account needed to try; a free account keeps your progress and gives you the placement test.',
          ],
        },
        {
          h: 'A full level',
          p: [
            'An activation code unlocks every unit of a level for the period stated with the code. Enter it in your account: access is immediate.',
            'Price: [TO BE COMPLETED: price per level and access period].',
          ],
        },
        {
          h: 'Schools and companies',
          p: [
            'We provide batches of codes for your groups, with usage tracking. Write to us: [TO BE COMPLETED: contact address].',
          ],
        },
        {
          h: 'Coming soon: subscription',
          p: ['A subscription giving access to every level is planned after launch.'],
        },
      ],
      cta: [
        { label: 'Try for free', href: '/niveaux' },
        { label: 'Enter a code', href: '/activer' },
      ],
    },
  },

  legal: {
    fr: {
      title: 'Mentions légales',
      description: 'Éditeur, hébergeur et propriété intellectuelle du site SpeakLoop.',
      sections: [
        {
          h: 'Éditeur',
          p: [
            'Le site SpeakLoop est édité par [À COMPLÉTER : raison sociale, forme juridique, capital], dont le siège est situé [À COMPLÉTER : adresse], immatriculée sous le numéro [À COMPLÉTER : SIREN / RCS].',
            'Directeur de la publication : [À COMPLÉTER]. Contact : [À COMPLÉTER : adresse email].',
          ],
        },
        { h: 'Hébergeur', p: [HOST_FR] },
        {
          h: 'Propriété intellectuelle',
          p: [
            'Les textes, audios, exercices, marques et éléments graphiques de SpeakLoop sont protégés. Toute reproduction ou diffusion sans autorisation écrite est interdite. Les audios sont produits par synthèse vocale.',
          ],
        },
      ],
    },
    en: {
      title: 'Legal notice',
      description: 'Publisher, host and intellectual property of the SpeakLoop website.',
      sections: [
        {
          h: 'Publisher',
          p: [
            'The SpeakLoop website is published by [TO BE COMPLETED: company name, legal form, share capital], registered office at [TO BE COMPLETED: address], registration number [TO BE COMPLETED].',
            'Publication director: [TO BE COMPLETED]. Contact: [TO BE COMPLETED: email address].',
          ],
        },
        { h: 'Host', p: [HOST_EN] },
        {
          h: 'Intellectual property',
          p: [
            'SpeakLoop texts, audio, exercises, trademarks and graphics are protected. Any reproduction or distribution without written permission is prohibited. The audio is produced by speech synthesis.',
          ],
        },
      ],
    },
  },

  privacy: {
    fr: {
      title: 'Politique de confidentialité',
      description: 'Quelles données SpeakLoop collecte, pourquoi, combien de temps, et vos droits.',
      updated: 'Dernière mise à jour : 2 janvier 2027',
      intro:
        'Nous collectons le minimum nécessaire pour vous faire progresser. Pas de publicité, pas de revente de données, pas de traceurs publicitaires.',
      sections: [
        {
          h: 'Responsable du traitement',
          p: [
            '[À COMPLÉTER : éditeur du site, voir les mentions légales], contact : [À COMPLÉTER : adresse email].',
          ],
        },
        {
          h: 'Données collectées',
          p: [
            'Compte : adresse email, prénom (facultatif), langue, accent préféré, fuseau horaire, objectif quotidien. Aucun mot de passe : vous vous connectez avec un code reçu par email.',
            'Apprentissage : écoutes, étapes faites, marques de vocabulaire, résultats du test de positionnement, minutes de pratique par jour, accès obtenus avec un code.',
            'Enregistrements : les réponses orales que vous choisissez d’enregistrer, conservées dans un stockage privé et accessibles uniquement par vous, par des liens temporaires.',
            'Sans compte, votre progression reste dans votre navigateur et n’est envoyée qu’à votre connexion.',
          ],
        },
        {
          h: 'Pourquoi',
          p: [
            'Fournir le service (exécution du contrat) : connexion, progression, accès payants. Sécurité (intérêt légitime) : limitation des tentatives, journaux techniques. Nous n’utilisons pas vos données pour de la publicité.',
          ],
        },
        {
          h: 'Durée de conservation',
          p: [
            'Tant que votre compte existe. Les codes de connexion sont effacés après usage ou expiration ; les journaux techniques sont gardés [À COMPLÉTER : durée, par exemple 12 mois]. Un compte supprimé l’est entièrement, enregistrements compris.',
          ],
        },
        {
          h: 'Sous-traitants',
          p: [
            `Hébergement et stockage : ${HOST_FR}`,
            'Envoi des emails de connexion : [À COMPLÉTER : prestataire d’email et pays].',
          ],
        },
        {
          h: 'Cookies',
          p: [
            'Deux cookies seulement, nécessaires au service : le cookie de session (rester connecté, 30 jours) et le cookie de langue. Aucun cookie publicitaire ni de mesure d’audience tierce : aucun bandeau de consentement n’est donc nécessaire.',
          ],
        },
        {
          h: 'Vos droits',
          p: [
            'Vous pouvez accéder à vos données, les corriger (Mon compte), supprimer votre compte à tout moment depuis Mon compte, demander leur export ou vous opposer à un traitement en nous écrivant. Vous pouvez aussi saisir la CNIL (cnil.fr).',
          ],
        },
      ],
    },
    en: {
      title: 'Privacy policy',
      description: 'What data SpeakLoop collects, why, for how long, and your rights.',
      updated: 'Last updated: 2 January 2027',
      intro:
        'We collect the minimum needed to help you progress. No advertising, no selling of data, no advertising trackers.',
      sections: [
        {
          h: 'Data controller',
          p: [
            '[TO BE COMPLETED: site publisher, see the legal notice], contact: [TO BE COMPLETED: email address].',
          ],
        },
        {
          h: 'Data we collect',
          p: [
            'Account: email address, first name (optional), language, preferred accent, time zone, daily goal. No password: you sign in with a code sent by email.',
            'Learning: listens, completed steps, vocabulary marks, placement test results, practice minutes per day, access obtained with a code.',
            'Recordings: the spoken answers you choose to record, kept in private storage and only available to you through temporary links.',
            'Without an account, your progress stays in your browser and is only sent when you sign in.',
          ],
        },
        {
          h: 'Why',
          p: [
            'To provide the service (performance of the contract): sign-in, progress, paid access. Security (legitimate interest): attempt limits, technical logs. We do not use your data for advertising.',
          ],
        },
        {
          h: 'Retention',
          p: [
            'For as long as your account exists. Sign-in codes are erased after use or expiry; technical logs are kept [TO BE COMPLETED: period, e.g. 12 months]. A deleted account is fully deleted, recordings included.',
          ],
        },
        {
          h: 'Processors',
          p: [
            `Hosting and storage: ${HOST_EN}`,
            'Sign-in emails: [TO BE COMPLETED: email provider and country].',
          ],
        },
        {
          h: 'Cookies',
          p: [
            'Only two cookies, both needed for the service: the session cookie (stay signed in, 30 days) and the language cookie. No advertising or third-party analytics cookies, so no consent banner is needed.',
          ],
        },
        {
          h: 'Your rights',
          p: [
            'You can access and correct your data (My account), delete your account at any time from My account, ask for an export or object to processing by writing to us. You can also contact the French data protection authority, the CNIL (cnil.fr).',
          ],
        },
      ],
    },
  },

  terms: {
    fr: {
      title: 'Conditions générales d’utilisation',
      description: 'Les règles d’utilisation du service SpeakLoop.',
      updated: 'Dernière mise à jour : 2 janvier 2027',
      sections: [
        {
          h: 'Objet',
          p: [
            'SpeakLoop est un service en ligne d’apprentissage de l’anglais oral. Les présentes conditions s’appliquent à toute utilisation du site et de l’application.',
          ],
        },
        {
          h: 'Compte',
          p: [
            'La connexion se fait par un code envoyé à votre adresse email, qui doit être valide et personnelle. Vous êtes responsable de l’accès à votre boîte mail. Un compte est strictement personnel.',
          ],
        },
        {
          h: 'Accès gratuit et codes d’activation',
          p: [
            'La première unité de chaque niveau est gratuite. Un code d’activation donne accès à un ou plusieurs niveaux pour la durée indiquée avec le code. Un code ne s’utilise qu’une fois, par un seul compte, et peut avoir une date limite de saisie. Il n’est ni remboursable ni échangeable contre de l’argent, sauf disposition légale contraire.',
          ],
        },
        {
          h: 'Utilisation du service',
          p: [
            'Vous vous engagez à ne pas copier ou diffuser les contenus, à ne pas partager vos accès et à ne pas perturber le service (robots, tentatives répétées de codes). En cas d’abus, le compte peut être bloqué.',
          ],
        },
        {
          h: 'Contenus',
          p: [
            'Les textes, audios et exercices restent la propriété de l’éditeur. Vos enregistrements vous appartiennent ; ils ne servent qu’à votre apprentissage.',
          ],
        },
        {
          h: 'Disponibilité et responsabilité',
          p: [
            'Nous faisons notre possible pour que le service soit disponible, sans pouvoir le garantir en permanence (maintenance, incidents). SpeakLoop est un outil d’apprentissage : les progrès dépendent de votre pratique.',
          ],
        },
        {
          h: 'Modifications et droit applicable',
          p: [
            'Ces conditions peuvent évoluer ; la version en vigueur est celle publiée sur cette page. Elles sont soumises au droit français. Contact : [À COMPLÉTER : adresse email].',
          ],
        },
      ],
    },
    en: {
      title: 'Terms of use',
      description: 'The rules for using the SpeakLoop service.',
      updated: 'Last updated: 2 January 2027',
      sections: [
        {
          h: 'Purpose',
          p: [
            'SpeakLoop is an online service for learning spoken English. These terms apply to any use of the website and the app.',
          ],
        },
        {
          h: 'Account',
          p: [
            'You sign in with a code sent to your email address, which must be valid and your own. You are responsible for access to your mailbox. An account is strictly personal.',
          ],
        },
        {
          h: 'Free access and activation codes',
          p: [
            'The first unit of every level is free. An activation code gives access to one or more levels for the period stated with the code. A code can be used once, by a single account, and may have a deadline for entry. It cannot be refunded or exchanged for money, unless the law provides otherwise.',
          ],
        },
        {
          h: 'Using the service',
          p: [
            'You agree not to copy or distribute the content, not to share your access and not to disrupt the service (bots, repeated code attempts). In case of abuse, the account may be blocked.',
          ],
        },
        {
          h: 'Content',
          p: [
            'Texts, audio and exercises remain the property of the publisher. Your recordings belong to you; they are only used for your learning.',
          ],
        },
        {
          h: 'Availability and liability',
          p: [
            'We do our best to keep the service available, but cannot guarantee it at all times (maintenance, incidents). SpeakLoop is a learning tool: progress depends on your practice.',
          ],
        },
        {
          h: 'Changes and governing law',
          p: [
            'These terms may change; the version in force is the one published on this page. They are governed by French law. Contact: [TO BE COMPLETED: email address].',
          ],
        },
      ],
    },
  },
};
