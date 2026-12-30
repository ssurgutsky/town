"""Make an approximate street backdrop from the actual views, not a survey."""
from pathlib import Path
from base64 import b64encode
import numpy as np
from PIL import Image,ImageOps,ImageFilter

root=Path(__file__).resolve().parent
def photo(name,crop):
    im=ImageOps.exif_transpose(Image.open(root/'references'/f'{name}.jpg')).convert('RGB')
    return im.resize((1024,768)).crop(crop)

street=photo('street',(145,0,954,652))
side=photo('side',(116,0,748,671))
clouds=photo('sky',(245,0,805,182)).resize((1024,500))
canvas=Image.new('RGB',(4096,1280),(113,167,211))
for i in range(4):
    canvas.paste(ImageOps.mirror(clouds) if i%2 else clouds,(i*1024,0))
arr=np.array(canvas).astype(float)
arr[320:501]=arr[320:501]*np.linspace(1,0,181)[:,None,None]+np.array([113,167,211])*np.linspace(0,1,181)[:,None,None]
for i,(im,horizon) in enumerate([(street,436),(ImageOps.mirror(street),436),
                                (ImageOps.mirror(side),391),(side,391)]):
    im=im.resize((1024,round(1024*im.height/im.width)))
    offset=914-round(horizon*im.height/(652 if i<2 else 671))
    raw=np.array(im)
    y=np.arange(1280)-offset
    layer=raw[y.clip(0,len(raw)-1)]
    amount=np.clip(y/175,0,1)[:,None,None]
    section=arr[:,1024*i:1024*i+1024]
    section[:]=section*(1-amount)+layer*amount
for edge in [0,1024,2048,3072]:
    for i in range(32):
        idx=(edge+i)%4096
        avg=(arr[:,idx]+arr[:,edge-i-1])*.5
        for x in [idx,edge-i-1]:
            arr[:,x]=avg+(arr[:,x]-avg)*i/32
for y in range(120):
    arr[y]=arr[y]*(y/120)+np.array([95,156,210])*(1-y/120)
Image.fromarray(arr.astype('uint8')).filter(ImageFilter.GaussianBlur(.65)).save(root/'street.jpg',quality=91)
data=b64encode((root/'street.jpg').read_bytes()).decode('ascii')
(root/'street.js').write_text(f'export default "data:image/jpeg;base64,{data}";\n',encoding='ascii')
