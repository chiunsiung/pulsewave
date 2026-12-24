"""Generates 8 original lofi tracks (Rhodes-style chords, bass, swung drums, vinyl crackle).
Run: python3 tools/make_lofi.py   (needs numpy, scipy, ffmpeg)"""
import numpy as np, subprocess, os
from scipy.signal import lfilter
SR = 22050
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'audio')
QUAL = {'m7': [0, 3, 7, 10], 'maj7': [0, 4, 7, 11], '7': [0, 4, 7, 10]}
PROGS = {
 'A': [(2,'m7'),(7,'7'),(0,'maj7'),(9,'m7')], 'B': [(0,'maj7'),(9,'m7'),(2,'m7'),(7,'7')],
 'C': [(9,'m7'),(2,'m7'),(7,'7'),(0,'maj7')], 'D': [(5,'maj7'),(4,'m7'),(9,'m7'),(2,'m7')]}
TRACKS = [  # file, bpm, key (semitones above C), progression, seed
 ('lofi-01', 72, 2, 'A', 1), ('lofi-02', 78, 5, 'B', 2), ('lofi-03', 70, 9, 'C', 3), ('lofi-04', 82, 0, 'D', 4),
 ('lofi-05', 75, 7, 'A', 5), ('lofi-06', 68, 4, 'C', 6), ('lofi-07', 80, 10, 'B', 7), ('lofi-08', 74, 1, 'D', 8)]
BARS = 20
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def lp(x, fc): a = 1 - np.exp(-2 * np.pi * fc / SR); return lfilter([a], [1, a - 1], x)
def hp(x, fc): return x - lp(x, fc)
def put(buf, start, sig):
    i = int(start * SR)
    if i < len(buf): j = min(len(buf), i + len(sig)); buf[i:j] += sig[:j - i]
def tone(f, dur, decay, harm=(1, .35, .12), amp=1.0):
    t = np.arange(int(dur * SR)) / SR
    s = sum(a * np.sin(2 * np.pi * f * (k + 1) * t * (1 + .0007 * k)) for k, a in enumerate(harm))
    env = np.minimum(t / .006, 1) * np.exp(-decay * t)
    return amp * s * env * (1 + .08 * np.sin(2 * np.pi * 4.5 * t))     # soft tremolo
def kick():
    t = np.arange(int(.35 * SR)) / SR
    return np.sin(2 * np.pi * np.cumsum(45 + 90 * np.exp(-30 * t)) / SR) * np.exp(-12 * t)
def snare(r):
    t = np.arange(int(.25 * SR)) / SR
    return (hp(r.normal(size=len(t)), 1200) * .7 + np.sin(2 * np.pi * 190 * t) * .4) * np.exp(-16 * t)
def hat(r):
    t = np.arange(int(.06 * SR)) / SR
    return hp(r.normal(size=len(t)), 5000) * np.exp(-60 * t)

for name, bpm, key, prog, seed in TRACKS:
    r = np.random.default_rng(seed)
    beat = 60 / bpm; bar = beat * 4; eighth = beat / 2
    n = int((BARS * bar + 2) * SR); chords = np.zeros(n); bass = np.zeros(n); drums = np.zeros(n)
    K, S = kick(), snare(r)
    for b in range(BARS):
        off, q = PROGS[prog][b % 4]; root = 60 + key + off
        notes = [root + i for i in QUAL[q]]; notes = [m - 12 if m > 71 else m for m in notes]
        t0 = b * bar
        for hit, (pos, vel) in enumerate([(0, 1.0), (2.5 * beat, .7)]):     # syncopated comping
            for k, m in enumerate(notes):
                put(chords, t0 + pos + k * .018, tone(hz(m), 2.2 if hit == 0 else 1.2, 2.4, amp=.16 * vel))
        for pos in (0, 2 * beat, 3.5 * beat):
            put(bass, t0 + pos, tone(hz(root - 24), beat * 1.6, 3.2, harm=(1, .15), amp=.5))
        if b >= 2:                                                           # drums come in after 2 bars
            for e in range(8):
                swing = eighth * .14 if e % 2 else 0; tt = t0 + e * eighth + swing
                if e in (0, 5): put(drums, tt, K * .9)
                if e in (2, 6): put(drums, tt, S * .55)
                put(drums, tt, hat(r) * (.16 + .1 * r.random()))
    mix = lp(chords + bass * .9, 2800) + lp(drums, 5500) * .9
    crackle = (r.random(n) > .9993) * r.normal(size=n) * .35 + r.normal(size=n) * .004
    mix = lp(mix, 4200) + lp(crackle, 6000)
    mix[:int(.15 * SR)] *= np.linspace(0, 1, int(.15 * SR))
    mix[-int(3 * SR):] *= np.linspace(1, 0, int(3 * SR))
    mix = (mix / np.max(np.abs(mix)) * .85 * 32767).astype('<i2')
    raw = os.path.join(OUT, name + '.raw'); mix.tofile(raw)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', raw,
                    '-b:a', '80k', os.path.join(OUT, name + '.mp3')], check=True)
    os.remove(raw); print(name, round(len(mix) / SR), 's')
