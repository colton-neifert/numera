# Run 177 fidelity side-by-side: compendium card crop | in-game views.  python3 _fidsheet177.py out.png "Title" x0,y0,x1,y1 view1.png view2.png ...
# (crop box in the 819-wide compendium preview coordinates)
import sys
from PIL import Image, ImageDraw, ImageFont
out, title, box, *views = sys.argv[1:]
im = Image.open("screenshots/run177/enemies/compendium.png"); s = im.width / 819
card = im.crop(tuple(int(float(v) * s) for v in box.split(",")))
H = 480
card = card.resize((int(card.width * H / card.height), H))
vs = [Image.open(v).resize((H, H)) for v in views]
W = card.width + H * len(vs) + 10 * len(vs)
o = Image.new("RGB", (W, H + 50), "#1a1a1a"); d = ImageDraw.Draw(o)
try: f = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 26)
except Exception: f = None
o.paste(card, (0, 50)); x = card.width + 10
for v in vs: o.paste(v, (x, 50)); x += H + 10
d.text((10, 10), title + "   (left: compendium card · right: in-game)", fill="white", font=f)
o.save(out)
