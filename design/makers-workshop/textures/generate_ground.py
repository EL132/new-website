"""Low-contrast seamless moss, soil and fallen pine needles. Requires NumPy."""
from pathlib import Path
import math, struct, zlib
import numpy as np
OUT=Path(__file__).resolve().parent
rng=np.random.default_rng(7112601)
W=H=1024

def png(name,a):
    a=np.ascontiguousarray(np.clip(a,0,255).astype(np.uint8))
    if a.ndim==2:a=np.repeat(a[...,None],3,axis=2)
    h,w,_=a.shape
    def chunk(t,d):return struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d)&0xffffffff)
    raw=b''.join(b'\0'+a[y].tobytes() for y in range(h))
    (OUT/name).write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(raw,9))+chunk(b'IEND',b''))

def noise(nx,ny):
    grid=rng.random((ny,nx));x=np.arange(W)*nx/W;y=np.arange(H)*ny/H
    xi=x.astype(int);yi=y.astype(int);fx=x-xi;fy=y-yi
    fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy)
    a=grid[yi[:,None]%ny,xi[None,:]%nx];b=grid[yi[:,None]%ny,(xi[None,:]+1)%nx]
    c=grid[(yi[:,None]+1)%ny,xi[None,:]%nx];d=grid[(yi[:,None]+1)%ny,(xi[None,:]+1)%nx]
    return (a*(1-fx)+b*fx)*(1-fy[:,None])+(c*(1-fx)+d*fx)*fy[:,None]

broad=noise(7,7);patches=noise(19,19);clumps=noise(56,56);fine=noise(220,220)
# Moss remains cool and desaturated; the soil keeps the studio's warm timber dominant.
moss=np.clip((broad*.65+patches*.35-.36)*3.3,0,1)
soil=np.array([34,43,37.]);moss_col=np.array([47,64,44.])
a=soil[None,None,:]*(1-moss[...,None])+moss_col[None,None,:]*moss[...,None]
a+=(clumps-.5)[...,None]*np.array([9,11,8])+(fine-.5)[...,None]*np.array([9,9,7])
a+=rng.normal(0,.65,(H,W,1))
height=.30+.12*moss+.085*(clumps-.5)+.045*(fine-.5)
# Needles are sparse, thin and muted, always wrapped so the image tiles cleanly.
for i in range(6500):
    cx=rng.uniform(0,W);cy=rng.uniform(0,H)
    angle=rng.uniform(0,2*math.pi);length=rng.uniform(5,20)
    dx=math.cos(angle)*length;dy=math.sin(angle)*length
    tone=np.array([65,65,43.])+rng.uniform(-7,6)
    alpha=rng.uniform(.20,.47)
    steps=max(8,int(length*2))
    t=np.linspace(-.5,.5,steps)
    xx=np.round(cx+dx*t).astype(int)%W;yy=np.round(cy+dy*t+np.sin((t+.5)*math.pi)*length*.06).astype(int)%H
    a[yy,xx]=a[yy,xx]*(1-alpha)+tone*alpha
    height[yy,xx]+=.018
# Tiny granules and low moss beads avoid a smooth photographic blur.
for i in range(21000):
    xx=int(rng.integers(W));yy=int(rng.integers(H));r=int(rng.choice([0,0,0,1]))
    tint=np.array([52,64,44.]) if moss[yy,xx]>.45 else np.array([40,43,35.])
    tint+=rng.uniform(-7,7)
    for oy in range(-r,r+1):
        for ox in range(-r,r+1):
            if ox*ox+oy*oy<=r*r:
                y=(yy+oy)%H;x=(xx+ox)%W
                a[y,x]=a[y,x]*.64+tint*.36;height[y,x]+=.009
png('forest_ground_basecolor.png',a)
png('forest_ground_roughness.png',225+(clumps-.5)*15+(fine-.5)*7-moss*5)
gx=(np.roll(height,-1,axis=1)-np.roll(height,1,axis=1))*1.7
gy=(np.roll(height,-1,axis=0)-np.roll(height,1,axis=0))*1.7
n=np.stack((-gx,gy,np.ones_like(gx)),axis=-1);n/=np.sqrt((n*n).sum(axis=-1,keepdims=True))
png('forest_ground_normal.png',(n*.5+.5)*255)
print('forest_ground_basecolor.png / forest_ground_roughness.png / forest_ground_normal.png: 1024 x 1024, seamless, sRGB / Non-Color / OpenGL +Y')
