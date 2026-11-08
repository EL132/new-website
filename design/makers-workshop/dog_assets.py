"""A resting blue-merle Australian shepherd and an upholstered oval dog bed.

Only adds named, editable objects. Standard Principled materials and a packed,
UV-mapped merle image export directly to glTF; no procedural shader dependence.
"""
import bpy
import math
import random
from mathutils import Vector

TAU = math.tau


def _linear(value):
    return value / 12.92 if value <= .04045 else ((value + .055) / 1.055) ** 2.4


def _material(name, color, rough=.82, metal=0):
    name = 'Resting Aussie / ' + name
    material = bpy.data.materials.get(name)
    if material:
        return material
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    color = tuple(_linear(c) for c in color)
    material.diffuse_color = (*color, 1)
    shader = material.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Roughness'].default_value = rough
    shader.inputs['Metallic'].default_value = metal
    return material


def _merle_material():
    material = _material('blue merle coat', (.48,.54,.57), .9)
    if material.node_tree.nodes.get('Packed merle coat image'):
        return material
    size = 512
    rng = random.Random(437)
    grids = {n: [[rng.random() for _ in range(n)] for _ in range(n)] for n in (9,23,61)}

    def noise(u, v, n):
        x, y = u*n, v*n
        ix, iy = int(x), int(y)
        tx, ty = x-ix, y-iy
        tx, ty = tx*tx*(3-2*tx), ty*ty*(3-2*ty)
        g = grids[n]
        a = g[iy%n][ix%n]*(1-tx)+g[iy%n][(ix+1)%n]*tx
        b = g[(iy+1)%n][ix%n]*(1-tx)+g[(iy+1)%n][(ix+1)%n]*tx
        return a*(1-ty)+b*ty

    pixels=[]
    for j in range(size):
        v=j/size
        for i in range(size):
            u=i/size
            large,detail,grain=noise(u,v,9),noise(u,v,23),noise(u,v,61)
            pattern=detail*.66+grain*.34
            if pattern < .34:
                blend=max(0,min(1,(pattern-.20)/.14))
                color=(.075+.065*blend,.088+.075*blend,.10+.08*blend)
            elif pattern < .405:
                blend=(pattern-.34)/.065
                color=(.14+.27*blend,.163+.29*blend,.18+.30*blend)
            else:
                blend=max(0,min(1,(large-.2)/.65))
                color=(.41+.23*blend,.457+.22*blend,.482+.22*blend)
            texture=(grain-.5)*.038+math.sin(u*TAU*320+math.sin(v*TAU*15)*2)*.006
            pixels.extend((max(0,min(1,color[0]+texture)),max(0,min(1,color[1]+texture)),max(0,min(1,color[2]+texture)),1))
    image=bpy.data.images.new('Aussie blue-merle / mottled and softly feathered',width=size,height=size,alpha=True)
    image.pixels.foreach_set(pixels)
    image.file_format='PNG'
    image.pack()
    node=material.node_tree.nodes.new('ShaderNodeTexImage')
    node.name='Packed merle coat image'
    node.image=image
    material.node_tree.links.new(node.outputs['Color'],material.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
    return material


class _Dog:
    def __init__(self, center, scale, collection=None):
        self.center, self.scale=Vector(center),scale*.75
        self.offset=Vector((0,0,0))
        self.objects=[]
        self.collection=collection
        if self.collection is None:
            self.collection=bpy.data.collections.new('Resting Australian shepherd and stitched sage bed')
            bpy.context.scene.collection.children.link(self.collection)
        self.merle=_merle_material()
        self.gray=_material('silver guard hairs',(.47,.53,.56))
        self.lightgray=_material('pale silver guard hairs',(.66,.70,.71))
        self.charcoal=_material('charcoal ear and guard hairs',(.11,.13,.14))
        self.white=_material('warm white mane and paws',(.91,.90,.86),.93)
        self.tan=_material('copper tan cheeks and socks',(.66,.43,.25),.91)
        self.darktan=_material('deep copper shading',(.47,.29,.17),.9)
        self.nose=_material('velvet charcoal nose',(.055,.063,.065),.48)
        self.black=_material('pupil and nostrils',(.016,.023,.025),.33)
        self.lid=_material('soft dark eyelids',(.12,.13,.12),.8)
        self.blue=_material('blue iris',(.28,.55,.64),.28)
        self.amber=_material('amber iris',(.59,.36,.13),.28)
        self.glint=_material('eye highlights',(.98,.98,.95),.15)
        self.sage=_material('sage woven bed',(.40,.48,.38),.94)
        self.sage_light=_material('sage inset cushion',(.51,.58,.46),.96)
        self.seam=_material('olive bed piping',(.30,.38,.28),.95)
        self.thread=_material('flax stitch thread',(.72,.73,.59),.92)

    def point(self, co):
        return self.center+(Vector(co)+self.offset)*self.scale

    def mesh(self, name, verts, faces, material, uv=None, smooth=True, subdivision=0):
        data=bpy.data.meshes.new('Aussie / '+name)
        data.from_pydata([self.point(v) for v in verts],[],faces)
        data.materials.append(material)
        data.update()
        for poly in data.polygons:
            poly.use_smooth=smooth
        if uv:
            layer=data.uv_layers.new(name='coat surface UV')
            for face in data.polygons:
                for loop in face.loop_indices:
                    layer.data[loop].uv=uv[data.loops[loop].vertex_index]
        obj=bpy.data.objects.new('Aussie | '+name,data)
        self.collection.objects.link(obj)
        obj['character']='resting blue-merle Australian shepherd'
        self.objects.append(obj)
        if subdivision:
            modifier=obj.modifiers.new('soft sculpted surface','SUBSURF')
            modifier.subdivision_type='CATMULL_CLARK'
            modifier.levels=modifier.render_levels=subdivision
        return obj

    def ellipsoid(self,name,center,radii,material,rotation=0,segments=40,rings=24,warp=0):
        verts,uv=[],[]
        for j in range(rings+1):
            theta=math.pi*j/rings
            for i in range(segments+1):
                phi=TAU*i/segments
                d=1+warp*math.sin(phi*3+.3)*math.sin(theta)**2+warp*.4*math.cos(phi*5-theta*3)
                xx=radii[0]*math.sin(theta)*math.cos(phi)*d
                yy=radii[1]*math.sin(theta)*math.sin(phi)*d
                zz=radii[2]*math.cos(theta)
                verts.append((center[0]+xx*math.cos(rotation)-yy*math.sin(rotation),
                              center[1]+xx*math.sin(rotation)+yy*math.cos(rotation),center[2]+zz))
                uv.append((i/segments,j/rings))
        faces=[]
        for j in range(rings):
            for i in range(segments):
                a=j*(segments+1)+i
                faces.append((a,a+segments+1,a+segments+2,a+1))
        return self.mesh(name,verts,faces,material,uv)

    def sweep(self,name,profiles,material,segments=24,subdivision=1):
        # Profiles are (x,y,z,horizontal radius,vertical radius).
        verts,uv=[],[]
        for j,p in enumerate(profiles):
            prev=Vector(profiles[max(0,j-1)][:3]);nxt=Vector(profiles[min(len(profiles)-1,j+1)][:3])
            tangent=nxt-prev
            tangent.z=0
            if tangent.length < .0001: tangent=Vector((1,0,0))
            tangent.normalize()
            side=Vector((-tangent.y,tangent.x,0))
            for i in range(segments+1):
                angle=TAU*i/segments
                q=Vector(p[:3])+side*(math.cos(angle)*p[3])+Vector((0,0,math.sin(angle)*p[4]))
                verts.append(tuple(q))
                uv.append((j/(len(profiles)-1),i/segments))
        faces=[]
        for j in range(len(profiles)-1):
            for i in range(segments):
                a=j*(segments+1)+i
                faces.append((a,a+1,a+segments+2,a+segments+1))
        faces += [tuple(range(segments,-1,-1)),tuple((len(profiles)-1)*(segments+1)+i for i in range(segments+1))]
        return self.mesh(name,verts,faces,material,uv,subdivision=subdivision)

    def curve(self,name,points,radius,material,cyclic=False):
        data=bpy.data.curves.new('Aussie / '+name,'CURVE')
        data.dimensions='3D';data.resolution_u=10
        data.bevel_depth=radius*self.scale;data.bevel_resolution=3
        spline=data.splines.new('BEZIER');spline.bezier_points.add(len(points)-1)
        for point,co in zip(spline.bezier_points,points):
            point.co=self.point(co);point.handle_left_type=point.handle_right_type='AUTO'
        spline.use_cyclic_u=cyclic
        data.materials.append(material)
        obj=bpy.data.objects.new('Aussie | '+name,data)
        self.collection.objects.link(obj);self.objects.append(obj)
        return obj

    def tuft(self,name,start,direction,length,width,material,bend=.16):
        direction=Vector(direction).normalized()
        side=direction.cross(Vector((0,0,1)))
        if side.length < .15: side=direction.cross(Vector((0,1,0)))
        side.normalize();up=side.cross(direction).normalized()
        verts,uv=[],[]
        shape=[(0,.35),(.22,.95),(.52,.72),(.78,.32),(1,.10)]
        for j,(t,radius) in enumerate(shape):
            center=Vector(start)+direction*(length*t)+up*(math.sin(t*math.pi)*length*bend)
            for i in range(9):
                a=TAU*i/8
                q=center+side*(math.cos(a)*radius*width)+up*(math.sin(a)*radius*width*.65)
                verts.append(tuple(q));uv.append((t,i/8))
        faces=[]
        for j in range(4):
            for i in range(8):
                a=j*9+i;faces.append((a,a+9,a+10,a+1))
        faces.extend([tuple(range(9)),tuple(range(44,35,-1))])
        return self.mesh(name,verts,faces,material,uv,subdivision=1)

    def bed(self):
        # The rim is an oval upholstered tube, with an irregular pillow bulge.
        major,minor=1.16,.79
        verts,uv=[],[]
        rings,sides=128,20
        for i in range(rings+1):
            a=TAU*i/rings
            for j in range(sides+1):
                b=TAU*j/sides
                width=.112*(1+.025*math.sin(a*5))
                radial=math.cos(b)*width
                verts.append(((major+radial)*math.cos(a),(minor+radial)*math.sin(a),.145+math.sin(b)*.113))
                uv.append((i/rings,j/sides))
        faces=[]
        for i in range(rings):
            for j in range(sides):
                a=i*(sides+1)+j;faces.append((a,a+sides+1,a+sides+2,a+1))
        self.mesh('plush oval bolster rim',verts,faces,self.sage,uv)
        self.ellipsoid('soft oval bed base',(0,0,.075),(1.19,.82,.075),self.sage,segments=72,rings=20)
        self.ellipsoid('recessed softly quilted cushion',(0,0,.125),(1.055,.68,.075),self.sage_light,segments=72,rings=28,warp=.008)
        self.curve('outer rolled fabric piping',[(1.195*math.cos(TAU*i/96),.825*math.sin(TAU*i/96),.16) for i in range(96)],.006,self.seam,True)
        self.curve('inner cushion seam',[(1.032*math.cos(TAU*i/96),.658*math.sin(TAU*i/96),.151) for i in range(96)],.003,self.seam,True)
        # A single curve retains individually editable splines for every stitch.
        data=bpy.data.curves.new('Aussie / even flax saddle stitches','CURVE')
        data.dimensions='3D';data.bevel_depth=.0016*self.scale;data.bevel_resolution=2
        for i in range(144):
            a=TAU*i/144
            spline=data.splines.new('POLY');spline.points.add(1)
            for point,t in zip(spline.points,(a-.009,a+.009)):
                co=self.point((1.182*math.cos(t),.812*math.sin(t),.207))
                point.co=(*co,1)
        data.materials.append(self.thread)
        obj=bpy.data.objects.new('Aussie | tiny flax rim stitches',data)
        self.collection.objects.link(obj);self.objects.append(obj)
        # Four short quilting darts add a tailored rather than inflatable form.
        for i,a in enumerate((.55,2.59,3.69,5.73)):
            self.curve('cushion quilt dart %d'%i,[(r*math.cos(a),r*.63*math.sin(a),.158) for r in (.80,.88,.96)],.002,self.seam)

    def body(self):
        self.sweep('curved resting torso',[
            (-.84,.24,.32,.025,.035),(-.76,.24,.32,.17,.13),(-.59,.22,.34,.27,.22),
            (-.34,.18,.34,.28,.205),(-.07,.13,.355,.28,.20),(.15,.04,.40,.25,.23),
            (.33,-.06,.43,.22,.22),(.43,-.14,.47,.17,.21),(.48,-.20,.49,.065,.075)],self.merle,32,2)
        # A tucked hock has a genuine elbow bend and a small white rear foot.
        self.sweep('folded copper hind leg',[(-.62,.015,.32,.12,.105),(-.60,-.15,.285,.14,.085),
                   (-.47,-.29,.24,.095,.055),(-.31,-.35,.225,.07,.045)],self.merle,20,2)
        self.ellipsoid('copper hind hock marking',(-.43,-.273,.255),(.092,.067,.045),self.tan,segments=28,rings=18)
        self.ellipsoid('tucked white hind paw',(-.29,-.35,.235),(.14,.12,.058),self.white,rotation=.16,segments=30,rings=18)
        # The tail curls around the haunch and rests along the front of the bed.
        self.sweep('curled fluffy tail',[
            (-.68,.32,.37,.08,.08),(-.83,.27,.33,.10,.085),(-.96,.09,.27,.105,.075),
            (-.96,-.14,.25,.105,.06),(-.81,-.33,.235,.095,.055),(-.65,-.38,.235,.055,.035)],self.merle,24,2)
        self.sweep('white tail tip',[(-.68,-.375,.24,.07,.05),(-.54,-.39,.235,.10,.055),
                   (-.42,-.37,.235,.065,.04),(-.34,-.33,.24,.004,.007)],self.white,20,2)
        # Front legs taper into the long, articulated white paws.
        for i,xx in enumerate((.20,.64)):
            self.sweep('copper front foreleg %d'%i,[(xx,-.08,.43,.085,.12),(xx-.015,-.25,.32,.078,.075),
                       (xx-.025,-.43,.255,.069,.052)],self.white,20,2)
            self.sweep('white front stocking %d'%i,[(xx-.025,-.35,.285,.075,.060),(xx-.03,-.49,.245,.075,.055),
                       (xx-.035,-.61,.225,.10,.05)],self.white,20,2)
            self.ellipsoid('relaxed front paw %d'%i,(xx-.035,-.64,.225),(.115,.175,.065),self.white,segments=32,rings=20,warp=.012)
            for j,dx in enumerate((-.058,0,.058)):
                self.ellipsoid('front paw %d toe %d'%(i,j),(xx-.035+dx,-.761,.218),(.035,.065,.039),self.white,segments=20,rings=12)
                self.ellipsoid('front paw %d nail %d'%(i,j),(xx-.035+dx,-.809,.212),(.012,.019,.011),self.lid,segments=16,rings=10)
            for j,dx in enumerate((-.030,.030)):
                self.curve('front paw %d toe crease %d'%(i,j),[(xx-.035+dx,-.70,.282),(xx-.035+dx,-.756,.255)],.0018,self.gray)
        self.ellipsoid('full soft white chest',(.37,-.135,.455),(.258,.216,.255),self.white,rotation=-.18,segments=40,rings=28,warp=.035)
        self.ellipsoid('white shoulder ruff',(.37,-.10,.47),(.22,.19,.15),self.white,rotation=.15,segments=40,rings=24,warp=.025)
        rng=random.Random(510)
        # Directional, overlapping tufts make the outline read as a double coat.
        for i in range(25):
            angle=TAU*i/25
            start=(.37+.20*math.cos(angle),-.12+.16*math.sin(angle),.445+rng.uniform(-.035,.05))
            direction=(math.cos(angle)*.48,math.sin(angle)*.42,-.8)
            self.tuft('swept white chest lock %02d'%i,start,direction,rng.uniform(.085,.14),rng.uniform(.026,.036),self.white)
        for i in range(29):
            t=i/28
            xx=-.77+t*1.00
            yy=.21-.13*t
            zz=.445+.15*t
            self.tuft('back silver feathering %02d'%i,(xx,yy,zz),(-.7,rng.uniform(-.2,.2),.05),rng.uniform(.045,.075),rng.uniform(.018,.025),rng.choice((self.gray,self.gray,self.charcoal)),bend=.06)
        for i in range(24):
            t=i/23
            xx=-.73+t*.91
            self.tuft('long flank feathering %02d'%i,(xx,-.005-.11*t,.32),(-.48,-.35,-.6),rng.uniform(.055,.10),rng.uniform(.020,.029),rng.choice((self.gray,self.gray,self.charcoal)))
        for i in range(13):
            a=.30+i*.16
            self.tuft('tail soft fringe %02d'%i,(-.84-.12*math.cos(a),.10-.38*math.sin(a),.26),(-.65,-.22,-.15),.08,.022,self.gray if i%3 else self.lightgray)

    def ear(self,side):
        s=side
        outline=[(.115,-.315,.825),(.205,-.287,.867),(.292,-.312,.856),(.321,-.366,.802),
                 (.305,-.432,.716),(.253,-.478,.651),(.203,-.456,.681),(.164,-.399,.755)]
        outline=[(x*s+.45,y,z) for x,y,z in outline]
        middle=(.45+.241*s,-.397,.773)
        verts=[middle]+outline
        faces=[(0,i+1,(i+1)%len(outline)+1) for i in range(len(outline))]
        uv=[(.5,.5)]+[(.5+(p[0]-.45)*1.5,(p[2]-.61)*3) for p in outline]
        obj=self.mesh(('left' if s<0 else 'right')+' softly folded triangular ear',verts,faces,self.merle,uv,subdivision=2)
        solid=obj.modifiers.new('soft ear thickness','SOLIDIFY');solid.thickness=.018*self.scale
        center=Vector(middle)
        inner=[tuple(center+(Vector(p)-center)*.62+Vector((0,-.012,0))) for p in verts]
        self.mesh(('left' if s<0 else 'right')+' velvet inner ear',inner,faces,self.charcoal,uv,subdivision=2)
        self.tuft(('left' if s<0 else 'right')+' fine ear feather',(.45+.25*s,-.425,.735),(s*.2,-.15,-1),.13,.022,self.lightgray)

    def head(self):
        self.offset=Vector((0,0,-.105))
        self.ellipsoid('sculpted broad Aussie head',(.45,-.375,.667),(.238,.222,.233),self.merle,segments=48,rings=32,warp=.027)
        self.ear(-1);self.ear(1)
        # Tan cheek masks sit beneath the eyes and blend into the white ruff.
        for side in (-1,1):
            self.ellipsoid(('left' if side<0 else 'right')+' copper cheek',(.45+side*.163,-.505,.625),(.067,.047,.069),self.tan,rotation=-side*.22,segments=32,rings=20,warp=.018)
            self.tuft(('left' if side<0 else 'right')+' soft white cheek feather',(.45+side*.20,-.44,.61),(side*.35,.08,-.8),.085,.026,self.white)
        # White blaze follows the curved forehead instead of floating as a stripe.
        profile=[(.858,.027),(.831,.054),(.793,.062),(.751,.052),(.708,.041),(.666,.050),(.621,.078)]
        verts=[]
        for zz,width in profile:
            for i in range(9):
                xx=(i/8*2-1)*width
                normalized=min(.985,(xx/.238)**2+((zz-.667)/.233)**2)
                yy=-.375-.222*math.sqrt(max(.01,1-normalized))-.011
                verts.append((.45+xx,yy,zz))
        faces=[]
        for j in range(len(profile)-1):
            for i in range(8):
                a=j*9+i;faces.append((a,a+9,a+10,a+1))
        self.mesh('broad tapered white forehead blaze',verts,faces,self.white,subdivision=1)
        # Paired whisker pads, tapered nasal bridge, and a small lower jaw.
        self.ellipsoid('white nasal bridge',(.45,-.563,.61),(.103,.151,.109),self.white,segments=40,rings=24)
        for side in (-1,1):
            self.ellipsoid(('left' if side<0 else 'right')+' white whisker pad',(.45+side*.058,-.619,.567),(.080,.098,.064),self.white,rotation=-side*.1,segments=36,rings=24,warp=.015)
        self.ellipsoid('resting lower white jaw',(.45,-.602,.515),(.117,.114,.038),self.white,segments=36,rings=20)
        self.ellipsoid('rounded triangular velvet nose',(.45,-.710,.605),(.063,.039,.042),self.nose,segments=40,rings=24,warp=.04)
        for side in (-1,1):
            self.ellipsoid(('left' if side<0 else 'right')+' nostril',(.45+side*.035,-.743,.609),(.014,.006,.010),self.black,rotation=side*.18,segments=24,rings=16)
        self.curve('nose center crease',[(.45,-.754,.617),(.45,-.751,.590)],.0018,self.lid)
        self.curve('short philtrum',[(.45,-.715,.565),(.45,-.719,.547)],.002,self.lid)
        for side in (-1,1):
            self.curve(('left' if side<0 else 'right')+' quiet mouth line',[(.45,-.719,.547),(.45+side*.063,-.697,.537),(.45+side*.115,-.651,.547)],.0025,self.lid)
            for j in range(3):
                self.ellipsoid('muzzle whisker follicle %d-%d'%(side,j),(.45+side*(.048+j*.023),-.710+j*.012,.569-j*.006),(.0028,.002,.0028),self.lid,segments=12,rings=8)
        # Dark almond sockets and differently colored irises match the reference.
        for i,side in enumerate((-1,1)):
            xx=.45+side*.123
            self.ellipsoid(('left' if side<0 else 'right')+' almond eye socket',(xx,-.541,.700),(.054,.027,.036),self.lid,rotation=side*.10,segments=36,rings=24)
            self.ellipsoid(('left' if side<0 else 'right')+' iris',(xx,-.567,.701),(.026,.0068,.026),self.amber if side<0 else self.blue,segments=36,rings=24)
            self.ellipsoid(('left' if side<0 else 'right')+' pupil',(xx,-.574,.701),(.012,.003,.020),self.black,segments=30,rings=20)
            self.ellipsoid(('left' if side<0 else 'right')+' bright eye catchlight',(xx-.009,-.578,.711),(.006,.002,.006),self.glint,segments=16,rings=10)
            self.ellipsoid(('left' if side<0 else 'right')+' soft eye catchlight',(xx+.007,-.578,.693),(.0025,.001,.0025),self.glint,segments=12,rings=8)
            self.curve(('left' if side<0 else 'right')+' upper eyelid',[(xx-.055,-.551,.698),(xx-.029,-.568,.731),(xx+.023,-.566,.734),(xx+.055,-.550,.705)],.004,self.charcoal)
            self.ellipsoid(('left' if side<0 else 'right')+' copper eyebrow',(xx,-.515,.749),(.045,.017,.018),self.tan,rotation=side*.11,segments=30,rings=18)
        rng=random.Random(932)
        for side in (-1,1):
            for i in range(9):
                self.tuft('soft white cheek ruff %d-%d'%(side,i),(.45+side*(.14+i*.006),-.41+rng.uniform(-.025,.04),.585-i*.013),
                          (side*.45,.08,-.68),rng.uniform(.09,.16),rng.uniform(.018,.026),self.white)
            for i in range(5):
                self.tuft('silver temple lock %d-%d'%(side,i),(.45+side*.19,-.355+i*.013,.777-i*.012),(side*.55,.20,.18),.074,.017,self.gray if i%2 else self.charcoal)
        for i in range(9):
            xx=.45+(i-4)*.022
            self.tuft('crown swept fur %02d'%i,(xx,-.315,.872-abs(i-4)*.009),(.10,.55,.13),.07,.015,self.white if abs(i-4)<2 else self.gray)
        self.offset=Vector((0,0,0))


def add_resting_aussie(center=(4.9,-1.3,.34),scale=1,collection=None):
    """Add the bed and resting Aussie. ``center`` is the floor at bed center.

    At scale 1 the bed is 1.91 × 1.37 units (2.26 × 1.61 at scale 1.18).
    The dog looks toward Blender -Y. An optional collection receives all parts.
    All
    returned objects retain descriptive names and editable source geometry.
    """
    dog=_Dog(center,scale,collection)
    dog.bed()
    dog.body()
    dog.head()
    return dog.objects
