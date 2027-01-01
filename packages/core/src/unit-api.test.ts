import { describe, expect, it } from 'vitest';
import { isCompleteListen } from './progress';
import { alignTextToWords, PlayedTracker, wordAt } from './unit-api';

describe('alignTextToWords', () => {
  it('rattache chaque mot du texte à son horodatage', () => {
    const tokens = alignTextToWords('Hello, world!', [{ word: 'Hello' }, { word: 'world' }]);
    expect(tokens).toEqual([
      { text: 'Hello', wordIndex: 0 },
      { text: ', ', wordIndex: null },
      { text: 'world', wordIndex: 1 },
      { text: '!', wordIndex: null },
    ]);
  });

  it('accepte un mot scindé par la synthèse (don’t → do + n’t) et un mot manquant', () => {
    const tokens = alignTextToWords("I don't know Karim", [
      { word: 'I' },
      { word: 'do' },
      { word: "n't" },
      { word: 'Karim' },
    ]);
    const idx = tokens
      .filter((t) => t.wordIndex !== null || /\w/.test(t.text))
      .map((t) => t.wordIndex);
    expect(idx).toEqual([0, 1, null, 3]);
  });
});

describe('wordAt', () => {
  const words = [
    { startMs: 0, endMs: 200 },
    { startMs: 300, endMs: 500 },
    { startMs: 600, endMs: 900 },
  ];
  it('trouve le dernier mot commencé', () => {
    expect(wordAt(words, 350)).toBe(1);
    expect(wordAt(words, 550)).toBe(1);
    expect(wordAt(words, 10_000)).toBe(2);
    expect(wordAt([{ startMs: 100, endMs: 200 }], 50)).toBeNull();
  });
});

describe('PlayedTracker', () => {
  it('compte une écoute complète même à vitesse réduite, pas en sautant', () => {
    const t = new PlayedTracker(10_000);
    for (let ms = 0; ms < 9_000; ms += 250) t.mark(ms, ms + 250);
    expect(isCompleteListen(t.playedMs, 10_000)).toBe(false);
    for (let ms = 9_000; ms < 10_000; ms += 250) t.mark(ms, ms + 250);
    expect(isCompleteListen(t.playedMs, 10_000)).toBe(true);
    t.reset();
    t.mark(0, 9_900); // saut
    expect(t.playedMs).toBe(0);
  });
});
