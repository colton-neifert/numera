# Run 161 BRIEF20: boss concept sheet + dungeon order map (design images for Payton; no spoilers past the jewels).
from PIL import Image, ImageDraw, ImageFont
import math
D = "screenshots/run161"
B = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
R = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
f = lambda p, n: ImageFont.truetype(p, n)

# ---------- boss sheet ----------
items = [
    ("boss-wolf.png", "1. Fire Temple boss", "Ashmaw, the Cinder Wolf", "A huge rock wolf with a fire mane"),
    ("boss-serpent.png", "2. Water Temple boss", "Brinecoil, the Tide Serpent", "A giant sea serpent with a glowing lure"),
    ("boss-mantis.png", "3. Forest Temple boss", "Thornmantis", "A giant bramble mantis with one big eye"),
]
w, h = 720, 540
pad = 24
top = 78
lab = 118
sheet = Image.new("RGB", (pad + len(items) * (w + pad), top + h + lab), "#17130f")
d = ImageDraw.Draw(sheet)
d.text((pad, 22), "Numeria: dungeon bosses (concept renders)", font=f(B, 34), fill="#f0d68a")
for i, (fn, a, b, c) in enumerate(items):
    im = Image.open(f"{D}/{fn}").convert("RGB").resize((w, h), Image.LANCZOS)
    x = pad + i * (w + pad)
    sheet.paste(im, (x, top))
    d.rectangle([x, top, x + w - 1, top + h - 1], outline="#6a5a40", width=2)
    d.text((x, top + h + 12), a, font=f(B, 22), fill="#e8c060")
    d.text((x, top + h + 44), b, font=f(B, 28), fill="#ffffff")
    d.text((x, top + h + 82), c, font=f(R, 21), fill="#cfc4b0")
sheet.save(f"{D}/boss-concepts.png", optimize=True)

# ---------- dungeon order map ----------
W, H = 1800, 1000
m = Image.new("RGB", (W, H), "#efe3c4")
d = ImageDraw.Draw(m)
for y in range(H):  # soft parchment shading
    k = int(12 * math.sin(y / H * math.pi))
    d.line([(0, y), (W, y)], fill=(239 - k, 227 - k, 196 - k))
d.text((50, 34), "Numeria: the jewel road (in order)", font=f(B, 44), fill="#4a3420")
d.text((52, 92), "Each dungeon stays hidden until you finish the one before it.", font=f(R, 26), fill="#6a5034")
nodes = [
    (180, 330, "#7a9a48", "Oakstead", ["Get your sword", "and shield"], "home"),
    (520, 330, "#8a7a68", "Waystone Hollow", ["Meet Garrow.", "The ground opens!"], "stone"),
    (880, 330, "#d4502a", "1  Fire Temple", ["Cinder Pit", "Item: Bombs", "Boss: Ashmaw"], "fire"),
    (1240, 330, "#2a6ad8", "2  Water Temple", ["Reed Crypt", "Item: Hookshot", "Boss: Brinecoil"], "water"),
    (1600, 330, "#3a8a3a", "3  Forest Temple", ["Sun Hollow", "Item: Bow", "Boss: Thornmantis"], "forest"),
]
def arrow(x0, y0, x1, y1, col="#6a5034", wd=8, dash=False):
    if dash:
        n = int(math.hypot(x1 - x0, y1 - y0) / 26)
        for i in range(0, n, 2):
            a, b = i / n, min(1, (i + 1) / n)
            d.line([(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a), (x0 + (x1 - x0) * b, y0 + (y1 - y0) * b)], fill=col, width=wd)
    else:
        d.line([(x0, y0), (x1, y1)], fill=col, width=wd)
    ang = math.atan2(y1 - y0, x1 - x0)
    p = [(x1, y1), (x1 - 28 * math.cos(ang - 0.45), y1 - 28 * math.sin(ang - 0.45)), (x1 - 28 * math.cos(ang + 0.45), y1 - 28 * math.sin(ang + 0.45))]
    d.polygon(p, fill=col)
for i in range(len(nodes) - 1):
    a, b = nodes[i], nodes[i + 1]
    arrow(a[0] + 110, a[1], b[0] - 112, b[1], dash=(i == 0))
