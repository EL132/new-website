"""Editable cloth and botanical geometry helpers for the workshop scene.

build_hoodie(collection, x, y, z, cloth_material, cream_material)
    Front-up sweatshirt, hem toward -Y and hood toward +Y.  About 1.2 x 1.05 m.
    z is the supporting tabletop height. Returns all newly created objects.
"""
import bpy
import math
import random
from mathutils import Vector

_PI = math.pi

def _mesh(collection, name, verts, faces, material, uvs=None, subd=0, thickness=0, inner=None):
    data=bpy.data.meshes.new(name+' · geometry')
    data.from_pydata(verts,[],faces);data.update()
    obj=bpy.data.objects.new(name,data);collection.objects.link(obj)
    data.materials.append(material)
    if inner is not None:data.materials.append(inner)
    for poly in data.polygons:poly.use_smooth=True
    if uvs:
        uv=data.uv_layers.new(name='Fabric UV')
        for poly in data.polygons:
            for li,vi in zip(poly.loop_indices,poly.vertices):uv.data[li].uv=uvs[vi]
    if subd:
        mod=obj.modifiers.new('Soft cloth subdivision','SUBSURF');mod.levels=subd;mod.render_levels=subd
    if thickness:
        mod=obj.modifiers.new('Actual fabric thickness','SOLIDIFY');mod.thickness=thickness;mod.offset=-.5;mod.use_even_offset=True
        if inner is not None:mod.material_offset=1;mod.material_offset_rim=1
    return obj

def _grid(collection,name,nu,nv,fn,material,subd=1,thickness=.004,inner=None):
    verts=[];uvs=[];faces=[]
    for j in range(nv+1):
        for i in range(nu+1):
            u=i/nu;v=j/nv;verts.append(fn(u,v));uvs.append((u,v))
    for j in range(nv):
        for i in range(nu):
            a=j*(nu+1)+i;faces.append((a,a+1,a+nu+2,a+nu+1))
    return _mesh(collection,name,verts,faces,material,uvs,subd,thickness,inner)

def _curve(collection,name,points,material,radius=.002,cyclic=False,resolution=3):
    data=bpy.data.curves.new(name+' · path','CURVE');data.dimensions='3D';data.resolution_u=resolution
    data.bevel_depth=radius;data.bevel_resolution=2
    spline=data.splines.new('BEZIER');spline.bezier_points.add(len(points)-1)
    for p,co in zip(spline.bezier_points,points):
        p.co=co;p.handle_left_type='AUTO';p.handle_right_type='AUTO'
    spline.use_cyclic_u=cyclic
    obj=bpy.data.objects.new(name,data);collection.objects.link(obj);data.materials.append(material)
    return obj

def _shade_material(source,name,factor):
    mat=source.copy();mat.name=name
    mat.diffuse_color=tuple(c*factor for c in source.diffuse_color[:3])+(source.diffuse_color[3],)
    if mat.use_nodes:
        bsdf=mat.node_tree.nodes.get('Principled BSDF')
        if bsdf:
            # A texture can still feed the outer cloth; lining is a quiet solid color.
            for link in list(bsdf.inputs['Base Color'].links):mat.node_tree.links.remove(link)
            bsdf.inputs['Base Color'].default_value=mat.diffuse_color
            bsdf.inputs['Roughness'].default_value=.92
    return mat

