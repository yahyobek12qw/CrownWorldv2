"""
Cholg'ular: hammasi hisob bilan yasaladi, hech qanday yozib olingan tovush ishlatilmagan.
Dutor va chang tor (Karplus-Strong), doira va nog'ora teri tebranishi, ney va karnay havo ustuni sifatida hisoblanadi.
"""
import numpy as np
from scipy.signal import butter, fftconvolve, lfilter, sosfilt

SR = 44100
rng = np.random.default_rng(7)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
N = lambda sec: int(round(sec * SR))
noise = lambda n: rng.standard_normal(n)


def band(x, lo=None, hi=None, order=2):
    """lo dan past, hi dan baland tovushlarni kesadi"""
    if lo: x = sosfilt(butter(order, lo, 'high', fs=SR, output='sos'), x)
    if hi: x = sosfilt(butter(order, min(hi, SR * .49), 'low', fs=SR, output='sos'), x)
    return x


def modes(n, freqs, amps, t60, phase=0.):
    """So'nuvchi sof tonlar yig'indisi: yog'och, metall va teri shunday jaranglaydi"""
    t = np.arange(n) / SR
    return sum(a * np.sin(2 * np.pi * f * t + phase * i) * np.exp(-6.91 * t / d) for i, (f, a, d) in enumerate(zip(freqs, amps, t60)))


def fade(x, a=.002, r=.01):
    x = x.copy(); i, o = max(1, N(a)), max(1, N(r))
    x[:i] *= np.linspace(0, 1, i); x[-o:] *= np.linspace(1, 0, o)
    return x


def string(f, sec, t60, soft, pick=.18, damp=.12):
    """Bitta tor. soft: chertish qanchalik yumshoq (Hz), pick: torning qayeridan chertilgani, damp: baland tovushlar qancha tez so'nadi"""
    n, period = N(sec), SR / f
    whole = int(period - 2); d = period - whole - 1
    # Kasrli kechikish: uchinchi darajali Lagranj, tovush balandligi aniq chiqadi
    lag = np.array([np.prod([(d - m) / (k - m) for m in range(4) if m != k]) for k in range(4)])
    loop = np.convolve([damp / 2, 1 - damp, damp / 2], lag) * 10 ** (-3 * period / SR / t60)
    a = np.zeros(whole + len(loop)); a[0] = 1; a[whole:] -= loop
    x = np.zeros(n); burst = band(noise(int(period) + 64), None, soft)[:int(period) + 1]
    x[:len(burst)] = burst / (np.abs(burst).max() + 1e-9)
    x -= np.concatenate([np.zeros(max(1, int(period * pick))), x])[:n]
    return lfilter([1.], a, x)


def body(x, tones=((185, .5), (330, .4), (560, .3), (940, .18))):
    """Tut yog'ochidan kosaxona: bir necha chastotani kuchaytiradi"""
    y = x * .55
    for f, g in tones:
        r = np.exp(-np.pi * f / 9 / SR)
        y = y + g * lfilter([1 - r, 0, -(1 - r)], [1, -2 * r * np.cos(2 * np.pi * f / SR), r * r], x) * 2.2
    return y


def dutor(m, sec=1.6, vel=1.):
    """Ikki torli dutor: ikkinchi tor biroz boshqacha sozlangan, shuning uchun tovush jonli"""
    f, soft = hz(m), 900 + 2300 * vel
    k = .75 + .5 * (62 / max(m, 40)) ** 2
    x = string(f, sec, 1.5 * k, soft) + .7 * string(f * 2 ** (rng.uniform(1.5, 3) / 1200), sec, 1.3 * k, soft, .21)
    tap = band(noise(N(.012)), 700, 3500) * np.linspace(1, 0, N(.012)) * .1
    x[:len(tap)] += tap
    return fade(body(x) * vel, .0015, .08) * .32


def chang(m, sec=2.4, vel=1.):
    """Chang (santur): po'lat torga yengil cho'p uriladi"""
    f = hz(m)
    x = sum(string(f * 2 ** (c / 1200), sec, 2.6, 2600 + 3000 * vel, .11, .05) for c in (-2.5, 0, 3))
    return fade(band(x, f * .7, 9000) * vel, .001, .2) * .2


