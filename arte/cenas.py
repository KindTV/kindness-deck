# Desenha os 18 cenarios do deck, um por tipo. Arte original, feita por codigo: nada vem do jogo.
import numpy as np, sys, os
from PIL import Image, ImageDraw
W, H, HZ = 480, 400, 150   # HZ: linha do horizonte
B = np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]]) / 16
hx = lambda s: tuple(int(s[i:i+2], 16) for i in (1, 3, 5))
def mix(a, b, t): return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))

class Cena:
    def __init__(s, semente, ceu, chao):
        s.r = np.random.default_rng(semente); s.a = np.zeros((H, W, 3), np.uint8)
        s.faixas(0, HZ + 30, [hx(c) for c in ceu]); s.chao = [hx(c) for c in chao]; s.faixas(HZ, H, s.chao)
    def faixas(s, y0, y1, cs):  # degrade em poucas cores, com pontilhado
        for y in range(y0, min(y1, H)):
            t = (y - y0) / max(1, y1 - y0 - 1) * (len(cs) - 1); i = min(int(t), len(cs) - 2) if len(cs) > 1 else 0; f = t - i
            for k in range(4):
                s.a[y, k::4] = cs[min(i + 1, len(cs) - 1)] if f > B[y % 4, k] * .6 + .2 else cs[i]
    def perfil(s, base, amp, esc, passo=1):
        x = np.arange(W); y = np.zeros(W)
        for o in range(4):
            n = max(4, int(esc * 2 ** o)); p = s.r.random(n); p = np.append(p, p[0]); y += np.interp(x / W * n, np.arange(n + 1), p) * amp / 1.9 ** o
        return (base - (y - y.mean()) // passo * passo).astype(int)
    def serra(s, base, amp, esc, cor, topo=None, neve=0, passo=1, ate=None):
        p = s.perfil(base, amp, esc, passo); c, t = hx(cor), hx(topo or cor)
        for x in range(W):
            y0 = max(0, p[x]); s.a[y0:ate or HZ + 40, x] = c
            s.a[y0:y0 + 2, x] = t
            if neve and y0 < base - neve: s.a[y0:y0 + int((base - neve - y0) * .8) + int(s.r.integers(0, 4)), x] = t
        return p
    def solo(s, y0=HZ, onda=3):
        p = s.perfil(y0, onda, 5); cs = s.chao
        for x in range(W):
            for y in range(p[x], H):
                t = min(.999, (y - y0 + 6) / (H - y0)) * (len(cs) - 1); i = max(0, min(int(t), len(cs) - 2)); f = t - i
                s.a[y, x] = cs[i + 1] if f > B[y % 4, x % 4] * .5 + .25 else cs[i]
            s.a[p[x], x] = mix(cs[0], (255, 255, 255), .25)
        return p
    def px(s, x, y, c, w=1, h=1):
        x, y, w, h = int(x), int(y), max(1, int(w)), max(1, int(h)); s.a[max(0, y):max(0, y + h), max(0, x):max(0, x + w)] = c if isinstance(c, tuple) else hx(c)
    def disco(s, cx, cy, r, c, r2=None):
        yy, xx = np.mgrid[0:H, 0:W]; m = (xx - cx) ** 2 + ((yy - cy) * (r / (r2 or r))) ** 2 <= r * r; s.a[m] = hx(c) if isinstance(c, str) else c
    def poli(s, pts, c):
        im = Image.fromarray(s.a); ImageDraw.Draw(im).polygon([tuple(map(int, p)) for p in pts], fill=hx(c) if isinstance(c, str) else c); s.a = np.array(im)
    def linha(s, pts, c, w=1):
        im = Image.fromarray(s.a); ImageDraw.Draw(im).line([tuple(map(int, p)) for p in pts], fill=hx(c), width=w); s.a = np.array(im)
    def espalha(s, n, x0=6, x1=W - 6, dist=0):
        v = []
        while len(v) < n and dist >= 0:
            for _ in range(60):
                x = int(s.r.integers(x0, x1))
                if all(abs(x - o) >= dist for o in v): v.append(x); break
            else: dist -= 4
        return v
    # ---- pecas ----
    def nuvem(s, x, y, t, c, c2):
        for dx, dy, r in ((-t, 0, t * .6), (0, -t * .35, t * .85), (t, 0, t * .65), (t * 1.8, t * .2, t * .4)): s.disco(x + dx, y + dy, r, c, r * .7)
        s.px(x - t * 1.5, y + t * .25, c2, t * 3.6, 2)
    def estrelas(s, n, c, ate=HZ - 40):
        for _ in range(n): s.px(s.r.integers(0, W), s.r.integers(0, ate), c, 1, 1)
        for _ in range(n // 9):
            x, y = s.r.integers(4, W - 4), s.r.integers(4, ate); s.px(x - 1, y, c, 3, 1); s.px(x, y - 1, c, 1, 3)
    def copa(s, x, y, t, c, luz, tronco):  # arvore redonda
        s.px(x - 2, y - t * .5, tronco, 4, t * .5 + 1)
        for dx, dy, r in ((0, -t, t * .62), (-t * .45, -t * .7, t * .45), (t * .45, -t * .7, t * .45)): s.disco(x + dx, y + dy, r, c)
        for dx, dy, r in ((-t * .15, -t * 1.2, t * .32), (-t * .5, -t * .85, t * .2)): s.disco(x + dx, y + dy, r, luz)
    def pinho(s, x, y, t, c, luz, neve=None):
        s.px(x - 1, y - 3, '#4a3a35', 3, 4)
        for i, k in enumerate((1, .78, .54)):
            b = y - 3 - i * t * .28; l = t * .42 * k; s.poli([(x - l, b), (x + l, b), (x, b - t * .46)], c); s.poli([(x - l, b), (x - l * .2, b), (x, b - t * .46)], luz)
            if neve: s.poli([(x - l * .5, b - t * .23), (x + l * .5, b - t * .23), (x, b - t * .46)], neve)
    def tufo(s, x, y, c, luz):
        for dx, h in ((-3, 4), (-1, 7), (1, 6), (3, 4)): s.px(x + dx, y - h, c, 1, h)
        s.px(x - 1, y - 7, luz); s.px(x + 1, y - 6, luz)
    def tufos(s, n, c, luz, y0=HZ + 10):
        for y in sorted(s.r.integers(y0, H, n)): s.tufo(s.r.integers(4, W - 4), y, c, luz)
    def pedra(s, x, y, t, c, luz, som):
        s.poli([(x - t, y), (x - t * .8, y - t * .7), (x - t * .1, y - t), (x + t * .7, y - t * .65), (x + t, y)], c); s.poli([(x - t * .8, y - t * .7), (x - t * .1, y - t), (x, y - t * .45), (x - t * .5, y - t * .3)], luz); s.px(x - t, y, som, t * 2, 2)
    def cristal(s, x, y, t, c, luz):
        s.poli([(x - t * .3, y), (x - t * .38, y - t * .7), (x, y - t), (x + t * .38, y - t * .7), (x + t * .3, y)], c); s.poli([(x - t * .3, y), (x - t * .38, y - t * .7), (x, y - t), (x - t * .05, y)], luz)
    def seca(s, x, y, t, c):
        s.linha([(x, y), (x, y - t * .6), (x - t * .15, y - t)], c, 3)
        for a, b, d in ((.35, -.4, .7), (.5, .42, .85), (.65, -.3, 1.0)): s.linha([(x, y - t * a), (x + t * b * .6, y - t * (a + .1)), (x + t * b, y - t * d)], c, 1)
    def ondas(s, n, c, y0, y1):
        for _ in range(n):
            y = s.r.integers(y0, y1); w = int(3 + (y - y0) / 14 * s.r.random() * 2 + s.r.integers(0, 6)); s.px(s.r.integers(0, W), y, c, w, 1)
    def flor(s, n, cs, y0=HZ + 12):
        for _ in range(n):
            x, y = s.r.integers(3, W - 3), s.r.integers(y0, H - 2); c = cs[s.r.integers(0, len(cs))]; s.px(x - 1, y, c, 3, 1); s.px(x, y - 1, c, 1, 3); s.px(x, y, '#fff3b0')
    def cogu(s, x, y, t, c, luz, pe='#f3e6d8'):
        s.px(x - t * .18, y - t * .6, pe, max(2, t * .36), t * .6); s.disco(x, y - t * .6, t * .55, c, t * .42); s.px(x - t * .6, y - t * .55, pe, t * 1.2 + 1, 2)
        s.px(x - t * .25, y - t * .85, luz, 2, 2); s.px(x + t * .1, y - t * .95, luz, 2, 2)
    def coluna(s, x, y, h, c, luz, quebrada=False):
        s.px(x - 7, y - 4, c, 15, 5); s.px(x - 5, y - h, c, 11, h); s.px(x - 4, y - h, luz, 2, h - 4); s.px(x, y - h, luz, 1, h - 4)
        if not quebrada: s.px(x - 8, y - h - 4, c, 17, 5); s.px(x - 8, y - h - 4, luz, 17, 1)
        else: s.poli([(x - 5, y - h), (x + 5, y - h), (x + 1, y - h - 6)], c)

def NORMAL():
    c = Cena(1, ['#4f9be8', '#7dbcf2', '#b9e0f7'], ['#79c463', '#5fae55', '#4a964c', '#3b7f46'])
    for x, y, t in ((70, 40, 16), (210, 62, 12), (350, 34, 18), (440, 74, 10)): c.nuvem(x, y, t, '#ffffff', '#d6ecf8')
    c.serra(HZ - 16, 38, 5, '#79b6cf', '#9acbdd'); c.serra(HZ - 4, 22, 7, '#5da46c', '#79bb7c'); c.solo()
    for y in range(HZ + 4, H): w = 10 + (y - HZ) * .34; m = W / 2 + np.sin(y / 46) * 34; c.px(m - w, y, '#e3c98e' if y % 4 else '#d8ba79', w * 2, 1)
    for x in range(6, W, 24):
        if abs(x - W / 2) > 40: c.px(x, HZ - 8, '#c99e62', 3, 13); c.px(x - 10, HZ - 5, '#dcb878', 24, 2); c.px(x - 10, HZ, '#dcb878', 24, 2)
    for x in (46, 118, 176, 312, 372, 452): c.copa(x, HZ + 6, 26 + x % 9, '#3b8a4d', '#62b25f', '#7a5537')
    c.tufos(70, '#3a8248', '#8fd47a'); c.flor(26, ['#ffffff', '#ffd95c', '#ff8f9f']); return c
def GRASS():
    c = Cena(2, ['#3d8fb0', '#6fc0b6', '#c2e8b4'], ['#55b04e', '#3f9747', '#2f7d41', '#246739'])
    c.disco(330, 54, 20, '#fff6c4'); c.serra(HZ - 22, 34, 6, '#5aa88f', '#74bfa0')
    for x in c.espalha(26, dist=15): c.copa(x, HZ - 4, 24, '#2f7f55', '#3f9660', '#3c5a3f')
    c.solo()
    for x in c.espalha(13, dist=32): c.copa(x, HZ + 10, 34 + x % 11, '#2c7a3e', '#57ad4b', '#6a4a30')
    c.tufos(170, '#1f6a38', '#86d765'); c.flor(34, ['#ffe066', '#ff8fab', '#ffffff']); return c
def BUG():
    c = Cena(3, ['#7fae3c', '#b7cf5a', '#f1ec9d'], ['#8fae3d', '#739535', '#587b30', '#42652c'])
    for x in range(40, W, 95): c.poli([(x, 0), (x + 26, 0), (x + 70, HZ), (x + 20, HZ)], '#d8dd7e')
    for x in c.espalha(20, dist=18): w = int(5 + x % 7); c.px(x, 0, '#6d8a3a', w, HZ + 4)
    c.solo()
    for x in c.espalha(9, dist=44): w = 12 + x % 7; c.px(x, 0, '#55462c', w, HZ + 12); c.px(x + 2, 0, '#75613a', 3, HZ + 10); c.poli([(x - 8, HZ + 13), (x, HZ), (x + w, HZ), (x + w + 8, HZ + 13)], '#55462c')
    for x in range(0, W, 13): c.disco(x, 2 + x * 7 % 9, 13, '#4f7a2f'); c.disco(x + 5, 0, 8, '#6f9a38')
    for x in c.espalha(8, dist=46): c.cogu(x, HZ + 20 + x % 12, 15, '#d8603f', '#ffe7bd')
    c.tufos(120, '#3f6129', '#c5dc62')
    for _ in range(34): c.px(c.r.integers(0, W), c.r.integers(40, HZ + 80), '#fffbc2', 2, 2)
    return c
def FIRE():
    c = Cena(4, ['#3a1535', '#7d2338', '#d9502f', '#ffab4a'], ['#5c2b33', '#47222e', '#351a28', '#281522'])
    c.serra(HZ - 14, 30, 7, '#7a2b3a', '#98383f')
    for cx, t in ((300, 108), (110, 76)):
        b = HZ + 6; c.poli([(cx - t * 1.25, b), (cx - t * .22, b - t), (cx + t * .22, b - t), (cx + t * 1.25, b)], '#46202f'); c.poli([(cx - t * 1.25, b), (cx - t * .22, b - t), (cx - t * .05, b - t), (cx - t * .5, b)], '#6a2c38')
        c.poli([(cx - t * .22, b - t), (cx + t * .22, b - t), (cx + t * .12, b - t * .88), (cx - t * .1, b - t * .9)], '#ffb53d')
        c.linha([(cx, b - t * .9), (cx + t * .08, b - t * .6), (cx - t * .05, b - t * .35), (cx + t * .1, b)], '#ff7a2c', 5); c.linha([(cx, b - t * .9), (cx + t * .08, b - t * .6), (cx - t * .05, b - t * .35), (cx + t * .1, b)], '#ffd35a', 2)
        for i in range(4): c.disco(cx + 8 + i * 15, b - t - 10 - i * 9, 9 + i * 4, mix(hx('#6b2a3a'), hx('#42203a'), i / 4), 6 + i * 2)
    c.solo()
    for k in range(4):
        y = HZ + 34 + k * 58; pts = [(x, y + np.sin(x / 31 + k * 2) * 9 + c.r.integers(-2, 3)) for x in range(-10, W + 20, 14)]; c.linha(pts, '#c93a24', 8 + k); c.linha(pts, '#ff8a2e', 5); c.linha(pts, '#ffdc6b', 2)
    for x in c.espalha(11, dist=34): c.pedra(x, HZ + 14 + x % 15, 9 + x % 8, '#3a1d2b', '#75383f', '#21111d')
    for _ in range(70): c.px(c.r.integers(0, W), c.r.integers(10, H), '#ffc65a' if c.r.random() > .5 else '#ff7b35', 2, 2)
    return c
def WATER():
    c = Cena(5, ['#3b86e0', '#69b2f2', '#bfe6fb'], ['#2f86d6', '#2670c2', '#1f5aa8', '#1a488d'])
    c.disco(384, 46, 17, '#fffbe0')
    for x, y, t in ((80, 50, 18), (240, 32, 13), (300, 84, 11), (430, 92, 14)): c.nuvem(x, y, t, '#ffffff', '#d2ebfa')
    c.faixas(HZ - 12, H, c.chao)
    for cx, t in ((130, 52), (330, 38), (440, 24)):
        c.disco(cx, HZ - 6, t, '#4f9d6a', t * .45); c.disco(cx - t * .25, HZ - 10, t * .6, '#74bd76', t * .33); c.px(cx - t * 1.08, HZ - 6, '#f0dca0', t * 2.16, 5); c.px(0, HZ - 1, '#3a95e2', W, 30)
    for x, t in ((112, 27), (146, 22), (322, 21)):
        c.linha([(x, HZ - 20), (x + 3, HZ - 20 - t * .6), (x + 8, HZ - 20 - t)], '#8a6238', 2)
        for dx, dy in ((-12, 3), (-8, -5), (4, -8), (13, -2), (11, 6)): c.linha([(x + 8, HZ - 20 - t), (x + 8 + dx * .6, HZ - 23 - t + dy * .4), (x + 8 + dx, HZ - 20 - t + dy)], '#3f9a58', 2)
    c.faixas(HZ - 1, H, c.chao); c.ondas(330, '#7cc4f5', HZ + 2, H); c.ondas(110, '#e6f7ff', HZ + 2, H)
    for x in c.espalha(6, dist=60): c.pedra(x, HZ + 44 + x * 3 % 130, 12, '#58709a', '#8aa4c8', '#dff4ff')
    return c
def ICE():
    c = Cena(6, ['#4b7fc4', '#8dbfe6', '#dff3fb'], ['#eef9ff', '#d4ecf8', '#b4d9ee', '#94c1e0'])
    c.serra(HZ - 46, 190, 5, '#7ea3cf', '#f6fcff', neve=-14); c.serra(HZ - 24, 60, 7, '#9cc3e0', '#ffffff', neve=6); c.solo()
    for x in c.espalha(19, dist=20): c.pinho(x, HZ + 8 + x % 8, 32 + x % 13, '#3f7a85', '#5b9a9f', '#f4fcff')
    for x in c.espalha(7, dist=56): c.cristal(x, HZ + 34 + x % 40, 22 + x % 10, '#6fc4e8', '#d5f5ff')
    for _ in range(18): x, y = c.r.integers(0, W), c.r.integers(HZ + 40, H); c.disco(x, y, 18, '#c3e2f2', 3)
    for _ in range(210): c.px(c.r.integers(0, W), c.r.integers(0, H), '#ffffff', *((2, 2) if c.r.random() > .7 else (1, 1)))
    return c
def ELECTRIC():
    c = Cena(7, ['#26244f', '#4a4380', '#9a79a0', '#ffcf6b'], ['#8d9a45', '#6f8040', '#55673b', '#405235'])
    for x, y, t in ((60, 30, 30), (180, 20, 34), (320, 34, 32), (440, 22, 30)): c.nuvem(x, y, t, '#3a3566', '#2a2750')
    for x0 in (136, 366): pts = [(x0, 46), (x0 - 9, 74), (x0 + 4, 76), (x0 - 12, 108), (x0 + 1, 110), (x0 - 10, HZ - 6)]; c.linha(pts, '#ffd84a', 4); c.linha(pts, '#fffbe0', 2)
    c.serra(HZ - 6, 18, 6, '#5b5a66', '#73707a'); c.solo(); ant = None
    for x, h in ((34, 66), (150, 84), (270, 74), (398, 88)):
        b = HZ + 12; cor = '#3b3d55'
        c.linha([(x - 12, b), (x - 3, b - h), (x + 3, b - h), (x + 12, b)], cor, 2)
        for k in range(5): y = b - h * k / 5; w = 12 - 9 * k / 5; c.linha([(x - w, y), (x + w - 1.6, y - h / 5)], cor); c.linha([(x + w, y), (x - w + 1.6, y - h / 5)], cor)
        for f in (.72, .9): c.px(x - 15, b - h * f, cor, 31, 2); c.px(x - 15, b - h * f + 2, '#ffe27a', 2, 4); c.px(x + 14, b - h * f + 2, '#ffe27a', 2, 4)
        if ant: c.linha([(ant[0] + 14, ant[1]), ((ant[0] + x) / 2, max(ant[1], b - h * .72) + 12), (x - 14, b - h * .72)], '#2c2d45')
        ant = (x, b - h * .72)
    c.tufos(110, '#47592f', '#d8d76a'); return c
def GROUND():
    c = Cena(8, ['#e88f4e', '#f5b766', '#fbe0a0'], ['#e6bd74', '#d6a45d', '#c08c4d', '#a57541'])
    c.disco(120, 56, 20, '#fff4cc')
    for cx, w, h in ((70, 62, 46), (230, 84, 62), (385, 70, 54), (460, 50, 38)):
        b = HZ + 2
        for k, (f, cor) in enumerate(((1, '#a8583c'), (.78, '#c06f46'), (.55, '#b06242'), (.3, '#cf8351'))): c.poli([(cx - w * .5 - (1 - f) * -4, b - h * (1 - f)), (cx + w * .5, b - h * (1 - f)), (cx + w * .42, b - h), (cx - w * .42, b - h)], cor)
        c.px(cx - w * .42, b - h, '#e7a268', w * .84, 2)
    c.solo(onda=7)
    for y0 in range(HZ + 26, H, 34): pts = [(x, y0 + np.sin(x / 40 + y0) * 7) for x in range(0, W + 9, 8)]; c.linha(pts, '#b98749', 2); c.linha([(x, y - 2) for x, y in pts], '#f2d08c', 1)
    for x, t in ((40, 30), (164, 36), (300, 32), (430, 38)):
        y = HZ + 16; c.px(x - 3, y - t, '#4d8a4c', 7, t); c.px(x - 2, y - t, '#79b464', 2, t); c.px(x - 12, y - t * .65, '#4d8a4c', 10, 4); c.px(x - 12, y - t * .9, '#4d8a4c', 4, t * .3); c.px(x + 3, y - t * .5, '#4d8a4c', 10, 4); c.px(x + 9, y - t * .8, '#4d8a4c', 4, t * .34)
    for x in c.espalha(8, dist=40): c.pedra(x, HZ + 40 + x * 5 % 190, 10, '#a8683f', '#d99a61', '#8b5836')
    return c
def ROCK():
    c = Cena(9, ['#6f8fb5', '#a5b6c4', '#e6dcc2'], ['#a89672', '#8f7f63', '#756853', '#5d5345'])
    c.serra(HZ - 44, 210, 5, '#8d8a93', '#b6b0ae', passo=5); c.serra(HZ - 18, 90, 7, '#7d715f', '#a3957a', passo=4); c.solo(onda=5)
    for x in c.espalha(18, dist=24): t = 9 + x % 15; c.pedra(x, HZ + 12 + x % 14, t, '#7b6d59', '#b3a283', '#564c3f')
    for y in sorted(c.r.integers(HZ + 50, H, 24)): c.pedra(c.r.integers(0, W), y, 5 + (y - HZ) // 18, '#6b5e4e', '#a39276', '#4c4338')
    c.tufos(26, '#5f7044', '#9fb06a'); return c
def STEEL():
    c = Cena(10, ['#4c5f7f', '#8796ab', '#d6cdbf'], ['#7d8797', '#69748a', '#566079', '#454d66'])
    for x, w, h in ((10, 58, 58), (80, 40, 86), (132, 70, 46), (226, 46, 98), (284, 62, 64), (360, 38, 88), (408, 70, 54)): c.px(x, HZ - h, '#66738c', w, h + 6); c.px(x, HZ - h, '#8a97ad', w, 2); [c.px(x + 6 + i * 11, HZ - h + 10 + j * 14, '#ffe08a' if (i * 3 + j * 5 + x) % 4 == 0 else '#4f5b74', 5, 6) for i in range(max(1, (w - 6) // 11)) for j in range(max(1, (h - 12) // 14))]
    for x, h in ((110, 112), (262, 124), (392, 108)): c.px(x, HZ - h, '#56627b', 11, h); c.px(x, HZ - h + 5, '#c8525a', 11, 5); [c.disco(x + 8 + i * 13, HZ - h - 9 - i * 8, 8 + i * 4, mix(hx('#b9bfca'), hx('#8c99ae'), i / 3), 6 + i * 2) for i in range(3)]
    c.solo(onda=0)
    for y in range(HZ + 12, H, 30): c.px(0, y, '#4c566e', W, 1); [c.px(x, y, '#4c566e', 1, 30) for x in range((y * 7) % 44, W, 44)]; [c.px(x + 3, y + 3, '#a5afc1', 2, 2) for x in range((y * 7) % 44, W, 44)]
    for y, cor in ((HZ + 4, '#b5653f'), (HZ + 70, '#3f7f8f')): c.px(0, y, cor, W, 8); c.px(0, y + 1, '#e8d9c8', W, 1); [c.px(x, y - 2, '#3b445c', 6, 12) for x in range(24, W, 66)]
    return c
def GHOST():
    c = Cena(11, ['#1d1440', '#3a2668', '#6b4592', '#a877b5'], ['#4a3a72', '#3b2e60', '#2d234e', '#21193d'])
    c.estrelas(90, '#d9c8ff'); c.disco(346, 48, 24, '#f6ecd2'); c.disco(338, 42, 5, '#dccfb4'); c.disco(354, 56, 4, '#dccfb4'); c.serra(HZ - 4, 34, 5, '#33235c', '#48327a')
    x = 118; c.px(x - 17, HZ - 92, '#2a1d4c', 34, 96); c.poli([(x - 22, HZ - 92), (x + 22, HZ - 92), (x, HZ - 126)], '#211640'); [c.px(x - 9 + dx, HZ - 78 + dy, '#ffcf6b', 5, 9) for dx in (0, 13) for dy in (0, 26, 52)]
    c.solo()
    for x in (30, 196, 276, 410, 462): c.seca(x, HZ + 12, 62 + x % 16, '#1f1538')
    for x in c.espalha(10, dist=38): y = HZ + 18 + x % 24; c.px(x - 7, y - 15, '#7f74a3', 15, 16); c.disco(x, y - 15, 7, '#7f74a3'); c.px(x - 5, y - 18, '#a79ccb', 2, 16); c.px(x - 3, y - 11, '#5a4f80', 7, 2); c.px(x - 1, y - 14, '#5a4f80', 2, 9); c.px(x - 9, y, '#241b44', 19, 2)
    for _ in range(9): x, y = c.r.integers(10, W - 10), c.r.integers(70, HZ + 120); c.disco(x, y, 5, '#8d6bf0', 7); c.disco(x, y + 1, 3, '#d6c6ff', 4)
    for k in range(9): c.disco(c.r.integers(0, W), HZ + 60 + k * 21, 52, mix(c.chao[2], hx('#7d68ab'), .28), 4)
    return c
def DARK():
    c = Cena(12, ['#10122a', '#222447', '#4b3a60', '#8c4b60'], ['#34304c', '#292640', '#1f1d34', '#171628'])
    c.estrelas(110, '#c8cdf2'); c.disco(112, 50, 22, '#f3e3c2'); c.disco(122, 44, 20, '#1b1d3c'); c.serra(HZ - 8, 56, 11, '#262442', '#3d385e', passo=3)
    for x, w, h in ((170, 20, 66), (196, 34, 44), (236, 18, 78), (330, 26, 52), (362, 42, 36), (412, 18, 70)): c.px(x, HZ - h, '#191831', w, h + 8); [c.px(x + 2 + i * 7, HZ - h - 4, '#191831', 4, 5) for i in range(w // 7)]; c.px(x + w // 2 - 2, HZ - h + 12, '#e2913f', 4, 7)
    c.solo()
    for x in c.espalha(15, dist=26): t = 15 + x % 19; c.poli([(x - t * .4, HZ + 13), (x + t * .15, HZ + 13 - t), (x + t * .45, HZ + 13)], '#191730'); c.linha([(x - t * .4, HZ + 13), (x + t * .15, HZ + 13 - t)], '#5d5580')
    for _ in range(12): x, y = c.r.integers(6, W - 10), c.r.integers(HZ + 26, H - 20); c.px(x, y, '#ffb84f', 2, 2); c.px(x + 5, y, '#ffb84f', 2, 2)
    c.tufos(70, '#15142a', '#4f496f'); return c
def POISON():
    c = Cena(13, ['#3b2158', '#6c3b84', '#a862a0', '#dfa3ad'], ['#5f6e46', '#4d5c42', '#3c4a3d', '#2e3937'])
    c.serra(HZ - 8, 30, 6, '#57336f', '#704789'); c.solo()
    for k in range(7): x, y = [60, 250, 420, 140, 350, 40, 240][k], HZ + 30 + k * 33; r = 60 + k * 7; c.disco(x, y, r + 4, '#37304a', 15 + k * 2); c.disco(x, y, r, '#8d3fa8', 12 + k * 2); c.disco(x - 9, y - 3, r * .6, '#b360c9', 5 + k); [c.disco(x + dx, y + dy, rr, '#e5a5ee') or c.disco(x + dx, y + dy, rr - 1, '#c67bd8') for dx, dy, rr in ((-26, 1, 4), (12, 4, 5), (34, -2, 3))]
    for x in (26, 110, 188, 306, 384, 462): c.seca(x, HZ + 10, 46 + x % 18, '#3a2a45')
    for x in c.espalha(10, dist=36): c.cogu(x, HZ + 15 + x % 8, 14 + x % 6, '#8d4bb8', '#d8f06c', '#cfc2c8')
    c.tufos(70, '#3a4a33', '#a4bb58')
    for _ in range(40): x, y = c.r.integers(0, W), c.r.integers(40, H); c.px(x, y, '#dd9be8', 2, 2)
    return c
def PSYCHIC():
    c = Cena(14, ['#3b2a78', '#8a4aa2', '#e67aa9', '#ffc3b8'], ['#b06aac', '#8f559c', '#70448a', '#543575'])
    c.estrelas(60, '#ffe5f5'); c.disco(240, 64, 34, '#ffd9e6'); c.disco(240, 64, 30, '#ffeef3'); c.serra(HZ - 10, 44, 4, '#9a5aa5', '#c07cba'); c.solo()
    for x, y, t in ((60, 96, 26), (140, 62, 20), (344, 70, 24), (424, 102, 28), (300, 118, 16)): c.poli([(x, y - t), (x + t * .5, y), (x, y + t), (x - t * .5, y)], '#7b52c9'); c.poli([(x, y - t), (x, y + t), (x - t * .5, y)], '#c8a3ff'); c.px(x - 1, y - t * .5, '#ffffff', 2, 5)
    for x in (30, 116, 206, 292, 380, 456): c.cristal(x, HZ + 14, 30 + x % 14, '#8a5fd6', '#e0c2ff')
    for k in range(6): x, y, r = [240, 90, 400, 200, 330, 60][k], HZ + 50 + k * 36, 44 + k * 8; c.disco(x, y, r, '#d98fc6', 9 + k); c.disco(x, y, r - 4, mix(c.chao[1], c.chao[2], k / 6), 7 + k); c.disco(x, y, r * .5, '#d98fc6', 4 + k * .5); c.disco(x, y, r * .5 - 3, mix(c.chao[1], c.chao[2], k / 6), 3 + k * .4)
    return c
def FAIRY():
    c = Cena(15, ['#7f8ee6', '#c79bea', '#ffc0df', '#ffe7d6'], ['#9fd89a', '#86c892', '#70b48c', '#5b9d84'])
    for x, y, t in ((70, 44, 18), (222, 72, 14), (344, 36, 20), (436, 84, 13)): c.nuvem(x, y, t, '#fff4fb', '#ffd3ea')
    for r, cor in ((120, '#ffb3c8'), (114, '#ffe0a8'), (108, '#c9f0c0'), (102, '#b7d8ff')): yy, xx = np.mgrid[0:H, 0:W]; d = (xx - 250) ** 2 + (yy - HZ - 6) ** 2; c.a[(d <= r * r) & (d > (r - 6) ** 2) & (yy < HZ)] = hx(cor)
    c.serra(HZ - 2, 24, 5, '#a7a5e0', '#c5bdf0'); c.solo()
    for x, t in ((36, 46), (120, 34), (186, 26), (318, 40), (396, 30), (456, 48)): c.cogu(x, HZ + 14, t, '#f07fb0' if x % 4 else '#a98af0', '#fff3fa')
    c.flor(120, ['#ff9ec6', '#ffffff', '#d3b0ff', '#ffe27a']); c.tufos(60, '#5aa57a', '#c9f5b6')
    for _ in range(36): x, y = c.r.integers(3, W - 3), c.r.integers(20, H - 20); c.px(x - 2, y, '#ffffff', 5, 1); c.px(x, y - 2, '#ffffff', 1, 5)
    return c
def DRAGON():
    c = Cena(16, ['#1f2d78', '#4560b8', '#8f9fe0', '#f0cfc0'], ['#7c86b8', '#656ea6', '#505890', '#3d4477'])
    for x, y, t in ((90, 74, 22), (300, 56, 18), (430, 90, 24)): c.nuvem(x, y, t, '#dfe5ff', '#a9b5ea')
    c.serra(HZ - 14, 96, 6, '#4a58a8', '#7585d0', passo=2); c.serra(HZ + 2, 42, 8, '#3c4790', '#5b69b8', passo=2); c.solo(onda=2)
    for x, h, q in ((38, 66, 0), (92, 40, 1), (176, 72, 0), (304, 72, 0), (380, 48, 1), (440, 66, 0)): c.coluna(x, HZ + 14, h, '#a8a5c4', '#dcd9ee', q)
    c.px(166, HZ - 66, '#b9b6d2', 149, 8); c.px(166, HZ - 66, '#e6e3f4', 149, 2); c.poli([(160, HZ - 66), (320, HZ - 66), (240, HZ - 92)], '#a09dc0'); c.poli([(184, HZ - 69), (296, HZ - 69), (240, HZ - 86)], '#7f7cab')
    for k in range(9): y = HZ + 18 + k * 26; c.px(0, y, '#4a5189', W, 1); [c.px(x, y, '#4a5189', 1, 26) for x in range(k * 27 % 58, W, 58)]; c.px(0, y + 1, '#8d95c6', W, 1)
    return c
def FIGHTING():
    c = Cena(17, ['#d8583f', '#f28d55', '#ffd28a'], ['#d9ab6e', '#c4935a', '#a97a4a', '#8c623d'])
    c.disco(240, 86, 40, '#fff1c9')
    for k in range(14): a = np.pi + np.pi * k / 13; c.poli([(240 + np.cos(a) * 50, 86 + np.sin(a) * 50), (240 + np.cos(a - .05) * 300, 86 + np.sin(a - .05) * 300), (240 + np.cos(a + .05) * 300, 86 + np.sin(a + .05) * 300)], '#f7a566')
    c.serra(HZ - 8, 50, 4, '#a9473f', '#c65f4b'); c.solo(onda=0)
    b = HZ + 6; c.px(150, b - 42, '#7c3a30', 180, 44); c.px(160, b - 36, '#f2e0bd', 160, 34); [c.px(x, b - 42, '#7c3a30', 5, 44) for x in range(150, 330, 29)]; c.px(224, b - 30, '#8d4a36', 32, 31); c.px(239, b - 30, '#5d2b25', 2, 31); c.poli([(130, b - 42), (350, b - 42), (316, b - 66), (164, b - 66)], '#4a2a35'); c.px(130, b - 44, '#75424a', 220, 3)
    for x in (40, 96, 384, 440): c.px(x - 3, b - 40, '#8a5a36', 7, 50); c.px(x - 2, b - 40, '#b98150', 2, 50); [c.px(x - 4, b - 34 + i * 7, '#e6d2a4', 9, 3) for i in range(3)]; c.px(x - 12, b - 20, '#8a5a36', 24, 3)
    for y in range(HZ + 16, H, 20): c.px(0, y, '#a5763f', W, 1); [c.px(x, y, '#a5763f', 1, 20) for x in range(y * 5 % 92, W, 92)]
    return c
def FLYING():
    c = Cena(18, ['#3f74d8', '#77aef0', '#c6e4fc', '#ffffff'], ['#f6fbff', '#dcecfb', '#c0dbf5', '#a4c7ec'])
    c.disco(84, 46, 18, '#fff8d2')
    for x, y, t in ((180, 40, 14), (330, 28, 18), (440, 70, 12), (30, 100, 15)): c.nuvem(x, y, t, '#ffffff', '#d5e8fa')
    for x, y, t in ((120, 104, 46), (300, 82, 58), (424, 120, 40)):
        c.poli([(x - t, y), (x + t, y), (x + t * .45, y + t * .42), (x + t * .05, y + t * .72), (x - t * .5, y + t * .36)], '#8a7a8c'); c.poli([(x - t, y), (x - t * .1, y), (x - t * .15, y + t * .55), (x - t * .5, y + t * .36)], '#ab9aa6'); c.disco(x, y, t, '#66b766', t * .17); c.disco(x - t * .2, y - 2, t * .7, '#8ad07c', t * .09); c.copa(x - t * .35, y + 1, t * .36, '#3f955a', '#6cc06d', '#7a5537'); c.copa(x + t * .3, y + 1, t * .28, '#3f955a', '#6cc06d', '#7a5537')
    for k in range(13):
        y = HZ + 12 + k * 20
        for x in range(-20 + k * 37 % 50, W + 40, 50): c.disco(x + int(c.r.integers(-6, 7)), y, 30, mix(hx('#ffffff'), hx('#a9ccf0'), k / 13), 15)
        for x in range(0 + k * 37 % 50, W + 40, 50): c.disco(x, y - 4, 20, mix(hx('#ffffff'), hx('#c4def7'), k / 13), 8)
    for x, y in ((210, 72), (226, 64), (244, 74), (380, 48)): c.linha([(x - 5, y - 3), (x, y), (x + 5, y - 3)], '#4a5f94')
    return c
if __name__ == '__main__':
    fora = sys.argv[1]; os.makedirs(fora, exist_ok=True)
    for f in (NORMAL, GRASS, BUG, FIRE, WATER, ICE, ELECTRIC, GROUND, ROCK, STEEL, GHOST, DARK, POISON, PSYCHIC, FAIRY, DRAGON, FIGHTING, FLYING):
        Image.fromarray(f().a).quantize(96, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(f'{fora}/{f.__name__}.png', optimize=True)
