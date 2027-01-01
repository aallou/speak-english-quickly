"""Audio provisoire pour les tests et la CI : un bip par mot, avec des horodatages réguliers.

Ne sert qu'à tester le lecteur sans Kokoro. À lancer sur une COPIE du dossier content/
(le script modifie les JSON), jamais sur content/ lui-même :

    python3 scripts/audio/placeholder_audio.py /tmp/content-test [unit-01]
"""

from __future__ import annotations

import json
import math
import struct
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from audio_common import (  # noqa: E402
    SAMPLE_RATE,
    SENTENCE_GAP_MS,
    save_unit_audio,
    to_mp3_if_possible,
    unit_files,
    words_of,
    write_wav,
)

WORD_MS, PAUSE_MS = 260, 60


def tone(ms: int, freq: float) -> bytes:
    n = int(SAMPLE_RATE * ms / 1000)
    return b"".join(
        struct.pack("<h", int(6000 * math.sin(2 * math.pi * freq * i / SAMPLE_RATE))) for i in range(n)
    )


def silence(ms: int) -> bytes:
    return b"\x00\x00" * int(SAMPLE_RATE * ms / 1000)


def main() -> None:
    content = Path(sys.argv[1])
    only = sys.argv[2] if len(sys.argv) > 2 else None
    if content.resolve() == (Path(__file__).resolve().parents[2] / "content"):
        sys.exit("Refusé : lancer ce script sur une copie du dossier content/.")
    for path in unit_files(content, only):
        unit = json.loads(path.read_text(encoding="utf-8"))
        for accent, freq in (("us", 440.0), ("uk", 330.0)):
            pcm, t, segments, words = [], 0, [], []
            for seg in unit["segments"]:
                start = t
                for w in words_of(seg["text"]):
                    words.append({"index": len(words), "word": w, "start_ms": t, "end_ms": t + WORD_MS})
                    pcm.append(tone(WORD_MS, freq))
                    pcm.append(silence(PAUSE_MS))
                    t += WORD_MS + PAUSE_MS
                segments.append({"index": seg["index"], "start_ms": start, "end_ms": t})
                pcm.append(silence(SENTENCE_GAP_MS))
                t += SENTENCE_GAP_MS
            with tempfile.TemporaryDirectory() as tmp:
                wav = Path(tmp) / "audio.wav"
                write_wav(wav, b"".join(pcm))
                audio = to_mp3_if_possible(wav)
                save_unit_audio(path, unit, accent, content, audio, t, segments, words, "generated")
        print(f"{unit['id']} : audio provisoire ({t / 1000:.0f} s)")


if __name__ == "__main__":
    main()
