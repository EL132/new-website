"""Editable forest workshop. Run with Blender --background --python build_scene.py."""
import bpy, bmesh, math, random, os, sys, json, struct
from mathutils import Vector, Matrix

random.seed(26)
ROOT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0,ROOT)
WEB = os.path.abspath(os.path.join(ROOT, '../../public/assets/workshop'))
os.makedirs(WEB, exist_ok=True)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
for c in list(bpy.data.collections):
    if c.name != 'Collection': bpy.data.collections.remove(c)
base_collection = bpy.data.collections.get('Collection')
base_collection.name = '00 · scene staging'
COL = base_collection

def collection(name):
    global COL
    print('BUILDING',name,flush=True)
    COL = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(COL)
    return COL

def link(obj):
    for c in list(obj.users_collection): c.objects.unlink(obj)
    COL.objects.link(obj)
    return obj

def material(name, color, rough=.6, metal=0, emission=0, texture=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    m.diffuse_color = (*color, 1)
    p = m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value = (*color, 1)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    if emission:
        p.inputs['Emission Color'].default_value = (*color, 1)
        p.inputs['Emission Strength'].default_value = emission
    if texture and os.path.exists(os.path.join(ROOT, 'textures', texture)):
        t = m.node_tree.nodes.new('ShaderNodeTexImage')
        t.image = bpy.data.images.load(os.path.join(ROOT, 'textures', texture), check_existing=True)
        m.node_tree.links.new(t.outputs['Color'], p.inputs['Base Color'])
        if 'oak_veneer' in texture:
            tint=m.node_tree.nodes.new('ShaderNodeMixRGB');tint.blend_type='MULTIPLY';tint.inputs[0].default_value=1
            stain=(.82,.61,.38,1) if 'walnut' not in name else (.34,.21,.11,1)
            if 'natural oak' in name:
                i=int(name.rsplit(' ',1)[-1]);stain=(.68+i*.032,.45+i*.032,.25+i*.026,1)
            tint.inputs[2].default_value=stain
            m.node_tree.links.new(t.outputs['Color'],tint.inputs[1]);m.node_tree.links.new(tint.outputs[0],p.inputs['Base Color'])
        if 'forest_ground' in texture:
            tint=m.node_tree.nodes.new('ShaderNodeMixRGB');tint.blend_type='MULTIPLY';tint.inputs[0].default_value=1;tint.inputs[2].default_value=(.48,.70,.64,1)
            m.node_tree.links.new(t.outputs['Color'],tint.inputs[1]);m.node_tree.links.new(tint.outputs[0],p.inputs['Base Color'])
        if emission: m.node_tree.links.new(t.outputs['Color'], p.inputs['Emission Color'])
        if '_basecolor.' in texture:
            for suffix, socket in [('_roughness.','Roughness'),('_normal.','Normal')]:
                path=os.path.join(ROOT,'textures',texture.replace('_basecolor.',suffix))
                if not os.path.exists(path):continue
                tex=m.node_tree.nodes.new('ShaderNodeTexImage');tex.image=bpy.data.images.load(path,check_existing=True);tex.image.colorspace_settings.name='Non-Color'
                if socket=='Normal':
                    n=m.node_tree.nodes.new('ShaderNodeNormalMap');n.inputs['Strength'].default_value=.42
                    m.node_tree.links.new(tex.outputs['Color'],n.inputs['Color']);m.node_tree.links.new(n.outputs[0],p.inputs[socket])
                else:m.node_tree.links.new(tex.outputs['Color'],p.inputs[socket])
    return m

wood = material('timber · photographed light oak grain', (.43,.23,.105), texture='photographic/oak_veneer_02_basecolor.jpg')
darkwood = material('timber · photographed walnut stain', (.22,.105,.045), texture='photographic/oak_veneer_02_basecolor.jpg')
plank_mats = [material('floor · natural oak %02d'%i, (.30+i*.013,.16+i*.009,.075+i*.004), texture='photographic/oak_veneer_03_basecolor.jpg') for i in range(5)]
metal = material('brushed steel', (.48,.55,.56), .29, .78)
darkmetal = material('charcoal iron', (.038,.056,.058), .4,.65)
greenmetal = material('sage enamel · machines', (.13,.22,.17), .31,.35)
brass = material('aged brass', (.56,.34,.105), .27,.72)
black = material('rubber and tool handles', (.012,.022,.025), .7)
cream = material('warm ivory', (.86,.80,.63),.8)
maroon = material('maroon cotton knit', (.23,.028,.053),.92,texture='cloth_maroon_knit_basecolor.png')
moss = material('living moss', (.18,.29,.07),.96)
moss2 = material('moss tips', (.32,.44,.10),1)
fernmat = material('forest ferns', (.10,.27,.14),.85)
pine1 = material('pine · cool deep', (.018,.052,.027),.94)
pine2 = material('pine · sage', (.035,.12,.05),.94)
pine3 = material('pine · blue green', (.08,.18,.08),.94)
bark = material('pine bark', (.20,.145,.095),.97,texture='photographic/pine_bark_basecolor.jpg')
yellow = material('yellow bougainvillea bracts', (.96,.65,.055),.75)
goldlight = material('warm bulbs', (1,.55,.15),.3,emission=3)
tealglow = material('digital mint accent', (.10,.70,.62),.3,emission=.5)
purple = material('instrument leather mat', (.065,.12,.105),.84)
soil = material('forest earth', (.105,.16,.115),1,texture='photographic/forest_ground_05_basecolor.jpg')
shavingmat = material('fresh wood curls', (.66,.43,.19),.9)

def mesh(name, verts, faces, mat, bevel=0):
    me=bpy.data.meshes.new(name); me.from_pydata(verts,[],faces); me.update()
    o=bpy.data.objects.new(name,me); COL.objects.link(o)
    if mat: me.materials.append(mat)
    if bevel:
        b=o.modifiers.new('soft crafted edges','BEVEL'); b.width=bevel; b.segments=5;b.harden_normals=True
        n=o.modifiers.new('weighted corner normals','WEIGHTED_NORMAL');n.keep_sharp=True
        for p in me.polygons:p.use_smooth=True
    return o

def box(name, loc, size, mat=wood, bevel=.025, rot=0):
    x,y,z=[v/2 for v in size]
    vs=[(-x,-y,-z),(x,-y,-z),(x,y,-z),(-x,y,-z),(-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)]
    fs=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
    o=mesh(name,vs,fs,mat,bevel); o.location=loc; o.rotation_euler.z=rot
    uv=o.data.uv_layers.new(name='surface grain')
    for poly in o.data.polygons:
        axes=sorted(range(3),key=lambda i:size[i],reverse=True)
        longest=axes[0]
        for li in poly.loop_indices:
            co=o.data.vertices[o.data.loops[li].vertex_index].co
            fixed=max(range(3),key=lambda i:abs(poly.normal[i]))
            tangents=[i for i in range(3) if i!=fixed]
            vaxis=longest if longest in tangents else max(tangents,key=lambda i:size[i])
            uaxis=next(i for i in tangents if i!=vaxis)
            # Photographic oak grain follows the image U axis. Run it along
            # the timber's length rather than across the short end of a plank.
            oak=mat and ('natural oak' in mat.name or 'photographed' in mat.name)
            if oak:uaxis,vaxis=vaxis,uaxis
            uv.data[li].uv=((co[uaxis]+size[uaxis]/2)/1.5,(co[vaxis]+size[vaxis]/2)/1.5)
    if name.startswith('floorboard') or ('top' in name and size[0]>1.5 and size[2]<.2):
        bm=bmesh.new();bm.from_mesh(o.data)
        top=[e for e in bm.edges if all(v.co.z>=z-.0001 for v in e.verts)]
        bmesh.ops.subdivide_edges(bm,edges=top,cuts=min(12,max(4,int(max(size)/.25))),use_grid_fill=True)
        bm.to_mesh(o.data);bm.free()
    if name.startswith('floorboard'):
        shift=random.Random(name).random()*3
        for loop in o.data.uv_layers.active.data:loop.uv.x+=shift
    return o

def cyl(name,loc,r,depth,mat=metal,rotation=(0,0,0),verts=40):
    vs=[]
    for z in [-depth/2,depth/2]:
        for j in range(verts):
            a=2*math.pi*j/verts; vs.append((r*math.cos(a),r*math.sin(a),z))
    fs=[tuple(reversed(range(verts))),tuple(range(verts,2*verts))]
    for j in range(verts): k=(j+1)%verts; fs.append((j,k,k+verts,j+verts))
    o=mesh(name,vs,fs,mat); o.location=loc; o.rotation_euler=rotation
    uv=o.data.uv_layers.new(name='cylindrical UV')
    for poly in o.data.polygons:
        for li in poly.loop_indices:
            idx=o.data.loops[li].vertex_index;co=o.data.vertices[idx].co
            uv.data[li].uv=((idx%verts)/verts, (co.z+depth/2)/2.0)
    for p in o.data.polygons: p.use_smooth=len(p.vertices)==4
    return o

def beam(name,a,b,r,mat=wood):
    a,b=Vector(a),Vector(b); o=cyl(name,(a+b)/2,r,(b-a).length,mat,verts=12)
    o.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler(); return o

SPHERES={}
def sphere(name,loc,scale,mat,sub=1):
    key=(mat.name,sub)
    if key not in SPHERES:
        me=bpy.data.meshes.new('organic shape · '+mat.name);bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=max(2,sub),radius=1);bm.to_mesh(me);bm.free();me.materials.append(mat)
        for p in me.polygons:p.use_smooth=True
        SPHERES[key]=me
    o=bpy.data.objects.new(name,SPHERES[key]);COL.objects.link(o);o.location=loc;o.scale=scale
    return o

