# Run 165 OUTFITS_V4 sheet: concept | 2D composite (concept costume on the real hero) | in-game front | in-game back.
# Concept and composite are cropped to the same 450x640 portrait as the game shots (same framing as run164).
import sys, os
from PIL import Image, ImageDraw, ImageFont
out = sys.argv[1]; d = sys.argv[2] if len(sys.argv) > 2 else "screenshots/run165/outfits"
only = sys.argv[3].split(",") if len(sys.argv) > 3 else None
ids = ["iron","fire","jungle","skull","heavy","cliff","snow","royal","sky","desert"]
names = ["1. Iron Boots","2. Fire Suit","3. Jungle Ranger","4. Skull Mask","5. Heavy Armor","6. Cliff Climber","7. Snow Sledder","8. Royal Knight","9. Sky Glider","10. Desert Wanderer"]
concepts = ["01-iron-boots","02-fire-suit","03-jungle-ranger","04-skull-mask","05-heavy-armor","06-cliff-climber","07-snow-sledder","08-royal-knight","09-sky-glider","10-desert-wanderer"]
sel = [i for i, o in enumerate(ids) if not only or o in only]
W, H, T, G = 270, 384, 26, 20
rows = (len(sel) + 1) // 2
S = Image.new("RGB", (W * 8 + G, (H + T) * rows), "white")
dr = ImageDraw.Draw(S)
try: f = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 15)
except Exception: f = ImageFont.load_default()
def portrait(p):
    return Image.open(p).convert("RGB").resize((480, 640), Image.LANCZOS).crop((15, 0, 465, 640)).resize((W, H), Image.LANCZOS)
def shot(p):
    return Image.open(p).convert("RGB").resize((W, H), Image.LANCZOS)
for k, i in enumerate(sel):
    oid = ids[i]
    x0 = (k % 2) * (W * 4 + G); y0 = (k // 2) * (H + T)
    dr.text((x0 + 6, y0 + 5), f"{names[i]}   concept | 2D composite | 3D front | 3D back", fill="black", font=f)
    S.paste(portrait(f"/workspace/numera-outfits-out/{concepts[i]}.jpg"), (x0, y0 + T))
    S.paste(portrait(f"screenshots/run165/comp/{concepts[i]}.jpg"), (x0 + W, y0 + T))
    for j, side in enumerate(["front", "back"]):
        p = f"{d}/{oid}-{side}.png"
        if os.path.exists(p): S.paste(shot(p), (x0 + (2 + j) * W, y0 + T))
S.save(out)
print(out, S.size)
