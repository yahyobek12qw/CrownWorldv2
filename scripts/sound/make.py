"""
O'yin musiqasi va tovushlarini yasaydi: public/sound/music.mp3, public/sound/effects.mp3 va src/sound/sheet.ts.
  pip install numpy scipy && python3 scripts/sound/make.py      (ffmpeg kerak)
Har fayl bitta uzun lenta: bo'laklari orasida jimlik bor, qaysi bo'lak qayerdaligi sheet.ts da yozilgan.
"""
import os, subprocess, sys
import numpy as np
from instruments import *

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..')
BEAT = .36            # sakkizdan bir nota
BAR = BEAT * 6        # usul 6/8
NOTE = {'C': 0, 'D': 2, 'Eb': 3, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'Bb': 10, 'B': 11}
midi = lambda s: NOTE[s[:-1]] + 12 * (int(s[-1]) + 1)


def put(out, x, at):
    a = max(0, N(at)); b = min(len(out), a + len(x)); out[a:b] += x[:b - a]


def tune(text):
    """'D4:3 E4:1 | ...' yozuvini [(vaqt, uzunlik, nota)] ga aylantiradi, birligi sakkizdan bir"""
    out, at = [], 0.
    for w in text.replace('|', ' ').split():
        s, d = w.split(':'); d = float(d)
        if s != '-': out.append((at, d, midi(s)))
        at += d
    return out, at


