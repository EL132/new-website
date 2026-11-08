"""Procedural workshop textures. Run using Blender's bundled Python (requires numpy)."""
from pathlib import Path
import math, struct, zlib
import numpy as np

OUT = Path(__file__).resolve().parent
rng = np.random.default_rng(20261107)

def png(name, a):
    a = np.ascontiguousarray(np.clip(a, 0, 255).astype(np.uint8))
    if a.ndim == 2:
        a = np.repeat(a[...,None], 3, axis=2)
    h,w,_ = a.shape
    def chunk(kind,data):
        return struct.pack('>I',len(data))+kind+data+struct.pack('>I',zlib.crc32(kind+data)&0xffffffff)
    raw=b''.join(b'\0'+a[row].tobytes() for row in range(h))
    (OUT/name).write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(raw,9))+chunk(b'IEND',b''))

def noise(w,h,nx,ny):
    grid=rng.random((ny,nx))
    x=np.arange(w)*nx/w; y=np.arange(h)*ny/h
    xi=np.floor(x).astype(int); yi=np.floor(y).astype(int)
    fx=x-xi; fy=y-yi
    fx=fx*fx*(3-2*fx); fy=fy*fy*(3-2*fy)
    a=grid[yi[:,None]%ny,xi[None,:]%nx]
    b=grid[yi[:,None]%ny,(xi[None,:]+1)%nx]
    c=grid[(yi[:,None]+1)%ny,xi[None,:]%nx]
    d=grid[(yi[:,None]+1)%ny,(xi[None,:]+1)%nx]
    return (a*(1-fx)+b*fx)*(1-fy[:,None])+(c*(1-fx)+d*fx)*fy[:,None]

def normals(name,height,strength):
    gx=(np.roll(height,-1,axis=1)-np.roll(height,1,axis=1))*strength
    gy=(np.roll(height,-1,axis=0)-np.roll(height,1,axis=0))*strength
    n=np.stack((-gx,gy,np.ones_like(gx)),axis=-1)
    n/=np.sqrt((n*n).sum(axis=-1,keepdims=True))
    png(name,(n*.5+.5)*255)

# Wood textures have grain parallel to image Y / UV V, and seamless periodic edges.
w=h=1024
x,y=np.meshgrid(np.arange(w)/w,np.arange(h)/h)
warp=(noise(w,h,7,4)-.5)*2.6+(noise(w,h,17,6)-.5)*.55
phase=x*53+warp+.7*np.sin(2*np.pi*y)
annual=np.sin(2*np.pi*phase)
latewood=np.exp(-((annual+.65)/.27)**2)
fibers=np.exp(-(np.sin(2*np.pi*(x*254+warp*.7+(noise(w,h,37,12)-.5)*1.7))/.16)**2)
broad=noise(w,h,8,3)-.5
fine=noise(w,h,250,145)-.5
micro=rng.normal(0,1,(h,w))
wood_height=.50-.16*latewood-.045*fibers+.04*fine
for name,base,tone in [('honey',(190,130,67),(26,22,16)),('walnut',(111,68,40),(24,16,10))]:
    val=-latewood*.44-fibers*.12+broad*.63+fine*.12+micro*.012
    rgb=np.array(base)[None,None,:]+val[...,None]*np.array(tone)[None,None,:]*3.0
    # Fine pale grain flecks prevent flat, evenly shaded boards.
    rgb += (np.maximum(fine-.27,0)*12)[...,None]
    png(f'wood_{name}_basecolor.png',rgb)
    png(f'wood_{name}_roughness.png',np.clip(174+latewood*30+fine*13,0,255))
    normals(f'wood_{name}_normal.png',wood_height,1.25)

