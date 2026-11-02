# Run 174 (Payton: the run165 composites pasted the hero's face on top of / above the helmets, and left a second chin):
# remade 2D composites. The concept boy's head (face, hair, neck skin) is removed; the real hero's head from a front
# render (with his chin and neck, soft-faded into the collar, no hard rectangle cut) goes BEHIND the costume so collars
# and scarves overlap his neck; headgear is put back on top. Closed helmets (Heavy Armor) keep the concept helm and get
# no hero head at all (nothing pokes out, like the game). Skull Mask: the mask sits over his face, his hair behind it.
# Usage: python3 _comp2.py   (reads /workspace/numera-outfits/screenshots/run165/{cut,headparams.json}, writes comp/)
import cv2, numpy as np, json, os
SRC = '/workspace/numera-outfits/screenshots/run165'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'comp')
os.makedirs(OUT, exist_ok=True)
H = cv2.imread(f'{SRC}/cut/hero-base-front.png', cv2.IMREAD_UNCHANGED)
hy0, hy1, hchin, htop, HCX = 80, 300, 256, 95, 222
hero = H[hy0:hy1].copy()
a = hero[:, :, 3].astype(float)
yy, xx = np.mgrid[hy0:hy1, 0:H.shape[1]]
hsv = cv2.cvtColor(hero[:, :, :3], cv2.COLOR_BGR2HSV).astype(int)
hh_, ss_, vv_ = hsv[:, :, 0], hsv[:, :, 1], hsv[:, :, 2]
a[(xx < 151) & (yy > 198)] = 0                      # the shield behind his left shoulder
a[(vv_ < 70) & (xx < 170) & (yy > 188)] = 0
a[(xx < 105) | (xx > 310)] = 0
a[(yy > 258) & (hh_ >= 30) & (hh_ <= 90)] = 0       # tunic collar (green) below the chin
a[(yy > 258) & (ss_ < 40)] = 0                      # white undershirt
a = cv2.GaussianBlur(np.clip((a - 60) * 2.5, 0, 255), (3, 3), 0)  # soft edge, not a jaggy binary cut
a *= np.clip((298 - yy) / 26.0, 0, 1)               # neck fades out into the costume's collar
hero[:, :, 3] = a.astype(np.uint8)
P = json.load(open(f'{SRC}/headparams.json'))

def masks(name, im, cx, top, chin):
    hsv = cv2.cvtColor(im[:, :, :3], cv2.COLOR_BGR2HSV); h, s, v = [hsv[:, :, k].astype(int) for k in range(3)]
    Y, X = np.mgrid[0:im.shape[0], 0:im.shape[1]]
    p = P[name]
    hair = (h >= 5) & (h <= 28) & (s > 50) & (v > 60)
    skin = (h <= 22) & (s > 25) & (s < 175) & (v > 110)
    brow = p.get('brow', top + (chin - top) * 0.35)
    r = p['rule']
    if r == 'all': keep = np.ones(h.shape, bool)
    elif r == 'nothair': keep = ~hair & ~(skin & (s > 55))  # the ivory mask stays whole, the boy's hair and skin go
    elif r == 'green': keep = (h >= 28) & (h <= 90) & (s > 50)
    elif r == 'goggles': keep = ((s < 90) | (v < 90) | ((h > 85) & (h < 130))) & (Y < brow)
    elif r == 'cap': keep = ((((v < 150) & (s > 60)) | ((h > 85) & (h < 130)) | (s < 50)) & ((Y < brow) | (np.abs(X - cx) > p.get('flapx', 9999))))
    elif r == 'fur': keep = (s < 45) & (v > 170) & (np.abs(X - cx) > p.get('flapx', 9999))
    else: keep = np.zeros(h.shape, bool)
    zw = p['zw']; zb = p.get('zb', chin)
    head = (Y < zb) & (np.abs(X - cx) < zw) & (Y > top - 60)
    # the neck and the underside of the chin: skin only, a little below the chin (the hero's neck replaces it)
    neck = (Y >= zb) & (Y < chin + (chin - top) * 0.16) & (np.abs(X - cx) < zw * 0.55) & skin
    keep &= head
    keep = cv2.morphologyEx(keep.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)).astype(bool)
    n, lab, st, _ = cv2.connectedComponentsWithStats(keep.astype(np.uint8))
    for i in range(1, n):
        if st[i, 4] < p.get('minarea', 400): keep[lab == i] = False
    return head | neck, keep

def over(dst, src, x, y):
    h, w = src.shape[:2]
    x0, y0 = max(0, x), max(0, y); x1, y1 = min(dst.shape[1], x + w), min(dst.shape[0], y + h)
    if x1 <= x0 or y1 <= y0: return
    s = src[y0 - y:y1 - y, x0 - x:x1 - x].astype(float); al = s[:, :, 3:4] / 255
    d = dst[y0:y1, x0:x1].astype(float)
    d[:, :, :3] = s[:, :, :3] * al + d[:, :, :3] * (1 - al); d[:, :, 3:4] = np.maximum(d[:, :, 3:4], s[:, :, 3:4])
    dst[y0:y1, x0:x1] = d.astype(np.uint8)

for name, p in P.items():
    cx, top, chin = p['cx'], p['top'], p['chin']
    C = cv2.imread(f'{SRC}/cut/{name}.png', cv2.IMREAD_UNCHANGED)
    out = np.zeros_like(C)
    if p['rule'] == 'all':
        # closed helm: the concept's helmet stays whole, no hero head pasted anywhere (nothing can poke out)
        over(out, C, 0, 0)
    else:
        remove, keep = masks(name, C, cx, top, chin)
        base = C.copy(); base[remove & ~keep, 3] = 0
        topl = np.zeros_like(C); topl[keep] = C[keep]
        sc = (chin - top) / (hchin - htop) * p.get('k', 1.0)
        hh = cv2.resize(hero, None, fx=sc, fy=sc, interpolation=cv2.INTER_AREA)
        hx = int(cx - HCX * sc); hy = int(chin - (hchin - hy0) * sc)
        over(out, hh, hx, hy)      # hero head (with neck) behind
        over(out, base, 0, 0)      # costume without the concept boy's head
        over(out, topl, 0, 0)      # headgear on top
    bg = np.full(C.shape, 255, np.uint8); bg[:, :, :3] = (236, 238, 240)
    over(bg, out, 0, 0)
    cv2.imwrite(f'{OUT}/{name}.jpg', bg[:, :, :3], [cv2.IMWRITE_JPEG_QUALITY, 90])
    print(name)
