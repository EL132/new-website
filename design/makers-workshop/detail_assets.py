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


def build_pine(collection, x, y, height, radius, materials, seed=0, density=1.0):
    """Create an irregular pine as two editable meshes, with no conical tiers.

    materials may be {'bark': material, 'needles': [dark, mid, light]} or a list
    [bark, dark, mid, light]. Exactly 3,894 tapered needles / 11,682 leaf triangles
    per tree at density=1.0; density=.35 uses 1,298 needles for distant trees.
    Ten full and twenty-six distant trees use 72,688 needles in total.
    Foliage includes curved spray twigs, thin pointed needles, and elongated
    lobed bough cores that give the pine a dense mature canopy at a distance.
    """
    if isinstance(materials,dict):
        bark=materials.get('bark',materials.get('trunk'))
        foliage=materials.get('needles',materials.get('foliage'))
        if not isinstance(foliage,(tuple,list)):foliage=[foliage]
    else:
        bark=materials[0];foliage=list(materials[1:])
    if bark is None or not foliage or foliage[0] is None:
        raise ValueError('build_pine requires a bark material and at least one needle material')
    rng=random.Random(seed);wood_v=[];wood_f=[];wood_uv=[];leaf_v=[];leaf_f=[];leaf_m=[]
    density=max(.15,min(1.0,float(density)))
    regular_count=max(4,round(24*density));tip_count=max(4,round(18*density))
    counts={"needles":0,"cores":0}
    core_sides=8 if density>.7 else 6
    base=Vector((x,y,-.24));scale=height/7
    lean=Vector((rng.uniform(-.10,.10),rng.uniform(-.10,.10),0))*height*.10
    def trunk(t):
        return base+Vector((lean.x*t*t,lean.y*t*t,(height+.24)*t))
    def tube(points,radii,sides=6):
        off=len(wood_v)
        for j,p in enumerate(points):
            tan=(points[min(j+1,len(points)-1)]-points[max(j-1,0)]).normalized()
            axis=tan.cross(Vector((0,0,1)))
            if axis.length<.01:axis=Vector((1,0,0))
            axis.normalize();other=tan.cross(axis).normalized()
            for i in range(sides):
                a=2*_PI*i/sides
                rr=radii[j]*(1+.045*math.sin(i*3.1+j*.7))
                q=p+rr*(axis*math.cos(a)+other*math.sin(a))
                wood_v.append(tuple(q));wood_uv.append((i/sides,j/max(1,len(points)-1)))
        for j in range(len(points)-1):
            for i in range(sides):
                a=off+j*sides+i;b=off+j*sides+(i+1)%sides
                wood_f.append((a,b,b+sides,a+sides))
        wood_f.append(tuple(off+i for i in reversed(range(sides))))
        wood_f.append(tuple(off+(len(points)-1)*sides+i for i in range(sides)))
    trunkpts=[trunk(i/18) for i in range(19)]
    trunk_r=max(.065,radius*.105)
    tube(trunkpts,[trunk_r*(1-i/19)**1.1+.006 for i in range(19)],12)
    def needle(root,direction,length,width,index):
        counts["needles"]+=1
        direct=direction.normalized()
        axis=direct.cross(Vector((0,0,1)))
        if axis.length<.01:axis=Vector((1,0,0))
        axis.normalize()
        # Every needle's broad face has its own twist, so sprays catch soft light.
        angle=rng.uniform(0,2*_PI);other=direct.cross(axis).normalized()
        axis=(axis*math.cos(angle)+other*math.sin(angle)).normalized()
        bend=other*length*rng.uniform(.035,.12)
        mid=root+direct*length*.48+bend
        tip=root+direct*length+bend*.6
        o=len(leaf_v)
        leaf_v.extend([tuple(root-axis*width*.16),tuple(root+axis*width*.16),tuple(mid-axis*width*.5),tuple(mid+axis*width*.5),tuple(tip)])
        leaf_f.extend([(o,o+1,o+3,o+2),(o+2,o+3,o+4)])
        leaf_m.extend([index,index])
    def bough_core(center,direction,half_length,half_width,half_height,index):
        # Dense needles have an underlying needle mass: narrow lobed forms which
        # follow a bough, never a rotational tier or a broadleaf balloon.
        counts["cores"]+=1
        along=direction.normalized();side=along.cross(Vector((0,0,1)))
        if side.length<.01:side=Vector((1,0,0))
        side.normalize();up=side.cross(along).normalized()
        offset=len(leaf_v);rings=5;phase=rng.uniform(0,6.28318)
        bend=side*rng.uniform(-.045,.045)*scale+up*rng.uniform(.005,.025)*scale
        leaf_v.append(tuple(center-along*half_length))
        for r in range(1,rings+1):
            tt=r/(rings+1);profile=math.sin(_PI*tt)**.68*(1.07-.15*tt)
            path=center+along*((tt*2-1)*half_length)+bend*math.sin(tt*_PI)
            for k in range(core_sides):
                angle=k*2*_PI/core_sides
                # Local lobes and uneven ring sizes create a soft pine spray edge.
                lobe=1+.13*math.sin(angle*3+phase+tt*4)+.07*math.sin(angle*5-phase+tt*8)
                point=path+side*(math.cos(angle)*half_width*profile*lobe)+up*(math.sin(angle)*half_height*profile*lobe)
                leaf_v.append(tuple(point))
        tip=len(leaf_v);leaf_v.append(tuple(center+along*half_length+bend*.1))
        for k in range(core_sides):
            nk=(k+1)%core_sides
            leaf_f.append((offset,offset+1+k,offset+1+nk));leaf_m.append(index)
        for r in range(rings-1):
            a=offset+1+r*core_sides;b=a+core_sides
            for k in range(core_sides):
                nk=(k+1)%core_sides
                leaf_f.append((a+k,b+k,b+nk,a+nk));leaf_m.append(index)
        last=offset+1+(rings-1)*core_sides
        for k in range(core_sides):
            nk=(k+1)%core_sides
            leaf_f.append((last+k,tip,last+nk));leaf_m.append(index)
    def spray(start,end,branch_direction,count=24):
        twig=end-start;length=twig.length
        middle=start+twig*.53+Vector((0,0,-.025*scale))
        tube([start,middle,end],[.008*scale,.005*scale,.0018*scale],5)
        direction=twig.normalized();side=direction.cross(Vector((0,0,1)))
        if side.length<.01:side=Vector((1,0,0))
        side.normalize()
        for k in range(count):
            t=.22+.78*(k/(count-1));root=start+twig*t
            # Radial needle fascicles make rounded, airy bottle-brush bough tufts.
            azimuth=k*2.39996+rng.uniform(-.30,.30)
            other=direction.cross(side).normalized()
            spread=rng.uniform(.54,.95)
            d=direction*rng.uniform(.44,.85)+(side*math.cos(azimuth)+other*math.sin(azimuth))*spread+Vector((0,0,.12))
            lengthn=rng.uniform(.17,.29)*scale*(.88+.22*t)
            widthn=rng.uniform(.015,.025)*scale
            index=rng.choices(range(len(foliage)),weights=([5,3,1][:len(foliage)] if len(foliage)<=3 else None))[0]
            needle(root,d,lengthn,widthn,index)
    # Spiral branch placement and varied droop break any continuous layered crown.
    branch_count=27
    for j in range(branch_count):
        t=.23+.69*((j+.35)/branch_count)**.91+rng.uniform(-.011,.011)
        a=j*2.39996+rng.uniform(-.28,.28)
        radial=Vector((math.cos(a),math.sin(a),0));lateral=Vector((-math.sin(a),math.cos(a),0))
        envelope=(1-(t-.20)/.83)**.72
        reach=radius*envelope*rng.uniform(.78,1.17)
        p=trunk(t)
        mid=p+radial*(reach*.52)+lateral*rng.uniform(-.04,.04)*radius+Vector((0,0,-reach*rng.uniform(.055,.13)))
        end=p+radial*reach+lateral*rng.uniform(-.10,.10)*radius+Vector((0,0,reach*rng.uniform(-.02,.15)))
        tube([p,mid,end],[.023*scale*envelope+.006,.012*scale*envelope+.003,.0025*scale],6)
        # Three overlapping elongated masses fill the needles into a mature bough.
        # Flattened, tapered, slightly lobed surfaces keep the silhouette coniferous.
        for c,tt in enumerate((.42,.70,.94)):
            cp=p*(1-tt)+end*tt+lateral*((-1 if c%2 else 1)*reach*.075)
            cp.z-=reach*.075*math.sin(tt*_PI)
            direction=radial+lateral*rng.uniform(-.20,.20)+Vector((0,0,rng.uniform(.04,.16)))
            hl=(reach*.25+.105*scale)*rng.uniform(.91,1.09)
            hw=(reach*.125+.065*scale)*rng.uniform(.88,1.08)
            hh=(reach*.082+.044*scale)*rng.uniform(.87,1.08)
            color=0 if len(foliage)==1 or rng.random()<.67 else 1
            bough_core(cp,direction,hl,hw,hh,color)
        # Each open bough also has five independent detailed twig sprays.
        for k in range(5):
            tt=.25+.15*k
            center=(p*(1-tt)+end*tt)
            center.z-=reach*.08*math.sin(tt*_PI)
            handed=-1 if k%2 else 1
            reach2=reach*rng.uniform(.21,.33)*(1-.42*tt)+.10*scale
            twig_end=center+radial*(reach2*.40)+lateral*handed*reach2+Vector((0,0,rng.uniform(.04,.13)*scale))
            spray(center,twig_end,radial,regular_count)
        # Forward tuft softens the bare branch tip.
        spray(end-radial*.10*scale,end+radial*.12*scale+Vector((0,0,.035*scale)),radial,tip_count)
    # A narrow, irregular leader has several small radial needle sprays.
    for j in range(7):
        t=.85+j*.021
        p=trunk(t);a=j*2.42+rng.uniform(-.2,.2)
        d=Vector((math.cos(a),math.sin(a),rng.uniform(.45,.85))).normalized()
        end=p+d*(.18*scale*(1-.065*j))
        spray(p,end,d,regular_count)
    stem=_mesh(collection,f'pine {seed:03d} · tapered trunk and branching twigs',wood_v,wood_f,bark,wood_uv)
    leaves=_mesh(collection,f'pine {seed:03d} · fine irregular needle boughs',leaf_v,leaf_f,foliage[0])
    for m in foliage[1:]:leaves.data.materials.append(m)
    for p,index in zip(leaves.data.polygons,leaf_m):p.material_index=index
    leaves['needle_count']=counts["needles"]
    leaves['bough_core_count']=counts["cores"]
    leaves['geometry_note']='Irregular twig sprays over lobed elongated bough cores; five-vertex tapered needles; no cone tiers'
    stem['asset']='Procedural natural pine';leaves['asset']='Procedural natural pine'
    return [stem,leaves]
