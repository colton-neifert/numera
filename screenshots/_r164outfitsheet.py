# Run 164 OUTFITS_V3 sheet: concept | in-game front | in-game back for each outfit, two outfits per row.
# The concept is cropped to the same 450x640 portrait as the game shots so the hero sits at the same size/place.
import sys
from PIL import Image, ImageDraw, ImageFont
out = sys.argv[1]; d = sys.argv[2] if len(sys.argv) > 2 else "screenshots/run164/outfits"
ids = ["iron","fire","jungle","skull","heavy","cliff","snow","royal","sky","desert"]
names = ["1. Iron Boots","2. Fire Suit","3. Jungle Ranger","4. Skull Mask","5. Heavy Armor","6. Cliff Climber","7. Snow Sledder","8. Royal Knight","9. Sky Glider","10. Desert Wanderer"]
concepts = ["01-iron-boots","02-fire-suit","03-jungle-ranger","04-skull-mask","05-heavy-armor","06-cliff-climber","07-snow-sledder","08-royal-knight","09-sky-glider","10-desert-wanderer"]
W, H, T, G = 315, 448, 28, 24
S = Image.new("RGB", (W * 6 + G, (H + T) * 5), "white")
dr = ImageDraw.Draw(S)
try: f = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 16)
except Exception: f = ImageFont.load_default()
def concept(n):
    return Image.open(f"/workspace/numera-outfits-out/{n}.jpg").convert("RGB").resize((480, 640), Image.LANCZOS).crop((15, 0, 465, 640)).resize((W, H), Image.LANCZOS)
def shot(p):
    return Image.open(p).convert("RGB").resize((W, H), Image.LANCZOS)
for i, oid in enumerate(ids):
    x0 = (i % 2) * (W * 3 + G); y0 = (i // 2) * (H + T)
    dr.text((x0 + 6, y0 + 5), f"{names[i]}   concept | in-game front | in-game back", fill="black", font=f)
    S.paste(concept(concepts[i]), (x0, y0 + T))
    S.paste(shot(f"{d}/{oid}-front.png"), (x0 + W, y0 + T))
    S.paste(shot(f"{d}/{oid}-back.png"), (x0 + 2 * W, y0 + T))
S.save(out)
print(out, S.size)
