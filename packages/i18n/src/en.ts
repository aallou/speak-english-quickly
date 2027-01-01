import type { fr } from './fr';

export const en: Record<keyof typeof fr, string> = {
  'app.name': 'SpeakLoop',
  'home.tagline': "Speak English, don't just understand it.",
  'home.apiStatus': 'API status',
  'home.apiOk': 'connected',
  'home.apiDown': 'unreachable',
  'home.levels': 'Available levels',
  'level.units': '{count} units',
  'accent.title': 'Which accent would you like to hear?',
  'accent.us': 'American',
  'accent.uk': 'British',
  'accent.hint': 'You can change it at any time.',
  'accent.preferred': 'Preferred accent',
  'accent.makeDefault': 'Make it my default accent',
};
