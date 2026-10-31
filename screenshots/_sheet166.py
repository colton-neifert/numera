# Contact sheet: python3 screenshots/_sheet166.py OUT.png "Title" img1:label1 img2:label2 ...  (3 per row)
import sys
from PIL import Image, ImageDraw, ImageFont
out, title, items = sys.argv[1], sys.argv[2], [a.split(":", 1) for a in sys.argv[3:]]
W, H, cols = 480, 300, 3
rows = (len(items) + cols - 1) // cols
sheet = Image.new("RGB", (W * cols, 40 + rows * (H + 26)), "#1b1f24")
d = ImageDraw.Draw(sheet)
try:
    f = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 15)
    ft = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 19)
except Exception:
    f = ft = ImageFont.load_default()
d.text((10, 9), title, fill="#ffe9a8", font=ft)
for i, (p, lab) in enumerate(items):
    x, y = (i % cols) * W, 40 + (i // cols) * (H + 26)
    im = Image.open(p).convert("RGB").resize((W - 6, H - 6))
    sheet.paste(im, (x + 3, y + 3))
    d.text((x + 6, y + H + 3), lab, fill="#e8eef6", font=f)
sheet.save(out)
print(out, sheet.size)
