"""Generate the original mono scene cues with no samples or external inputs."""
from math import exp, pi, sin
from pathlib import Path
from random import Random
import struct
import wave

RATE = 22050
FOLDER = Path(__file__).resolve().parent.parent / 'assets' / 'sounds'
FOLDER.mkdir(parents=True, exist_ok=True)


def write(name, length, voice):
    noise = Random(812)
    frames = bytearray()
    for index in range(round(length * RATE)):
        t = index / RATE
        fade = min(1, t / 0.009, (length - t) / 0.018)
        sample = round(32767 * min(1, max(-1, fade * voice(t, noise.uniform(-1, 1)))))
        frames.extend(struct.pack('<h', sample))
    with wave.open(str(FOLDER / (name + '.wav')), 'wb') as clip:
        clip.setparams((1, 2, RATE, 0, 'NONE', 'not compressed'))
        clip.writeframes(frames)


def tone(hz, t):
    return sin(2 * pi * hz * t)


write('sweep', 0.52, lambda t, n: (0.16 * n + 0.19 * tone(1250 - 1100 * t, t)) * exp(-4 * t))
write('charge', 0.57, lambda t, n: (0.41 * tone(89, t) + 0.11 * n) * exp(-23 * (t % 0.26)))
write('photo', 0.48, lambda t, n: (0.20 * tone(880 + 180 * int(t / 0.15), t) + 0.07 * n) * exp(-15 * (t % 0.15)))
write('theft', 0.34, lambda t, n: (0.18 * tone(380 - 760 * t, t) + 0.08 * n) * exp(-6 * t))
write('recovery', 0.36, lambda t, n: (0.18 * tone(520 + 1600 * t, t) + 0.08 * tone(1040, t)) * exp(-5 * t))
write('victory', 1.15, lambda t, n: (0.20 * tone([392, 494, 587, 784][min(3, int(t / 0.23))], t)
                                       + 0.10 * tone(392, t)) * exp(-3 * (t % 0.23)))