def doira(kind, vel=1.):
    """dum: o'rtasiga, tak: chetiga, chiz: barmoq uchi. Chetidagi halqachalar jaranglaydi"""
    if kind == 'dum':
        n = N(.55); t = np.arange(n) / SR
        x = np.sin(2 * np.pi * (92 * t + 28 * .035 * (1 - np.exp(-t / .035)))) * np.exp(-6.91 * t / .42)
        x += modes(n, [147, 197, 215, 268, 330], [.5, .32, .24, .16, .1], [.2, .15, .14, .1, .08])
        x += band(noise(n), 200, 1400) * np.exp(-t / .008) * .5
        ring = .05
    elif kind == 'tak':
        n = N(.28); t = np.arange(n) / SR
        x = modes(n, [325, 517, 690, 747, 1010, 1390], [.6, .5, .42, .3, .25, .16], [.11, .1, .09, .07, .06, .05])
        x += band(noise(n), 1200, 5200) * np.exp(-t / .007) * .75
        ring = .11
    else:
        n = N(.16); t = np.arange(n) / SR
        x = modes(n, [430, 760, 1180], [.3, .24, .16], [.06, .05, .04]) + band(noise(n), 1800, 6000) * np.exp(-t / .005) * .4
        ring = .07
    late = np.zeros(n); d = N(.004); late[d:] = np.exp(-t[:-d] / .035)
    x += band(noise(n), 5200, 10500) * late * ring
    return fade(x * vel, .0008, .03) * .5


def drum(vel=1., f=74):
    """Katta nog'ora: past va uzoq. Telefon karnayida ham eshitilsin uchun yuqori tonlari ham bor"""
    n = N(1.1); t = np.arange(n) / SR
    x = np.sin(2 * np.pi * (f * t + 34 * .045 * (1 - np.exp(-t / .045)))) * np.exp(-6.91 * t / .9)
    x += modes(n, [f * k for k in (1.59, 2.14, 2.65, 3.16, 4.06)], [.6, .45, .3, .2, .14], [.5, .35, .26, .2, .14])
    x += band(noise(n), 120, 900) * np.exp(-t / .016) * .9
    return fade(np.tanh(x * 1.2 * vel) * .6, .001, .1)


def curve(points, n):
    """[(vaqt, qiymat)] nuqtalaridan silliq egri chiziq"""
    t, v = zip(*points)
    return np.interp(np.arange(n) / SR, t, v)


def ney(notes, sec):
    """notes: [(boshlanishi, davomiyligi, nota)]. Notalar uzilmasdan bir-biriga siljiydi, uzunlari titraydi"""
    n = N(sec); t = np.arange(n) / SR
    pitch, amp = np.full(n, float(notes[0][2])), np.zeros(n)
    for i, (at, d, m) in enumerate(notes):
        a, b = N(at), min(n, N(at + d)); pitch[a:] = m
        s = np.arange(b - a) / SR
        joined = i and abs(notes[i - 1][0] + notes[i - 1][1] - at) < .02
        up = np.minimum(1, s / .16) ** .8 if not joined else .62 + .38 * np.minimum(1, s / .12)
        amp[a:b] = up * (1 - .22 * s / max(d, .5))
        last = i == len(notes) - 1 or notes[i + 1][0] > at + d + .02
        if last: o = min(b - a, N(.32)); amp[b - o:b] *= np.linspace(1, 0, o) ** 1.4
    glide = lambda x, tau: lfilter([1 - np.exp(-1 / tau / SR)], [1, -np.exp(-1 / tau / SR)], x - x[0]) + x[0]
    pitch, amp = glide(glide(pitch, .016), .012), glide(amp, .012)
    since = np.zeros(n)
    for at, d, m in notes: a, b = N(at), min(n, N(at + d)); since[a:b] = np.arange(b - a) / SR
    slow = lambda f: band(noise(n), None, f) / (band(noise(n), None, f).std() + 1e-9)
    wave = np.clip((since - .35) / .6, 0, 1) * np.sin(2 * np.pi * 4.9 * t + .4 * slow(1.)) * .2
    ph = 2 * np.pi * np.cumsum(hz(pitch + wave + .025 * slow(5))) / SR
    amp = amp * (1 + .05 * slow(9)) * (1 + .3 * wave)
    tone = sum(g * amp ** (1 + .35 * k) * np.sin((k + 1) * ph + k) for k, g in enumerate((1, .42, .2, .075, .035, .014)))
    air = band(noise(n), 500, 3600) * (.015 + .016 * np.sin(ph) ** 2) * amp
    return fade(tone * .3 + air, .01, .05)