def curve(name,points,r,mat):
    cu=bpy.data.curves.new(name,'CURVE'); cu.dimensions='3D'; cu.resolution_u=12
    sp=cu.splines.new('BEZIER'); sp.bezier_points.add(len(points)-1)
    for bp,co in zip(sp.bezier_points,points): bp.co=co; bp.handle_left_type='AUTO'; bp.handle_right_type='AUTO'
    cu.bevel_depth=r; cu.bevel_resolution=4
    o=bpy.data.objects.new(name,cu); COL.objects.link(o); cu.materials.append(mat); return o

def torus(name,loc,major,minor,mat,rotation=(0,0,0)):
    vs=[];fs=[]
    for i in range(24):
        a=i*math.tau/24
        for j in range(8):
            b=j*math.tau/8;r=major+minor*math.cos(b);vs.append((r*math.cos(a),r*math.sin(a),minor*math.sin(b)))
    for i in range(24):
        for j in range(8):fs.append((i*8+j,((i+1)%24)*8+j,((i+1)%24)*8+(j+1)%8,i*8+(j+1)%8))
    o=mesh(name,vs,fs,mat);o.location=loc;o.rotation_euler=rotation
    for p in o.data.polygons:p.use_smooth=True
    return o

def lathe(name,loc,profile,mat,segments=32):
    vs=[]
    for r,z in profile:
        for j in range(segments):
            a=2*math.pi*j/segments; vs.append((r*math.cos(a),r*math.sin(a),z))
    fs=[]
    for k in range(len(profile)-1):
        for j in range(segments):
            q=(j+1)%segments;fs.append((k*segments+j,k*segments+q,(k+1)*segments+q,(k+1)*segments+j))
    o=mesh(name,vs,fs,mat);o.location=loc
    for p in o.data.polygons:p.use_smooth=True
    return o

def bolt(name,loc): cyl(name,loc,.025,.012,darkmetal,verts=6)

def desk(name,x,y,w=3.3,d=1,z=1.18):
    box(name+' · top',(x,y,z),(w,d,.13),wood)
    for dx in [-w/2+.15,w/2-.15]:
        for dy in [-d/2+.13,d/2-.13]:box(name+' · leg',(x+dx,y+dy,z/2),(.13,.13,z),darkwood,.015)
    box(name+' · rear stretcher',(x,y+d/2-.15,.35),(w,.1,.14),darkwood)
    return z+.065

