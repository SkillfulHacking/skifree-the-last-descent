#!/usr/bin/env python3
"""Round 8 (owner item 1): compare the tuck techniques' traces from tests/sim/tuckDiag.measure.test.ts.

For each technique: time to each 50 m of course, so the time lost per stretch can be read against the
stretch's turning (how far the route bends); speed and tuck through turns; side-slip; knocks; and the
lateral error from the route. Prints a summary and writes <dir>/analysis.json.
   python3 tools/tuck_analysis.py <dir>   (the test's OUT directory)
"""
import json, math, sys, os

d = sys.argv[1]
names = [n[:-5] for n in sorted(os.listdir(d)) if n.endswith('.json') and n != 'analysis.json']
runs = {n: json.load(open(os.path.join(d, n + '.json'))) for n in names}


def at_z(rows, step=50):
    """time and state when each step-metre mark is first passed"""
    out, nxt = {}, 0
    for r in rows:
        while r['z'] >= nxt:
            out[nxt] = r
            nxt += step
    return out


summary = {}
for n, R in runs.items():
    rows = R['rows']
    if not rows:
        continue
    turning = [r for r in rows if abs(r['steer']) >= 0.5]
    tucked_turning = [r for r in turning if r['tuck'] >= 0.6]
    summary[n] = {
        'outcome': R['outcome'], 'time': R['time'], 'minGap': R['minGap'], 'distance': R['distance'], 'knocks': R['knocks'],
        'speedMean': round(sum(r['v'] for r in rows) / len(rows), 2),
        'tuckMean': round(sum(r['tuck'] for r in rows) / len(rows), 2),
        'turningShare': round(len(turning) / len(rows), 3),
        'tuckedWhileTurningShare': round(len(tucked_turning) / max(1, len(turning)), 3),
        'speedWhileTurning': round(sum(r['v'] for r in turning) / max(1, len(turning)), 2),
        'lateralErrMean': round(sum(abs(r['x'] - r['rx']) for r in rows) / len(rows), 2),
        'lateralErrMax': round(max(abs(r['x'] - r['rx']) for r in rows), 1),
        'slipMean': round(sum(r['slip'] for r in rows) / len(rows), 3),
        'knockAt': [round(r['z']) for r in rows if r['knock']][:10],
    }

# stretch-by-stretch: time lost by each technique against the tap-tuck player, with the route's bend
ref = 'tap' if 'tap' in runs else names[0]
marks = {n: at_z(runs[n]['rows']) for n in runs if runs[n]['rows']}
stretch = []
zs = sorted(set.intersection(*[set(m.keys()) for m in marks.values()]))
for a, b in zip(zs, zs[1:]):
    ra = runs[ref]['rows']
    # the route's bend over the stretch: change of route heading (deg)
    m0, m1 = marks[ref][a], marks[ref][b]
    row = {'z': a}
    for n in marks:
        row[n] = round((marks[n][b]['t'] - marks[n][a]['t']) - (marks[ref][b]['t'] - marks[ref][a]['t']), 3)
        row[n + '_v'] = marks[n][a]['v']
        row[n + '_tuck'] = marks[n][a]['tuck']
        row[n + '_lat'] = round(marks[n][a]['x'] - marks[n][a]['rx'], 1)
    stretch.append(row)

json.dump({'summary': summary, 'stretch': stretch}, open(os.path.join(d, 'analysis.json'), 'w'), indent=1)
for n, s in summary.items():
    print(n, json.dumps(s))
# the stretches where the full-tuck holder loses most against the tap player
hold = [n for n in marks if n.startswith('hold')]
for h in hold:
    worst = sorted(stretch, key=lambda r: -r.get(h, 0))[:8]
    print(f'\n{h}: stretches losing most time vs {ref} (s lost per 50 m; speed, tuck, lateral offset at entry)')
    for r in worst:
        print(f"  z {r['z']:5d}: {r[h]:+.2f}s  {h} v {r[h + '_v']:.1f} tuck {r[h + '_tuck']:.2f} lat {r[h + '_lat']:+.1f} | {ref} v {r[ref + '_v']:.1f} tuck {r[ref + '_tuck']:.2f} lat {r[ref + '_lat']:+.1f}")