def horn(notes, sec, grit=1.6):
    """Karnay: past, keng va jez. notes: [(boshlanishi, davomiyligi, nota, kuchi)]"""
    n = N(sec); out = np.zeros(n)
    for at, d, m, v in notes:
        k = N(d + .25); s = np.arange(k) / SR
        env = np.minimum(1, s / .07) * np.where(s > d, np.exp(-(s - d) / .07), 1) * (.82 + .18 * np.minimum(1, s / d))
        for c, g in ((-5, .8), (0, 1), (4, .7)):
            f = hz(m + c / 100) * (1 - .035 * np.exp(-s / .035)) * (1 + .003 * np.sin(2 * np.pi * 5.2 * s + c) * np.minimum(1, s / .6))
            ph = 2 * np.pi * np.cumsum(f) / SR
            # Kuchli puflanganda yuqori tonlar ochiladi: mis cholg'uning asosiy belgisi
            x = sum(np.sin(h * ph) * h ** -.8 * env ** (1 + .34 * h) for h in range(1, 13) if hz(m) * h < 6500)
            a = N(at); b = min(n, a + k); out[a:b] += (x * g * v)[:b - a]
    return np.tanh(band(out, 90, 3400) * .2 * grit) / grit


def pad(ms, sec, wave=.11):
    """Uzluksiz past ohang (loop): boshi va oxiri ulanadigan qilib yasaladi"""
    n = N(sec); t = np.arange(n) / SR; out = np.zeros(n)
    whole = lambda f: round(f * sec) / sec
    for i, (m, g) in enumerate(ms):
        for c in (-4, 3):
            f = whole(hz(m + c / 100)); sway = whole(wave * (1 + .3 * i))
            swell = .72 + .28 * np.sin(2 * np.pi * sway * t + i * 1.9 + c)
            for h in range(1, 9): out += g * swell * h ** -1.5 * np.sin(2 * np.pi * f * h * t + i + h * c) * (1 + .25 * np.sin(2 * np.pi * whole(.23 * h ** .5) * t + h))
    return out * .05


def clash(seed):
    """Qilich qilichga tegdi: tartibsiz metall tonlar va qisqa shovqin"""
    r = np.random.default_rng(seed); n = N(.8); t = np.arange(n) / SR; out = np.zeros(n)
    for at, v in ((0, 1.), (r.uniform(.035, .075), .55)):
        base = r.uniform(1500, 2300); f = base * np.array([1, 1.47, 2.09, 2.56, 3.21, 3.9, 4.6]) * r.uniform(.97, 1.03, 7)
        x = modes(n, f[f < 12000], [.5, .8, .7, .6, .45, .3, .2], [.42, .34, .28, .22, .16, .12, .09], 1.3)
        x += band(noise(n), 2500, 9000) * np.exp(-t / .006) * 1.1 + modes(n, [420, 690], [.35, .2], [.05, .04])
        a = N(at); out[a:] += (x * v)[:n - a]
    return fade(out * .22, .0006, .1)


_room = None
def room(x, wet=.22, sec=1.7):
    """Gumbazli xona aks-sadosi"""
    global _room
    if _room is None:
        n = N(sec); t = np.arange(n) / SR
        _room = band(noise(n), 180, 5200) * np.exp(-6.91 * t / sec) * np.minimum(1, t / .012) + .7 * band(noise(n), 180, 1800) * np.exp(-6.91 * t / (sec * 1.25))
        for d, g in ((.013, 9), (.021, 7), (.034, 6), (.047, 4)): _room[N(d)] += g
        _room /= np.sqrt((_room ** 2).sum())
    y = np.concatenate([x, np.zeros(len(_room))])
    return y * (1 - wet * .4) + np.pad(fftconvolve(x, _room), (0, 1))[:len(y)] * wet
