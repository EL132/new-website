"""Editable, softly machined miniature woodworking equipment, Blender 5.x.

Factories only add objects to the supplied collection and return those objects.
All coordinates are Blender Z-up. No selection, lighting, render, or scene resets.
"""
import math
import bpy
from mathutils import Vector

TAU = math.tau


class _Machine:
    def __init__(self, collection, name, materials):
        self.collection, self.name, self.materials = collection, name, materials
        self.objects = []
        self.steel = self.finish('machined satin', 'metal', .34, .78)
        self.cast = self.finish('cast iron', 'darkmetal', .47, .64)
        self.enamel = self.finish('satin sage enamel', 'greenmetal', .40, .26)
        self.stop = self.finish('vermilion stop switch', 'brass', .43, .05, (.52, .035, .014, 1))

    def finish(self, name, base, rough, metal, color=None):
        key = 'Workshop machinery / ' + name
        material = bpy.data.materials.get(key)
        if material is None:
            material = self.materials[base].copy()
            material.name = key
            material.use_nodes = True
            shader = material.node_tree.nodes.get('Principled BSDF')
            shader.inputs['Roughness'].default_value = rough
            shader.inputs['Metallic'].default_value = metal
            if color:
                shader.inputs['Base Color'].default_value = color
                material.diffuse_color = color
        return material

    def obj(self, part, data):
        obj = bpy.data.objects.new(self.name + ' | ' + part, data)
        self.collection.objects.link(obj)
        obj['machine'] = self.name
        obj['editable_part'] = part
        self.objects.append(obj)
        return obj

    def mesh(self, part, verts, faces, material, bevel=0, smooth=False):
        mesh = bpy.data.meshes.new(self.name + ' / ' + part)
        mesh.from_pydata(verts, [], faces)
        mesh.materials.append(material)
        mesh.update()
        obj = self.obj(part, mesh)
        for face in mesh.polygons:
            face.use_smooth = smooth or (bevel > 0)
        if bevel:
            modifier = obj.modifiers.new('radiused manufactured edges', 'BEVEL')
            modifier.width = bevel
            modifier.segments = 5
            modifier.harden_normals = True
            modifier = obj.modifiers.new('weighted planar and corner normals', 'WEIGHTED_NORMAL')
            modifier.keep_sharp = True
            modifier.weight = 40
        return obj

    def box(self, part, center, size, material, bevel=.012, rotation=(0, 0, 0)):
        a, b, c = (value / 2 for value in size)
        verts = [(-a,-b,-c),(a,-b,-c),(a,b,-c),(-a,b,-c),
                 (-a,-b,c),(a,-b,c),(a,b,c),(-a,b,c)]
        faces = [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
        obj = self.mesh(part, verts, faces, material, min(bevel, min(size) * .43))
        obj.location = center
        obj.rotation_euler = rotation
        uv = obj.data.uv_layers.new(name='crafted surface UV')
        for face in obj.data.polygons:
            for k, index in enumerate(face.loop_indices):
                uv.data[index].uv = ((0,0),(1,0),(1,1),(0,1))[k]
        return obj

    def cylinder(self, part, center, radius, depth, material, axis=(0,0,1), sides=40, bevel=.003, end_radius=None):
        r2 = radius if end_radius is None else end_radius
        verts = [(r*math.cos(TAU*i/sides),r*math.sin(TAU*i/sides),z)
                 for r,z in ((radius,-depth/2),(r2,depth/2)) for i in range(sides)]
        faces = [tuple(range(sides-1,-1,-1)),tuple(range(sides,sides*2))]
        faces += [(i,(i+1)%sides,(i+1)%sides+sides,i+sides) for i in range(sides)]
        obj = self.mesh(part, verts, faces, material, min(bevel, depth*.2), True)
        obj.location = center
        obj.rotation_euler = Vector(axis).to_track_quat('Z','Y').to_euler()
        return obj

    def rod(self, part, start, end, radius, material, end_radius=None, sides=16):
        a,b = Vector(start),Vector(end)
        return self.cylinder(part,(a+b)/2,radius,(b-a).length,material,b-a,sides,.0015,end_radius)

    def ring(self, part, center, radius, thickness, material, axis=(0,0,1), segments=56):
        verts = []
        for i in range(segments):
            a=TAU*i/segments
            for j in range(10):
                b=TAU*j/10
                r=radius+thickness*math.cos(b)
                verts.append((r*math.cos(a),r*math.sin(a),thickness*math.sin(b)))
        faces=[(i*10+j,((i+1)%segments)*10+j,((i+1)%segments)*10+(j+1)%10,i*10+(j+1)%10)
               for i in range(segments) for j in range(10)]
        obj=self.mesh(part,verts,faces,material,smooth=True)
        obj.location=center
        obj.rotation_euler=Vector(axis).to_track_quat('Z','Y').to_euler()
        return obj

    def screw(self, part, center, axis=(0,-1,0), radius=.015):
        normal=Vector(axis).normalized()
        center=Vector(center)
        self.cylinder(part+' / washer',center,radius*1.45,.006,self.cast,normal,24,.001)
        self.cylinder(part+' / slotted head',center+normal*.005,radius,.010,self.steel,normal,24,.001)
        tangent=normal.cross(Vector((0,0,1)))
        if tangent.length < .1:
            tangent=Vector((1,0,0))
        tangent.normalize()
        self.rod(part+' / driver slot',center+normal*.011-tangent*radius*.65,
                 center+normal*.011+tangent*radius*.65,.0015,self.materials['black'],sides=6)

    def wheel(self, part, center, radius, axis=(0,-1,0), spokes=5):
        center,axis=Vector(center),Vector(axis).normalized()
        right=axis.cross(Vector((0,0,1)))
        if right.length < .1: right=Vector((1,0,0))
        right.normalize()
        up=axis.cross(right).normalized()
        self.ring(part+' / rounded rim',center,radius,.014,self.cast,axis)
        self.cylinder(part+' / recessed hub',center,.044,.046,self.steel,axis,32,.006)
        self.cylinder(part+' / brass hub cap',center+axis*.031,.022,.013,self.materials['brass'],axis,24,.003)
        for i in range(spokes):
            a=TAU*i/spokes
            direction=right*math.cos(a)+up*math.sin(a)
            self.rod(part+' / tapered spoke %02d'%i,center+direction*.031,center+direction*(radius-.01),.012,self.steel,.008)
        direction=right*.72+up*.55
        pivot=center+direction*radius
        self.rod(part+' / crank pin',pivot,pivot+axis*.068,.012,self.steel)
        self.cylinder(part+' / revolving grip',pivot+axis*.084,.023,.078,self.materials['black'],axis,24,.009)

    def curve(self, part, points, radius, material):
        curve=bpy.data.curves.new(self.name+' / '+part,'CURVE')
        curve.dimensions='3D'
        curve.resolution_u=12
        curve.bevel_depth=radius
        curve.bevel_resolution=4
        spline=curve.splines.new('BEZIER')
        spline.bezier_points.add(len(points)-1)
        for point,co in zip(spline.bezier_points,points):
            point.co=co
            point.handle_left_type=point.handle_right_type='AUTO'
        curve.materials.append(material)
        return self.obj(part,curve)

    def badge(self, part, center, size, title, front=True):
        self.box(part+' / enamel plate',center,size,self.materials['cream'],.008)
        curve=bpy.data.curves.new(self.name+' / '+part+' lettering','FONT')
        curve.body=title
        curve.size=.042
        curve.align_x='CENTER'
        curve.align_y='CENTER'
        curve.extrude=.0004
        curve.resolution_u=4
        curve.materials.append(self.cast)
        obj=self.obj(part+' / engraved lettering',curve)
        obj.location=(center[0],center[1]-size[1]/2-.001,center[2])
        obj.rotation_euler=(math.pi/2,0,0) if front else (0,0,0)


def _wooden_leg(machine, part, x, y, floor, height, outward):
    """A softly tapering, slightly splayed timber leg rather than a square post."""
    verts=[]
    rings=[(0,.118),(.045,.125),(.14,.110),(.42,.086),(.77,.083),(.97,.108),(1,.111)]
    segments=16
    for fraction,radius in rings:
        for i in range(segments):
            angle=TAU*i/segments
            # Rounded superellipse retains a worked timber cross-section.
            cx=math.copysign(abs(math.cos(angle))**.6,math.cos(angle))*radius
            cy=math.copysign(abs(math.sin(angle))**.6,math.sin(angle))*radius
            verts.append((x+cx+outward*(1-fraction)*.09,y+cy,floor+height*fraction))
    faces=[tuple(range(segments-1,-1,-1))]
    faces += [(r*segments+i,r*segments+(i+1)%segments,(r+1)*segments+(i+1)%segments,(r+1)*segments+i)
              for r in range(len(rings)-1) for i in range(segments)]
    faces.append(tuple(range((len(rings)-1)*segments,len(rings)*segments)))
    obj = machine.mesh(part,verts,faces,machine.materials['wood'],.008,True)
    uv = obj.data.uv_layers.new(name='vertical timber grain')
    for face in obj.data.polygons:
        for loop_index in face.loop_indices:
            index = obj.data.loops[loop_index].vertex_index
            uv.data[loop_index].uv = ((index % segments) / segments, rings[index // segments][0])
    return obj


def build_table_saw(collection, x, y, floor_z, materials):
    """3.65 × 1.83 saw; working surface is floor_z + 1.14. Returns objects."""
    m=_Machine(collection,'Table saw',materials)
    z=floor_z+1.14
    for i,dx in enumerate((-1.45,1.45)):
        for j,dy in enumerate((-.66,.66)):
            _wooden_leg(m,'sculpted timber leg %d-%d'%(i,j),x+dx,y+dy,floor_z,z-floor_z-.055,1 if dx>0 else -1)
            m.box('leg shoulder %d-%d'%(i,j),(x+dx,y+dy,z-.15),(.27,.28,.12),materials['darkwood'],.03)
    for j,dy in enumerate((-.66,.66)):
        m.box('long mortised stretcher %d'%j,(x,y+dy,floor_z+.26),(3.1,.14,.16),materials['darkwood'],.035)
    for j,dx in enumerate((-1.45,1.45)):
        m.box('end stretcher %d'%j,(x+dx,y,floor_z+.26),(.14,1.36,.16),materials['darkwood'],.035)
    m.box('cast motor cabinet',(x,y+.015,floor_z+.69),(1.88,1.1,.70),m.enamel,.075)
    m.box('cabinet inset service door',(x,y-.551,floor_z+.69),(1.57,.018,.51),m.cast,.025)
    m.box('service door pressed panel',(x,y-.564,floor_z+.69),(1.46,.012,.42),m.enamel,.026)
    for i,dx in enumerate((-.71,.71)):
        for j,dz in enumerate((-.19,.19)):
            m.screw('service panel screw %d-%d'%(i,j),(x+dx,y-.578,floor_z+.69+dz))
    for i,dz in enumerate((-.13,.13)):
        m.cylinder('service door hinge %d'%i,(x-.79,y-.575,floor_z+.69+dz),.018,.09,m.steel)
    # Three precisely separated cast-iron bed sections, not one featureless slab.
    for name,dx,width in (('left extension',-1.365,.91),('central bed',0,1.8),('right extension',1.365,.91)):
        m.box(name,(x+dx,y,z-.052),(width,1.83,.104),m.steel,.016)
        m.box(name+' / underside casting',(x+dx,y,z-.124),(width-.055,1.68,.055),m.cast,.012)
    for i,dx in enumerate((-.48,.46)):
        m.box('recessed mitre track %d'%i,(x+dx,y,z+.0006),(.026,1.70,.004),m.cast,.001)
        m.box('mitre track bottom %d'%i,(x+dx,y,z+.001),(.010,1.66,.004),materials['black'],.001)
    m.box('brass blade insert',(x-.04,y,z+.004),(.225,.78,.011),materials['brass'],.034)
    m.box('dark blade throat',(x-.04,y,z+.011),(.035,.67,.006),materials['black'],.003)
    for i,dy in enumerate((-.33,.33)):
        m.screw('throat plate screw %d'%i,(x-.04,y+dy,z+.013),(0,0,1),.009)
    # A solid, toothed disc with a central arbor hole, visible from both sides.
    count=160
    verts=[]
    for xx in (-.006,.006):
        for i in range(count):
            a=TAU*i/count
            r=(.282,.303,.322,.306)[i%4]
            verts.append((x-.04+xx,y+r*math.cos(a),z-.09+r*math.sin(a)))
        for i in range(count):
            a=TAU*i/count
            verts.append((x-.04+xx,y+.031*math.cos(a),z-.09+.031*math.sin(a)))
    faces=[]
    for i in range(count):
        j=(i+1)%count
        faces += [(i,j,count+j,count+i),(2*count+i,3*count+i,3*count+j,2*count+j),
                  (i,2*count+i,2*count+j,j),(count+i,count+j,3*count+j,3*count+i)]
    m.mesh('forty-tooth steel saw blade',verts,faces,m.steel)
    m.cylinder('blade arbor',(x-.04,y,z-.09),.045,.035,m.cast,(1,0,0),32)
    m.cylinder('blade hex nut',(x-.012,y,z-.09),.025,.012,materials['brass'],(1,0,0),6,.002)
    for i in range(3):
        angle=.35+i*TAU/3
        pts=[]
        for k in range(7):
            a=angle+.26*k/6
            r=.13+.055*k/6
            pts.append((x-.032,y+r*math.cos(a),z-.09+r*math.sin(a)))
        m.curve('blade expansion groove %d'%i,pts,.0022,m.cast)
    # The fence sits above the front rail with an adjustable cam lock.
    m.box('front tubular fence rail',(x,y-.985,z-.055),(3.85,.083,.10),m.cast,.018)
    m.box('rear fence support rail',(x,y+.955,z-.08),(3.80,.06,.07),m.cast,.012)
    m.box('fence beam',(x+.65,y,z+.115),(.15,2.02,.23),m.steel,.022)
    m.box('fence low-friction face',(x+.565,y,z+.105),(.018,1.84,.17),materials['cream'],.004)
    m.box('fence extrusion channel',(x+.65,y,z+.235),(.045,1.91,.009),m.cast,.002)
    m.box('fence sliding carriage',(x+.65,y-1.01,z-.038),(.30,.22,.18),m.enamel,.03)
    m.rod('fence cam lever',(x+.65,y-1.09,z+.005),(x+.65,y-1.24,z-.1),.018,m.steel)
    m.cylinder('fence lock grip',(x+.65,y-1.24,z-.11),.035,.14,materials['black'],(0,0,1),32,.012)
    m.box('fence measuring strip',(x,y-.917,z+.007),(3.48,.05,.006),materials['cream'],.002)
    # One editable mesh collects the small ruler engravings.
    tickverts,tickfaces=[],[]
    for i in range(69):
        xx=x-1.70+i*.05
        length=.034 if i%5==0 else .018
        offset=len(tickverts)
        tickverts += [(xx-.001,y-.935,z+.011),(xx+.001,y-.935,z+.011),
                      (xx+.001,y-.935+length,z+.011),(xx-.001,y-.935+length,z+.011)]
        tickfaces.append(tuple(range(offset,offset+4)))
    m.mesh('etched fence ruler marks',tickverts,tickfaces,m.cast)
    m.wheel('blade height handwheel',(x-.20,y-.598,floor_z+.66),.188)
    m.box('power switch mounting plate',(x+.59,y-.588,floor_z+.79),(.27,.028,.20),m.cast,.015)
    m.cylinder('red stop paddle',(x+.59,y-.618,floor_z+.78),.058,.026,m.stop,(0,-1,0),32,.009)
    m.cylinder('ivory start button',(x+.59,y-.617,floor_z+.87),.024,.025,materials['cream'],(0,-1,0),24,.006)
    m.badge('maker plate',(x-.12,y-.585,floor_z+.98),(.47,.014,.094),'WORKSHOP / 01')
    # Motor cooling slots and fasteners read clearly from the orbiting view.
    for i in range(9):
        m.box('motor ventilation louvre %02d'%i,(x+.947,y-.30+i*.072,floor_z+.68),(.012,.035,.20),m.cast,.008)
    for i,dy in enumerate((-.43,.43)):
        for j,dz in enumerate((-.24,.24)):
            m.screw('motor casing bolt %d-%d'%(i,j),(x+.95,y+dy,floor_z+.69+dz),(1,0,0))
    start=Vector((x-.91,y+.20,floor_z+.58))
    c1=Vector((x-1.48,y+.22,floor_z+.58))
    c2=Vector((x-1.70,y+.58,floor_z+.16))
    end=Vector((x-1.65,y+.83,floor_z+.12))
    hose_points=[]
    for i in range(19):
        t=i/18
        hose_points.append((1-t)**3*start+3*(1-t)**2*t*c1+3*(1-t)*t*t*c2+t**3*end)
    m.curve('flexible dust-extraction hose',hose_points,.085,materials['black'])
    for i in range(19):
        t=i/18
        p=(1-t)**3*start+3*(1-t)**2*t*c1+3*(1-t)*t*t*c2+t**3*end
        tangent=3*(1-t)**2*(c1-start)+6*(1-t)*t*(c2-c1)+3*t*t*(end-c2)
        m.ring('dust hose rib %02d'%i,p,.087,.007,m.cast,tangent,32)
    m.cylinder('dust extraction flange',start,.115,.055,m.steel,(1,0,0),40,.009)
    return m.objects


def build_jointer(collection, x, y, base_z, materials):
    """Long-bed jointer, 2.95 × .82; working surface base_z + .425."""
    m=_Machine(collection,'Jointer',materials)
    z=base_z+.425
    m.box('sculpted cast base',(x,y,base_z+.15),(2.46,.65,.29),m.enamel,.065)
    for i,dx in enumerate((-.94,.94)):
        m.box('rubber mounting foot %d'%i,(x+dx,y,base_z+.018),(.24,.59,.036),materials['black'],.012)
        m.box('table adjustment casting %d'%i,(x+dx,y,z-.11),(.57,.64,.17),m.cast,.025)
    for name,dx,height in (('infeed',-.767,-.008),('outfeed',.767,0)):
        m.box(name+' machined table',(x+dx,y,z-.039+height),(1.414,.82,.078),m.steel,.013)
        m.box(name+' underside rib',(x+dx,y,z-.09+height),(1.31,.055,.055),m.cast,.01)
    m.box('cutterhead shadow recess',(x,y,z-.008),(.13,.68,.018),materials['black'],.005)
    m.cylinder('helical cutterhead',(x,y,z-.036),.061,.63,m.cast,(0,1,0),48,.002)
    for i in range(9):
        yy=y-.27+i*.068
        m.box('spiral carbide cutter %02d'%i,(x-.015 if i%2 else x+.01,yy,z+.014),(.038,.043,.012),m.steel,.003,(0,0,.23 if i%2 else -.23))
    m.box('extruded aluminium fence',(x,y+.305,z+.219),(2.34,.086,.438),m.steel,.018)
    for i in range(4):
        m.box('fence extrusion groove %d'%i,(x,y+.258,z+.075+i*.091),(2.25,.007,.012),m.cast,.002)
    m.box('fence polished top edge',(x,y+.305,z+.445),(2.35,.10,.018),m.steel,.008)
    for i,dx in enumerate((-.73,.73)):
        m.box('fence support bracket %d'%i,(x+dx,y+.39,z+.12),(.16,.22,.34),m.enamel,.023)
        m.cylinder('fence tilt hinge %d'%i,(x+dx,y+.397,z+.21),.068,.12,m.cast,(1,0,0),32,.006)
        m.rod('fence locking lever %d'%i,(x+dx,y+.47,z+.20),(x+dx+.12,y+.49,z+.29),.014,m.steel)
        m.cylinder('fence locking handle %d'%i,(x+dx+.13,y+.49,z+.30),.025,.10,materials['black'],(0,0,1),24,.009)
    # The spring guard has a curved pork-chop silhouette with a separate pivot.
    points=[(-.09,-.33),(-.15,-.15),(-.13,.09),(-.05,.20),(.06,.18),(.14,.06),(.19,-.14),(.10,-.33)]
    verts=[(x+xx,y+yy,z+zz) for zz in (.025,.059) for xx,yy in points]
    n=len(points)
    faces=[tuple(range(n-1,-1,-1)),tuple(range(n,n*2))]
    faces += [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    m.mesh('rounded spring cutter guard',verts,faces,m.enamel,.017)
    m.cylinder('guard spring pivot',(x+.015,y-.34,z+.047),.041,.062,materials['brass'],(0,0,1),32,.008)
    m.rod('guard return handle',(x+.015,y-.34,z+.08),(x+.19,y-.40,z+.08),.012,m.cast)
    for i,dx in enumerate((-.88,.88)):
        m.wheel('table elevation dial %d'%i,(x+dx,y-.363,base_z+.22),.084,spokes=4)
    m.box('front control plate',(x+.38,y-.338,base_z+.18),(.28,.024,.13),m.cast,.014)
    m.cylinder('stop switch',(x+.39,y-.36,base_z+.18),.034,.026,m.stop,(0,-1,0),24,.006)
    m.badge('nameplate',(x-.28,y-.335,base_z+.20),(.42,.012,.09),'JOINTER / 02')
    for i,dx in enumerate((-1.08,1.08)):
        for j,dy in enumerate((-.30,.30)):
            m.screw('base mounting bolt %d-%d'%(i,j),(x+dx,y+dy,base_z+.10),(0,0,1),.012)
    m.box('half-fed timber board',(x-.87,y-.08,z+.031),(.97,.25,.062),materials['wood'],.009)
    m.cylinder('rear extraction port',(x+.63,y+.398,base_z+.16),.074,.17,m.cast,(0,1,0),32,.008)
    m.ring('extraction port rolled rim',(x+.63,y+.49,base_z+.16),.07,.008,m.steel,(0,1,0),40)
    return m.objects


def build_planer(collection, x, y, base_z, materials):
    """Portable thickness planer, 1.35 × 1.10 body, on an existing bench."""
    m=_Machine(collection,'Thickness planer',materials)
    feed=base_z+.235
    m.box('low cast footplate',(x,y,base_z+.073),(1.35,1.10,.146),m.enamel,.055)
    m.box('polished central feed bed',(x,y,feed-.026),(1.02,.91,.052),m.steel,.013)
    for i,dx in enumerate((-.55,.55)):
        m.box('rounded side frame %d'%i,(x+dx,y,base_z+.472),(.23,.86,.73),m.enamel,.065)
        m.box('recessed side cover %d'%i,(x+dx+(-.121 if i==0 else .121),y,base_z+.49),(.018,.64,.48),m.cast,.035)
        for j,yy in enumerate((-.27,.27)):
            m.cylinder('chrome guide column %d-%d'%(i,j),(x+dx*.78,y+yy,base_z+.47),.029,.66,m.steel,(0,0,1),32,.003)
            m.cylinder('guide column collar %d-%d'%(i,j),(x+dx*.78,y+yy,base_z+.26),.043,.065,m.cast,(0,0,1),32,.005)
    m.box('radiused motor head',(x,y,base_z+.824),(1.34,.91,.235),m.enamel,.071)
    m.box('front head inset band',(x,y-.447,base_z+.81),(1.03,.022,.108),m.cast,.015)
    m.box('front depth scale',(x-.30,y-.465,base_z+.65),(.10,.012,.27),materials['cream'],.004)
    for i in range(8):
        m.box('depth scale tick %02d'%i,(x-.323,y-.475,base_z+.54+i*.028),(.035 if i%2 else .052,.006,.003),m.cast,.0008)
    m.box('depth pointer',(x-.24,y-.483,base_z+.59),(.043,.015,.018),materials['brass'],.005)
    # Feed rollers sit above a real clear passage, with the board below them.
    for i,dy in enumerate((-.31,.31)):
        m.cylinder('rubber feed roller %d'%i,(x,y+dy,feed+.13),.064,.85,materials['black'],(1,0,0),48,.004)
        for j,dx in enumerate((-.45,.45)):
            m.cylinder('roller bearing %d-%d'%(i,j),(x+dx,y+dy,feed+.13),.075,.044,m.steel,(1,0,0),32,.006)
    for i,dy in enumerate((-.72,.72)):
        m.box('folding feed tray %d'%i,(x,y+dy,feed-.024),(1.08,.53,.048),m.steel,.014)
        m.cylinder('tray hinge barrel %d'%i,(x,y+math.copysign(.47,dy),feed-.044),.023,.98,m.cast,(1,0,0),32,.003)
        m.cylinder('tray end support roller %d'%i,(x,y+math.copysign(.95,dy),feed+.001),.018,.97,m.steel,(1,0,0),32,.002)
        for j,dx in enumerate((-.40,.40)):
            m.rod('folding tray brace %d-%d'%(i,j),(x+dx,y+math.copysign(.38,dy),base_z+.13),
                  (x+dx,y+math.copysign(.86,dy),feed-.055),.012,m.cast)
    m.box('timber passing through rollers',(x,y-.19,feed+.047),(.74,1.96,.094),materials['wood'],.012)
    m.cylinder('height crank spindle',(x+.37,y+.10,base_z+.976),.024,.115,m.steel,(0,0,1),32,.003)
    m.cylinder('height crank collar',(x+.37,y+.10,base_z+.933),.048,.025,m.cast,(0,0,1),32,.004)
    m.box('polished crank arm',(x+.22,y+.10,base_z+1.025),(.34,.052,.035),m.steel,.014)
    m.cylinder('revolving crank grip',(x+.065,y+.10,base_z+1.071),.033,.113,materials['black'],(0,0,1),32,.013)
    # Raised cooling grille with radial fins in the motor side cover.
    m.cylinder('right motor fan recess',(x+.68,y+.015,base_z+.59),.147,.018,materials['black'],(1,0,0),48,.004)
    m.ring('fan grille outer bead',(x+.696,y+.015,base_z+.59),.143,.009,m.steel,(1,0,0),48)
    m.cylinder('fan grille center',(x+.699,y+.015,base_z+.59),.041,.012,m.cast,(1,0,0),32,.003)
    for i in range(14):
        a=TAU*i/14
        m.rod('motor grille fin %02d'%i,(x+.702,y+.015+math.cos(a)*.043,base_z+.59+math.sin(a)*.043),
              (x+.702,y+.015+math.cos(a+.1)*.133,base_z+.59+math.sin(a+.1)*.133),.0045,m.steel,sides=8)
    for i,dy in enumerate((-.28,.28)):
        for j,dz in enumerate((-.18,.18)):
            m.screw('side panel screw %d-%d'%(i,j),(x+.686,y+dy,base_z+.49+dz),(1,0,0),.012)
    m.box('front power control',(x+.24,y-.472,base_z+.805),(.23,.025,.11),materials['cream'],.01)
    m.cylinder('stop switch',(x+.27,y-.498,base_z+.805),.033,.022,m.stop,(0,-1,0),24,.005)
    m.cylinder('start switch',(x+.18,y-.498,base_z+.805),.020,.023,m.cast,(0,-1,0),24,.004)
    m.badge('maker plate',(x-.10,y-.472,base_z+.805),(.35,.012,.075),'PLANER / 03')
    m.box('rear dust collection hood',(x,y+.49,base_z+.69),(.82,.18,.23),m.cast,.06)
    m.cylinder('dust extraction socket',(x+.19,y+.615,base_z+.69),.092,.16,m.cast,(0,1,0),40,.01)
    m.ring('dust socket rim',(x+.19,y+.704,base_z+.69),.087,.009,m.steel,(0,1,0),48)
    for i,dx in enumerate((-.51,.51)):
        for j,dy in enumerate((-.44,.44)):
            m.screw('footplate mounting bolt %d-%d'%(i,j),(x+dx,y+dy,base_z+.151),(0,0,1),.012)
    return m.objects
