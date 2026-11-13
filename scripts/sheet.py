# python3 scripts/sheet.py OUT.jpg COLS img1 img2 ... (crop-free contact sheet, scaled to 320 wide)
import sys
from PIL import Image, ImageDraw
out, cols, fs = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
ims = [Image.open(f) for f in fs]
w = 320; h = int(ims[0].height * w / ims[0].width)
rows = (len(ims) + cols - 1) // cols
S = Image.new("RGB", (w * cols, (h + 16) * rows), "white")
d = ImageDraw.Draw(S)
for i, (f, im) in enumerate(zip(fs, ims)):
    x, y = (i % cols) * w, (i // cols) * (h + 16)
    S.paste(im.resize((w, h)), (x, y + 16)); d.text((x + 4, y + 2), f.split("/")[-1], fill="black")
S.save(out, quality=88)
