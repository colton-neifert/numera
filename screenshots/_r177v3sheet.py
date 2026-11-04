# Run 177 HULK v3 side-by-side: target card | in-game front | in-game 3/4  -> enemies/fidelity/<sp>-v3.png
# python3 screenshots/_r177v3sheet.py <sp> <card.png> <front.png> <q34.png> "<title>"
import sys
from PIL import Image, ImageDraw, ImageFont
sp, card, front, q, title = sys.argv[1:6]
H = 640
c = Image.open(card).convert("RGB"); c = c.resize((round(c.width * H / c.height), H))
f = Image.open(front).convert("RGB").resize((H, H)); g = Image.open(q).convert("RGB").resize((H, H))
pad, top = 12, 44
W = c.width + 2 * H + 4 * pad
o = Image.new("RGB", (W, H + top + pad), (26, 24, 20))
o.paste(c, (pad, top)); o.paste(f, (2 * pad + c.width, top)); o.paste(g, (3 * pad + c.width + H, top))
d = ImageDraw.Draw(o)
try:
    font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 22)
except Exception:
    font = ImageFont.load_default()
d.text((pad, 10), title, fill=(255, 220, 140), font=font)
out = f"screenshots/run177/enemies/fidelity/{sp}-v3.png"
o.save(out)
print(out, o.size)