def build_hoodie(collection, x, y, z, cloth_material, cream_material):
    """Create individually editable front-up draped cloth pieces; return objects.

    UV U runs across the garment and V runs toward its hood. A subtle knitted
    color/normal material works well; these meshes supply the larger soft folds.
    """
    made=[]
    def world(p):return (x+p[0],y+p[1],z+p[2])
    def add(o):made.append(o);return o
    def cr(name,pts,rad=.002,mat=None,cyclic=False):
        return add(_curve(collection,'hoodie · '+name,[world(p) for p in pts],mat or cloth_material,rad,cyclic))
    lining=_shade_material(cloth_material,'hoodie · shadowed inner burgundy',.55)
    seam_mat=_shade_material(cloth_material,'hoodie · tonal burgundy stitching',1.12)
    def body_height(xx,yy):
        # Large relaxed folds, plus smaller diagonal creases from the armholes.
        zz=.032+.025*math.exp(-((xx/.29)**4+((yy+.06)/.39)**4))
        zz+=.017*math.exp(-((xx+.105+.045*math.sin(yy*7))/.033)**2)*math.exp(-((yy+.05)/.31)**2)
        zz+=.012*math.exp(-((xx-.19+.075*math.sin(yy*6))/.025)**2)*math.exp(-((yy+.17)/.23)**2)
        zz+=.008*math.sin(yy*28+xx*16)*math.exp(-((abs(xx)-.245)/.07)**2)*math.exp(-((yy+.02)/.35)**2)
        zz+=.003*math.sin(xx*38+yy*15)*math.sin(yy*19)
        return zz
    def torso(u,v):
        q=2*u-1
        width=.303+.031*math.sin(v*_PI)-.009*v
        xx=q*width
        ytop=.226+.077*math.exp(-((abs(q)-.37)/.25)**2)-.018*math.exp(-(q/.22)**2)
        yy=-.415+v*(ytop+.415)
        yy+=.005*math.sin(q*7+1)*(1-v)**3
        return world((xx,yy,body_height(xx,yy)))
    add(_grid(collection,'hoodie · softly draped torso',28,36,torso,cloth_material,1,.006,lining))
    # Cut-and-sewn raglan seams follow the shoulders rather than rigid straight bars.
    for side in [-1,1]:
        pts=[]
        for i in range(13):
            t=i/12;xx=side*(.12+.17*t);yy=.28-.23*t
            pts.append((xx,yy,body_height(xx,yy)+.0035))
        cr(('left' if side>0 else 'right')+' shoulder raglan stitch',pts,.0013,seam_mat)
    # Flattened, bent, tapered sleeve surfaces with their own gravity and elbow folds.
    for side in [-1,1]:
        label='left' if side>0 else 'right'
        asym=.012 if side>0 else -.014
        def center(t):
            return Vector((side*(.283+.252*t+.030*math.sin(t*_PI)), .202-.553*t+asym*math.sin(t*_PI), .049-.013*t+.008*math.sin(t*_PI)))
        def sleeve(u,t):
            theta=2*_PI*u;p=center(t)
            tangent=(center(min(1,t+.005))-center(max(0,t-.005))).normalized()
            lateral=Vector((-tangent.y,tangent.x,0)).normalized()
            width=.118*(1-t)+.071*t
            width*=1+.075*math.sin(t*7*_PI+.6)
            thick=.034*(1-t)+.023*t
            radial=1+.055*math.sin(t*9*_PI+theta*1.7)+.03*math.sin(t*17*_PI-theta*2.1)
            # Wrinkles are surface corrugations, never separate tube-like seams.
            lateral_dist=math.cos(theta)*width*radial
            top=math.sin(theta)*thick*(1+.17*math.sin(t*10*_PI+theta))
            p+=lateral*lateral_dist+Vector((0,0,top))
            p.z+=.008*math.sin(t*8*_PI+theta*.6)*math.sin(_PI*t)**2*max(0,math.sin(theta))
            return world(p)
        # Wrap-around faces close the fabric volume without primitive cylinders.
        verts=[];uvs=[];faces=[];nu=28;nv=30
        for j in range(nv+1):
            for i in range(nu):verts.append(sleeve(i/nu,j/nv));uvs.append((i/nu,j/nv))
        for j in range(nv):
            for i in range(nu):
                ni=(i+1)%nu;a=j*nu+i;b=j*nu+ni
                faces.append((a,b,b+nu,a+nu))
        add(_mesh(collection,'hoodie · '+label+' sleeve with elbow folds',verts,faces,cloth_material,uvs,1,.003))
        # A soft flattened cuff opens at the wrist, and its ribs follow the fabric.
        p0=center(1);direction=(center(1)-center(.99)).normalized();lateral=Vector((-direction.y,direction.x,0)).normalized()
        def cuff(u,v):
            theta=2*_PI*u
            p=p0+direction*(v*.078)
            width=.071*(1-.045*math.sin(v*_PI));thick=.023
            rib=1+.032*math.cos(theta*26)
            p+=lateral*(math.cos(theta)*width*rib)+Vector((0,0,math.sin(theta)*thick*rib))
            return world(p)
        verts=[];uvs=[];faces=[];nu=52;nv=5
        for j in range(nv+1):
            for i in range(nu):verts.append(cuff(i/nu,j/nv));uvs.append((i/nu,j/nv))
        for j in range(nv):
            for i in range(nu):
                a=j*nu+i;b=j*nu+(i+1)%nu;faces.append((a,b,b+nu,a+nu))
        add(_mesh(collection,'hoodie · '+label+' soft rib knit cuff',verts,faces,cloth_material,uvs,1,.005,lining))
        for v,name in [(0,'cuff attachment seam'),(1,'cuff rolled edge')]:
            pts=[]
            for i in range(33):
                pp=Vector(cuff(i/32,v))-Vector((x,y,z));pts.append(tuple(pp))
            cr(label+' '+name,pts,.0017,seam_mat,True)
    # Ribbed hem is a waved strip with softly rolled edges.
    def hem(u,v):
        xx=(u*2-1)*(.304+.003*math.sin(v*_PI))
        yy=-.461+.070*v+.005*math.sin(u*7+1)
        zz=.029+.007*math.sin(v*_PI)+.0021*math.cos(u*2*_PI*45)+.002*math.sin(u*19)
        return world((xx,yy,zz))
    add(_grid(collection,'hoodie · supple rib knit waistband',90,7,hem,cloth_material,1,.006,lining))
    for vv,label in [(0,'waistband rolled edge'),(1,'waistband attachment stitch')]:
        pts=[tuple(Vector(hem(i/40,vv))-Vector((x,y,z))) for i in range(41)]
        cr(label,pts,.0015,seam_mat)
    # Hood is a folded cloth shell with a true open face, not a closed ring.
    def hood(u,t):
        theta=_PI*u
        k=math.sqrt(max(.0004,1-t*t))
        width=.184*k;height=.116*k
        xx=math.cos(theta)*width*(1+.025*math.sin(t*13+theta*2))
        yy=.275+.331*t+.009*math.sin(theta)*math.sin(t*7)
        zz=.034+height*math.sin(theta)
        zz+=.006*math.sin(theta*5+t*12)*math.sin(theta)*math.sin(t*_PI)
        zz+=.010*math.exp(-((theta-.7)/.23)**2)*math.sin(t*_PI)
        return world((xx,yy,zz))
    add(_grid(collection,'hoodie · folded open hood cloth shell',32,30,hood,cloth_material,1,.007,lining))
    # The hood underside is dark fabric visible through its forward-facing opening.
    def hood_floor(u,v):
        q=u*2-1;yy=.292+.29*v;ww=.168*math.sqrt(max(.02,1-v*v))
        return world((q*ww,yy,.032+.006*(1-q*q)*math.sin(v*_PI)))
    add(_grid(collection,'hoodie · hood inner fabric on tabletop',22,20,hood_floor,lining,1,.003))
    rim=[tuple(Vector(hood(i/40,0))-Vector((x,y,z))) for i in range(41)]
    cr('hood folded face opening',rim,.0055)
    rim2=[(p[0],p[1]+.007,p[2]+.001) for p in rim]
    cr('hood opening double stitch',rim2,.0013,seam_mat)
    # Center back hood seam follows the fabric ridge.
    back=[tuple(Vector(hood(.5,.04+i*.92/20))-Vector((x,y,z))) for i in range(21)]
    cr('hood center back seam',back,.0014,seam_mat)
    # Kangaroo pocket is a loose overlaid cloth panel, with actual open hand edges.
    def pocket(u,v):
        q=u*2-1;xx=q*(.237-.061*v);yy=-.348+.215*v
        zz=body_height(xx,yy)+.006+.010*(1-q*q)*math.sin(v*_PI)+.003*math.sin(q*10+v*7)*math.sin(v*_PI)
        return world((xx,yy,zz))
    add(_grid(collection,'hoodie · loose kangaroo pocket fabric',26,18,pocket,cloth_material,1,.003,lining))
    for label,coords in [('pocket lower stitched edge',[(i/32,0) for i in range(33)]),('pocket upper stitched edge',[(i/24,1) for i in range(25)]),('left pocket hand opening',[(1,i/16) for i in range(17)]),('right pocket hand opening',[(0,i/16) for i in range(17)])]:
        pts=[]
        for uu,vv in coords:
            pp=Vector(pocket(uu,vv))-Vector((x,y,z));pp.z+=.0015;pts.append(tuple(pp))
        cr(label,pts,.0016,seam_mat)
    # Round left chest patch conforms to the folds; it stays clearly circular.
    pcx=.171;pcy=.057;pr=.052
    verts=[world((pcx,pcy,body_height(pcx,pcy)+.0045))];uvs=[(.5,.5)];faces=[];rings=6;segments=48
    for j in range(1,rings+1):
        rr=pr*j/rings
        for i in range(segments):
            th=2*_PI*i/segments;xx=pcx+rr*math.cos(th);yy=pcy+rr*math.sin(th)
            verts.append(world((xx,yy,body_height(xx,yy)+.0045+.0007*math.cos(th*7)*j/rings)))
            uvs.append((.5+.5*(j/rings)*math.cos(th),.5+.5*(j/rings)*math.sin(th)))
    for i in range(segments):faces.append((0,1+i,1+(i+1)%segments))
    for j in range(rings-1):
        a=1+j*segments;b=a+segments
        for i in range(segments):ni=(i+1)%segments;faces.append((a+i,b+i,b+ni,a+ni))
    add(_mesh(collection,'hoodie · circular cream left chest patch',verts,faces,cream_material,uvs,1,.0015))
    patchrim=[]
    for i in range(49):
        th=2*_PI*i/48;xx=pcx+pr*.94*math.cos(th);yy=pcy+pr*.94*math.sin(th)
        patchrim.append((xx,yy,body_height(xx,yy)+.0060))
    cr('cream patch edge embroidery',patchrim,.0008,cream_material,True)
    # Matching maroon cotton drawstrings drape in two asymmetric natural curves.
    for side in [-1,1]:
        label='left' if side>0 else 'right'
        pts=[(side*.104,.276,.130),(side*.091,.205,.101),(side*.099,.116,body_height(side*.099,.116)+.007),(side*.086,.021,body_height(side*.086,.021)+.007),(side*.113,-.070-(.017 if side<0 else 0),body_height(side*.113,-.07)+.008)]
        cr(label+' maroon cotton drawstring',pts,.0032)
        end=Vector(pts[-1]);prev=Vector(pts[-2]);direction=(end-prev).normalized()
        cr(label+' matching maroon aglet',[tuple(end),tuple(end+direction*.017)],.0038)
    for obj in made:
        obj['asset']='Draped burgundy hoodie';obj['editable_piece']=True
    return made


