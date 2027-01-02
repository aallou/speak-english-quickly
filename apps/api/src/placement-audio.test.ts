import type { PlacementQuestion } from '@speakloop/db';
import type { Storage } from '@speakloop/storage';
import { describe, expect, it } from 'vitest';
import { toPublicQuestion } from './routes/placement';

const listening = {
  id: 'pl-a2-10',
  skill: 'listening',
  level: 'A2',
  prompt: 'What time does Anna want to meet?',
  transcript: "Hi, it's Anna.",
  audioKeyUs: 'audio/placement/pl-a2-10.us.mp3',
  audioKeyUk: null,
  choices: ['At six', 'At seven'],
  answer: 1,
  active: true,
} as unknown as PlacementQuestion;

const storage = {
  signedGetUrl: async (key: string) => `https://s3.test/${key}?sig`,
} as unknown as Storage;

describe('audio des questions d’écoute du test', () => {
  it('donne l’URL signée de l’audio dans l’accent de l’apprenant, sans transcription', async () => {
    const q = await toPublicQuestion(listening, 'us', storage);
    expect(q.audioUrl).toBe('https://s3.test/audio/placement/pl-a2-10.us.mp3?sig');
    expect(q.speakText).toBeNull();
  });

  it('sans audio dans cet accent, renvoie la transcription pour la synthèse du navigateur', async () => {
    const q = await toPublicQuestion(listening, 'uk', storage);
    expect(q.audioUrl).toBeNull();
    expect(q.speakText).toBe("Hi, it's Anna.");
  });

  it('sans stockage configuré, se rabat aussi sur la transcription', async () => {
    const q = await toPublicQuestion(listening, 'us', undefined);
    expect(q.audioUrl).toBeNull();
    expect(q.speakText).toBe("Hi, it's Anna.");
  });

  it('n’envoie ni audio ni texte pour une question de grammaire', async () => {
    const q = await toPublicQuestion({ ...listening, skill: 'grammar' }, 'us', storage);
    expect(q).toMatchObject({ audioUrl: null, speakText: null });
  });
});
