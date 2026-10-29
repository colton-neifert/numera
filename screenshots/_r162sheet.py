# Run 162 contact sheet: python3 screenshots/_r162sheet.py OUT.png "label=path" ... (cols=3)
import sys
from PIL import Image, ImageDraw, ImageFont
out, items = sys.argv[1], sys.argv[2:]
W, H, C = 480, 300, 3
rows = (len(items) + C - 1) // C
S = Image.new("RGB", (W * C, (H + 24) * rows), "white")
d = ImageDraw.Draw(S)
try: f = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 16)
except Exception: f = ImageFont.load_default()
for i, it in enumerate(items):
    lab, p = it.rsplit("=", 1)
    x, y = (i % C) * W, (i // C) * (H + 24)
    S.paste(Image.open(p).convert("RGB").resize((W, H)), (x, y + 24))
    d.text((x + 6, y + 3), lab, fill="black", font=f)
S.save(out)