def icon(x, y, kind):
    if kind == "home":
        d.polygon([(x - 34, y + 4), (x, y - 30), (x + 34, y + 4)], fill="#8a4a28")
        d.rectangle([x - 26, y + 4, x + 26, y + 34], fill="#e8d8b0", outline="#5a3a20", width=3)
        d.rectangle([x - 8, y + 14, x + 8, y + 34], fill="#5a3a20")
    elif kind == "stone":
        d.rounded_rectangle([x - 22, y - 34, x + 22, y + 34], 12, fill="#a89880", outline="#4a3a2a", width=3)
        for k in range(3):
            d.ellipse([x - 9, y - 26 + k * 19, x + 9, y - 8 + k * 19], outline="#4a3a2a", width=3)
        d.ellipse([x - 48, y + 30, x + 48, y + 46], fill="#120c08")
    elif kind == "fire":
        d.polygon([(x, y - 38), (x + 26, y + 4), (x + 18, y + 30), (x - 18, y + 30), (x - 26, y + 4)], fill="#ff8a20")
        d.polygon([(x, y - 14), (x + 12, y + 10), (x, y + 28), (x - 12, y + 10)], fill="#ffe070")
    elif kind == "water":
        d.polygon([(x, y - 38), (x + 26, y + 6), (x - 26, y + 6)], fill="#4a9ae8")
        d.ellipse([x - 26, y - 14, x + 26, y + 36], fill="#4a9ae8")
        d.arc([x - 14, y, x + 14, y + 26], 200, 330, fill="#d8f0ff", width=4)
    elif kind == "forest":
        d.rectangle([x - 6, y + 8, x + 6, y + 36], fill="#6a4a28")
        d.polygon([(x, y - 40), (x + 30, y + 14), (x - 30, y + 14)], fill="#3a8a3a")
        d.polygon([(x, y - 24), (x + 22, y + 20), (x - 22, y + 20)], fill="#4aa04a")
for (x, y, col, title, lines, kind) in nodes:
    d.ellipse([x - 100, y - 100, x + 100, y + 100], fill=col, outline="#3a2a18", width=6)
    d.ellipse([x - 82, y - 82, x + 82, y + 82], fill="#f6ecd2")
    icon(x, y - 6, kind)
    tw = d.textlength(title, font=f(B, 30))
    d.text((x - tw / 2, y + 116), title, font=f(B, 30), fill="#3a2a18")
    for k, ln in enumerate(lines):
        lw = d.textlength(ln, font=f(R, 25))
        d.text((x - lw / 2, y + 158 + k * 34), ln, font=f(R, 25), fill="#5a4028")
# how you hear about each one
notes = [
    (880, "You fall in from the hole"),
    (1240, "A swirl opens in the pond"),
    (1600, "Old roots part in Mossy Hollow"),
]
for x, t in notes:
    tw = d.textlength(t, font=f(R, 22))
    d.rounded_rectangle([x - tw / 2 - 14, 170, x + tw / 2 + 14, 210], 10, fill="#fff8e6", outline="#b89a68", width=2)
    d.text((x - tw / 2, 178), t, font=f(R, 22), fill="#6a4a28")
# the jewels go home
d.rounded_rectangle([520, 740, 1330, 930], 24, fill="#fff4d8", outline="#8a6a38", width=4)
d.text((560, 764), "Then: take the three jewels to the castle", font=f(B, 30), fill="#4a3420")
d.text((560, 814), "and set them in the altar in the great hall.", font=f(R, 27), fill="#5a4028")
for k, col in enumerate(["#d42838", "#2a6ad8", "#e07a28"]):
    cx = 690 + k * 110; cy = 892
    d.polygon([(cx, cy - 20), (cx + 18, cy), (cx, cy + 20), (cx - 18, cy)], fill=col, outline="#3a2a18")
d.text((1000, 876), "Fire, Water, Sun", font=f(R, 24), fill="#5a4028")
arrow(1600, 600, 1345, 800, dash=True)
m.save(f"{D}/dungeon-order.png", optimize=True)
print("ok")
