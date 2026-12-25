"""Resting blue merle Australian shepherd. Blender coordinates, facing -Y.

The dog and tailoring share a local coordinate system. Rebuild the contact
surfaces together so the pads of the feet follow the depressions in the bed.
"""
from math import cos, pi, sin, sqrt, exp, tau
from mathutils import Euler, Vector
import bpy
import numpy as np

import dog_bed


def _linear(rgb):
    return tuple(c / 12.92 if c <= .04045 else ((c + .055) / 1.055)**2.4 for c in rgb)


def _material(name, rgb, rough=.86):
    mat = bpy.data.materials.new('Resting Aussie / ' + name)
    mat.use_nodes = True
    mat.diffuse_color = (*_linear(rgb), 1)
    shader = mat.node_tree.nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value = mat.diffuse_color
    shader.inputs['Roughness'].default_value = rough
    return mat


CREAM = (.972, .939, .845)
INK = (.126, .147, .187)
COPPER = (.805, .507, .265)
BLUE = (.446, .529, .603)


def _coat():
    """Paint a single packed atlas in surface coordinates. The seams of the
    saddle and plume are underneath. The face seam is behind the skull.
    """
    mat = _material('blue merle and ivory', BLUE, .93)
    size = 512
    y, x = (np.indices((size, size)) + .5) / size
    rgb = np.zeros((size, size, 3))
    rgb[:] = BLUE

    def paint(mask, color):
        a = np.clip(mask, 0, 1)[..., None]
        rgb[:] = rgb * (1 - a) + a * color

    def edge(distance):
        return np.clip(.5 + 155*distance, 0, 1)

    # The saddle is a sequence of broad, irregular slate patches. A few
    # smaller breaks along their edges carry the merle pattern into the tail.
    v = (y-.57)/.41
    s = x + .016*np.sin(23*v+11*x) + .006*np.sin(65*v+12*x)
    t = v + .030*np.sin(22*x+7*v) + .009*np.sin(56*x-9*v)
    for color, spots in (
        ((.60, .657, .698), [(.30,.6,.18,.30), (.55,.34,.12,.22), (.14,.26,.13,.11)]),
        ((.247,.304,.378), [(.12,.53,.16,.18), (.42,.33,.13,.18), (.53,.68,.13,.21),
                            (.29,.78,.11,.13), (.53,.50,.05,.05)]),
        (INK, [(.20,.53,.105,.14), (.33,.26,.062,.107), (.45,.69,.097,.15),
               (.25,.84,.05,.056), (.24,.35,.024,.039), (.36,.56,.027,.04),
               (.56,.43,.047,.075), (.14,.73,.031,.048)])):
        for cx, cy, w, h in spots:
            paint(edge((1 - ((s-cx)/w)**2 - ((t-cy)/h)**2)*.045), color)
    paint(edge(x - .58 - .048*np.cos(t*tau) + .018*np.sin(v*28) +
               .008*np.sin(93*v + x*12)), CREAM)
    # A separate strip below the saddle carries the white-tipped brush.
    band = y < .55
    paint(band, BLUE)
    paint(band * edge(.48 + .18*np.sin(55*y+7*x) - x), (.25,.30,.365))
    paint(band * edge(x - .647 + .025*np.sin(y*71) + .012*np.sin(y*217)), CREAM)

    # Face markings follow the eye sockets and curved bridge continuously.
    z = (y-.02)/.425
    face = y < .47
    u = (x-.5)*tau
    a = abs(u)
    paint(face, (.30,.36,.43))
    paint(face * edge(.35 + .08*np.sin(u*4+z*6) - np.sin(u)), BLUE)
    paint(face * edge(.23 - abs(u+.38+.20*np.sin(z*6)+.05*np.sin(z*14))), (.573,.638,.695))
    paint(face * edge(.15 - abs(u-1.31+.19*np.sin(z*14))), INK)
    eye_mask = 1 - ((a-.59)/.58)**2 - ((z-.49)/.305)**2 + .08*np.sin(u*12+z*9)
    paint(face * edge(eye_mask*.10), INK)
    paint(face * edge(.33 - z + .054*np.sin(5*a+.5) + .018*np.sin(13*u)), CREAM)
    cheek = 1 - ((a-.839)/.45)**2 - ((z-.358-.03*np.sin(6*a))/.112)**2
    paint(face * edge(.08*cheek), COPPER)
    brow = 1 - ((a-.585)/.212)**2 - ((z-.708+.08*(a-.58))/.053)**2
    paint(face * edge(.09*brow), (.92,.626,.338))
    blaze = .144 + .11*np.exp(-((z-.804)/.137)**2) + .23*np.exp(-((z-.38)/.13)**2)
    paint(face * edge(blaze - abs(u+.032*np.sin(z*10)) + .013*np.sin(44*z)), CREAM)
    # Blend out the longitudinal seam around the occiput and flatten the
    # markings at the poles before the end caps close the dome.
    paint(face * np.clip((a-1.65)*1.7,0,1), (.30,.36,.43))
    paint(face * np.clip((z-.906)*12,0,1), BLUE)
    paint(face * edge(.11-z), CREAM)
    # Low-contrast grain follows the hair direction, leaving the face quiet.
    rgb += np.where(face, .004*np.sin(304*u+5*np.sin(z*9)),
                    .009*np.sin(508*v+6*np.sin(x*14+v*5)) * np.sin(68*x))[...,None]
    pixels = np.ones((size,size,4), dtype=np.float32)
    pixels[:,:,:3] = np.clip(rgb, 0, 1)
    image = bpy.data.images.new('Aussie | painted saddle, plume and blaze', size, size, alpha=False)
    image.pixels.foreach_set(pixels.ravel())
    image.pack()
    tex = mat.node_tree.nodes.new('ShaderNodeTexImage')
    tex.image = image
    tex.location = (-450, 270)
    mat.node_tree.links.new(tex.outputs['Color'], mat.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    return mat


def _smooth(profiles, steps):
    """Sample a Catmull-Rom loft including the two end profiles."""
    values = np.asarray(profiles, dtype=float)
    for i in range(len(values)-1):
        a, b = values[max(0, i-1)], values[i]
        c, d = values[i+1], values[min(i+2, len(values)-1)]
        for j in range(steps):
            t = j / steps
            yield b + .5*t*((c-a) + t*((2*a-5*b+4*c-d) + t*(3*(b-c)+d-a)))
    yield values[-1]


def _supported(x, y, z):
    # Compress the low side of each cross-section over the fabric. Round the
    # corner where it lifts away rather than cutting the coat at a plane.
    ground = dog_bed.surface(x, y)
    gap = z-ground
    if gap < .024:
        z = ground + max(0, gap+.024)**2/.096
    return x, y, z


class _Dog:
    def __init__(self, center, scale, collection):
        self.center = Vector(center)
        self.scale = scale*.75
        self.objects = []
        self.collection = collection
        self.coat = _coat()
        self.ivory = _material('warm white mane and paws', CREAM, .92)
        self.slate = _material('silver blue feathering', BLUE)
        self.ink = _material('folded charcoal ears', INK)
        self.tan = _material('copper points', COPPER)
        self.nose = _material('velvet charcoal nose', (.065,.069,.088), .51)
        self.eye = _material('deep brown eyes and lips', (.056,.030,.027), .26)
        self.blue = _material('blue iris', (.33,.705,.823), .29)
        self.amber = _material('amber iris', (.79,.472,.17), .30)
        self.glint = _material('eye highlights', (1,.995,.935), .16)
        self.sage = _material('sage woven bed', (.38,.488,.366), .98)
        self.sage_light = _material('sage inset cushion', (.542,.612,.462), .98)
        self.seam = _material('olive bed piping', (.264,.35,.251), .95)
        self.thread = _material('flax stitch thread', (.825,.752,.549), .96)
        self.head_center = Vector((.487,-.269,.633))
        self.head_rotation = Euler((-.120, .082, .302), 'XYZ').to_matrix()

    def head_point(self, p):
        return self.head_center + self.head_rotation @ Vector(p)

    def mesh(self, name, verts, faces, material, uv=None, smooth=True, subdivision=0):
        data = bpy.data.meshes.new('Aussie / '+name)
        data.from_pydata([self.center + Vector(p)*self.scale for p in verts], [], faces)
        data.materials.append(material)
        data.update()
        for poly in data.polygons:
            poly.use_smooth = smooth
        if uv:
            layer = data.uv_layers.new(name='coat surface UV')
            for loop, coord in zip(layer.data, uv):
                loop.uv = coord
        obj = bpy.data.objects.new('Aussie | '+name, data)
        self.collection.objects.link(obj)
        obj['character'] = 'resting blue-merle Australian shepherd'
        self.objects.append(obj)
        if subdivision:
            sub = obj.modifiers.new('round the folds', 'SUBSURF')
            sub.levels = sub.render_levels = subdivision
        return obj

    def rings(self, name, rings, material, tex=None, head=False, sub=0):
        """Closed rings with shared positions across the texture seam."""
        n, m = len(rings[0]), len(rings)-1
        verts = [self.head_point(p) if head else p for ring in rings for p in ring]
        faces, uv = [], []
        for j in range(m):
            for i in range(n):
                k = (i+1)%n
                faces.append((j*n+i,j*n+k,(j+1)*n+k,(j+1)*n+i))
                if tex:
                    uv.extend((tex(j,i/n),tex(j,(i+1)/n),tex(j+1,(i+1)/n),tex(j+1,i/n)))
        faces.extend((tuple(reversed(range(n))),tuple(range(m*n,(m+1)*n))))
        if tex:
            for j in (0,m):
                uv.extend([tex(j,.5)]*n)
        return self.mesh(name, verts, faces, material, uv, subdivision=sub)

    def loft(self, name, profiles, material, n=28, steps=4, band=None, feet=False):
        """Planar sections around the curl, specified by center, half-width,
        half-height and the angle the section has turned towards the viewer.
        """
        rings = []
        for x,y,z,w,h,angle in _smooth(profiles,steps):
            ring = []
            for i in range(n):
                a = tau*i/n - pi/2
                lateral = w*cos(a)
                xx, yy = x+sin(angle)*lateral, y+cos(angle)*lateral
                zz = z + h*sin(a)
                if feet:
                    # Four toe lobes. The two central digits extend furthest.
                    f = max(0, min(1, (abs(y)-.53)/.134))
                    grooves = sum(exp(-((lateral-d)/.0085)**2) for d in (-.058,0,.058))
                    yy += f*(.015*grooves + 1.65*lateral**2)
                    zz -= f * .013*grooves*max(0,sin(a))*min(1,h/.039)
                ring.append(_supported(xx,yy,zz))
            rings.append(ring)
        tex = None
        if band:
            tex = lambda j,v: (.012+.976*j/(len(rings)-1), band[0]+band[1]*v)
        self.rings(name,rings,material,tex)

    def oval(self, name, center, radii, mat, tilt=(0,0,0), n=20, m=12, head=True):
        rot = Euler(tilt,'XYZ').to_matrix()
        rings = []
        for j in range(m+1):
            t = (pi-.025)*(j/m-.5)
            rings.append([Vector(center)+rot @ Vector((radii[0]*cos(t)*cos(tau*i/n),
                         radii[1]*cos(t)*sin(tau*i/n),radii[2]*sin(t))) for i in range(n)])
        self.rings(name,rings,mat,head=head)

    def lock(self, name, points, widths, mat, head=False, depth=.56, steps=3, n=9):
        """A flattened curved lock, or a fine tapered lid or mouth line."""
        path = list(_smooth([(*p,w) for p,w in zip(points,widths)],steps))
        rings = []
        for i, p in enumerate(path):
            tangent = Vector(path[min(i+1,len(path)-1)][:3])-Vector(path[max(i-1,0)][:3])
            tangent.normalize()
            if i == 0:
                side = tangent.cross(Vector((0,-1,0)))
                if side.length < .01:
                    side = Vector((1,0,0))
            side = (side - tangent*side.dot(tangent)).normalized()
            up = tangent.cross(side)
            rings.append([Vector(p[:3])+float(p[3])*(side*cos(tau*j/n)+up*depth*sin(tau*j/n))
                          for j in range(n)])
        self.rings(name,rings,mat,head=head)

    def body(self):
        # High, round haunch, shallow waist, then ribcage rising into a
        # forward-turning white collar. The change of direction opens the curl.
        self.loft('haunch, saddle and rising ruff', [
            (-.912,.193,.359,.012,.014,-.18),(-.863,.203,.360,.154,.133,-.17),
            (-.749,.224,.368,.261,.213,-.14),(-.570,.235,.375,.327,.249,-.03),
            (-.375,.215,.365,.323,.224,.13),(-.172,.173,.365,.314,.222,.23),
            (.011,.142,.379,.319,.244,.28),(.169,.096,.406,.326,.278,.37),
            (.282,.041,.433,.313,.312,.58),(.354,-.049,.468,.283,.308,.84),
            (.401,-.139,.513,.235,.246,1.05),(.427,-.212,.527,.158,.160,1.17),
            (.438,-.239,.532,.025,.028,1.20)
        ], self.coat, n=48, steps=4, band=(.57,.41))

        self.loft('folded thigh and hock', [
            (-.621,.225,.373,.083,.091,1.84),(-.59,.113,.359,.191,.204,1.58),
            (-.582,-.065,.316,.205,.169,1.30),(-.530,-.188,.263,.156,.131,.94),
            (-.428,-.263,.231,.100,.085,.34),(-.341,-.274,.222,.084,.066,.14),
            (-.266,-.254,.221,.052,.044,-.14)
        ], self.slate)
        self.loft('rear sock', [
            (-.398,-.267,.235,.067,.055,.19),(-.336,-.266,.224,.087,.077,.01),
            (-.284,-.258,.217,.078,.060,-.14),(-.227,-.245,.209,.048,.042,-.15)
        ], self.tan, n=20, steps=3)
        self.loft('tucked back foot', [
            (-.308,-.249,.207,.055,.051,-.04),(-.24,-.247,.214,.085,.070,-.05),
            (-.158,-.245,.219,.101,.072,-.02),(-.086,-.239,.209,.078,.055,-.11),
            (-.048,-.237,.208,.015,.015,-.14)
        ], self.ivory, n=24, steps=3)
        self.loft('brush curling round the haunch', [
            (-.658,.304,.389,.080,.085,3.40),(-.816,.318,.373,.112,.107,3.02),
            (-.938,.232,.327,.125,.122,2.35),(-.983,.045,.295,.131,.135,1.61),
            (-.948,-.166,.281,.145,.123,1.12),(-.816,-.348,.266,.144,.102,.70),
            (-.619,-.449,.247,.130,.096,.22),(-.437,-.476,.231,.108,.078,.07),
            (-.313,-.495,.213,.063,.053,.29),(-.236,-.531,.206,.032,.027,.46),(-.203,-.534,.214,.006,.006,.28)
        ],self.coat,n=32,steps=4,band=(.479,.063))

        # Shoulder, elbow, carpus and digits are one continuous loft on each
        # side. The nearer foot is set back and turned out a little.
        for sign, x, depth in ((-1,.21,1),(1,.654,.93)):
            name = 'near' if sign == 1 else 'far'
            sections = [
                (.148,.369,.040,.082),(.062,.373,.116,.165),(-.043,.359,.141,.203),
                (-.146,.311,.121,.161),(-.240,.272,.103,.114),(-.361,.242,.090,.085),
                (-.470,.232,.081,.079),(-.534,.228,.097,.080),(-.601,.231,.122,.093),
                (-.677,.229,.125,.081),(-.726,.222,.113,.064),(-.748,.22,.086,.042),
                (-.758,.22,.011,.008)]
            profiles = []
            for i, (y,z,w,h) in enumerate(sections):
                delta = (-.085,-.053,-.029,-.010,0,-.002,-.005,-.001,.003,.011,.016,.021,.022)[i]
                profiles.append((x+sign*delta, y*depth, z, w,h,pi/2-sign*.066))
            self.loft(name+' foreleg and four-toed paw',profiles,self.ivory,n=48,steps=4,feet=True)
            # A copper elbow patch rolls under the white bib on each side.
            self.lock(name+' copper elbow', [
                (x+sign*.05,.018,.433),(x+sign*.108,-.060,.364),
                (x+sign*.094,-.174,.31),(x+sign*.084,-.26,.253)],
                [.038,.071,.050,.006],self.tan,depth=.75)

        # Long overlapping cheek and chest feathers, in small groups. Their
        # tapered tips break the outside contour only where the coat is long.
        for side in (-1,1):
            for i in range(5):
                y = .098 - i*.062
                x = (.320 if side > 0 else .385) + side*(.205+.008*i)
                self.lock('ruff feather %d %d'%(side,i), [
                    (x,y,.631-i*.018), (x+side*.074,y+.007,.564-i*.023),
                    (x+side*.124,y+.036,.492-i*.028),
                    (x+side*.135-.037,y+.128,.406-i*.032)],
                    [.020,.055,.047,.002],self.ivory,depth=1.32)
        # Plume and flank locks follow the bend of the tail and haunch.
        for i in range(3):
            x = -.688 + i*.111
            y = -.423 - i*.038
            self.lock('swept plume %d'%i, [
                (x,y,.239), (x+.092,y-.009,.281),
                (x+.175,y-.047,.257), (x+.255,y-.078,.211)],
                [.019,.042,.031,.003],self.ivory if i > 0 else self.slate,depth=1.15)
        for i in range(3):
            y = -.067 - .072*i
            self.lock('hind breeches %d'%i, [
                (-.602,y+.116,.395),(-.715,y+.084,.391-i*.036),
                (-.755,y+.019,.365-i*.028),(-.726,y-.080,.288-i*.019)],
                [.018,.052,.036,.003], self.slate,depth=1.03)

    def ears(self):
        # Wide folded triangles with a rounded crest, one slightly perkier.
        for side in (-1,1):
            rings = []
            for x,y,z,w,r in _smooth([
                (.312,-.173,-.011,.010,.011),(.325,-.175,.011,.039,.023),
                (.328,-.163,.068,.066,.043),(.314,-.137,.139,.100,.068),
                (.259,-.090,.210,.125,.093),(.221,-.045,.254,.102,.083),
                (.203,-.025,.284,.058,.049),(.192,-.019,.292,.013,.012)
            ],4):
                ring = []
                for i in range(32):
                    a = tau*i/32*side
                    xx = x + w*cos(a)
                    yy = y + r*sin(a) - .19*w*cos(a)
                    zz = z + .016*side*(z+.02)/.31 - .14*w*cos(a)
                    ring.append((side*xx,yy,zz))
                rings.append(ring)
            self.rings('folded ear %d'%side,rings,self.ink,head=True)
            self.lock('ear fringe %d'%side, [
                (side*.345,-.125,.135),(side*.384,-.142,.102),
                (side*.389,-.151,.052),(side*.37,-.151,.005)],
                [.018,.022,.014,.002],self.ink,head=True,depth=.94)

    def head(self):
        # Cross sections of the jaw, wide cheeks, brow, dome and crown.
        sections = list(_smooth([
            (-.273,.024,-.057,.035),(-.243,.137,-.055,.133),
            (-.182,.222,-.040,.185),(-.107,.283,-.016,.224),
            (-.029,.293,.004,.245),(.051,.282,.009,.257),
            (.140,.254,.018,.236),(.207,.212,.023,.200),
            (.25,.150,.028,.147),(.274,.081,.038,.079),(.283,.008,.042,.011)
        ],4))
        rings = []
        for z,w,y,r in sections:
            ring = []
            for i in range(64):
                a = tau*i/64-pi
                socket = exp(-((abs(a)-.521)/.239)**2 - ((z-.037)/.076)**2)
                ring.append((w*sin(a), y-r*cos(a)+.012*socket,z))
            rings.append(ring)
        self.rings('sculpted face and blaze',rings,self.coat,
                   lambda j,u: (u,.02+.425*(sections[j][0]+.273)/.556),head=True)
        self.ears()
        for s in (-1,1):
            for i in range(3):
                self.lock('whiskered cheek %d %d'%(s,i),[
                    (s*(.208-i*.011),-.031,-.046-i*.041),
                    (s*(.261-i*.013),-.042,-.094-i*.041),
                    (s*(.303-i*.017),-.028,-.136-i*.043),
                    (s*(.336-i*.022),.009,-.153-i*.052)],
                    [.020,.051,.029,.002],self.ivory if i else self.slate,head=True,depth=1.55)

        # A single tapered bridge descends from the stop into the whisker
        # pads. The jaw and dark lip sit behind them, visible in profile.
        rings = []
        for y,z,w,r in _smooth([
            (-.162,-.076,.119,.121),(-.214,-.075,.144,.114),
            (-.26,-.077,.126,.098),(-.326,-.084,.114,.084),
            (-.382,-.087,.100,.076),(-.409,-.085,.072,.051),
            (-.422,-.086,.031,.032)
        ],4):
            rings.append([(w*cos(tau*i/32),y,z+r*sin(tau*i/32)) for i in range(32)])
        self.rings('tapered ivory muzzle',rings,self.ivory,head=True)
        self.oval('chin',(0,-.304,-.181),(.123,.101,.051),self.ivory,n=28)
        self.oval('smiling lip',(0,-.32,-.153),(.139,.095,.042),self.eye,n=28)
        for s in (-1,1):
            self.oval('whisker pad %d'%s,(s*.057,-.33,-.113),(.098,.1,.071),
                      self.ivory,tilt=(0,-s*.085,s*.11),n=28,m=14)
            self.lock('smile %d'%s,[(0,-.418,-.157),(s*.061,-.403,-.175),
                       (s*.124,-.353,-.164),(s*.149,-.29,-.126)],
                      [.005,.009,.007,.002],self.eye,head=True,depth=1)
        nose = []
        for z,w,y,r in _smooth([(-.123,.012,-.428,.018),(-.104,.057,-.431,.038),
                                 (-.065,.092,-.421,.057),(-.029,.088,-.412,.048),
                                 (-.013,.055,-.409,.026),(-.011,.011,-.406,.011)],3):
            nose.append([(w*cos(tau*i/28),y+r*sin(tau*i/28),z) for i in range(28)])
        self.rings('soft triangular nose',nose,self.nose,head=True)
        for s in (-1,1):
            self.oval('nostril %d'%s,(s*.051,-.465,-.062),(.020,.009,.012),
                      self.eye,tilt=(0,s*.3,s*.5),n=14,m=8)
        self.lock('philtrum',[(0,-.445,-.09),(0,-.423,-.125),(0,-.416,-.167)],
                  [.007,.005,.004],self.eye,head=True,depth=1)

        for s in (-1,1):
            # The lenses nest in the orbital depressions. Keep the warm and
            # cool irises legible behind large pupils with one catchlight.
            eye = Vector((s*.132,-.193,.033))
            turn = Euler((-.11,0,s*.409),'XYZ')
            def lens(name, p, scale, mat, n=24, m=12):
                self.oval(name+' %d'%s,eye+turn.to_matrix() @ Vector(p),scale,mat,turn,n,m)
            lens('dark almond socket',(0,0,0),(.074,.041,.056),self.eye)
            lens('iris',(-s*.003,-.031,.001),(.046,.013,.042),self.amber if s<0 else self.blue)
            lens('pupil',(-s*.006,-.039,.005),(.034,.009,.035),self.eye)
            lens('reflected sky',(-.016,-.046,.021),(.012,.004,.012),self.glint,16,8)
            self.lock('upper eyelid %d'%s,[eye+turn.to_matrix() @ Vector((s*x,y,z))
                      for x,y,z in [(-.069,-.011,.005),(-.033,-.03,.044),(.019,-.029,.048),(.083,-.004,.012)]],
                      [.004,.014,.014,.002],self.ink,head=True,depth=1)


def add_resting_aussie(center=(4.5,-1.3,.29), scale=1.18, collection=None):
    """Place the shepherd at floor level in the hardware area of the workshop."""
    if collection is None:
        collection = bpy.data.collections.new('06b · resting Australian shepherd and soft bed')
        bpy.context.scene.collection.children.link(collection)
    dog = _Dog(center, scale, collection)
    dog_bed.add_bed(dog)
    dog.body()
    dog.head()
    return dog.objects
