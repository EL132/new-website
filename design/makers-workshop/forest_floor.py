"""Continuous woodland terrain, grounded moss carpets and fine grass blades.

All geometry has explicit UVs / standard PBR materials for glTF portability.
"""
import bpy, math, random


def height(x, y):
    # Keep the workshop perimeter level; farther ground has gentle relief.
    edge=max(0,abs(x+1.65)-8.5,abs(y)-4.2)
    fade=min(1,edge/4)
    return -.19+fade*(.11*math.sin(x*.53)*math.cos(y*.42)+.055*math.sin(x*1.7+y*.81))


def _mesh(col,name,verts,faces,mats,indices=None,uv=False):
    me=bpy.data.meshes.new(name);me.from_pydata(verts,[],faces);me.update()
    for m in mats:me.materials.append(m)
    for i,p in enumerate(me.polygons):
        p.use_smooth=True
        if indices:p.material_index=indices[i]
    if uv:
        layer=me.uv_layers.new(name='woodland metres')
        for p in me.polygons:
            for li in p.loop_indices:
                co=me.vertices[me.loops[li].vertex_index].co;layer.data[li].uv=(co.x/2.4,co.y/2.4)
    ob=bpy.data.objects.new(name,me);col.objects.link(ob);return ob


def _mat(name,color,rough=1):
    m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*color,1);p.inputs['Roughness'].default_value=rough
    return m


def add_landscape(col,soil):
    rng=random.Random(187)
    # A continuous distant surface prevents a background edge at any orbit.
    far=_mesh(col,'unbroken distant woodland ground',[(-1500,-1500,-.34),(1500,-1500,-.34),(1500,1500,-.34),(-1500,1500,-.34)],[(0,1,2,3)],[soil],uv=True)
    far['preserve_instance']=True
    verts=[];faces=[];nx,ny=101,101
    for j in range(ny):
        y=-42+j*.9
        for i in range(nx):
            x=-46+i*.9;verts.append((x,y,height(x,y)))
    for j in range(ny-1):
        for i in range(nx-1):
            a=j*nx+i;faces.append((a,a+1,a+1+nx,a+nx))
    _mesh(col,'sculpted mossy woodland terrain',verts,faces,[soil],uv=True)
    greens=[_mat('woodland moss / olive',(.105,.18,.025)),_mat('woodland moss / fresh tips',(.22,.30,.045)),_mat('woodland moss / deep fern',(.055,.115,.025)),_mat('woodland grass / sunlight',(.30,.35,.075)),_mat('woodland grass / sage',(.115,.21,.065))]
    mv=[];mf=[];mi=[];gv=[];gf=[];gi=[]
    # Overlapping irregular low-relief carpets, anchored to the dirt surface.
    for patch in range(580):
        x=rng.uniform(-30,29);y=rng.uniform(-19,31)
        if -10.15<x<6.9 and -4.15<y<4.1:continue
        # Break up coverage into clear dirt trails and thick mossy banks.
        density=.5+.5*math.sin(x*.45+math.sin(y*.4))
        if rng.random()>.35+density*.62:continue
        radius=rng.uniform(.25,1.0);base=len(mv);rings=3;n=16
        mv.append((x,y,height(x,y)+.015))
        for ring in range(1,rings+1):
            t=ring/rings
            for k in range(n):
                a=k*math.tau/n;rr=radius*t*(.8+.16*math.sin(a*5+patch)+.08*math.sin(a*9))
                xx=x+rr*math.cos(a);yy=y+rr*.77*math.sin(a)
                zz=height(xx,yy)+.012+.055*(1-t*t)+rng.uniform(-.009,.009)
                mv.append((xx,yy,zz))
        for k in range(n):mf.append((base,base+1+k,base+1+(k+1)%n));mi.append(patch%3)
        for ring in range(2,rings+1):
            prev=base+1+(ring-2)*n;curr=prev+n
            for k in range(n):mf.append((prev+k,curr+k,curr+(k+1)%n,prev+(k+1)%n));mi.append(patch%3)
        for tuft in range(rng.randint(13,28)):
            a=rng.random()*math.tau;r=radius*math.sqrt(rng.random())
            tx=x+r*math.cos(a);ty=y+r*.77*math.sin(a);z=height(tx,ty)+.023
            for blade in range(rng.randint(4,7)):
                a=rng.random()*math.tau;length=rng.uniform(.07,.26);width=rng.uniform(.008,.02);bend=rng.uniform(.025,.12)
                bx=tx+rng.uniform(-.035,.035);by=ty+rng.uniform(-.035,.035);start=len(gv)
                for k in range(4):
                    t=k/3;w=width*(1-t*.92);xx=bx+math.cos(a)*bend*t*t;yy=by+math.sin(a)*bend*t*t;zz=z+length*(t-.16*t*t)
                    gv.extend([(xx-math.sin(a)*w,yy+math.cos(a)*w,zz),(xx+math.sin(a)*w,yy-math.cos(a)*w,zz)])
                for k in range(3):gf.append((start+2*k,start+2*k+1,start+2*k+3,start+2*k+2));gi.append(rng.choice([0,1,2,3,4]))
    _mesh(col,'continuous irregular moss banks',mv,mf,greens,mi)
    _mesh(col,'thousands of curved woodland grass blades',gv,gf,greens,gi)
    return height
