"""Tailored sage dog bed. All positions are in the dog's local coordinates."""
from bisect import bisect_left
from math import atan2, cos, exp, sin, sqrt, tau


# The center panel and raised sides share the same skin. Extra rings tuck it
# into the inner seam and roll it over the cord, without a subdivision modifier.
_COUNT = 128
_A, _B = 1.242, .877
_SEAM = .686
_RADII = (0, .055, .11, .165, .22, .275, .33, .385, .44, .49, .54, .585,
          .62, .645, .661, .675, _SEAM, .699, .715, .735, .76, .79, .82,
          .85, .88, .91, .935, .955, .972, .984, .993, .998, 1)


def _outline(a):
    # A rounded, slightly asymmetric rectangle with generous corner radii.
    c, s = cos(a), sin(a)
    k = (1 + .006*sin(3*a+.42) + .005*cos(5*a-.6) + .003*sin(8*a)) / (
        abs(c)**3.2 + abs(s)**3.2)**(1/3.2)
    return _A*c*k, _B*s*k


def _pressure(x, y):
    # Broad hollows under hips, chest and tail. The two front hollows carry
    # through the bolster, so the wrists and paws have continuous support.
    free = 1
    for cx, cy, w, h in ((-.57, .18, .51, .34), (.29, 0, .47, .36),
                         (-.90, -.10, .25, .36), (-.59, -.405, .35, .215),
                         (.22, -.575, .208, .36), (.67, -.59, .206, .365)):
        free *= 1 - exp(-(((x-cx)/w)**4 + ((y-cy)/h)**4))
    return 1 - free


def _top(a, r, x, y):
    load = _pressure(x, y)
    pad = .203 + .005*sin(4*x+2*y) + .003*cos(6*y-x) - .038*load
    loft = .108 + .063*sin(a) + .014*cos(3*a+.3) + .009*sin(6*a-.8)
    bolster = loft * exp(-((r-.857)/.158)**2)
    tuck = .039 * exp(-((r-_SEAM)/.037)**2)
    # A few diagonal pulls in the fabric radiate from the stitched join.
    pulls = 0
    for angle, skew in ((.18, .38), (1.3, -.5), (2.14, .55), (2.84, -.4),
                        (3.85, .46), (4.28, -.37), (5.1, .32), (5.76, -.46)):
        d = 2*sin(.5*(a-angle-skew*(r-_SEAM)))
        pulls += .019 * exp(-(d/.074)**2 - ((r-.79)/.18)**2)
    roll = .063 * (1 - sqrt(max(0, 1 - (max(0, r-.935)/.065)**2)))
    return pad + (bolster - tuck - pulls) * (1-.965*load) - roll


_ANGLES = tuple(i*tau/_COUNT for i in range(_COUNT))
_EDGE = tuple(_outline(a) for a in _ANGLES)
_TOP = tuple(tuple((r*x, r*y, _top(a, r, r*x, r*y))
                   for a, (x, y) in zip(_ANGLES, _EDGE)) for r in _RADII)


def surface(x, y):
    """Exact upper triangle height at (x, y), or floor level outside the bed."""
    i = int((atan2(y/_B, x/_A) % tau) * _COUNT/tau) % _COUNT
    j = (i+1) % _COUNT
    ax, ay = _EDGE[i]
    bx, by = _EDGE[j]
    # Resolve the point along the two spokes bounding this angular sector.
    det = ax*by - ay*bx
    u, v = (x*by-y*bx)/det, (y*ax-x*ay)/det
    r = u + v
    if r > 1 + 1e-9:
        return 0
    k = max(1, bisect_left(_RADII, min(1, r)))
    r0, r1 = _RADII[k-1:k+1]
    inner, outer = _TOP[k-1], _TOP[k]
    t = (r-r0)/(r1-r0)
    if not r0 or v <= t*r1:
        return (1-t)*inner[i][2] + (t-v/r1)*outer[i][2] + v/r1*outer[j][2]
    return u/r0*inner[i][2] + (1-t-u/r0)*inner[j][2] + t*outer[j][2]


def _trim(dog, edge, stitches=False):
    # Form a small six-sided cord directly on the side seam. The dashes run
    # along alternate panel edges so they follow the fabric even in the dips.
    verts, faces = [], []
    radius = .004 if stitches else .008
    for i, (x, y, z) in enumerate(edge):
        prev, nxt = edge[i-1], edge[(i+1) % _COUNT]
        dx, dy = nxt[0]-prev[0], nxt[1]-prev[1]
        length = sqrt(dx*dx + dy*dy)
        for j in range(6):
            a = j*tau/6
            verts.append((x+radius*cos(a)*dy/length, y-radius*cos(a)*dx/length,
                          z+radius*sin(a)))
        if stitches and i % 2:
            continue
        start, end = 6*i, 6*((i+1) % _COUNT)
        for j in range(6):
            k = (j+1) % 6
            faces.append((start+j, end+j, end+k, start+k))
        if stitches:
            faces.append(tuple(start+j for j in range(6)))
            faces.append(tuple(end+j for j in reversed(range(6))))
    if stitches:
        dog.mesh('flax saddle stitches', verts, faces, dog.thread)
    else:
        dog.mesh('rolled olive piping', verts, faces, dog.seam)


def add_bed(dog):
    """Build a single stuffed shell, cord and short stitches around its edge."""
    verts, faces = [_TOP[0][0]], []
    inner = [0]*_COUNT
    for r, ring in zip(_RADII[1:], _TOP[1:]):
        outer = list(range(len(verts), len(verts)+_COUNT))
        verts.extend(ring)
        for i in range(_COUNT):
            j = (i+1) % _COUNT
            faces.append((inner[i], outer[i], outer[j]))
            if inner[i]:
                faces.append((inner[i], outer[j], inner[j]))
        if r == _SEAM:
            inset_end = len(faces)
        inner = outer

    # Turn the side under into a broad, flat contact patch on the timber.
    for radius, height in ((.996, .76), (.985, .5), (.964, .265),
                           (.93, .1), (.885, .025), (.83, 0)):
        ring = [(x*radius, y*radius, z*height) for x, y, z in _TOP[-1]]
        if radius == .996:
            stitch_line = ring
        outer = list(range(len(verts), len(verts)+_COUNT))
        verts.extend(ring)
        for i in range(_COUNT):
            j = (i+1) % _COUNT
            faces.append((inner[i], outer[i], outer[j], inner[j]))
        inner = outer
    faces.append(tuple(reversed(inner)))
    shell = dog.mesh('pressed sage bolster and cushion', verts, faces, dog.sage)
    shell.data.materials.append(dog.sage_light)
    for face in shell.data.polygons[:inset_end]:
        face.material_index = 1
    _trim(dog, _TOP[-1])
    _trim(dog, stitch_line, stitches=True)
