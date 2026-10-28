# python3 _r159sheet.py out.png before_dir after_dir name1 name2 ...  -> rows of before|after
import sys
from PIL import Image, ImageDraw
out, bd, ad, *names = sys.argv[1:]
W, H = 640, 400
S = Image.new("RGB", (W * 2, H * len(names) + 30), "#222")
d = ImageDraw.Draw(S)
d.text((W // 2 - 20, 8), "BEFORE", fill="white"); d.text((W + W // 2 - 20, 8), "AFTER", fill="white")
for i, n in enumerate(names):
    for j, dr in enumerate((bd, ad)):
        try: S.paste(Image.open(f"{dr}/{n}.png").convert("RGB").resize((W, H)), (j * W, 30 + i * H))
        except Exception as e: print("miss", dr, n)
S.save(out)
