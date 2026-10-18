# Run 105: jump -> landing, side view, before (top) vs after (bottom), every 2nd rendered frame (first 8 shots).
import json
from PIL import Image, ImageDraw
w, h = 400, 300
S = Image.new("RGB", (w * 8, h * 2 + 26), "white"); d = ImageDraw.Draw(S)
d.text((6, 7), "Run 105 landing: top before (worst -11.1 cm), bottom after (worst -5.6 cm). Label: frame, lowest leg point vs standing sole cm", fill="black")
for row, tag in enumerate(["before", "diag2"]):
    log = json.load(open(f"screenshots/run105/{tag}-jump.json"))
    for i in range(8):
        x, y = i * w, 26 + row * h
        S.paste(Image.open(f"screenshots/run105/{tag}-jump-{i}.jpg").resize((w, h)), (x, y))
        e = log[2 * i]; c = round(e["cm"] + 22.8, 1)
        d.rectangle((x, y, x + 170, y + 16), fill="black"); d.text((x + 4, y + 3), f"f{e['i']} {'ground' if e['gr'] else 'air'} {c} cm", fill="red" if c < -2 else "lime")
S.save("screenshots/run105/landing-before-after.jpg", quality=86)
