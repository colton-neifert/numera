import sys
from PIL import Image
d, ids, views, out = sys.argv[1], sys.argv[2].split(","), sys.argv[3].split(","), sys.argv[4]
S = 0.5
ims = [[Image.open(f"{d}/{i}-{v}.png").convert("RGB") for v in views] for i in ids]
w, h = int(640*S), int(860*S)
sheet = Image.new("RGB", (w*len(views)*len(ids), h))
x = 0
for row in ims:
    for im in row:
        sheet.paste(im.resize((w, h)), (x, 0)); x += w
sheet.save(out)
