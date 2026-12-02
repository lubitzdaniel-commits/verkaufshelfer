from PIL import Image, ImageDraw, ImageFilter, ImageFont
import math
FONT='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
G1=(150,225,40,255); G2=(98,196,52,255)
def icon(size, maskable=False):
    S=size*4
    im=Image.new('RGBA',(S,S),(0,0,0,0))
    bg=Image.new('RGBA',(S,S)); g=ImageDraw.Draw(bg)
    for y in range(S):
        t=y/S; g.line([(0,y),(S,y)],fill=(int(14+8*t),int(22+10*t),int(14+6*t),255))
    mask=Image.new('L',(S,S),0); md=ImageDraw.Draw(mask)
    if maskable: md.rectangle([0,0,S,S],fill=255)
    else: md.rounded_rectangle([0,0,S-1,S-1],radius=int(S*0.22),fill=255)
    im.paste(bg,(0,0),mask)
    sc=0.58 if maskable else 0.72
    # price tag drawn on its own layer, then rotated
    T=S; tag=Image.new('RGBA',(T,T),(0,0,0,0)); d=ImageDraw.Draw(tag)
    w=T*sc; h=w*0.62; cx=cy=T/2
    x0=cx-w/2; y0=cy-h/2; pt=h*0.5  # point depth
    body=[(x0+pt,y0),(x0+w,y0),(x0+w,y0+h),(x0+pt,y0+h),(x0,cy)]
    # gradient fill via mask
    m=Image.new('L',(T,T),0); ImageDraw.Draw(m).polygon(body,fill=255)
    m=m.filter(ImageFilter.GaussianBlur(1))
    gr=Image.new('RGBA',(T,T)); gd=ImageDraw.Draw(gr)
    for y in range(T):
        t=y/T; gd.line([(0,y),(T,y)],fill=tuple(int(G1[i]*(1-t)+G2[i]*t) for i in range(3))+(255,))
    tag.paste(gr,(0,0),m)
    d=ImageDraw.Draw(tag)
    # hole
    hr=h*0.09; hx=x0+pt*0.82; d.ellipse([hx-hr,cy-hr,hx+hr,cy+hr],fill=(16,24,15,255))
    # euro sign
    f=ImageFont.truetype(FONT,int(h*0.62)); txt='€'
    bb=d.textbbox((0,0),txt,font=f); tw=bb[2]-bb[0]; th=bb[3]-bb[1]
    tx=x0+pt+(w-pt)/2-tw/2-bb[0]; ty=cy-th/2-bb[1]
    d.text((tx,ty),txt,font=f,fill=(16,24,15,255))
    tag=tag.rotate(-24,resample=Image.BICUBIC,center=(cx,cy))
    sh=Image.new('RGBA',(T,T),(0,0,0,0)); sh.paste((0,0,0,110),(0,0),tag.split()[3]); sh=sh.filter(ImageFilter.GaussianBlur(S*0.02))
    im.alpha_composite(sh,(0,int(S*0.015)))
    im.alpha_composite(tag)
    # small spark/arrow (send) top right
    d=ImageDraw.Draw(im)
    return im.resize((size,size),Image.LANCZOS)
icon(192).save('icons/icon-192.png'); icon(512).save('icons/icon-512.png')
icon(512,True).save('icons/maskable-512.png'); icon(192,True).save('icons/maskable-192.png')
icon(180,True).convert('RGB').save('icons/apple-touch-icon.png'); icon(64).save('icons/favicon.png')
