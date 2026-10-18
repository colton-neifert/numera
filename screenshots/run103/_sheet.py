# Run 103: faint ease-in, before (run102, HEAD e3d6827) vs after, every 2nd rendered frame of the fall, side view.
import json
from PIL import Image, ImageDraw
b = [Image.open(f"screenshots/run102/before-faintease-{i}.jpg") for i in range(8)]
a = [Image.open(f"screenshots/run103/after-faintease-{i}.jpg") for i in range(8)]
bl = json.load(open("screenshots/run102/before-faintease.json")); al = json.load(open("screenshots/run103/after-faintease.json"))
w, h = 400, 300
S = Image.new("RGB", (w * 8, h * 2 + 30), "white"); d = ImageDraw.Draw(S)
d.text((8, 8), "Run 103 faint ease-in, side view. Top: before (worst -19.2 cm). Bottom: after (worst -1.4 cm). Label: wakeT, lowest leg point vs standing sole (cm)", fill="black")
for row, (ims, log) in enumerate([(b, bl), (a, al)]):
    for i, im in enumerate(ims):
        x, y = i * w, 30 + row * h
        S.paste(im.resize((w, h)), (x, y))
        e = log[2 * i + 1]
        d.rectangle((x, y, x + 150, y + 18), fill="black"); d.text((x + 4, y + 3), f"t {e['t']}  {e['cm']} cm", fill="red" if e["cm"] < -2 else "lime")
S.save("screenshots/run103/faintease-before-after.jpg", quality=88)
