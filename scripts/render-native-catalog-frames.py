#!/usr/bin/env python3
"""Deterministically render public approved dish cards, using local assets only."""
import hashlib,json,math,os,re,sys
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
from pathlib import Path
from PIL import Image,ImageChops,ImageDraw,ImageFont,ImageOps
import cairosvg
import numpy as np
W,H=640,480
root=Path(sys.argv[1]).resolve();target=Path(sys.argv[2]).resolve()
target.mkdir(parents=True,exist_ok=True)
jobs=json.load(sys.stdin)
assert isinstance(jobs,list) and 0<len(jobs)<=10000
font_path=Path('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf')
assert font_path.is_file(),'Approved frame typeface is required'
def font(size):return ImageFont.truetype(str(font_path),size)
def file(value,pattern):
    assert re.fullmatch(pattern,value) and '..' not in value.split('/')
    p=(root/value[1:]).resolve()
    assert p.is_relative_to(root) and p.is_file()
    return p
def open_rgba(p):
    with Image.open(p) as im:return im.convert('RGBA')
def color(value):
    assert re.fullmatch(r'#[0-9a-fA-F]{6}',value)
    return tuple(int(value[x:x+2],16) for x in (1,3,5))
def base(colors):
    im=Image.new('RGBA',(W,H),'white');d=ImageDraw.Draw(im)
    # Restrained restaurant-colored ribbon behind the cutout, never on the food.
    # Satin wave: soft tone changes along length, a narrow specular highlight
    # across the top and a deeper edge at the lower fold.
    xx,yy=np.meshgrid(np.arange(W)/(W-1),np.arange(H)/(H-1))
    top=.53+.115*np.sin(2*np.pi*(1.5*xx+.1))
    rel=(yy-top)/.06
    alpha=np.clip(np.minimum(rel,1-rel)*H*.06+.5,0,1)
    # Tone palette is tied to brand edge; white and dark inflections are subtle.
    length=np.interp(xx,[0,.22,.46,.72,1],[-.10,.16,-.05,.19,-.08])
    cross=np.interp(np.clip(rel,0,1),[0,.10,.28,.52,.85,1],[.08,.23,.05,0,-.07,-.14])
    tone=np.clip(length+cross,-.26,.36)
    col=np.array(color(colors[2]),dtype=float)
    shades=np.where(tone[...,None]>=0,col+(255-col)*tone[...,None],col*(1+tone[...,None]))
    rgba=np.dstack([np.uint8(np.clip(shades,0,255)),np.uint8(alpha*255)])
    im.alpha_composite(Image.fromarray(rgba,'RGBA'))
    d=ImageDraw.Draw(im)
    d.rounded_rectangle((1,1,W-2,H-2),radius=15,outline=color(colors[2]),width=2)
    return im

# Reject exact decoded ordinary photo duplicates, even if a WebP was
# re-encoded to evade the byte hash. Shared packaged drinks are exempt.
decoded=set()
for row in jobs:
    if row['src'].startswith('/assets/menu-item-images/beverages/'):continue
    im=open_rgba(file(row['src'],r'/assets/menu-item-images/[A-Za-z0-9_./-]+\.webp'))
    digest=hashlib.sha256(str(im.size).encode()+im.tobytes()).hexdigest()
    assert digest not in decoded,'Duplicate decoded ordinary dish photo'
    decoded.add(digest)
bases={}
for row in jobs:
    colors=tuple(row['brand']['colors']);assert len(colors)==3
    if colors not in bases:bases[colors]=base(colors)
def render(row):
    fid=row['frameId'];assert re.fullmatch(r'[a-f0-9]{64}',fid)
    brand=row['brand'];frame=bases[tuple(brand['colors'])].copy()
    photo=ImageOps.contain(open_rgba(file(row['src'],r'/assets/menu-item-images/[A-Za-z0-9_./-]+\.webp')),(1440,1440),Image.Resampling.LANCZOS)
    if row['media'] in ('masked','foreground'):
        svg=file(row['mask'],r'/assets/menu-photo-masks/[a-f0-9]{16}\.svg').read_bytes()
        assert len(svg)<500000 and not re.search(rb'(?i)<!doctype|<!entity|<script|<image|href\s*=|<foreignObject|url\(\s*[^#]',svg),'Unsafe SVG'
        mask=Image.open(BytesIO(cairosvg.svg2png(bytestring=svg,output_width=photo.width,output_height=photo.height))).convert('RGBA').getchannel('A')
        assert mask.getextrema()[1]>0
        photo.putalpha(ImageChops.multiply(photo.getchannel('A'),mask))
    else:assert row['media']=='cutout'
    bounds=photo.getchannel('A').point(lambda a:255 if a>=12 else 0).getbbox();assert bounds
    l,t,r,b=bounds;photo=photo.crop((max(0,l-2),max(0,t-2),min(photo.width,r+2),min(photo.height,b+2)))
    photo=ImageOps.contain(photo,(round(W*.97),round(H*.89)),Image.Resampling.LANCZOS)
    x=round((W-photo.width)/2);y=round(H*.55-photo.height/2)
    assert x>=0 and y>=0 and x+photo.width<=W and y+photo.height<=H
    frame.alpha_composite(photo,(x,y));d=ImageDraw.Draw(frame)
    f=font(15);mark='Afghan Eats';d.text((round(W*.95-d.textlength(mark,font=f)),round(H*.035)),mark,font=f,fill='#0d4a3a')
    out=target/(fid+'.webp');temp=target/(fid+'.tmp')
    frame.convert('RGB').save(temp,'WEBP',quality=89,method=3)
    os.replace(temp,out)
    return out.stat().st_size
with ThreadPoolExecutor(max_workers=4) as pool:
    sizes=list(pool.map(render,jobs))
print('Rendered',len(sizes),'approved 640×480 cards;',sum(sizes),'bytes')