# Maroon knitted fabric: small rows of interlocking V-shaped yarn.
w=h=512
x,y=np.meshgrid(np.arange(w)/w,np.arange(h)/h)
u=(x*32)%1-.5; v=(y*24)%1
limb=.38*(1-v)
dist=np.abs(np.abs(u)-limb)
yarn=np.exp(-(dist/.091)**2)
shadow=np.exp(-((dist-.105)/.043)**2)
thread=np.sin((u*17+v*34)*2*np.pi)*.035
fabric_noise=noise(w,h,96,96)-.5
cloth_h=.37+yarn*.23-shadow*.08+fabric_noise*.025+thread*yarn
rgb=np.zeros((h,w,3))+np.array([96,33,46])
rgb+=(yarn*.23-shadow*.18+fabric_noise*.11+thread*yarn)[...,None]*np.array([65,32,38])
png('cloth_maroon_knit_basecolor.png',rgb)
png('cloth_maroon_knit_roughness.png',220+fabric_noise*12-yarn*8)
normals('cloth_maroon_knit_normal.png',cloth_h,1.7)

# Pine bark: elongated, angular plates split by irregular dark fissures.
w=h=512
x,y=np.meshgrid(np.arange(w)/w,np.arange(h)/h)
nearest=np.full((h,w),1e9);second=np.full((h,w),1e9);cell=np.zeros((h,w),dtype=int)
colors=[]
for j in range(6):
    for i in range(14):
        cx=(i+.2+rng.random()*.6)/14;cy=(j+.15+rng.random()*.7)/6
        dx=np.abs(x-cx);dx=np.minimum(dx,1-dx)
        dy=np.abs(y-cy);dy=np.minimum(dy,1-dy)*.45
        d=(dx*512)**2+(dy*512)**2
        closer=d<nearest
        second=np.where(closer,nearest,np.minimum(second,d))
        nearest=np.minimum(nearest,d);cell=np.where(closer,len(colors),cell)
        colors.append(rng.uniform(-13,13))
edge=np.sqrt(second)-np.sqrt(nearest)
warp=(noise(w,h,15,22)-.5)*1.8
edge=np.maximum(0,edge+warp)
crack=np.exp(-(edge/1.6)**2)
relief=1-np.exp(-edge/5)
plate=np.array(colors)[cell]
fine=noise(w,h,135,120)-.5
scales=noise(w,h,64,85)-.5
grain=np.sin(2*np.pi*(x*130+(noise(w,h,22,5)-.5)*2))
barkh=.15+relief*.4+scales*.07+grain*.012+fine*.03
val=(relief-.5)*30+plate+scales*25+fine*16-crack*42+grain*2
bark=np.array([113,83,56])[None,None,:]+val[...,None]*np.array([1,.87,.72])
bark += (noise(w,h,11,16)-.5)[...,None]*np.array([15,20,13])
png('pine_bark_basecolor.png',bark)
png('pine_bark_roughness.png',225-relief*13+scales*13)
normals('pine_bark_normal.png',barkh,2.0)

# Simple NumPy rasterizer for clean, deliberately pixel-art monitor art.
class Canvas:
    def __init__(self,w,h,bg): self.w=w;self.h=h;self.a=np.tile(np.array(bg,dtype=float),(h,w,1))
    def rect(self,x0,y0,x1,y1,c):
        self.a[max(0,min(self.h,int(y0))):max(0,min(self.h,int(y1))),max(0,min(self.w,int(x0))):max(0,min(self.w,int(x1)))]=c
    def poly(self,pts,c):
        for yy in range(max(0,math.floor(min(p[1] for p in pts))),min(self.h,math.ceil(max(p[1] for p in pts))+1)):
            scan=yy+.5; intersections=[]
            for a,b in zip(pts,pts[1:]+pts[:1]):
                if (a[1]<=scan<b[1]) or (b[1]<=scan<a[1]):
                    intersections.append(a[0]+(scan-a[1])*(b[0]-a[0])/(b[1]-a[1]))
            intersections.sort()
            for left,right in zip(intersections[::2],intersections[1::2]): self.rect(math.ceil(left-.5),yy,math.ceil(right-.5),yy+1,c)
    def circle(self,cx,cy,r,c):
        xx,yy=np.meshgrid(np.arange(self.w),np.arange(self.h));mask=(xx-cx)**2+(yy-cy)**2<=r*r;self.a[mask]=c
    def line(self,pts,c,width=1):
        for aa,bb in zip(pts,pts[1:]):
            a=np.array(aa);b=np.array(bb);steps=max(1,int(np.max(np.abs(a-b))*2))
            for t in np.linspace(0,1,steps):
                p=a+(b-a)*t; self.circle_local(p[0],p[1],width*.5,c)
    def circle_local(self,cx,cy,r,c):
        x0=max(0,int(cx-r));x1=min(self.w,int(cx+r)+2);y0=max(0,int(cy-r));y1=min(self.h,int(cy+r)+2)
        xx,yy=np.meshgrid(np.arange(x0,x1),np.arange(y0,y1)); mask=(xx-cx)**2+(yy-cy)**2<=r*r
        region=self.a[y0:y1,x0:x1];region[mask]=c

