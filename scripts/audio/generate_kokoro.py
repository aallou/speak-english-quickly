"""Génère les audios des unités avec Kokoro (voix validées : af_heart en US, bm_fable en UK).

À lancer sur le Mac, dans l'environnement .venv-audio (voir docs/adr/0002-synthese-vocale.md) :

    source .venv-audio/bin/activate
    python scripts/audio/generate_kokoro.py            # unités et questions d'écoute du test à générer
    python scripts/audio/generate_kokoro.py unit-02    # une seule unité
    python scripts/audio/generate_kokoro.py placement  # seulement les questions d'écoute du test
    python scripts/audio/generate_kokoro.py --force    # régénère même les audios déjà faits
    pnpm db:import                                     # envoie audios et horodatages

Chaque phrase (segment) est générée séparément, ce qui donne directement les horodatages des
phrases pour le shadowing ; Kokoro fournit l'horodatage de chaque mot (tokens start_ts / end_ts).
"""

from __future__ import annotations

import argparse
import json
import shutil
import sys
import tempfile
from pathlib import Path

import numpy as np
from kokoro import KPipeline

sys.path.insert(0, str(Path(__file__).parent))
from audio_common import (  # noqa: E402
    SAMPLE_RATE,
    SENTENCE_GAP_MS,
    WORD_RE,
    placement_key,
    save_unit_audio,
    to_mp3_if_possible,
    unit_files,
    write_wav,
)

LANG = {"us": "a", "uk": "b"}
# Voix validées (ADR 0002), aussi pour le test de positionnement.
VOICES = {"us": "af_heart", "uk": "bm_fable"}


def synthesize_text(pipeline: KPipeline, text: str, voice: str) -> tuple[bytes, int]:
    """Audio d'une transcription courte (question d'écoute du test), sans horodatage."""
    chunks = []
    for result in pipeline(text, voice=voice, speed=1):
        audio = result.audio.cpu().numpy() if hasattr(result.audio, "cpu") else np.asarray(result.audio)
        chunks.append(audio.astype(np.float32))
    samples = np.concatenate(chunks)
    pcm = (np.clip(samples, -1, 1) * 32767).astype("<i2").tobytes()
    return pcm, round(len(samples) * 1000 / SAMPLE_RATE)


def generate_placement(content: Path, accents: list[str], force: bool, pipelines: dict) -> None:
    """Questions d'écoute du test de positionnement : content/audio/placement/<id>.<accent>.mp3."""
    path = content / "placement" / "questions.json"
    if not path.exists():
        return
    bank = json.loads(path.read_text(encoding="utf-8"))
    for q in bank["questions"]:
        if q.get("skill") != "listening":
            continue
        q.setdefault("audio", {})
        for accent in accents:
            block = q["audio"].setdefault(accent, {"status": "to_generate", "file": None})
            if block["status"] != "to_generate" and not force:
                continue
            pipeline = pipelines.setdefault(accent, KPipeline(lang_code=LANG[accent]))
            print(f"{q['id']} [{accent}] {VOICES[accent]}…", flush=True)
            pcm, duration = synthesize_text(pipeline, q["transcript"], VOICES[accent])
            with tempfile.TemporaryDirectory() as tmp:
                wav = Path(tmp) / "audio.wav"
                write_wav(wav, pcm)
                audio = to_mp3_if_possible(wav)
                key = placement_key(q["id"], accent, audio.suffix.lstrip("."))
                (content / key).parent.mkdir(parents=True, exist_ok=True)
                shutil.move(str(audio), content / key)
            block.update(status="generated", file=key)
            # Écrit après chaque fichier : une interruption ne fait pas perdre ce qui est fait.
            path.write_text(json.dumps(bank, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
            print(f"  {duration / 1000:.1f} s")


def synthesize(pipeline: KPipeline, unit: dict, accent: str):
    voice = unit["audio"][accent]["voice"]
    chunks: list[np.ndarray] = []
    segments, words = [], []
    offset = 0  # en échantillons
    gap = np.zeros(int(SAMPLE_RATE * SENTENCE_GAP_MS / 1000), dtype=np.float32)
    for seg in unit["segments"]:
        seg_start = offset
        for result in pipeline(seg["text"], voice=voice, speed=1, split_pattern=None):
            audio = result.audio.cpu().numpy() if hasattr(result.audio, "cpu") else np.asarray(result.audio)
            base_ms = offset * 1000 / SAMPLE_RATE
            for tok in result.tokens or []:
                if tok.start_ts is None or tok.end_ts is None or not WORD_RE.search(tok.text):
                    continue
                words.append(
                    {
                        "index": len(words),
                        "word": tok.text,
                        "start_ms": round(base_ms + tok.start_ts * 1000),
                        "end_ms": round(base_ms + tok.end_ts * 1000),
                    }
                )
            chunks.append(audio.astype(np.float32))
            offset += len(audio)
        segments.append(
            {
                "index": seg["index"],
                "start_ms": round(seg_start * 1000 / SAMPLE_RATE),
                "end_ms": round(offset * 1000 / SAMPLE_RATE),
            }
        )
        chunks.append(gap)
        offset += len(gap)
    samples = np.concatenate(chunks)
    pcm = (np.clip(samples, -1, 1) * 32767).astype("<i2").tobytes()
    return pcm, round(len(samples) * 1000 / SAMPLE_RATE), segments, words


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("only", nargs="?", help="filtre sur le nom du fichier (ex. unit-02)")
    parser.add_argument("--content", default=str(Path(__file__).resolve().parents[2] / "content"))
    parser.add_argument("--accent", choices=["us", "uk"])
    parser.add_argument("--force", action="store_true")
    args = parser.parse_args()
    content = Path(args.content)
    pipelines: dict[str, KPipeline] = {}
    accents = [args.accent] if args.accent else ["us", "uk"]
    if args.only in (None, "placement"):
        generate_placement(content, accents, args.force, pipelines)
    if args.only == "placement":
        return
    for path in unit_files(content, args.only):
        unit = json.loads(path.read_text(encoding="utf-8"))
        for accent in [args.accent] if args.accent else ["us", "uk"]:
            block = unit["audio"][accent]
            if block["status"] != "to_generate" and not args.force:
                continue
            pipeline = pipelines.setdefault(accent, KPipeline(lang_code=LANG[accent]))
            print(f"{unit['id']} [{accent}] {block['voice']}…", flush=True)
            pcm, duration, segments, words = synthesize(pipeline, unit, accent)
            with tempfile.TemporaryDirectory() as tmp:
                wav = Path(tmp) / "audio.wav"
                write_wav(wav, pcm)
                audio = to_mp3_if_possible(wav)
                save_unit_audio(path, unit, accent, content, audio, duration, segments, words, "aligned")
            print(f"  {duration / 1000:.1f} s, {len(words)} mots horodatés")


if __name__ == "__main__":
    main()
