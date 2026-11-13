import sys
from PIL import Image
d=sys.argv[1]; n=sys.argv[2:]
W=Image.new('RGB',(3*450,((len(n)+2)//3)*350))
for k,f in enumerate(n): W.paste(Image.open(f'{d}/{f}.jpg').resize((450,350)),((k%3)*450,(k//3)*350))
W.save(f'{d}/sheet.jpg')
