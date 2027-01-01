'use client';

import { PlayedTracker, type Accent, type UnitDetail } from '@speakloop/core';
import { useCallback, useEffect, useRef, useState } from 'react';
import { browserApi } from '../../lib/api';

export const SPEEDS = [0.75, 1, 1.25] as const;

/**
 * Lecteur audio de l'unité : un seul élément <audio> pour toutes les étapes.
 * Suit la part réellement jouée pour compter les écoutes complètes (R-01), et redemande
 * une URL signée quand la précédente a expiré.
 */
export function useUnitAudio(
  unit: UnitDetail,
  accent: Accent,
  onCompleteListen: (playedMs: number) => void,
) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const trackerRef = useRef<PlayedTracker | null>(null);
  const lastPosRef = useRef(0);
  const stopAtRef = useRef<number | null>(null);
  const onStopRef = useRef<(() => void) | null>(null);
  const reportedRef = useRef(false);
  const onCompleteRef = useRef(onCompleteListen);
  onCompleteRef.current = onCompleteListen;

  const [playing, setPlaying] = useState(false);
  const [positionMs, setPositionMs] = useState(0);
  const [speed, setSpeedState] = useState<number>(1);
  const [loopSegment, setLoopSegment] = useState(false);
  const info = unit.audio[accent];
  const durationMs = info.durationMs ?? 0;
  // Chaque rechargement de l'unité donne une nouvelle URL signée pour le même fichier :
  // on ne recrée le lecteur que si le fichier change.
  const fileKey = info.url?.split('?')[0] ?? null;

  // Nouvel élément audio à chaque changement d'accent.
  useEffect(() => {
    if (info.status !== 'ready' || !info.url) {
      audioRef.current = null;
      return;
    }
    const el = new Audio(info.url);
    el.preload = 'auto';
    el.playbackRate = speed;
    el.dataset.accent = accent;
    el.hidden = true;
    // Dans le document (invisible) : lecteurs d'écran, extensions et tests y ont accès.
    document.body.appendChild(el);
    audioRef.current = el;
    trackerRef.current = new PlayedTracker(durationMs);
    reportedRef.current = false;
    lastPosRef.current = 0;
    setPositionMs(0);
    setPlaying(false);

    let raf = 0;
    const tick = () => {
      const ms = el.currentTime * 1000;
      if (!el.paused) trackerRef.current?.mark(lastPosRef.current, ms);
      lastPosRef.current = ms;
      setPositionMs(ms);
      if (stopAtRef.current !== null && ms >= stopAtRef.current) {
        el.pause();
        stopAtRef.current = null;
        const cb = onStopRef.current;
        onStopRef.current = null;
        cb?.();
      }
      const t = trackerRef.current;
      if (t && !reportedRef.current && t.playedMs >= durationMs * 0.95) {
        reportedRef.current = true;
        onCompleteRef.current(t.playedMs);
      }
      if (!el.paused) raf = requestAnimationFrame(tick);
    };
    const onPlay = () => {
      setPlaying(true);
      lastPosRef.current = el.currentTime * 1000;
      raf = requestAnimationFrame(tick);
    };
    const onPause = () => {
      setPlaying(false);
      cancelAnimationFrame(raf);
      tick();
    };
    const onEnded = () => {
      tick();
      // Écoute suivante : on repart de zéro.
      trackerRef.current?.reset();
      reportedRef.current = false;
    };
    const onError = async () => {
      // URL signée expirée : on en redemande une et on reprend au même endroit.
      const at = el.currentTime;
      try {
        const { url } = await browserApi.units.audioUrl(unit.slug, accent);
        el.src = url;
        el.currentTime = at;
      } catch {
        /* l'erreur reste visible : lecture impossible */
      }
    };
    el.addEventListener('play', onPlay);
    el.addEventListener('pause', onPause);
    el.addEventListener('ended', onEnded);
    el.addEventListener('error', onError);
    return () => {
      cancelAnimationFrame(raf);
      el.pause();
      el.remove();
      el.removeEventListener('play', onPlay);
      el.removeEventListener('pause', onPause);
      el.removeEventListener('ended', onEnded);
      el.removeEventListener('error', onError);
    };
  }, [fileKey, info.status, accent, unit.slug]);

  // Boucle sur la phrase en cours.
  useEffect(() => {
    const el = audioRef.current;
    if (!el || !loopSegment || !playing) return;
    const seg = info.segments.find((s) => positionMs >= s.startMs && positionMs < s.endMs + 300);
    if (seg && positionMs >= seg.endMs) el.currentTime = seg.startMs / 1000;
  }, [positionMs, loopSegment, playing, info.segments]);

  const play = useCallback(() => void audioRef.current?.play(), []);
  const pause = useCallback(() => audioRef.current?.pause(), []);
  const seek = useCallback((ms: number) => {
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = ms / 1000;
    lastPosRef.current = ms;
    setPositionMs(ms);
  }, []);
  /** Joue de `fromMs` à `toMs`, puis appelle `onDone` (shadowing). */
  const playRange = useCallback((fromMs: number, toMs: number, onDone?: () => void) => {
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = fromMs / 1000;
    lastPosRef.current = fromMs;
    stopAtRef.current = toMs;
    onStopRef.current = onDone ?? null;
    void el.play();
  }, []);
  const stopRange = useCallback(() => {
    stopAtRef.current = null;
    onStopRef.current = null;
    audioRef.current?.pause();
  }, []);
  const setSpeed = useCallback((s: number) => {
    setSpeedState(s);
    if (audioRef.current) audioRef.current.playbackRate = s;
  }, []);

  return {
    ready: info.status === 'ready',
    playing,
    positionMs,
    durationMs,
    speed,
    setSpeed,
    loopSegment,
    setLoopSegment,
    play,
    pause,
    seek,
    playRange,
    stopRange,
    audioRef,
  };
}
export type UnitAudio = ReturnType<typeof useUnitAudio>;