def drawer_bank(name,x,y,w=1,d=.65,h=1):
    box(name+' · cabinet',(x,y,h/2+.25),(w,d,h),darkwood)
    for j in range(4):
        z=.25+(j+.5)*h/4
        box(name+' · drawer %02d'%j,(x,y-d/2-.012,z),(w-.04,.065,h/4-.025),wood,.015)
        cyl(name+' · pull',(x,y-d/2-.06,z),.035,.06,brass,(math.pi/2,0,0))

def label_prop(obj,category):
    obj['section']=category

# 01 ARCHITECTURE — all parts stay individually editable.
collection('01 · timber platform and open walls')
box('raised timber base',(0,0,.02),(13.7,8.0,.35),darkwood,.08)
for i in range(28):
    x=-6.63+i*.49
    for j in range(4):
        y=-3+j*2.0
        box('floorboard %02d.%02d'%(i,j),(x,y,.225),(.475,1.985,.13),random.choice(plank_mats),.012)
        for yy in [y-.9,y+.9]:cyl('floorboard nail',(x,yy,.296),.012,.006,darkmetal,verts=8)
for x in [-6.55,6.55]:box('side rim',(x,0,.3),(.18,7.8,.23),darkwood)
box('front rim',(0,-3.9,.22),(13.7,.17,.42),wood)
# Rear wall: windows at x=-4.6 and x=-.85, tall timber panels elsewhere.
for i in range(55):
    x=-6.5+i*.24
    iswin=(-5.85<x<-3.4) or (-1.9<x<.15)
    if iswin:
        box('back wall lower board',(x,3.72,.68),(.235,.14,.76),wood,.009)
    else:box('back wall board',(x,3.72,1.82),(.235,.14,3.0),wood,.009)
for x,w in [(-4.6,2.5),(-.85,2.1)]:
    for z in [1.08,3.30]:box('window horizontal timber',(x,3.62,z),(w+.18,.19,.12),darkwood,.015)
    for xx in [x-w/2,x+w/2]:box('window jamb',(xx,3.62,2.18),(.13,.19,2.25),wood)
    for xx in [x-w/6,x+w/6]:box('window vertical mullion',(xx,3.60,2.18),(.055,.12,2.16),wood,.01)
    for z in [1.82,2.56]:box('window cross mullion',(x,3.60,z),(w,.10,.05),wood,.008)
    box('deep window sill',(x,3.48,1.05),(w+.26,.42,.11),wood)
for y in [-2.8,-.5,1.9,3.7]:
    box('left wall post',(-6.6,y,1.6),(.18,.18,2.7),darkwood)
for i in range(32):
    y=-3.65+i*.235
    box('left low wall board',(-6.6,y,.8),(.14,.23,1.0),wood,.01)
box('left wall cap',(-6.6,0,1.34),(.23,7.8,.13),darkwood)
for x in [-6.6,-3.25,.4,3.8,6.6]:box('rear upright timber',(x,3.65,1.87),(.18,.22,3.15),darkwood)
box('rear wall cap',(0,3.72,3.43),(13.5,.23,.18),wood)
# Lumber rack and hand-tool board at left.
for j in range(7):
    o=box('rough lumber stock',(-6.05+j*.13,1.1,1.2),(.105,.19,1.9+j*.07),wood,.012);o.rotation_euler.y=-.15+random.random()*.06
box('hand tool backboard',(-5.95,3.48,2.13),(1.15,.10,1.35),darkwood)
for j in range(6):
    x=-6.4+j*.19
    cyl('chisel handle',(x,3.34,2.45),.048,.26,darkwood)
    box('chisel steel',(x,3.34,2.1),(.035,.035,.42),metal,.003)

# 02 SAW + JOINTER + PLANER.
collection('02 · sawdust and stitches · table saw')
sx,sy=-3.55,-1.12
import machine_assets
machine_materials=dict(wood=wood,darkwood=darkwood,metal=metal,darkmetal=darkmetal,greenmetal=greenmetal,brass=brass,black=black,cream=cream)
machine_assets.build_table_saw(COL,sx,sy,.29,machine_materials)
# Organic roots feed into the saw table legs.
for dx in [-1.45,1.45]:
    for dy in [-.66,.66]:
        x,y=sx+dx,sy+dy
        for n in range(3):
            a=random.uniform(0,math.tau);rr=random.uniform(.45,1)
            pts=[(x+rr*math.cos(a),y+rr*math.sin(a),.30),(x+.23*math.cos(a),y+.23*math.sin(a),.35),(x+.13,y,.66),(x+.1,y+.04,1.19)]
            curve('living root · saw leg',pts,.048,wood)
            curve('fine root branch',[(x+rr*math.cos(a),y+rr*math.sin(a),.30),(x+(rr+.25)*math.cos(a+.3),y+(rr+.25)*math.sin(a+.3),.30)],.016,wood)
        for n in range(18):
            sphere('moss climbing saw leg',(x+random.uniform(-.16,.16),y+random.uniform(-.14,.14),.32+n*.039),(.065,.062,.038),moss if n%2 else moss2)
        for n in range(8):sphere('moss at root base',(x+random.uniform(-.3,.3),y+random.uniform(-.3,.3),.32),(.12,.1,.035),moss)
for j in range(24):
    x=sx+random.uniform(-1.8,1.8);y=sy+random.uniform(-1,1)
    a=random.random()*math.tau
    curve('curled saw shaving',[(x+.05*math.cos(a+t*.75),y+.05*math.sin(a+t*.75),.31+t*.012) for t in range(6)],.012,shavingmat)

collection('03 · lumber preparation · jointer and planer')
desk('lumber prep bench',-1.6,1.08,4.6,1.13,.91)
for j in range(5):box('prepared lumber stack',(-1.5,1.16,.38+j*.07),(1.3,.55,.055),wood,.008)
machine_assets.build_jointer(COL,-2.72,1.08,.975,machine_materials)
machine_assets.build_planer(COL,.15,1.05,.975,machine_materials)