c=Canvas(256,160,[228,211,173])
# Restrained peach-to-cream sky.
for yy in range(95):
    t=yy/95;c.rect(0,yy,256,yy+1,np.array([148,177,169])*(1-t)+np.array([239,205,158])*t)
c.circle(196,38,14,[246,218,163]); c.circle(196,38,10,[250,224,172])
# Small horizontal pixel clouds.
for xx,yy,ww in [(18,24,34),(33,21,12),(148,19,20),(158,16,13),(215,63,27),(222,60,13)]:c.rect(xx,yy,xx+ww,yy+2,[218,209,176])
c.poly([(0,79),(24,59),(47,75),(77,36),(101,68),(131,51),(163,79),(191,63),(227,81),(256,67),(256,160),(0,160)],[101,145,142])
c.poly([(41,81),(77,36),(101,68),(92,65),(85,65),(80,55),(74,62),(68,61),(61,73)],[216,215,184])
c.poly([(63,71),(77,36),(73,60),(76,57),(79,66),(84,64),(92,65),(101,68),(88,72),(80,67)],[168,190,174])
c.poly([(0,96),(25,78),(47,91),(72,76),(102,94),(132,68),(163,96),(191,80),(228,96),(256,88),(256,160),(0,160)],[65,119,121])
c.poly([(110,94),(132,68),(145,81),(137,79),(130,85),(125,82)],[167,187,166])
c.poly([(0,109),(33,98),(70,109),(104,101),(137,110),(165,100),(201,108),(232,101),(256,110),(256,160),(0,160)],[40,91,93])
# Lake is broken into quiet bands that catch the sunrise.
c.poly([(75,111),(185,111),(211,137),(242,160),(21,160),(55,137)],[80,132,125])
for yy in range(114,160,4):
    span=int((yy-109)*.9+15);cx=140+int(6*math.sin(yy*.2));c.rect(cx-span//2,yy,cx+span//2,yy+1,[139,163,137])
for xx,yy,ww in [(91,123,19),(143,128,22),(108,139,39),(56,150,26),(166,151,31),(119,117,12)]:c.rect(xx,yy,xx+ww,yy+1,[193,186,144])

def pine(cx,base,height,col):
    c.rect(cx-1,base-height*.58,cx+1,base,col)
    for f,spread in [(.98,.13),(.77,.22),(.55,.3)]:
        top=base-height*f;bottom=top+height*.48
        c.poly([(cx,top),(cx-height*spread,bottom),(cx+height*spread,bottom)],col)
# Distant trees form a jagged shoreline.
for cx in range(-3,260,5):
    if 74<cx<184:continue
    ht=int(rng.integers(9,22));pine(cx,120,ht,[29,77,79])
# Near forest framing, with subtle lit needles.
for cx,base,ht in [(-2,159,70),(15,162,48),(35,165,60),(52,164,37),(226,166,54),(246,163,78),(265,162,58)]:
    pine(cx,base,ht,[20,60,62]);
    if cx>0 and cx<256:c.poly([(cx,base-ht*.94),(cx-ht*.05,base-ht*.62),(cx-ht*.19,base-ht*.49),(cx-ht*.04,base-ht*.51)],[40,85,80])
c.poly([(0,153),(21,147),(53,154),(77,160),(0,160)],[27,63,59])
c.poly([(197,160),(226,150),(256,153),(256,160)],[26,62,58])
# Warm shoreline grass pixels.
for i in range(34):
    xx=int(rng.integers(0,256)); yy=int(rng.integers(153,160))
    if xx<67 or xx>218:c.rect(xx,yy,xx+1,yy+int(rng.integers(1,3)),[109,133,94])
png('monitor_forest_landscape.png',np.repeat(np.repeat(c.a,4,axis=0),4,axis=1))

# Original graphing interface with black ink curves on warm paper.
c=Canvas(640,400,[244,240,225])
c.rect(0,0,640,26,[222,228,213]);c.rect(0,26,153,400,[235,233,218]);c.rect(152,26,154,400,[198,204,189])
# Bitmap font intentionally simple; no third-party logo/font assets.
FONT={
'A':['01110','10001','10001','11111','10001','10001','10001'],'C':['01111','10000','10000','10000','10000','10000','01111'],
'E':['11111','10000','10000','11110','10000','10000','11111'],'F':['11111','10000','10000','11110','10000','10000','10000'],
'G':['01111','10000','10000','10111','10001','10001','01111'],'H':['10001','10001','10001','11111','10001','10001','10001'],
'I':['111','010','010','010','010','010','111'],'L':['10000','10000','10000','10000','10000','10000','11111'],
'N':['10001','11001','10101','10011','10001','10001','10001'],'O':['01110','10001','10001','10001','10001','10001','01110'],
'P':['11110','10001','10001','11110','10000','10000','10000'],'R':['11110','10001','10001','11110','10100','10010','10001'],
'S':['01111','10000','10000','01110','00001','00001','11110'],'T':['11111','00100','00100','00100','00100','00100','00100'],
'U':['10001','10001','10001','10001','10001','10001','01110'],'V':['10001','10001','10001','10001','10001','01010','00100'],
'X':['10001','10001','01010','00100','01010','10001','10001'],'Y':['10001','10001','01010','00100','00100','00100','00100'],
'0':['01110','10001','10011','10101','11001','10001','01110'],'1':['010','110','010','010','010','010','111'],
'2':['01110','10001','00001','00010','00100','01000','11111'],'3':['11110','00001','00001','01110','00001','00001','11110'],
'4':['10010','10010','10010','11111','00010','00010','00010'],'5':['11111','10000','10000','11110','00001','00001','11110'],
'6':['01110','10000','10000','11110','10001','10001','01110'],'7':['11111','00001','00010','00100','01000','01000','01000'],
'8':['01110','10001','10001','01110','10001','10001','01110'],'9':['01110','10001','10001','01111','00001','00001','01110'],
'=':['00000','00000','11111','00000','11111','00000','00000'],'+':['00000','00100','00100','11111','00100','00100','00000'],
'-':['00000','00000','00000','11111','00000','00000','00000'],'.':['0','0','0','0','0','1','1'],
'(':['001','010','100','100','100','010','001'],')':['100','010','001','001','001','010','100'],
'^':['00100','01010','10001','00000','00000','00000','00000'],' ':['000','000','000','000','000','000','000']}
def text(s,x,y,scale=1,col=(50,63,56)):
    for ch in s.upper():
        glyph=FONT.get(ch,FONT[' ']);
        for j,row in enumerate(glyph):
            for i,v in enumerate(row):
                if v=='1':c.rect(x+i*scale,y+j*scale,x+(i+1)*scale,y+(j+1)*scale,col)
        x+=(len(glyph[0])+1)*scale
text('GRAPH',14,8,1);text('FUNCTIONS',14,46,1)
# Small corner buttons and orderly input rows.
for yy,expr in [(82,'Y = SIN(X)'),(142,'Y = X^2 - 3')]:
    c.rect(9,yy-12,145,yy+32,[245,242,229]);c.rect(9,yy+31,145,yy+32,[207,211,195]);c.circle(20,yy+4,4,[43,73,63]);text(expr,31,yy,1)
text('+',16,203,2)
# Grid origin shifted right for a balanced sine and parabola composition.
origin=(388,231);s=33
for xx in range(154,640):
    delta=(xx-origin[0])%s
    if delta==0:c.rect(xx,26,xx+1,400,[207,212,195])
    elif delta==s//2:c.rect(xx,26,xx+1,400,[230,230,212])
for yy in range(26,400):
    delta=(yy-origin[1])%s
    if delta==0:c.rect(154,yy,640,yy+1,[207,212,195])
    elif delta==s//2:c.rect(154,yy,640,yy+1,[230,230,212])
c.rect(154,origin[1],640,origin[1]+1,[83,91,75]);c.rect(origin[0],26,origin[0]+1,400,[83,91,75])
for n in range(-6,8):
    xx=origin[0]+n*s
    if xx>165 and xx<625 and n:text(str(n),xx-3,origin[1]+8,1,(117,124,104))
for n in range(-4,6):
    yy=origin[1]-n*s
    if yy>39 and yy<388 and n:text(str(n),origin[0]+7,yy-3,1,(117,124,104))
# Curves are monochrome ink; the second uses a softer gray.
points=[]
for xx in np.linspace(154,639,1200):
    xv=(xx-origin[0])/s;points.append((xx,origin[1]-math.sin(xv)*s*1.55))
c.line(points,[29,47,39],2.8)
points=[]
for xx in np.linspace(300,475,600):
    xv=(xx-origin[0])/s; yy=origin[1]-(xv*xv-3)*s
    if 27<yy<399:points.append((xx,yy))
    else:
        if points:c.line(points,[94,107,87],2);points=[]
if points:c.line(points,[94,107,87],2)
# Zoom buttons retain the quiet green monochrome palette.
for yy in [45,75]:
    c.rect(606,yy,630,yy+24,[235,237,219]);c.rect(611,yy+11,625,yy+13,[72,87,68])
c.rect(617,50,619,64,[72,87,68])
png('monitor_graph_functions.png',c.a)

(OUT/'README.txt').write_text('''Original procedural textures generated locally; no external assets.\n\nBase color textures are sRGB. Roughness and normal maps are Non-Color data.\nAll material texture maps tile seamlessly. Wood grain and bark fissures run along image Y / UV V. Honey and walnut share grain details, which helps mixed timber feel cohesive.\nNormal maps use tangent-space OpenGL (+Y); texture raster top is positive green slope, corresponding to increasing UV V.\n\nwood_honey_basecolor.png / wood_walnut_basecolor.png: 1024 x 1024\nwood_*_roughness.png / wood_*_normal.png: matching maps\ncloth_maroon_knit_basecolor.png: 512 x 512; fine ribbed V-knit\ncloth_maroon_knit_roughness.png / cloth_maroon_knit_normal.png: matching maps\npine_bark_basecolor.png: 512 x 512; longitudinal pine bark plates\npine_bark_roughness.png / pine_bark_normal.png: matching maps\nmonitor_forest_landscape.png: 1024 x 640; original 256 x 160 pixel artwork scaled 4x nearest-neighbor; image top is sky\nmonitor_graph_functions.png: 640 x 400; original graph interface; image top is header\n\nFor monitor UVs, UV (0,0) is the lower-left image corner; U moves right and V moves up. Set screen emissive strength modestly (0.5-1.0) to retain pixels and warm-paper background.\n''')
print('\n'.join(str(p) for p in sorted(OUT.glob('*.png'))))