# Shared normalized mesh archetypes keep the authored forest light in the browser.
_PINE_ARCHETYPES = {}
_PINE_NEEDLE_MATERIALS = {}


def _pine_needle_materials(sources):
    """Fine real-time normal detail, packed into the blend and GLB, no downloads."""
    key=tuple(m.name_full for m in sources)
    if key in _PINE_NEEDLE_MATERIALS:return _PINE_NEEDLE_MATERIALS[key]
    import numpy as np
    size=512;rng=np.random.default_rng(9241);height=np.zeros((size,size),dtype=np.float32)
    # Rounded tiny needles point toward each bough's outer fringe, with mild splay.
    for k in range(1650):
        cx=rng.uniform(0,size);cy=rng.uniform(0,size);angle=rng.uniform(-.58,.58)
        length=rng.uniform(4,14);dx=math.sin(angle)*length;dy=math.cos(angle)*length
        width=rng.uniform(.42,.85);extent=length+3
        xs=np.arange(math.floor(cx-extent),math.ceil(cx+extent)+1)
        ys=np.arange(math.floor(cy-extent),math.ceil(cy+extent)+1)
        xx,yy=np.meshgrid(xs,ys);rx=xx-cx;ry=yy-cy
        tt=np.clip((rx*dx+ry*dy)/(length*length),0,1)
        dist=(rx-dx*tt)**2+(ry-dy*tt)**2
        needle=np.exp(-dist/(width*width))*np.sin(tt*math.pi)**.6*rng.uniform(.11,.22)
        height[np.ix_(ys%size,xs%size)]+=needle.astype(np.float32)
    gx=(np.roll(height,-1,1)-np.roll(height,1,1))*1.5
    gy=(np.roll(height,-1,0)-np.roll(height,1,0))*1.5
    normal=np.stack((-gx,-gy,np.ones_like(height)),axis=-1);normal/=np.sqrt((normal*normal).sum(axis=-1,keepdims=True))
    rgba=np.ones((size,size,4),dtype=np.float32);rgba[:,:,:3]=normal*.5+.5
    image=bpy.data.images.new('pine · packed fine needle relief',width=size,height=size,alpha=False)
    image.colorspace_settings.name='Non-Color';image.pixels.foreach_set(rgba.ravel());image.pack()
    detailed=[]
    for source in sources:
        mat=source.copy();mat.name=source.name+' · soft needle detail';mat.use_nodes=True
        bsdf=mat.node_tree.nodes.get('Principled BSDF')
        if bsdf:
            bsdf.inputs['Roughness'].default_value=.87
            tex=mat.node_tree.nodes.new('ShaderNodeTexImage');tex.image=image;tex.label='Fine radial needle relief'
            normalnode=mat.node_tree.nodes.new('ShaderNodeNormalMap');normalnode.inputs['Strength'].default_value=.85
            mat.node_tree.links.new(tex.outputs['Color'],normalnode.inputs['Color'])
            mat.node_tree.links.new(normalnode.outputs['Normal'],bsdf.inputs['Normal'])
        detailed.append(mat)
    _PINE_NEEDLE_MATERIALS[key]=detailed
    return detailed