# 04 DIGITAL WORLDS.
collection('04 · little digital worlds · software desk')
desk('digital desk',-1.75,2.85,3.5,1.08,1.16)
drawer_bank('software desk drawers',-3.03,2.86,.78,.82,.78)
screenmat=material('screen · little digital landscape',(.2,.65,.72),.4,emission=.65,texture='monitor_forest_landscape.png')
graphmat=material('screen · focuscalc graph',(.8,.85,.8),.5,emission=.35,texture='monitor_graph_functions.png')
def screen(name,x,y,z,w,h,mat):
    box(name+' · monitor housing',(x,y,z),(w+.15,.16,h+.15),darkmetal,.07)
    ob=mesh(name+' · display',[(-w/2,0,-h/2),(w/2,0,-h/2),(w/2,0,h/2),(-w/2,0,h/2)],[(0,1,2,3)],mat)
    ob.location=(x,y-.091,z);uv=ob.data.uv_layers.new(name='display UV')
    for li,co in zip(ob.data.polygons[0].loop_indices,[(0,0),(1,0),(1,1),(0,1)]):uv.data[li].uv=co
    box(name+' · monitor neck',(x,y,z-h/2-.15),(.09,.12,.28),darkmetal)
    box(name+' · monitor foot',(x,y-.02,z-h/2-.28),(.49,.35,.035),darkmetal)
    return ob
screen('digital worlds main monitor',-1.75,3.14,2.04,1.65,1.04,screenmat)
screen('focuscalc secondary monitor',-.47,3.06,1.85,.73,.53,graphmat)
poster_mat=material('Know Athens · real project artwork',(.5,.3,.2),.86,texture='../../../public/assets/projects/know-athens/cover.png')
box('know athens · framed poster',(-3.0,3.39,2.8),(.80,.075,.73),darkwood,.025)
poster=mesh('know athens · event print',[(-.36,0,-.32),(.36,0,-.32),(.36,0,.32),(-.36,0,.32)],[(0,1,2,3)],poster_mat)
poster.location=(-3.0,3.345,2.8)
uv=poster.data.uv_layers.new(name='poster UV')
for li,co in zip(poster.data.polygons[0].loop_indices,[(0,0),(1,0),(1,1),(0,1)]):uv.data[li].uv=co
box('keyboard base',(-1.75,2.49,1.27),(1.12,.35,.045),darkmetal,.025)
for row in range(4):
    for col in range(15):box('keyboard key',(-2.26+col*.072,2.36+row*.08,1.306),(.057,.059,.025),cream,.006)
sphere('computer mouse',(-.90,2.45,1.31),(.08,.13,.04),darkmetal,2)
box('digital desk teal work mat',(-1.55,2.52,1.235),(2.2,.6,.008),material('teal work mat',(.055,.25,.25),.9),.008)
# notebook + memory assistant motif.
box('memory assistant · open notebook',(-2.77,2.4,1.29),(.43,.38,.03),cream,.01,rot=-.15)
for i in range(5):box('notebook ruled line',(-2.77,2.27+i*.052,1.31),(.30,.004,.002),greenmetal,0)
# Small pixel diorama on shelf: pixel trees and an orange explorer.
box('digital worlds shelf',(-1.7,3.39,2.91),(2.4,.50,.09),wood)
for i in range(7):box('pixel landscape tile',(-2.50+i*.22,3.33,3.04),(.21,.22,.16),pine2,.008)
for i in [-2.3,-1.2]:
    box('pixel pine trunk',(i,3.33,3.25),(.045,.045,.28),wood,.003)
    box('pixel pine crown',(i,3.33,3.39),(.22,.17,.25),pine1,.003)
box('pixel explorer',(-1.7,3.3,3.24),(.1,.08,.18),material('pixel orange',(.82,.32,.09)),.006)

# 05 HARDWARE — soldering, microcontrollers, paired Pigeon Post devices.
collection('05 · true tinkering · electronics workbench')
desk('electronics bench',3.65,2.85,3.5,1.12,1.16)
drawer_bank('electronics storage',4.98,2.91,.74,.83,.75)
box('electronics purple mat',(3.57,2.58,1.235),(2.36,.72,.012),purple,.02)
box('hardware pegboard',(3.6,3.54,2.15),(2.5,.075,1.12),darkwood,.02)
for i in range(16):
    for j in range(7):cyl('pegboard holes',(2.45+i*.155,3.491,1.69+j*.145),.012,.008,black,(math.pi/2,0,0),verts=6)
for i in range(4):
    x=2.7+i*.42
    curve('hanging plier handle',[(x-.06,3.40,2.05),(x-.05,3.4,2.30),(x,3.4,2.38),(x+.07,3.4,2.08)],.018,black)
    beam('hanging steel plier jaw',(x,3.4,2.35),(x+.02,3.4,2.53),.016,metal)
for j in range(3):
    torus('wire spool',(4.5,3.39,2.24+j*.17),.075,.018,material('wire %d'%j,[(.73,.17,.06),(.14,.43,.57),(.72,.55,.16)][j]),(math.pi/2,0,0))
