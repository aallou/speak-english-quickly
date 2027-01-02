"""Outils partagés par les scripts de génération audio (Kokoro et audio provisoire).

Chaque unité a deux audios : us et uk. Un script écrit :
- le fichier audio dans content/audio/<niveau>/<module>/<unité>.<accent>.<ext> (ignoré par git) ;
- dans le JSON de l'unité : file (clé dans le stockage), duration_ms, segment_timings, word_timings.
`pnpm db:import` envoie ensuite le fichier dans le stockage (MinIO ou Scaleway) et les horodatages en base.
"""

from __future__ import annotations

import json
import re
import shutil
import subprocess
import wave
from pathlib import Path

SAMPLE_RATE = 24_000
# Silence entre deux phrases : laisse le temps de répéter en shadowing sans couper le rythme.
SENTENCE_GAP_MS = 350
WORD_RE = re.compile(r"[A-Za-z0-9]+(?:['’][A-Za-z0-9]+)*")


def unit_files(content: Path, only: str | None = None):
    """Fichiers d'unité du dossier de contenu (hors schéma, banque du test et audio)."""
    for path in sorted(content.glob("*/module-*/*.json")):
        if only and only not in path.stem and only not in str(path):
            continue
        yield path


def audio_key(unit: dict, accent: str, ext: str) -> str:
    level = unit["level"].lower().replace("+", "-plus")
    return f"audio/{level}/module-{unit['module']:02d}/{unit['id']}.{accent}.{ext}"


def placement_key(question_id: str, accent: str, ext: str) -> str:
    return f"audio/placement/{question_id}.{accent}.{ext}"


def words_of(text: str) -> list[str]:
    return WORD_RE.findall(text)


def write_wav(path: Path, samples_int16: bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SAMPLE_RATE)
        w.writeframes(samples_int16)


def to_mp3_if_possible(wav_path: Path) -> Path:
    """Convertit en MP3 mono 64 kb/s si ffmpeg est installé (5 fois plus léger), sinon garde le WAV."""
    if not shutil.which("ffmpeg"):
        return wav_path
    mp3 = wav_path.with_suffix(".mp3")
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav_path), "-ac", "1", "-b:a", "64k", str(mp3)],
        check=True,
    )
    wav_path.unlink()
    return mp3


def save_unit_audio(
    json_path: Path,
    unit: dict,
    accent: str,
    content: Path,
    audio_file: Path,
    duration_ms: int,
    segment_timings: list[dict],
    word_timings: list[dict],
    status: str,
) -> None:
    ext = audio_file.suffix.lstrip(".")
    key = audio_key(unit, accent, ext)
    final = content / key
    final.parent.mkdir(parents=True, exist_ok=True)
    if audio_file.resolve() != final.resolve():
        shutil.move(str(audio_file), final)
    block = unit["audio"][accent]
    block.update(
        status=status,
        file=key,
        duration_ms=duration_ms,
        segment_timings=segment_timings,
        word_timings=word_timings,
    )
    json_path.write_text(json.dumps(unit, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