def build_pine(collection, x, y, height, radius, materials, seed=0, density=1.0, instance=True):
    """Create a soft animated-film conifer with layered, scalloped branch fans.

    API remains compatible with the earlier helper. `density` is accepted for
    compatibility; this version uses a fixed efficient canopy instead of loose
    individual needles. Five normalized archetypes are shared by all instances.
    Return [trunk_and_roots, layered_needle_canopy]. About 12,500 triangles/tree;
    26 visible trees use about 325k triangles. Set instance=False for independent mesh data. Base is z=-.24, top z=height-.24.
    Recommended radius is .28-.32 * height for the supplied mature-pine reference.
    """
    if isinstance(materials,dict):
        bark=materials.get('bark',materials.get('trunk'))
        foliage=materials.get('needles',materials.get('foliage'))
        if not isinstance(foliage,(tuple,list)):foliage=[foliage]
    else:
        bark=materials[0];foliage=list(materials[1:])
    if bark is None or not foliage or foliage[0] is None:
        raise ValueError('build_pine requires bark and needle materials')
    foliage=_pine_needle_materials(foliage)
    archetype=int(seed)%5
    key=(archetype,bark.name_full,tuple(m.name_full for m in foliage))
    cached=_PINE_ARCHETYPES.get(key)
    if cached is None:
        rng=random.Random(6613+archetype*2197)
        wood_v=[];wood_f=[];wood_uv=[];leaf_v=[];leaf_f=[];leaf_m=[];leaf_uv=[]
        def trunk_center(t):
            return Vector((.022*math.sin(t*2.4+archetype)*t,.018*math.sin(t*3.1+archetype*.7)*t,t))
        # A strong gently irregular trunk has a modeled root flare, not a pole.
        zs=[0,.012,.03,.06,.105,.19,.31,.45,.60,.75,.88,.985]
        sides=12
        for j,t in enumerate(zs):
            center=trunk_center(t)
            rr=.108*(1-t)**.72+.012+.095*math.exp(-t/.034)
            for k in range(sides):
                a=2*_PI*k/sides
                lobe=1+.11*math.sin(a*5+.2)+.19*math.cos(a*6+.4)*math.exp(-t/.07)
                p=center+Vector((math.cos(a)*rr*lobe,math.sin(a)*rr*lobe,0))
                wood_v.append(tuple(p));wood_uv.append((k/sides,t*3.5))
        for j in range(len(zs)-1):
            for k in range(sides):
                nk=(k+1)%sides;a=j*sides+k;b=j*sides+nk
                wood_f.append((a,b,b+sides,a+sides))
        wood_f.append(tuple(reversed(range(sides))))
        wood_f.append(tuple((len(zs)-1)*sides+k for k in range(sides)))
        # Seven raised buttress roots taper and turn into the ground organically.
        for root in range(7):
            angle=2*_PI*root/7+rng.uniform(-.17,.17)
            radial=Vector((math.cos(angle),math.sin(angle),0));side=Vector((-math.sin(angle),math.cos(angle),0))
            length=rng.uniform(.33,.49);off=len(wood_v)
            for j in range(4):
                t=j/3
                center=radial*(.075+length*t)+side*(.025*math.sin(t*_PI)*math.sin(root*2.3))
                center.z=.003+.041*(1-t)**2
                width=(.069*(1-t)**1.3+.0025);thick=.030*(1-t)**1.4+.0012
                for k in range(6):
                    a=2*_PI*k/6;p=center+side*(math.cos(a)*width)+Vector((0,0,math.sin(a)*thick))
                    p.z=max(.001,p.z);wood_v.append(tuple(p));wood_uv.append((k/6,t))
            for j in range(3):
                for k in range(6):
                    nk=(k+1)%6;a=off+j*6+k;b=off+j*6+nk
                    wood_f.append((a,a+6,b+6,b))
            wood_f.append(tuple(off+k for k in reversed(range(6))))
            wood_f.append(tuple(off+18+k for k in range(6)))
        def fan(angle,level,reach,spread,phase,tier):
            # Each bough is a raised, softly cambered sheet with a closed shaded
            # underside. Its outer edge has six long drooping, rounded fingers.
            # Separate boughs overlap into soft tiers without rotational cones.
            nu=32;nv=2;off=len(leaf_v);center=trunk_center(level)
            def point(q,t):
                theta=angle+q*spread*(.36+.64*t)
                scallop=.055*math.cos(q*6*_PI+phase)+.018*math.sin(q*11*_PI+phase)
                terminal=(.72+.28*max(0,1-q*q)**.62)*(1+scallop)
                distance=.035+reach*t*terminal
                zz=level+.076*math.sqrt(reach)*(1-t)**1.55-.026*reach*t*t
                # The central rib lifts the fabric-like fan; multiple shallow
                # grooves run toward the tips and give its surface needle flow.
                zz+=.012*math.sqrt(reach)*(1-q*q)*math.sin(t*_PI)
                zz+=.0042*math.sqrt(reach)*math.cos(q*6*_PI+phase+t*.8)*math.sin(t*_PI)
                zz-=.009*reach*(.5+.5*math.cos(q*6*_PI+phase))*t**3
                return center+Vector((math.cos(theta)*distance,math.sin(theta)*distance,zz-level))
            for j in range(nv+1):
                for i in range(nu+1):
                    leaf_v.append(tuple(point(2*i/nu-1,j/nv)));leaf_uv.append((i/nu,j/nv))
            # Color changes stay at the bough scale, like soft light on needle masses.
            main=min(len(foliage)-1,1 if rng.random()<.73 else (2 if tier>5 else 0))
            for j in range(nv):
                for i in range(nu):
                    a=off+j*(nu+1)+i
                    leaf_f.append((a,a+nu+1,a+nu+2,a+1));leaf_m.append(main)
            # A slightly dropped underside center closes the fan with a thin edge.
            under=point(0,.42);under.z-=.020*math.sqrt(reach)
            ci=len(leaf_v);leaf_v.append(tuple(under));leaf_uv.append((.5,.42))
            boundary=[]
            boundary.extend(off+i for i in range(nu+1))
            boundary.extend(off+j*(nu+1)+nu for j in range(1,nv+1))
            boundary.extend(off+nv*(nu+1)+i for i in range(nu-1,-1,-1))
            boundary.extend(off+j*(nu+1) for j in range(nv-1,0,-1))
            for i in range(len(boundary)):
                leaf_f.append((ci,boundary[i],boundary[(i+1)%len(boundary)]));leaf_m.append(0)
        # Eleven overlapping levels of five broad separate needle bough fans.
        # Alternating phase, reach and height make the outline organic and scalloped.
        for tier in range(11):
            level=.235+tier*.0635+rng.uniform(-.006,.006)
            envelope=max(.06,1-(level-.22)/.83)**.77
            offset=tier*1.784+archetype*.31
            for branch in range(5):
                angle=offset+2*_PI*branch/5+rng.uniform(-.065,.065)
                reach=envelope*rng.uniform(.94,1.075)
                fan(angle,level+rng.uniform(-.007,.007),reach,rng.uniform(.57,.63),rng.uniform(-.22,.22),tier)
        # Two small soft bough crowns continue the stepped foliage to the leader.
        for miniature,(level,reach) in enumerate(((.908,.13),(.944,.065))):
            for branch in range(3):
                fan(archetype*.31+miniature*.7+branch*2*_PI/3,level,reach,.80,0,10)
        # Only the final tiny growing needle tip is pointed; no long cone cap.
        off=len(leaf_v);n=8
        for j,(zz,rr) in enumerate([(.957,.032),(.977,.021),(.992,.008)]):
            for k in range(n):
                a=2*_PI*k/n;rad=rr*(1+.13*math.sin(k*2.4+archetype))
                c=trunk_center(zz);leaf_v.append(tuple(c+Vector((rad*math.cos(a),rad*math.sin(a),0))));leaf_uv.append((k/n,j/3))
        tip=len(leaf_v);leaf_v.append(tuple(trunk_center(1.005)));leaf_uv.append((.5,1))
        for j in range(2):
            for k in range(n):
                nk=(k+1)%n;a=off+j*n+k;b=off+j*n+nk
                leaf_f.append((a,b,b+n,a+n));leaf_m.append(min(1,len(foliage)-1))
        for k in range(n):leaf_f.append((off+2*n+k,off+2*n+(k+1)%n,tip));leaf_m.append(min(1,len(foliage)-1))
        def data_mesh(name,verts,faces,mats,indices=None,uvs=None):
            data=bpy.data.meshes.new(name);data.from_pydata(verts,[],faces);data.update()
            for mat in mats:data.materials.append(mat)
            if indices:
                for polygon,index in zip(data.polygons,indices):polygon.material_index=index
            for polygon in data.polygons:polygon.use_smooth=True
            if uvs:
                uv=data.uv_layers.new(name='Surface UV')
                for polygon in data.polygons:
                    for li,vi in zip(polygon.loop_indices,polygon.vertices):uv.data[li].uv=uvs[vi]
            # Recalculate each closed fan outward, including its shaded underside.
            import bmesh
            bm=bmesh.new();bm.from_mesh(data);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(data);bm.free();data.update()
            return data
        trunk_data=data_mesh(f'pine archetype {archetype} · flared trunk and roots',wood_v,wood_f,[bark],uvs=wood_uv)
        leaf_data=data_mesh(f'pine archetype {archetype} · layered scalloped needle fans',leaf_v,leaf_f,foliage,leaf_m,leaf_uv)
        _PINE_ARCHETYPES[key]=(trunk_data,leaf_data)
        cached=(trunk_data,leaf_data)
    objects=[]
    for label,data in zip(['brown trunk and organic roots','soft layered scalloped canopy'],cached):
        obj=bpy.data.objects.new(f'pine {seed:03d} · '+label,data if instance else data.copy());collection.objects.link(obj)
        obj.location=(x,y,-.24);obj.scale=(radius,radius,height)
        obj.rotation_euler.z=(seed*.7829)% (2*_PI)
        obj['asset']='Soft stylized mature pine';obj['shared_archetype']=archetype
        obj['needle_count']=0;obj['bough_fan_count']=61;obj['geometry_note']='Overlapping cambered needle fans with drooping scalloped fingers, no oval leaf tufts'
        objects.append(obj)
    return objects
