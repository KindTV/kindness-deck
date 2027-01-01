# Gera ui/tipos.css: o cenario e as cores da interface de cada tipo, conferindo o contraste do texto.
import colorsys, re, sys
hx = lambda s: tuple(int(s[i:i+2], 16) / 255 for i in (1, 3, 5))
def lum(c): return sum(w * (v / 12.92 if v <= .03928 else ((v + .055) / 1.055) ** 2.4) for w, v in zip((.2126, .7152, .0722), c))
def con(a, b): a, b = sorted((lum(a), lum(b)), reverse=True); return (a + .05) / (b + .05)
to = lambda c: '#%02x%02x%02x' % tuple(round(v * 255) for v in c)
hsl = lambda h, s, l: colorsys.hls_to_rgb(h / 360, l, s)
# tipo: topo, topo escuro, tinta do topo, matiz e saturacao dos paineis, x do cenario, cor do fim do chao
T = dict(
 NORMAL=('#84694a', '#62492f', '#fff', 32, .24, -90, '#3b7f46'), FIRE=('#c8402a', '#932a1f', '#fff', 350, .40, -118, '#281522'),
 WATER=('#1d6ccb', '#154e99', '#fff', 214, .55, -22, '#1a488d'), GRASS=('#2d823b', '#1e5f2d', '#fff', 148, .42, -118, '#246739'),
 ELECTRIC=('#f4c832', '#d8a516', '#2f2308', 248, .38, -22, '#405235'), ICE=('#86d3ea', '#5ab4d6', '#0b2a42', 206, .48, -90, '#94c1e0'),
 FIGHTING=('#b9502b', '#8a381f', '#fff', 14, .36, -90, '#8c623d'), POISON=('#8d3fa8', '#662a7e', '#fff', 284, .38, -22, '#2e3937'),
 GROUND=('#a65f29', '#7c4418', '#fff', 26, .38, -60, '#a57541'), FLYING=('#3a6fd2', '#2a53a6', '#fff', 220, .46, -118, '#a4c7ec'),
 PSYCHIC=('#c93d79', '#952a5b', '#fff', 300, .32, -90, '#543575'), BUG=('#64791c', '#485a12', '#fff', 84, .36, -90, '#42652c'),
 ROCK=('#7f6a3c', '#5e4d28', '#fff', 40, .24, -90, '#5d5345'), GHOST=('#694fb0', '#4a3585', '#fff', 262, .40, -22, '#21193d'),
 DRAGON=('#4a50c4', '#343894', '#fff', 234, .42, -90, '#3d4477'), DARK=('#4f4778', '#352e56', '#fff', 250, .28, -55, '#171628'),
 STEEL=('#586883', '#3f4c65', '#fff', 216, .24, -100, '#454d66'), FAIRY=('#c5437f', '#96305f', '#fff', 326, .32, -22, '#5b9d84'))
saida, pior = ['/* Gerado por arte/cores.py. */'], 99
for t, (top, top2, tin, h, s, cx, chao) in T.items():
    fundo, sup, sup2, sup3, lin, fra = hsl(h, s, .125), hsl(h, s * .95, .185), hsl(h, s * .92, .255), hsl(h, s * .75, .39), hsl(h, s * .85, .29), hsl(h, min(.5, s), .83)
    tinta = hx(tin) if len(tin) == 7 else (1, 1, 1)
    pares = [('tinta/topo', tinta, hx(top), 4.5), ('tinta/topo2', tinta, hx(top2), 4.5), ('fraco/sup2', fra, sup2, 4.5), ('texto/sup2', hx('#f6f7ff'), sup2, 7)] + [(n, hx(c), sup, 4.5) for n, c in (('upar', '#8cc2ff'), ('dropar', '#6fe0a2'), ('medir', '#ffcb3d'), ('perigo', '#ffa19b'))]
    for n, a, b, m in pares:
        r = con(a, b); pior = min(pior, r / m)
        if r < m: print('CONTRASTE', t, n, round(r, 2)); sys.exitcode = 1
    p = tuple(round(v * 255) for v in sup); f = tuple(round(v * 255) for v in fundo)
    saida.append(f".c-{t}{{--cena:url(cenas/{t}.png);--cx:{cx}px;--chao:{chao};--topo:{top};--topo2:{top2};--tinta:{tin};--fundo:{to(fundo)};--sup:{to(sup)};--sup2:{to(sup2)};--sup3:{to(sup3)};--linha:{to(lin)};--fraco:{to(fra)};--painel:rgba({p[0]},{p[1]},{p[2]},.94);--veu:rgba({f[0]},{f[1]},{f[2]},.4)}}")
# Tudo preto, para a economia.
saida.append('.c-PRETO{--cena:none;--cx:0px;--chao:#000;--topo:#000;--topo2:#1c1c20;--tinta:#e6e7ee;--fundo:#000;--sup:#000;--sup2:#101013;--sup3:#3a3a42;--linha:#1c1c20;--fraco:#a2a3ae;--painel:#000;--veu:#000}')
# Noturno: as mesmas cores, quase apagadas, com o texto ainda legivel. Entra com a classe "noite" no <html>.
for t, (top, top2, tin, h, s, cx, chao) in T.items():
    hh, ll, ss = colorsys.rgb_to_hls(*hx(top)); esc = lambda l: colorsys.hls_to_rgb(hh, l, ss * .62)
    top, top2 = esc(.135), esc(.085); s *= .7
    fundo, sup, sup2, sup3, lin, fra = hsl(h, s, .04), hsl(h, s, .07), hsl(h, s, .105), hsl(h, s * .8, .22), hsl(h, s, .14), hsl(h, min(.3, s), .66)
    tinta = hx('#d9ddea')
    for n, a, b, m in [('tinta/topo', tinta, top, 4.5), ('tinta/topo2', tinta, top2, 4.5), ('fraco/sup2', fra, sup2, 4.5), ('texto/sup2', hx('#d9ddea'), sup2, 7)]:
        r = con(a, b); pior = min(pior, r / m)
        if r < m: print('CONTRASTE NOITE', t, n, round(r, 2))
    p = tuple(round(v * 255) for v in sup); f = tuple(round(v * 255) for v in fundo)
    saida.append(f".noite.c-{t},.noite .c-{t}{{--cena:linear-gradient(rgba(2,3,10,.74),rgba(2,3,10,.74)),url(cenas/{t}.png);--topo:{to(top)};--topo2:{to(top2)};--tinta:#d9ddea;--texto:#d9ddea;--fundo:{to(fundo)};--sup:{to(sup)};--sup2:{to(sup2)};--sup3:{to(sup3)};--linha:{to(lin)};--fraco:{to(fra)};--painel:rgba({p[0]},{p[1]},{p[2]},.95);--veu:rgba({f[0]},{f[1]},{f[2]},.35)}}")
open(sys.argv[1], 'w').write('\n'.join(saida) + '\n'); print('18 tipos, folga minima do contraste:', round(pior, 2))
