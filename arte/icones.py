# Icones originais do deck, em pixel art 32x32, e a mascara do canal KindTV como mascote.
import sys, os, math
from PIL import Image, ImageDraw
hx = lambda s: tuple(int(s[i:i+2], 16) for i in (1, 3, 5)) + (255,)
LIN = '#221a3a'
class P:
    def __init__(s, n=32): s.n = n; s.im = Image.new('RGBA', (n, n)); s.d = ImageDraw.Draw(s.im)
    def e(s, x0, y0, x1, y1, c): s.d.ellipse((x0, y0, x1, y1), fill=hx(c)); return s
    def r(s, x0, y0, x1, y1, c): s.d.rectangle((x0, y0, x1, y1), fill=hx(c)); return s
    def p(s, pts, c): s.d.polygon(pts, fill=hx(c)); return s
    def l(s, pts, c, w=1): s.d.line(pts, fill=hx(c), width=w); return s
    def contorno(s, c=LIN):
        a = s.im.load(); fora = [(x, y) for x in range(s.n) for y in range(s.n) if a[x, y][3] == 0 and any(0 <= x + i < s.n and 0 <= y + j < s.n and a[x + i, y + j][3] for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1)))]
        for x, y in fora: a[x, y] = hx(c)
        return s
    def olhos(s, y=17, x0=12, x1=19, boca=True):
        for x in (x0, x1): s.r(x, y, x + 1, y + 2, LIN); s.im.putpixel((x, y), hx('#ffffff'))
        if boca: s.l([(15, y + 5), (16, y + 5), (17, y + 4)], LIN); s.im.putpixel((14, y + 4), hx(LIN))
        for x in (x0 - 3, x1 + 3): s.r(x, y + 3, x + 1, y + 3, '#ff8fa8')
        return s
def corpo(c, luz, som): return P().e(5, 9, 26, 29, som).e(5, 8, 26, 27, c).e(8, 10, 16, 16, luz)
I = {}
# espiritos dos elementos: criaturas inventadas para este deck
I['bicho-eletrico'] = lambda: corpo('#ffd23f', '#ffe98a', '#e0a21f').p([(13, 10), (19, 1), (18, 6), (23, 5), (17, 12)], '#fff3b0').olhos().contorno()
I['bicho-fogo'] = lambda: corpo('#ff7a3c', '#ffab6b', '#d8502a').p([(9, 11), (11, 4), (14, 8), (17, 0), (20, 7), (23, 4), (23, 12)], '#ff5a2e').p([(13, 10), (17, 4), (20, 11)], '#ffd35a').olhos().contorno()
I['bicho-dragao'] = lambda: corpo('#6f7cf2', '#a3acff', '#4a55c9').p([(8, 11), (4, 2), (13, 8)], '#dfe3ff').p([(23, 11), (27, 2), (18, 8)], '#dfe3ff').p([(1, 16), (6, 14), (6, 21)], '#4a55c9').p([(30, 16), (25, 14), (25, 21)], '#4a55c9').olhos().contorno()
I['bicho-psiquico'] = lambda: corpo('#f58ac0', '#ffc0df', '#cf5d98').p([(16, 1), (20, 6), (16, 11), (12, 6)], '#8a5fe0').p([(16, 1), (16, 11), (12, 6)], '#c9abff').olhos().contorno()
I['bicho-normal'] = lambda: corpo('#d9b98a', '#f0dab4', '#b08f5f').l([(16, 9), (16, 4)], '#5a8f45', 2).e(16, 1, 23, 5, '#7cc05c').e(9, 2, 15, 6, '#5fa648').olhos().contorno()
I['bicho-veneno'] = lambda: corpo('#a063d6', '#c99af0', '#7340a6').e(8, 2, 14, 8, '#c99af0').e(17, 3, 22, 8, '#b57fe6').e(14, 0, 17, 3, '#dcbcf7').olhos().contorno()
I['treinador'] = lambda: P().e(4, 20, 27, 40, '#3f7fe0').r(13, 18, 18, 23, '#d99b73').e(8, 6, 23, 21, '#f0b98f').p([(7, 12), (8, 5), (16, 2), (24, 5), (25, 12)], '#6b46c1').r(6, 11, 29, 13, '#55349f').r(14, 5, 18, 8, '#ffcb3d').olhos(15, 12, 18, False).contorno()
# utilidades
I['sono'] = lambda: P().e(3, 3, 27, 27, '#ffe08a').e(11, 0, 31, 20, '#00000000' if False else '#ffe08a').contorno()
def lua():
    p = P(); p.e(3, 4, 27, 28, '#ffe08a'); q = Image.new('L', (32, 32), 255); ImageDraw.Draw(q).ellipse((11, 0, 31, 20), fill=0); v = Image.new('RGBA', (32, 32)); p.im = Image.composite(p.im, v, q); p.d = ImageDraw.Draw(p.im)
    for x, y, t in ((18, 3, 6), (26, 11, 4)): p.l([(x, y), (x + t, y), (x, y + t), (x + t, y + t)], '#cfe0ff', 1)
    return p.contorno()