def play_dutor(text, drone='A3'):
    """Kuy torda, bo'sh tor esa har usul boshida past jo'r bo'ladi. Uzun notalar qayta-qayta chertiladi"""
    notes, total = tune(text); out = np.zeros(N(total * BEAT + 1.6))
    late = lambda: rng.normal(0, .005)
    for at, d, m in notes:
        hits = [(0, 1.)] + ([(1.5, .4), (2, .55)] if d >= 3 else []) + ([(3, .62), (4, .4), (5, .45)] if d >= 6 else [])
        for k, v in hits:
            v *= rng.uniform(.88, 1.06) * (1.08 if (at + k) % 6 == 0 else .94)
            if k == 0 and d >= 3 and rng.random() < .5:  # nola: yuqoridagi notadan sirg'alib tushish
                put(out, dutor(m + (1 if (m % 12) in (4, 9) else 2), .3, v * .45), (at + k) * BEAT - .075)
            put(out, dutor(m, 1.7, min(1.1, v)), (at + k) * BEAT + late())
    for b in range(int(total // 6)):
        for k, v in ((0, .5), (3, .32), (5, .2)):
            put(out, dutor(midi('D3' if b % 2 == 0 and k == 0 else drone), 1.8, v * rng.uniform(.9, 1.1)), (b * 6 + k) * BEAT + late() + .006)
    return room(out, .3)


def play_ney(text):
    notes, total = tune(text)
    return room(ney([(a * BEAT, d * BEAT, m) for a, d, m in notes], total * BEAT + .5), .55) * .62


def play_drums():
    """Urush usuli: katta nog'ora, doira va past torlar. To'rt o'lchov, uzluksiz aylanadi"""
    beat = 24; out = np.zeros(N(beat * BEAT * 2)); half = BEAT / 2
    big = [(0, 1.), (9, .55), (12, .85), (24, 1.), (33, .5), (36, .85), (42, .55), (45, .7)]
    low = [(0, 1), (3, .7), (6, .85), (9, .6), (12, .95), (18, .8), (24, 1), (27, .7), (30, .85), (33, .6), (36, .95), (39, .5), (42, .8), (45, .8)]
    hand = [(k, 'tak' if k % 12 in (4, 10) else 'chiz', (.8 if k % 12 in (4, 10) else .34) * (1.15 if k % 6 == 0 else 1)) for k in range(48) if k % 12 not in (1, 7)]
    line = [(0, 'D3'), (4, 'D3'), (6, 'D3'), (10, 'Eb3'), (12, 'D3'), (16, 'D3'), (18, 'F3'), (22, 'Eb3'), (24, 'D3'), (28, 'D3'), (30, 'D3'), (34, 'Eb3'), (36, 'F3'), (40, 'Eb3'), (42, 'D3'), (46, 'C3')]
    for turn in (0, 1):
        o = turn * beat * BEAT
        for k, v in big: put(out, drum(v), o + k * half)
        for k, v in low: put(out, doira('dum', v * .8 * rng.uniform(.9, 1.1)), o + k * half + abs(rng.normal(0, .004)))
        for k, w, v in hand: put(out, doira(w, v * rng.uniform(.8, 1.1)), o + k * half + abs(rng.normal(0, .005)))
        for k, m in line: put(out, dutor(midi(m), .9, .85 * rng.uniform(.85, 1.05)), o + k * half + .004)
    wet = room(out, .24)[:len(out)]
    return wet[len(wet) // 2:]  # ikkinchi aylanish: birinchisining aks-sadosi ichida, shuning uchun ulanadi


# Kuy maqom tartibida: past pardadan boshlanadi, avjga ko'tariladi va yana boshlang'ich pardaga tushadi
DAROMAD = 'D4:3 D4:2 E4:1 | F4:3 E4:2 D4:1 | E4:2 F4:1 G4:2 F4:1 | E4:6 | F4:3 G4:2 A4:1 | G4:2 F4:1 E4:2 F4:1 | E4:2 D4:1 C4:2 E4:1 | D4:6'
MIYON = 'A4:3 A4:2 Bb4:1 | A4:2 G4:1 F4:2 G4:1 | A4:3 C5:2 Bb4:1 | A4:6 | G4:3 A4:2 Bb4:1 | A4:2 G4:1 F4:2 E4:1 | F4:2 G4:1 E4:2 F4:1 | D4:6'
AVJ = 'A4:2 C5:1 D5:3 | D5:2 E5:1 F5:2 E5:1 | D5:3 C5:2 D5:1 | A4:6 | C5:3 D5:2 C5:1 | Bb4:2 A4:1 G4:2 A4:1 | Bb4:2 A4:1 G4:2 F4:1 | A4:6'
FUROVARD = 'D5:3 C5:2 Bb4:1 | A4:2 Bb4:1 A4:2 G4:1 | F4:3 G4:2 A4:1 | G4:6 | A4:2 G4:1 F4:2 E4:1 | F4:2 E4:1 D4:2 C4:1 | D4:2 F4:1 Eb4:2 E4:1 | D4:6'
NEY1 = 'A4:9 G4:1.5 A4:1.5 | Bb4:4 A4:8 | G4:4 F4:2 G4:6 | E4:3 F4:3 D4:5 -:1'
NEY2 = 'D5:8 C5:2 D5:2 | E5:3 D5:8 -:1 | C5:5 Bb4:1 A4:6 | Bb4:3 G4:3 A4:5 -:1'


def effects():
    """Har tovush: (nomi, to'lqini, balandligi)"""
    long = lambda sec: np.zeros(N(sec))
    def mix(sec, *parts):
        out = long(sec)
        for at, x in parts: put(out, x, at)
        return out
    def knock(f, v=1.):
        n = N(.2); return fade(modes(n, [f, f * 2.3, f * 3.9], [1, .5, .25], [.09, .05, .03]) * v + band(noise(n), 900, 4200) * np.exp(-np.arange(n) / SR / .004) * .5 * v) * .4
    def rustle(sec, seed, v=1.):
        """Qog'oz shitirlashi: yuzlab mayda chirsillashlar"""
        r = np.random.default_rng(seed); n = N(sec); env = np.zeros(n)
        for _ in range(int(sec * 260)):
            a = int(r.beta(1.6, 2.2) * n); w = N(r.uniform(.002, .012)); q = np.exp(-np.arange(w) / w * 4) * r.random() ** 2.5
            env[a:a + w] += q[:n - a]
        return fade(band(noise(n), 1200, 5600) * env + band(noise(n), 500, 1800) * env * .5, .01, .06) * v * .5
    def water(sec, v=1.):
        n = N(sec); t = np.arange(n) / SR; sw = np.sin(np.pi * np.clip(t / sec, 0, 1)) ** 1.5
        return (band(noise(n), 250, 1500) * (.55 + .45 * np.sin(2 * np.pi * .9 * t - 1.2)) + .4 * band(noise(n), 1500, 5000) * np.clip(np.sin(2 * np.pi * .9 * t - 1.6), 0, 1)) * sw * v * .35
    D = lambda *names: [midi(q) for q in names]
    roll = lambda k, step, a, b: [(i * step, doira('chiz' if i % 3 else 'tak', a + (b - a) * i / k)) for i in range(k)]
    strum = lambda ms, step, v=1., sec=2.: [(i * step, chang(m, sec, v)) for i, m in enumerate(ms)]
    gong = lambda n: modes(n, [98, 147, 202, 263, 331, 428, 551, 688, 902], [1, .7, .8, .5, .5, .35, .3, .2, .12], [3.2, 2.8, 2.4, 2, 1.7, 1.3, 1, .8, .6], .8)
    n3 = N(3.2)
    E = [
        ('tap', fade(knock(1150, .7)[:N(.09)] + rustle(.09, 1, .5)[:N(.09)], .001, .03), .34),
        ('bad', room(mix(.4, (0, knock(300)), (.13, knock(235, .9))), .12), .5),
        ('march', room(mix(1., (0, doira('dum')), (.17, doira('tak', .6)), (.34, doira('dum', .9)), (.5, doira('tak', .8)), (.58, doira('tak', .5)), (.66, doira('dum', 1.))), .2), .6),
        ('war', room(mix(3., (0, drum(1.)), (0, horn([(0, .5, midi('D3'), .8), (.5, 1.7, midi('A3'), 1.)], 2.6)), (.5, drum(.9)), (1.04, drum(.7)), (1.3, drum(.8))), .34), .95),
        ('alarm', room(mix(1.9, *roll(13, .085, .3, 1.), (1.11, drum(.9)), (0, horn([(.05, .42, midi('A3'), .7), (.55, .7, midi('Bb3'), .9)], 1.7) * .8)), .26), .8),
        ('clash1', room(clash(3), .16), .5), ('clash2', room(clash(11), .16), .5), ('clash3', room(clash(23), .16), .5), ('clash4', room(clash(31), .16), .5),
        ('taken', room(mix(3., (0, drum(1.)), (.24, drum(.75)), (.36, drum(1.)), *[(.4 + t, x) for t, x in strum(D('D4', 'A4', 'D5', 'E5', 'F5', 'A5'), .085, 1.)], (.36, horn([(0, 1.1, midi('D4'), .55)], 1.6) * .7)), .3), .85),
        ('lost', room(mix(3., (0, drum(.8)), (0, horn([(0, .55, midi('A3'), .8), (.55, .5, midi('F3'), .75), (1.05, 1., midi('D3'), .8)], 2.4) * .8), (1.05, drum(.6))), .34), .8),
        ('built', room(mix(1.8, (0, knock(820)), (.2, knock(860, .8)), (.4, knock(790, 1.1)), (.62, chang(midi('A4'), 1.4, .7)), (.74, chang(midi('D5'), 1.4, .8))), .24), .6),
        ('letter', room(mix(.9, (0, rustle(.42, 5)), (.3, rustle(.24, 6, .7)), (.56, knock(210, .9))), .14), .36),
        ('offer', room(mix(1.8, (0, chang(midi('A4'), 1.6, .8)), (.2, chang(midi('E5'), 1.6, .75))), .3), .55),
        ('peace', room(mix(3., *strum(D('D4', 'F4', 'A4', 'D5', 'A5'), .13, .75, 2.4)), .36), .62),
        ('site', room(mix(2.4, *strum(D('D5', 'E5', 'A5', 'B5', 'D6', 'A6'), .07, .8, 1.8)), .36), .55),
        ('rank', room(mix(3.4, (0, horn([(0, .3, midi('D4'), .7), (.36, .3, midi('D4'), .7), (.72, 1.2, midi('A4'), .85)], 2.6) * .8), (0, drum(.8)), (.36, drum(.6)), (.72, drum(1.)), *[(.8 + t, x) for t, x in strum(D('D4', 'A4', 'D5', 'A5'), .09, .8)]), .32), .85),
        ('sail', room(water(2.2), .1), .5),
        ('beach', room(mix(1.9, (0, water(1.3, .9)), (.75, doira('dum')), (.93, doira('tak', .7)), (1.1, doira('dum', 1.))), .16), .6),
        ('fall', room(mix(3.4, (0, gong(n3) * np.minimum(1, np.arange(n3) / N(.012)) * .22), (0, drum(.7))), .3), .75),
        ('win', room(mix(7.4, *[(t, drum(v)) for t, v in ((0, 1.), (.36, .6), (.72, 1.), (1.08, .6), (1.44, .8), (1.62, .8), (1.8, 1.), (3.6, 1.))],
                         (0, horn([(0, .3, midi('D4'), .8), (.36, .3, midi('D4'), .8), (.72, .66, midi('A4'), .9), (1.44, .34, midi('G4'), .85), (1.8, .8, midi('A4'), .95), (2.62, .9, midi('C5'), .9), (3.6, 2.6, midi('D5'), 1.)], 6.8) * .85),
                         (0, horn([(.72, .66, midi('D4'), .7), (1.8, .8, midi('F4'), .7), (2.62, .9, midi('E4'), .7), (3.6, 2.6, midi('A4'), .8)], 6.8) * .6),
                         *[(3.6 + t, x) for t, x in strum(D('D4', 'A4', 'D5', 'E5', 'A5', 'D6'), .1, 1., 3.)], *[(3.6 + t, x) for t, x in roll(18, .12, .7, .2)]), .34), 1.),
        ('lose', room(mix(7., (0, drum(.8)), (2.2, drum(.6)), (4.4, drum(.5)), (.1, ney([(0, 1.3, midi('A4')), (1.3, .5, midi('G4')), (1.8, .5, midi('F4')), (2.3, 1.4, midi('E4')), (3.7, .5, midi('F4')), (4.2, 2., midi('D4'))], 6.6)),
                          (0, pad([(38, .8), (45, .8), (50, .6), (57, .3)], 6.8) * np.interp(np.arange(N(6.8)) / SR, [0, .8, 4.6, 6.8], [0, 1, .8, 0]))), .42), .85),
    ]
    return E


def loud(x):
    """Quloqqa eshitiladigan balandlik: K-filtrdan o'tgan, eng baland 0,3 soniya"""
    y = band(x, 90, None) + .6 * band(x, 1500, None); w = min(len(y), N(.3))
    return np.sqrt(np.convolve(y ** 2, np.ones(w) / w, 'valid').max())


def trim(x):
    """Oxiridagi eshitilmaydigan qismi kesiladi"""
    k = np.nonzero(np.abs(x) > np.abs(x).max() * .004)[0]
    return fade(x[:min(len(x), k[-1] + N(.05))], .0005, .05)


def tape(parts, gap=.12):
    """parts: [(nomi, to'lqin, aylanadimi)]. Aylanadigan bo'lakning oldi va orqasiga o'zining davomi qo'yiladi, shunda ulangan joyi bilinmaydi"""
    out, at, map_ = [np.zeros(N(gap))], gap, {}
    for name, x, loop in parts:
        if loop: x = np.concatenate([x[-N(.1):], x, x[:N(.1)]])
        map_[name] = (at + (.1 if loop else 0), len(x) / SR - (.2 if loop else 0)); out += [x, np.zeros(N(gap))]; at += len(x) / SR + gap
    return np.concatenate(out), map_


def save(x, name, rate, kbps):
    peak = np.abs(x).max(); assert peak < 1, (name, peak)
    raw = (x * 32767).astype('<i2').tobytes(); path = f'{ROOT}/public/sound/{name}.mp3'
    os.makedirs(os.path.dirname(path), exist_ok=True)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-ar', str(rate), '-b:a', f'{kbps}k', '-map_metadata', '-1', path], input=raw, check=True)
    print(name, f'{len(x) / SR:.1f} s, {os.path.getsize(path) / 1024:.0f} KB, eng baland nuqta {peak:.2f}')


if __name__ == '__main__':
    level = lambda x, v: x * v * .2 / loud(x)
    soft = lambda x: np.tanh(x / .8) * .8  # kamdan-kam cho'qqilar yumshoq siqiladi
    bed = pad([(38, .7), (45, .75), (50, .7), (57, .42), (62, .2), (64, .07)], BAR * 8)
    music = [('bed', level(bed, .34), True), ('drums', level(play_drums(), .95), True)]
    music += [(k, level(play_dutor(t), v), False) for k, t, v in (('daromad', DAROMAD, .8), ('miyon', MIYON, .84), ('avj', AVJ, .9), ('furovard', FUROVARD, .82))]
    music += [(k, level(play_ney(t), .62), False) for k, t in (('ney1', NEY1), ('ney2', NEY2))]
    a, songs = tape([(k, soft(x), q) for k, x, q in music])
    b, marks = tape([(k, soft(trim(level(x, v))), False) for k, x, v in effects()], .1)
    save(a, 'music', 32000, 56); save(b, 'effects', 32000, 64)
    row = lambda m: ',\n'.join(f"  {k}: [{p:.3f}, {d:.3f}]" for k, (p, d) in m.items())
    open(f'{ROOT}/src/sound/sheet.ts', 'w').write(f"""/** scripts/sound/make.py yozgan, qo'lda o'zgartirilmaydi. Har bo'lak: [lentada boshlanishi, uzunligi], soniyada */
export const BAR = {BAR:.2f};
export const MUSIC = {{
{row(songs)},
}} as const;
export const EFFECTS = {{
{row(marks)},
}} as const;
""")
    if len(sys.argv) > 1: np.savez(sys.argv[1], music=a, effects=b)
