import sys
from PIL import Image, ImageDraw
out, a, b, ta, tb = sys.argv[1:6]
A=Image.open(a).convert('RGB'); B=Image.open(b).convert('RGB')
W=A.width; s=Image.new('RGB',(W*2+10,A.height+40),'#222'); s.paste(A,(0,40)); s.paste(B,(W+10,40))
d=ImageDraw.Draw(s); d.text((10,12),ta,fill='white'); d.text((W+20,12),tb,fill='white'); s.save(out,quality=85)