I['sono'] = lua
I['bussola'] = lambda: P().e(2, 2, 29, 29, '#ffb938').e(5, 5, 26, 26, '#eef3ff').p([(16, 7), (19, 16), (13, 16)], '#e2504b').p([(16, 25), (19, 16), (13, 16)], '#5a78c8').r(15, 15, 16, 16, LIN).contorno()
I['coroa'] = lambda: P().p([(3, 25), (2, 9), (9, 16), (16, 5), (23, 16), (30, 9), (29, 25)], '#ffcb3d').r(3, 24, 29, 27, '#e59c22').e(14, 17, 18, 21, '#e2504b').e(6, 19, 9, 22, '#5fb0ff').e(23, 19, 26, 22, '#5fb0ff').contorno()
I['cristal'] = lambda: P().p([(16, 2), (25, 11), (16, 30), (7, 11)], '#3fd6c0').p([(16, 2), (16, 30), (7, 11)], '#8cf2e0').p([(16, 2), (20, 11), (12, 11)], '#d3fff6').contorno()
def estrela():
    pts = [(16 + math.cos(-math.pi / 2 + k * math.pi / 5) * (14.5 if k % 2 == 0 else 6.2), 17 + math.sin(-math.pi / 2 + k * math.pi / 5) * (14.5 if k % 2 == 0 else 6.2)) for k in range(10)]
    return P().p(pts, '#ffcb3d').p([pts[0], pts[1], (16, 17), pts[9]], '#ffe58f').p([pts[8], pts[9], (16, 17)], '#ffe58f').contorno()
I['estrela'] = estrela
I['lugar'] = lambda: P().p([(6, 14), (26, 14), (16, 30)], '#3b8cf0').e(5, 2, 27, 23, '#3b8cf0').e(7, 4, 16, 13, '#8cc2ff').e(11, 8, 21, 18, '#f4f8ff').contorno()
I['luva'] = lambda: P().p([(16, 1), (29, 14), (22, 14), (22, 21), (10, 21), (10, 14), (3, 14)], '#4f9bff').p([(16, 1), (16, 21), (10, 21), (10, 14), (3, 14)], '#8fc2ff').r(10, 24, 22, 29, '#4f9bff').r(10, 24, 16, 29, '#8fc2ff').contorno()
I['mochila'] = lambda: P().e(10, 1, 22, 11, '#a3662f').e(13, 4, 19, 9, '#5a3a20').e(4, 5, 28, 20, '#d98b45').r(4, 13, 28, 29, '#d98b45').r(4, 13, 28, 15, '#a3662f').r(9, 18, 23, 27, '#f0b268').r(9, 18, 23, 19, '#a3662f').r(14, 20, 18, 22, '#ffe08a').contorno()
I['sino'] = lambda: P().e(13, 1, 19, 7, '#e59c22').e(6, 4, 26, 24, '#ffcb3d').r(6, 14, 26, 23, '#ffcb3d').e(9, 6, 15, 15, '#ffe58f').r(3, 22, 29, 25, '#e59c22').e(13, 24, 19, 30, '#b9781a').contorno()
I['raio'] = lambda: P().p([(19, 1), (6, 18), (14, 18), (11, 31), (26, 12), (18, 12)], '#ffcb3d').p([(19, 1), (6, 18), (12, 18)], '#ffe58f').contorno()
def mascara(aro=True):  # a mascara do avatar do KindTV: branca, com a lasca roxa presa por duas fitas
    p = P(64); R, B, S, X = '#6a5be0', '#f7f3fb', '#d9d0e6', '#3a2f86'
    if aro: p.e(0, 0, 63, 63, '#ffc23d').e(3, 3, 60, 60, '#3a2370').e(6, 6, 57, 57, '#472c86')
    p.e(15, 9, 48, 45, S).p([(15, 26), (48, 26), (43, 47), (36, 55), (27, 55), (20, 47)], S).e(16, 9, 46, 43, B).p([(16, 26), (46, 26), (41, 46), (35, 53), (28, 53), (21, 46)], B)
    p.p([(39, 10), (45, 15), (48, 24), (47, 34), (43, 46), (40, 41), (42, 35), (39, 28), (36, 22), (38, 16)], R).p([(39, 10), (45, 15), (41, 21), (37, 19)], '#8f83f5')
    for x in (20, 36): p.e(x, 24, x + 9, 31, '#1d1430').e(x + 3, 26, x + 6, 29, '#4a3650').r(x + 5, 26, x + 5, 26, '#ffffff')
    p.l([(18, 23), (23, 21), (28, 22)], S).l([(36, 22), (41, 21), (45, 23)], X)
    p.p([(31, 27), (33, 27), (35, 38), (29, 38)], '#ece5f4').l([(29, 38), (30, 39), (34, 39), (35, 38)], '#b9aecb').r(30, 38, 30, 38, '#5a4a70').r(34, 38, 34, 38, '#5a4a70')
    p.l([(26, 45), (29, 46), (35, 46), (38, 45)], '#a294b8').l([(28, 48), (35, 48)], S)
    for cx, cy in ((36, 17), (42, 39)): p.p([(cx - 5, cy), (cx + 3, cy - 4), (cx + 5, cy), (cx - 3, cy + 4)], '#efe6cf').l([(cx - 3, cy + 4), (cx + 5, cy)], '#c9bd9f')
    return p if aro else p.contorno(LIN)
I['deck'] = mascara
I['mascote'] = lambda: mascara(False)
if __name__ == '__main__':
    fora = sys.argv[1]; os.makedirs(fora, exist_ok=True)
    for n, f in I.items(): im = f().im; k = 512 // im.width if n == 'mascote' else 192 // im.width if n == 'deck' else 96 // im.width; im.resize((im.width * k,) * 2, Image.NEAREST).save(f'{fora}/{n}.png', optimize=True)
    if len(sys.argv) > 2:
        g = mascara().im.resize((512, 512), Image.NEAREST); g.save(f'{sys.argv[2]}/icon.png', optimize=True); g.save(f'{sys.argv[2]}/icon.ico', sizes=[(s, s) for s in (16, 24, 32, 48, 64, 128, 256)])
