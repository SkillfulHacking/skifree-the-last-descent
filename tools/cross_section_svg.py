#!/usr/bin/env python3
"""Round 8 (owner item 2): draw the ridge cross-sections from tests/sim/crossSection.measure.test.ts.

One panel per layout: the terrain square to the course (drop side to the right, metres from the racing
line), the piste, the rim, the gameplay camera's eye (2.9 m above the snow) and the steepest-down sight
line that clears the ground up to the rim — everything below that line, past the rim, is out of view.
   python3 tools/cross_section_svg.py <xsec.json> <out.svg>
"""
import json, math, sys

d = json.load(open(sys.argv[1]))
order = [k for k in ('production', 'trough', 'gorge') if k in d]
W, PH, PAD = 980, 250, 46
X0, X1, Y0, Y1 = -260, 1300, -760, 140
H = PAD + len(order) * (PH + 34) + 20
sx = lambda x: PAD + (x - X0) / (X1 - X0) * (W - 2 * PAD)
names = {'production': 'Production (round 7)', 'trough': 'Prototype "trough": crowned crest over a glacial trough', 'gorge': 'Prototype "gorge": crowned knife-edge over a buttressed gorge'}
out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" font-family="system-ui, sans-serif" font-size="12">',
       f'<rect width="{W}" height="{H}" fill="#fbfcfe"/>',
       f'<text x="{PAD}" y="24" font-size="15" font-weight="700" fill="#1d2633">Whiteout ridge cross-sections at z = {d[order[0]]["z"]} m (Classic Sprint), square to the course; drop side to the right</text>']
for i, k in enumerate(order):
    v = d[k]
    top = PAD + i * (PH + 34)
    sy = lambda y, top=top: top + (Y1 - y) / (Y1 - Y0) * PH
    out.append(f'<text x="{PAD}" y="{top - 6}" font-weight="700" fill="#1d2633">{names.get(k, k)}</text>')
    out.append(f'<rect x="{PAD}" y="{top}" width="{W - 2 * PAD}" height="{PH}" fill="#eef3f9" stroke="#c9d3df"/>')
    pts = [(x, h) for x, h in zip(v['xs'], v['hs']) if X0 <= x <= X1]
    poly = ' '.join(f'{sx(x):.1f},{sy(max(Y0, h)):.1f}' for x, h in pts)
    out.append(f'<polygon points="{sx(pts[0][0]):.1f},{sy(Y0):.1f} {poly} {sx(pts[-1][0]):.1f},{sy(Y0):.1f}" fill="#d9dee6" stroke="#4b5563" stroke-width="1.2"/>')
    # the piste and the rim
    out.append(f'<line x1="{sx(v["edgeCrest"]):.1f}" y1="{sy(Y1)}" x2="{sx(v["edgeCrest"]):.1f}" y2="{sy(Y0)}" stroke="#2f7d4a" stroke-dasharray="3 3"/>')
    out.append(f'<line x1="{sx(v["edgeDrop"]):.1f}" y1="{sy(Y1)}" x2="{sx(v["edgeDrop"]):.1f}" y2="{sy(Y0)}" stroke="#2f7d4a" stroke-dasharray="3 3"/>')
    out.append(f'<text x="{sx(v["edgeDrop"]) + 3:.1f}" y="{sy(Y1) + 12}" fill="#2f7d4a">piste edge</text>')
    out.append(f'<line x1="{sx(v["rim"]):.1f}" y1="{sy(Y1)}" x2="{sx(v["rim"]):.1f}" y2="{sy(Y0)}" stroke="#b4232c"/>')
    out.append(f'<text x="{sx(v["rim"]) + 3:.1f}" y="{sy(Y1) + 26}" fill="#b4232c">rim</text>')
    # the eye and the limiting sight line (clears the ground up to the rim + 30 m)
    lim = min((v['eye'] - h) / x for x, h in zip(v['xs'], v['hs']) if 1 < x <= v['rim'] + 30)
    ex, ey = 0, v['eye']
    x2 = X1
    y2 = ey - lim * x2
    out.append(f'<line x1="{sx(ex):.1f}" y1="{sy(ey):.1f}" x2="{sx(x2):.1f}" y2="{sy(max(Y0, y2)):.1f}" stroke="#d97706" stroke-width="1.6"/>')
    out.append(f'<circle cx="{sx(ex):.1f}" cy="{sy(ey):.1f}" r="3.5" fill="#d97706"/>')
    dep = math.degrees(math.atan(lim))
    note = (f'steepest sight line clear of the ground: {abs(dep):.1f}° above the horizon — nothing below the rim can be seen' if dep < 0
            else f'steepest sight line clear of the ground: {dep:.1f}° below the horizon — the opposite wall above the line is in view')
    out.append(f'<text x="{sx(300):.1f}" y="{sy(Y1) + 14:.1f}" fill="#b45309">{note}</text>')
    # axis labels
    for y in (0, -200, -400, -600):
        out.append(f'<text x="{PAD - 4}" y="{sy(y) + 4:.1f}" text-anchor="end" fill="#6b7280" font-size="10">{y}</text>')
    for x in (0, 250, 500, 750, 1000, 1250):
        out.append(f'<text x="{sx(x):.1f}" y="{sy(Y0) + 12:.1f}" text-anchor="middle" fill="#6b7280" font-size="10">{x} m</text>')
out.append('</svg>')
open(sys.argv[2], 'w').write('\n'.join(out))
print('wrote', sys.argv[2])
