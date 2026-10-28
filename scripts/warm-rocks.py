import re, glob, colorsys, sys
apply = len(sys.argv) > 1
HEX = re.compile(r'"#([0-9a-fA-F]{6})"')
def warm(h):
    r,g,b = [int(h[i:i+2],16)/255 for i in (0,2,4)]
    hh,l,s = colorsys.rgb_to_hls(r,g,b)
    if l < 0.2 or l > 0.72: return None
    if s >= 0.2 and 0.05 < hh < 0.12: return None  # already warm brown
    if s > 0.3: return None  # a real colour (water, moss...)
    # OoT rock: warm tan-brown, hue ~28-32 deg, sat ~0.26-0.34, light a touch up
    nh = 0.083 + (hash(h) % 7) * 0.002
    ns = 0.3 if l < 0.45 else 0.26
    nl = min(0.62, l * 1.04 + 0.01)
    rr,gg,bb = colorsys.hls_to_rgb(nh, nl, ns)
    return '%02x%02x%02x' % (round(rr*255), round(gg*255), round(bb*255))
tot = 0
for f in sorted(glob.glob('src/game/world3d/*.tsx') + glob.glob('src/game/world3d/lush/*.tsx')):
    txt = open(f).read(); L = txt.split('\n'); ch = 0
    names = set(re.findall(r'const (\w+) = (?:useMemo\(\(\) => )?rockGeo\(', txt))
    pats = ['rockGeo('] + [f'geometry={{{n}}}' for n in names] + [f'args={{[{n},' for n in names]
    for i, line in enumerate(L):
        if not any(p in line for p in pats): continue
        for j in range(i, min(len(L), i + 6)):
            if 'pointLight' in L[j] or 'emissive' in L[j]: continue
            def rep(m):
                global ch
                w = warm(m.group(1))
                if not w: return m.group(0)
                ch += 1
                return f'"#{w}"'
            L[j] = HEX.sub(rep, L[j])
    if ch:
        tot += ch; print(f, ch)
        if apply: open(f, 'w').write('\n'.join(L))
print('total', tot)
