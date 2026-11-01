# Run 165 OUTFITS_V4 (Payton's method): flat 2D composite = the concept costume cut out of the concept picture (rembg,
# boots and everything) with the REAL game hero's head (cut from a front render, scaled to the concept head's height)
# put where the concept boy's head is. Inside the concept head zone the boy's own face and hair are removed; headgear
# (goggles, hood, mask, helmet, cap) is kept on top of the hero's head by a per-outfit colour rule.
import cv2, numpy as np, json, sys
H = cv2.imread('cut/hero-base-front.png', cv2.IMREAD_UNCHANGED)
hy0, hy1, hchin, htop = 88, 262, 256, 95
hero = H[hy0:hy1].copy()
a = hero[:, :, 3]
yy, xx = np.mgrid[hy0:hy1, 0:H.shape[1]]
a[(xx < 151) & (yy > 198)] = 0
v = hero[:, :, :3].max(axis=2)
a[(v < 70) & (xx < 170) & (yy > 188)] = 0
a[:] = np.where(a > 110, 255, 0)
a[(xx < 105) | (xx > 310)] = 0
hero[:, :, 3] = a
HCX = 222
# per concept: head centre x, hair top y, chin y, zone half width, keep rule
P = json.load(open('headparams.json'))
def rule(name, im, zone, cx, top, chin):
    b, g, r = [im[:, :, k].astype(int) for k in range(3)]
    hsv = cv2.cvtColor(im[:, :, :3], cv2.COLOR_BGR2HSV); h, s, v = [hsv[:, :, k].astype(int) for k in range(3)]
    Y, X = np.mgrid[0:im.shape[0], 0:im.shape[1]]
    hair = (h >= 5) & (h <= 28) & (s > 50)
    skin = (h <= 20) & (s > 25) & (s < 170) & (v > 120)
    k = np.zeros(h.shape, bool)
    p = P[name]
    brow = p.get('brow', top + (chin - top) * 0.35)
    if p['rule'] == 'all': k[:] = True
    elif p['rule'] == 'nothair': k = ~(hair & (Y < top + (chin - top) * 0.35))
    elif p['rule'] == 'green': k = (h >= 28) & (h <= 90) & (s > 50)
    elif p['rule'] == 'goggles': k = ((s < 90) | (v < 90) | ((h > 85) & (h < 130))) & (Y < brow)
    elif p['rule'] == 'cap': k = (((v < 150) & (s > 60)) | ((h > 85) & (h < 130)) | (s < 50)) & ((Y < brow) | (np.abs(X - cx) > p.get('flapx', 9999)))
    elif p['rule'] == 'fur': k = (s < 45) & (v > 170) & (np.abs(X - cx) > p.get('flapx', 9999))
    k &= zone
    k = cv2.morphologyEx(k.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)).astype(bool)
    # drop tiny islands (eyes, brows, mouth left over from the concept face)
    n, lab, st, _ = cv2.connectedComponentsWithStats(k.astype(np.uint8))
    for i in range(1, n):
        if st[i, 4] < p.get('minarea', 400): k[lab == i] = False
    return k
def over(dst, src, x, y):
    h, w = src.shape[:2]
    x0, y0 = max(0, x), max(0, y); x1, y1 = min(dst.shape[1], x + w), min(dst.shape[0], y + h)
    if x1 <= x0 or y1 <= y0: return
    s = src[y0 - y:y1 - y, x0 - x:x1 - x].astype(float); al = s[:, :, 3:4] / 255
    d = dst[y0:y1, x0:x1].astype(float)
    d[:, :, :3] = s[:, :, :3] * al + d[:, :, :3] * (1 - al); d[:, :, 3:4] = np.maximum(d[:, :, 3:4], s[:, :, 3:4])
    dst[y0:y1, x0:x1] = d.astype(np.uint8)
names = sys.argv[1:] or list(P)
for name in names:
    p = P[name]; cx, top, chin = p['cx'], p['top'], p['chin']
    C = cv2.imread(f'cut/{name}.png', cv2.IMREAD_UNCHANGED)
    Y, X = np.mgrid[0:C.shape[0], 0:C.shape[1]]
    zw = p['zw']; zb = p.get('zb', chin)
    zone = (Y < zb) & (np.abs(X - cx) < zw) & (Y > top - 60)
    keep = rule(name, C, zone, cx, top, chin)
    base = C.copy(); base[zone & ~keep, 3] = 0
    topl = np.zeros_like(C); topl[keep] = C[keep]
    sc = (chin - top) / (hchin - htop) * p.get('k', 1.0)
    hh = cv2.resize(hero, None, fx=sc, fy=sc, interpolation=cv2.INTER_AREA)
    hx = int(cx - HCX * sc); hyy = int(chin - (hchin - hy0) * sc)
    out = np.zeros_like(C)
    over(out, hh, hx, hyy)         # hero head at the back
    over(out, base, 0, 0)          # concept costume (boy's head removed)
    over(out, topl, 0, 0)          # headgear back on top
    bg = np.full(C.shape, 255, np.uint8); bg[:, :, :3] = (236, 238, 240)
    over(bg, out, 0, 0)
    cv2.imwrite(f'comp/{name}.jpg', bg[:, :, :3], [cv2.IMWRITE_JPEG_QUALITY, 90])
    print(name, 'scale', round(sc, 2))