pcb=material('PCB solder mask',(.025,.22,.13),.45,.15)
box('main circuit board',(3.49,2.47,1.27),(.85,.48,.028),pcb,.008)
for i in range(6):
    box('PCB integrated circuit',(3.17+(i%3)*.27,2.35+(i//3)*.22,1.31),(.13,.09,.04),black,.006)
    for k in range(4):box('PCB copper trace',(3.12+(i%3)*.27+k*.03,2.35+(i//3)*.22,1.293),(.008,.16,.004),brass,0)
for j in range(4):
    x=3+j*.27
    curve('bench hookup lead',[(x,2.55,1.33),(x+.2,2.45,1.38),(x+.42,2.1,1.30),(x+.39,2.03,.80)],.008,[tealglow,purple,brass,black][j])
box('soldering iron dock',(4.30,2.50,1.31),(.4,.3,.12),darkmetal)
beam('soldering iron',(4.13,2.47,1.38),(4.32,2.53,1.76),.035,darkmetal)
beam('soldering iron tip',(4.13,2.47,1.38),(4.08,2.45,1.29),.012,metal)
# electronics instrument.
box('oscilloscope',(4.8,3.12,1.56),(.66,.37,.46),greenmetal,.05)
box('oscilloscope display',(4.67,2.922,1.58),(.27,.012,.25),tealglow,.015)
for j in range(3):cyl('oscilloscope dial',(4.98,2.90,1.42+j*.12),.028,.02,cream,(math.pi/2,0,0))
for x in [2.50,3.10]:
    box('pigeon post · wooden enclosure',(x,3.06,1.49),(.45,.36,.45),wood,.04)
    box('pigeon post · green message display',(x,2.87,1.54),(.30,.012,.16),tealglow,.008)
    cyl('pigeon post · brass button',(x+.1,2.86,1.36),.035,.02,brass,(math.pi/2,0,0))
box('velox · bicycle computer',(2.61,2.42,1.30),(.20,.29,.10),black,.035)
box('velox · screen',(2.61,2.42,1.355),(.14,.19,.007),cream,.015)

# 06 SEWING: vintage machine and editable hoodie pieces.
collection('06 · sawdust and stitches · sewing station')
desk('sewing table',4.85,-1.19,2.75,1.5,1.12)
drawer_bank('sewing drawers',5.86,-1.08,.58,1.1,.76)
sew=material('sewing machine enamel',(.018,.027,.026),.25,.4)
box('sewing machine · base',(5.35,-.90,1.24),(.96,.55,.10),sew,.05)
box('sewing machine · upright',(5.67,-.88,1.63),(.20,.34,.73),sew,.055)
box('sewing machine · horizontal arm',(5.35,-.88,1.94),(.80,.30,.20),sew,.07)
box('sewing machine · needle head',(5.01,-.88,1.76),(.18,.25,.4),sew,.05)
beam('sewing machine · needle',(5.01,-.88,1.61),(5.01,-.88,1.30),.008,metal)
torus('sewing machine · hand wheel',(5.85,-.88,1.83),.22,.028,brass,(0,math.pi/2,0))
cyl('thread spool',(5.48,-.88,2.13),.045,.12,cream)
curve('thread from spool',[(5.48,-.9,2.18),(5.1,-.9,2.06),(5.01,-.9,1.32)],.002,cream)
for i in range(6):box('sewing machine gold ornament',(5.16+i*.08,-1.04,1.93),(.035,.007,.03),brass,.009)
# Sculpted, softly draped garment with real cloth folds and an open hood.
import detail_assets
hoodie_parts=detail_assets.build_hoodie(COL,4.36,-1.24,1.205,maroon,cream)
for part in hoodie_parts:part['projectId']='embroidered-sweatshirt'
# Chair in front of sewing table.
cx,cy=4.45,-2.58
box('sewing chair · seat',(cx,cy,.86),(.65,.61,.13),wood,.10)
for dx in [-.24,.24]:
    for dy in [-.23,.23]:beam('sewing chair · leg',(cx+dx*1.15,cy+dy*1.15,.30),(cx+dx,cy+dy,.83),.045,wood)
for dx in [-.29,.29]:beam('sewing chair · back stile',(cx+dx,cy+.22,.85),(cx+dx,cy+.22,1.75),.042,wood)
for dx in [-.16,0,.16]:beam('sewing chair · spindle',(cx+dx,cy+.22,1.02),(cx+dx,cy+.22,1.68),.022,wood)
curve('sewing chair · curved crest',[(cx-.32,cy+.22,1.65),(cx,cy+.22,1.81),(cx+.32,cy+.22,1.65)],.048,wood)
# basket and yarn.
lathe('woven yarn basket',(5.55,-2.52,.31),[(.26,0),(.37,.07),(.40,.56),(.41,.58)],wood)
for z in [.4,.48,.56,.64,.72,.80,.88]:torus('basket horizontal wicker',(5.55,-2.52,z),.28+(z-.4)*.2,.013,cream)
for a in range(20):
    ang=a*math.tau/20;curve('basket woven upright',[(5.55+.28*math.cos(ang),-2.52+.28*math.sin(ang),.32),(5.55+.40*math.cos(ang),-2.52+.40*math.sin(ang),.88)],.012,wood)
for dx,dy,ma in [(-.18,0,maroon),(.10,.1,cream),(.1,-.15,fernmat)]:
    sphere('yarn ball',(5.55+dx,-2.52+dy,.86),(.18,.17,.16),ma,2)
    for k in range(3):torus('yarn winding',(5.55+dx,-2.52+dy,.86),.15,.006,cream,(k*.5,.2,k))

# 07 SMALL CRAFT OBJECTS + BOOKS + SHELVES.
collection('07 · tools, books and handmade objects')
drawer_bank('wall tool cabinet',-3.0,3.45,.85,.45,1.85)
for z in [2.45,2.93]:box('hardware shelf',(4.9,3.42,z),(3.15,.42,.09),wood)
bookcols=[(.17,.24,.19),(.28,.14,.10),(.42,.32,.16),(.17,.23,.3),(.40,.23,.23)]
for i in range(11):
    x=3.54+i*.14;h=random.uniform(.26,.42)
    box('book · future hover easter egg %02d'%i,(x,3.40,3.0+h/2),(.11,.25,h),material('book cover %02d'%i,bookcols[i%5]),.008)
    for dz in [-.06,.06]:box('book spine gilt',(x,3.265,3.0+h/2+dz),(.075,.006,.008),brass,.001)
for row in range(3):
    for col in range(5):
        x=5.20+col*.22;z=1.48+row*.22
        box('parts bin',(x,3.39,z),(.21,.36,.20),darkmetal,.015)
        box('parts bin label',(x,3.195,z),(.12,.009,.045),cream,.003)
box('joinery sample · unfinished table',(.55,-1.55,1.06),(1.6,.9,.12),wood,.03)
for dx in [-.65,.65]:
    for dy in [-.32,.32]:box('joinery sample leg',(.55+dx,-1.55+dy,.65),(.11,.11,.72),wood,.018)
for xx in [-.1,1.2]:box('joinery sample · apron',(xx,-1.55,.94),(.1,.75,.17),wood,.015)
beam('wooden mallet · handle',(.15,-1.64,1.16),(.85,-1.38,1.16),.035,wood)
box('wooden mallet · head',(.92,-1.35,1.18),(.29,.18,.20),darkwood,.03,rot=.4)
for i in range(4):
    box('stacked embroidery towel',(5.75,-.65,1.26+i*.045),(.38,.28,.04),cream,.018)

# Small lived-in details with clear physical construction.
for x,y,z in [(-2.75,2.72,1.235),(4.83,2.46,1.235)]:
    ceramic=material('stoneware glaze %s'%x,(.19,.30,.25),.32)
    lathe('stoneware coffee mug',(x,y,z),[(.071,0),(.079,.014),(.084,.17),(.075,.18),(.065,.17),(.062,.025)],ceramic,48)
    torus('coffee mug handle',(x+.09,y,z+.09),.057,.016,ceramic,(math.pi/2,0,0))
    cyl('coffee surface',(x,y,z+.14),.065,.005,material('coffee',(.035,.018,.008),.22))
for j in range(3):
    beam('pencil on digital desk',(-2.65+j*.045,2.36,1.28),(-2.45+j*.045,2.43,1.28),.008,brass)
    beam('pencil graphite tip',(-2.65+j*.045,2.36,1.28),(-2.68+j*.045,2.35,1.28),.003,darkmetal)

# 08 LAMPS — mounted to walls / stems, no floating roof attachments.
collection('08 · warm task lighting')
def point(name,loc,color,power):
    d=bpy.data.lights.new(name,'POINT');d.energy=power;d.color=color;d.shadow_soft_size=.4
    o=bpy.data.objects.new(name,d);COL.objects.link(o);o.location=loc;return o
def tasklamp(name,x,y,z):
    cyl(name+' · base',(x,y,z),.17,.06,darkmetal)
    beam(name+' · lower arm',(x,y,z),(x-.10,y,z+.44),.025,darkmetal)
    beam(name+' · upper arm',(x-.1,y,z+.44),(x-.39,y-.05,z+.77),.025,darkmetal)
    lathe(name+' · shade',(x-.39,y-.05,z+.72),[(.16,0),(.11,.12),(.05,.16)],brass)
    cyl(name+' · glowing bulb',(x-.39,y-.05,z+.72),.10,.012,goldlight)
    point(name+' · pool',(x-.39,y-.05,z+.65),(1,.65,.32),35)
tasklamp('electronics task lamp',4.9,2.56,1.27)
tasklamp('sewing task lamp',5.95,-1.0,1.24)
curve('table saw lamp · wall-mounted arm',[(-5.8,3.5,2.8),(-5.8,2.5,3.4),(-4.4,1.2,3.4),(-4.4,-.7,3.1)],.033,darkmetal)
lathe('table saw lamp · brass shade',(-4.4,-.7,2.86),[(.46,0),(.37,.18),(.12,.33),(.07,.40)],brass)
cyl('table saw lamp · interior bulb',(-4.4,-.7,2.86),.28,.025,goldlight)
point('table saw lamp warm pool',(-4.4,-.7,2.70),(1,.68,.36),80)

# 09 EXTERIOR LIFE — pine forest, ferns, moss and yellow bougainvillea.
collection('09 · pine forest surroundings')
ground=box('forest ground',(0,3,-.29),(200,200,.15),soil,0)
pine_templates=[]
asset_path=os.path.join(ROOT,'assets/pine_sapling_small/pine_sapling_small.gltf')
if os.path.exists(asset_path):
    existing=set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=asset_path)
    imported=[o for o in bpy.data.objects if o not in existing]
    for ob in imported:
        if ob.type!='MESH':continue
        data=ob.data.copy();data.transform(ob.matrix_world)
        xs=[v.co.x for v in data.vertices];ys=[v.co.y for v in data.vertices];zs=[v.co.z for v in data.vertices]
        center=Vector(((min(xs)+max(xs))/2,(min(ys)+max(ys))/2,min(zs)))
        data.transform(Matrix.Translation(-center))
        pine_templates.append((data,max(zs)-min(zs)))
    for ob in imported:bpy.data.objects.remove(ob,do_unlink=True)
def pine(x,y,height,radius,seed):
    if seed>=40 and pine_templates:
        data,h=pine_templates[seed%len(pine_templates)]
        ob=bpy.data.objects.new('Photographic pine %02d'%seed,data);COL.objects.link(ob)
        ob.location=(x,y,-.24);ob.scale=(height/h,)*3;ob.rotation_euler.z=seed*1.81
        ob['preserve_instance']=True;ob['asset_source']='CC0 Poly Haven · pine_sapling_small'
        return [ob]
    return detail_assets.build_pine(COL,x,y,height,radius,{'bark':bark,'needles':[pine1,pine2,pine3]},seed,density=.35 if seed<40 else 1.0)
for i in range(26):
    rng=random.Random(120+i)
    x=rng.uniform(-23,23);y=rng.uniform(7,25)
    pine(x,y,rng.uniform(5,9),rng.uniform(.85,1.55),i)
for i in range(10):
    rng=random.Random(220+i)
    x=(-1 if i%2 else 1)*rng.uniform(9,16);y=rng.uniform(-2,8)
    pine(x,y,rng.uniform(4.8,7),rng.uniform(.8,1.3),i+40)

collection('10 · moss, ferns and yellow flowers')
def fern(x,y,z,scale=1):
    for j in range(7):
        a=j*math.tau/7
        tip=Vector((x+math.cos(a)*.42*scale,y+math.sin(a)*.42*scale,z+.28*scale))
        start=Vector((x,y,z));beam('fern frond stem',start,tip,.006*scale,fernmat)
        for k in range(3):
            mid=start.lerp(tip,.25+k*.22)
            for side in [-1,1]:
                leaf=sphere('fern leaflet',mid+Vector((-math.sin(a)*side*.055,math.cos(a)*side*.055,.01)),(.10*scale,.028*scale,.016*scale),fernmat)
                leaf.rotation_euler.z=a+side*.55
for i in range(55):
    x=random.uniform(-7.5,7.5);y=random.uniform(-4.8,4.5)
    if abs(x)>6.6 or y<-3.9 or y>3.8:fern(x,y,.1,random.uniform(.7,1.4))
for j in range(50):
    side=random.choice([-1,1]);x=side*random.uniform(6.6,7.3);y=random.uniform(-3.9,3.9)
    sphere('forest edge moss mound',(x,y,.1),(.22,.21,.11),random.choice([moss,moss2]),2)
    if j%6==0:sphere('mossy forest stone',(x,y,.03),(.38,.25,.25),material('stone %d'%j,(.22,.28,.25)),1)
def flower(x,y,z,scale=.11):
    for k in range(3):
        a=k*math.tau/3
        ob=mesh('yellow bougainvillea · folded papery bract',[(0,0,0),(.05,-.045,.012),(.13,-.025,.025),(.16,.015,.045),(.10,.065,.018),(.025,.05,.01),(.07,.015,.035)],[(0,1,6),(1,2,6),(2,3,6),(3,4,6),(4,5,6),(5,0,6)],yellow)
        ob.location=(x,y,z);ob.rotation_euler=(.3,random.uniform(-.3,.3),a)
        for p in ob.data.polygons:p.use_smooth=True
    sphere('bougainvillea center',(x,y,z+.025),(.016,.016,.026),cream)
for side in [-1,1]:
    for j in range(4):
        x=side*6.7;y=-3+j*1.75
        curve('exterior bougainvillea vine',[(x,y,.05),(x+side*.10,y+.2,.7),(x,y+.35,1.4)],.018,fernmat)
        for k in range(16):
            flower(x+random.uniform(-.17,.17),y+random.uniform(-.05,.4),.4+(k%5)*.23)
            sphere('bougainvillea leaf',(x+random.uniform(-.19,.19),y+random.uniform(-.02,.4),.4+(k%5)*.23),(.065,.04,.025),fernmat)
for i in range(22):
    flower(-5.95+i*.12,3.7,3.52+random.uniform(-.04,.07))

# Reuse the finely shaped botanical construction from the owner's Maryhill model.
sys.path.insert(0,os.path.join(ROOT,'botanical'))
import garden_assets as garden
import interior_assets as interiors
garden.setup({'bark':bark,'leaf_deep':pine1,'leaf_olive':pine2,'leaf_sage':fernmat,'leaf_light':moss2,'flower_cream':yellow})
interiors.setup({'wood':darkwood,'leaf':fernmat,'leaf_light':pine2,'leaf_dark':pine1,'flower_white':yellow,'flower_rose':yellow})
for j in range(27):
    rng=random.Random(j+600);x=rng.choice([-1,1])*rng.uniform(6.9,10);y=rng.uniform(-3.4,8)
    for ob in garden.shrub(x,y,-.14,scale=rng.uniform(.7,1.5),seed=j+700):link(ob)
for x,y,z,s in [(-4.7,3.36,1.13,.60),(-5.8,3.2,.29,1.0),(5.87,3.29,3.0,.62),(2.3,3.25,2.92,.55)]:
    for ob in interiors.planter(x,y,z,scale=s,seed=int((x+7)*10)):link(ob)

# 11 CAMERAS AND RENDER SETTINGS.
collection('11 · camera and soft cool daylight')
world=bpy.data.worlds.new('soft cool forest daylight');bpy.context.scene.world=world;world.use_nodes=True
world.node_tree.nodes['Background'].inputs[0].default_value=(.40,.57,.63,1)
world.node_tree.nodes['Background'].inputs[1].default_value=.35
def area(name,loc,energy,color,size,target):
    d=bpy.data.lights.new(name,'AREA');d.energy=energy;d.color=color;d.shape='DISK';d.size=size
    o=bpy.data.objects.new(name,d);COL.objects.link(o);o.location=loc;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
area('single soft daylight key',(-4,-6,12),2200,(1,.89,.71),5.5,(0,0,0))
area('cool forest ambient bounce',(5,8,9),700,(.65,.82,1),11,(0,0,1))
camd=bpy.data.cameras.new('Workshop overview');cam=bpy.data.objects.new('Workshop overview',camd);COL.objects.link(cam)
cam.location=(9,-18,10.8);target=Vector((0,.5,1.25));cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler();camd.type='ORTHO';camd.ortho_scale=18.6
sc=bpy.context.scene;sc.camera=cam;sc.render.engine='CYCLES';sc.cycles.samples=80;sc.cycles.use_denoising=True
sc.render.resolution_x=1920;sc.render.resolution_y=1200;sc.render.resolution_percentage=100
sc.render.image_settings.file_format='PNG';sc.render.film_transparent=False
sc.view_settings.view_transform='AgX'
sc.render.filepath=os.path.join(WEB,'workshop-preview.png')
sc['project']='forest workshop · little digital worlds / true tinkering / sawdust & stitches'
sc['interaction_note']='Later: animate an unhighlighted book on hover as an easter egg.'
sc['website_hotspots']=json.dumps({'digital':[-1.9,1.5,-2.55],'hardware':[3.6,1.5,-2.5],'craft':[-3.55,1.5,1.12]})
# Preserve actual project selection through the optimized browser export.
for ob in sc.objects:
    n=ob.name.lower();c=ob.users_collection[0].name if ob.users_collection else ''
    if c.startswith('04'):ob['section']='little digital worlds'
    elif c.startswith('05'):ob['section']='true tinkering'
    elif c.startswith(('02','03','06','07')):ob['section']='sawdust & stitches'
    pid=None
    for prefix,project in [('digital worlds main monitor','platformer'),('pixel','platformer'),('focuscalc','focuscalc'),('know athens','know-athens'),('memory assistant','memory-assistant'),('notebook','memory-assistant'),('pigeon post','pigeon-post'),('velox','velox'),('hoodie','embroidered-sweatshirt'),('stacked embroidery towel','embroidered-kitchen-towels'),('joinery sample','woodworking-table'),('wooden mallet','wooden-mallet')]:
        if n.startswith(prefix):pid=project;break
    if pid:ob['projectId']=pid
# Embed source and reference inside the editable project.
try:
    text=bpy.data.texts.load(__file__);text.name='READ ME · rebuild scene.py'
except Exception:pass
notes=bpy.data.texts.new('READ ME · scene guide')
notes.write('FOREST WORKSHOP\n\nAll objects are individually editable and named. Collections 02–07 contain project workstations; 09 contains forest trees. No roof. Camera is the overview. Packed textures make the .blend portable. Exported .glb is public/assets/workshop/workshop.glb.\n\nLater interaction idea: an unhighlighted book animates on hover as a small easter egg.\n')
for image in bpy.data.images:
    if image.source=='FILE':
        try:image.pack()
        except Exception:pass
# Set the saved viewport to the composed camera.
for screen_ in bpy.data.screens:
    for a in screen_.areas:
        if a.type=='VIEW_3D':
            a.spaces.active.region_3d.view_perspective='CAMERA'
            a.spaces.active.shading.type='MATERIAL'
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT,'makers-forest-workshop.blend'))
# Smaller maps suit the browser's viewing distance; full maps stay packed above.
for image in bpy.data.images:
    if image.source=='FILE':
        target=512 if any(t in image.name for t in ['_normal','_roughness']) else 1024
        if 'pine_sapling' in image.name:target=1024
        w,h=image.size
        if max(w,h)>target:
            ratio=target/max(w,h);image.scale(max(1,round(w*ratio)),max(1,round(h*ratio)))
            image.pack()
# Merge the browser copy by collection/material to keep GPU draw calls low.
# The saved .blend above retains every named editable object and modifier.
bpy.ops.object.select_all(action='DESELECT')
for o in sc.objects:
    if o.type in {'MESH','CURVE','FONT'} and not o.get('preserve_instance'):o.select_set(True)
bpy.context.view_layer.objects.active=next(o for o in sc.objects if o.type=='MESH')
bpy.ops.object.convert(target='MESH')
buckets={}
for o in sc.objects:
    if o.type=='MESH' and not o.get('preserve_instance'):
        c=o.users_collection[0].name if o.users_collection else 'scene'
        ma=o.data.materials[0].name if len(o.data.materials) else 'none'
        buckets.setdefault((c,ma,o.get('projectId','')),[]).append(o)
for (c,ma,pid),objects in buckets.items():
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:o.select_set(True)
    bpy.context.view_layer.objects.active=objects[0]
    if len(objects)>1:bpy.ops.object.join()
    objects[0].name=c+' · '+ma
    if pid:objects[0]['projectId']=pid
    if c.startswith('04'):objects[0]['section']='little digital worlds'
    if c.startswith('05'):objects[0]['section']='true tinkering'
    if c.startswith(('02','03','06','07')):objects[0]['section']='sawdust & stitches'
# Real ambient-occlusion rays give creases and contact points soft depth in WebGL.
bpy.ops.object.select_all(action='DESELECT')
targets=[]
for o in sc.objects:
    if o.type=='MESH' and o.name[:2].isdigit() and int(o.name[:2])<9:
        attr=o.data.color_attributes.new(name='ContactAO',type='BYTE_COLOR',domain='CORNER')
        o.data.color_attributes.active_color=attr;o.select_set(True);targets.append(o)
if targets:
    print('BAKING soft contact occlusion',len(targets),'surfaces',flush=True)
    bpy.context.view_layer.objects.active=targets[0]
    sc.render.bake.target='VERTEX_COLORS';sc.cycles.samples=24
    bpy.ops.object.bake(type='AO')
    for ob in targets:
        for col in ob.data.color_attributes['ContactAO'].data:
            ao=.58+.42*max(col.color[0],0.0)
            col.color=(ao,ao,ao,1)
    sc.cycles.samples=80
bpy.ops.object.select_all(action='DESELECT')
for o in sc.objects:
    if o.type=='MESH':o.select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.join(WEB,'workshop.glb'),export_format='GLB',use_selection=True,export_apply=False,export_animations=False,export_cameras=False,export_lights=False,export_extras=True,export_vertex_color='ACTIVE',export_draco_mesh_compression_enable=True,export_draco_mesh_compression_level=6,export_draco_position_quantization=16,export_draco_normal_quantization=12,export_draco_texcoord_quantization=12)
# Blender's exporter omits the constant tint in this image/multiply node setup.
# Write the equivalent standard glTF PBR factor explicitly to preserve parity.
glb_path=os.path.join(WEB,'workshop.glb')
payload=open(glb_path,'rb').read();json_len=struct.unpack_from('<I',payload,12)[0]
document=json.loads(payload[20:20+json_len])
for mat in document.get('materials',[]):
    name=mat.get('name','')
    tint=None
    if 'photographed walnut' in name:tint=[.34,.21,.11,1]
    elif 'photographed light oak' in name:tint=[.82,.61,.38,1]
    elif 'natural oak' in name:
        i=int(name.rsplit(' ',1)[-1]);tint=[.68+i*.032,.45+i*.032,.25+i*.026,1]
    elif name=='forest earth':tint=[.48,.70,.64,1]
    if tint:mat.setdefault('pbrMetallicRoughness',{})['baseColorFactor']=tint
encoded=json.dumps(document,separators=(',',':'),ensure_ascii=False).encode('utf-8')
encoded+=b' '*((-len(encoded))%4)
tail=payload[20+json_len:]
open(glb_path,'wb').write(struct.pack('<III',0x46546C67,2,20+len(encoded)+len(tail))+struct.pack('<II',len(encoded),0x4E4F534A)+encoded+tail)
if '--no-render' not in sys.argv:
    bpy.ops.render.render(write_still=True)
print('WORKSHOP_READY',os.path.join(ROOT,'makers-forest-workshop.blend'))
