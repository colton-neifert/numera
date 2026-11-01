# Run 163 OUTFITS_V2 sheet: concept | in-game front | in-game back, two outfits per row.
import sys
from PIL import Image, ImageDraw, ImageFont
out = sys.argv[1]; d = sys.argv[2] if len(sys.argv) > 2 else "screenshots/run163/outfits"
ids = ["iron","fire","jungle","skull","heavy","cliff","snow","royal","sky","desert"]
names = ["1. Iron Boots","2. Fire Suit","3. Jungle Ranger","4. Skull Mask","5. Heavy Armor","6. Cliff Climber","7. Snow Sledder","8. Royal Knight","9. Sky Glider","10. Desert Wanderer"]
concepts = ["01-iron-boots","02-fire-suit","03-jungle-ranger","04-skull-mask","05-heavy-armor","06-cliff-climber","07-snow-sledder","08-royal-knight","09-sky-glider","10-desert-wanderer"]
W, H, T = 230, 358, 26
S = Image.new("RGB", (W * 6 + 20, (H + T) * 5), "white")
dr = ImageDraw.Draw(S)
try: f = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 15)
except Exception: f = ImageFont.load_default()
def fit(im):
    im = im.convert("RGB"); r = min(W / im.width, H / im.height)
    im = im.resize((int(im.width * r), int(im.height * r)))
    c = Image.new("RGB", (W, H), "#202024"); c.paste(im, ((W - im.width) // 2, (H - im.height) // 2)); return c
for i, oid in enumerate(ids):
    x0 = (i % 2) * (W * 3 + 20); y0 = (i // 2) * (H + T)
    dr.text((x0 + 6, y0 + 4), f"{names[i]}   concept | front | back", fill="black", font=f)
    S.paste(fit(Image.open(f"/workspace/numera-outfits-out/{concepts[i]}.jpg")), (x0, y0 + T))
    S.paste(fit(Image.open(f"{d}/{oid}-front.png")), (x0 + W, y0 + T))
    S.paste(fit(Image.open(f"{d}/{oid}-back.png")), (x0 + 2 * W, y0 + T))
S.save(out)
