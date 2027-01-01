# ADR 0002 : synthèse vocale et horodatage des audios

- **Statut** : accepté (01/01/2027) : Kokoro, voix Heart (US) et Fable (UK) validées à l'écoute
- **Date** : 1er janvier 2027

## Contexte

Chaque unité a besoin d'un audio d'environ une minute, avec une voix naturelle, et de l'**horodatage de chaque mot et de chaque phrase** (surlignage pendant la lecture, shadowing phrase par phrase). Les questions d'écoute du test de positionnement ont aussi besoin d'audio.

Volume (par accent) : par demi-niveau, 48 audios d'unités et de révisions, plus 20 textes d'écoute libre, soit environ 70 minutes et 60 000 caractères. Pour les 6 demi-niveaux : environ 7 heures et 360 000 caractères. La génération se fait **une fois, hors ligne**, au moment de produire le contenu. Aucune donnée d'utilisateur n'est envoyée au service.

## Principe retenu : séparer la voix et l'horodatage

1. **Générer l'audio** avec un service de synthèse vocale.
2. **Calculer l'horodatage** par un *alignement forcé* : un outil compare le texte connu et l'audio, et donne le début et la fin de chaque mot. Cela se fait avec un outil libre exécuté dans notre chaîne de production, ou avec les horodatages que certains services renvoient déjà.

Ainsi, changer de voix ou de fournisseur ne change rien à l'application.

## Options

| Critère | **ElevenLabs** | **Mistral Voxtral TTS** | **Azure AI Speech** | **Google Cloud TTS** |
|---|---|---|---|---|
| Siège | États-Unis | **France** | États-Unis | États-Unis |
| Qualité de voix anglaise | Excellente, très naturelle | Très bonne (modèle récent, mars 2026) | Très bonne | Bonne à très bonne |
| Accents US / UK | Oui, nombreuses voix | Voix par clonage à partir d'un court extrait, donc tous les accents possibles | Oui, nombreuses voix | Oui |
| Horodatage fourni | Oui, **par caractère** (on en déduit les mots) | Non documenté : alignement forcé nécessaire | Oui, **par mot** (événements « word boundary ») | Partiel (marques à placer dans le texte) |
| Modèle ouvert | Non | **Oui**, modèle aux poids ouverts, peut tourner chez nous | Non | Non |
| Cohérence avec la V2 (IA) | Non | Oui : même fournisseur que la transcription et le modèle de langage envisagés | Non | Non |

Sources : [ElevenLabs, synthèse avec horodatage](https://elevenlabs.io/docs/api-reference/text-to-speech/convert-with-timestamps), [Mistral, Voxtral TTS](https://mistral.ai/fr/news/voxtral-tts), [documentation Mistral, synthèse vocale](https://docs.mistral.ai/studio-api/audio/text_to_speech).

Les tarifs ne sont pas comparés ici : pour environ 7 heures d'audio produites une seule fois, le coût total reste de l'ordre de quelques dizaines d'euros, quel que soit le service. Ce n'est pas le critère décisif.

## Option gratuite : Kokoro (ajoutée le 01/01/2027)

[Kokoro](https://github.com/hexgrad/kokoro) est un modèle libre sous licence **Apache 2.0**, donc utilisable dans un produit commercial. Il propose des voix américaines et britanniques, tourne en local sur un Mac, et ne demande ni compte ni clé d'API. Il ne fournit pas d'horodatage documenté, mais l'alignement forcé prévu plus haut le complète.

Attention : les **poids ouverts de Voxtral TTS** sont sous licence **CC BY-NC 4.0** (usage non commercial) et demandent une carte graphique de 16 Go ([fiche du modèle](https://huggingface.co/mistralai/Voxtral-4B-TTS-2603)). Pour nous, Voxtral n'est utilisable que par son API payante. Les voix gratuites en ligne (Edge, Google Traduction) ne sont pas autorisées pour un produit.

**Décision (01/01/2027)** : on commence avec **Kokoro**, et un échantillon de l'unité 2 est généré pour une écoute. Les services payants restent une option si la qualité ne suffit pas.

## Recommandation initiale

1. **Test d'écoute** : générer l'unité 2 (*Small steps*) avec **Voxtral TTS** et avec **ElevenLabs**, en voix US et UK, puis choisir à l'oreille.
2. **Préférence à qualité égale : Voxtral TTS**. C'est un fournisseur européen, les poids du modèle sont ouverts, et il est cohérent avec les fonctions d'IA de la V2.
3. **Horodatage** : alignement forcé dans tous les cas, pour ne dépendre d'aucun fournisseur. Si le service renvoie déjà l'horodatage, on s'en sert pour vérifier l'alignement.
4. **Relecture humaine** de chaque audio avant publication : prononciation, rythme, mots mal placés.

## Ce qu'il faut pour avancer

Un compte et une clé d'API chez les services testés (Mistral, ElevenLabs), créés par vous. Je n'ai pas le droit de créer de compte à votre place. La clé est ensuite stockée comme secret du projet, jamais dans le code.

**Choix des voix (01/01/2027)** : après écoute de l'unité 2, l'utilisateur retient **`af_heart`** pour l'accent américain (« le son est très clair ») et **`bm_fable`** pour l'accent britannique, parmi les voix masculines George, Fable, Lewis et Daniel. Ces deux voix sont utilisées pour toutes les unités. Si Fable paraît trop rapide pour les niveaux A2 et B1, on pourra réduire la vitesse de génération (paramètre `speed`).
