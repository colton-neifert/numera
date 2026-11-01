import sys
from rembg import remove, new_session
from PIL import Image
s = new_session("isnet-general-use")
import glob, os
for f in sorted(glob.glob("/workspace/numera-outfits-out/[01]*.jpg")):
    im = Image.open(f).convert("RGB")
    out = remove(im, session=s)
    out.save("cut/" + os.path.basename(f).replace(".jpg", ".png"))
    print(f, im.size)
