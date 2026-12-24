"""Rendus Glacimo (Blender 3.4 / bpy). Usage : python glaces.py SORTIE TEXTURES nom [nom...]
Camera orthographique commune (elevation 35 deg, 160 px/unite) : les images s'empilent sans raccord."""
import bpy, sys, math, random, os
from mathutils import noise, Vector, Matrix
import numpy as np
OUT, TEX = sys.argv[1], sys.argv[2]
ELEV = math.radians(35); PPU = 160

def hexc(h):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16)/255 for i in (0, 2, 4)]
    return tuple(x/12.92 if x <= .04045 else ((x+.055)/1.055)**2.4 for x in c)+(1,)

# id: base, veines, seuil des veines (0 = aucune), eclats [(couleur, taille, nombre, forme)]
F = {
 'vanille': ('#f6e3ad', '#e9cf8c', .0, [('#3a2817', .012, 260, 'grain')]),
 'chocolat': ('#7d4526', '#5f3019', .0, []),
 'chocolat-noir': ('#4a281b', '#2f1710', .0, [('#24110b', .06, 26, 'eclat')]),
 'americana': ('#f8efdc', '#f0e2c4', .0, [('#38200f', .075, 85, 'eclat')]),
 'nutella': ('#a86f43', '#4f2a16', .50, []),
 'brownies': ('#85513a', '#5d3222', .0, [('#371c13', .14, 34, 'bloc')]),
 'cheesecake-caramel': ('#f8e6be', '#c47a24', .46, [('#c98f4c', .08, 50, 'bloc')]),
 'tarte-aux-pommes': ('#f5e0a8', '#dba14c', .40, [('#eebc62', .13, 24, 'bloc'), ('#b9793a', .06, 40, 'bloc')]),
 'tiramisu': ('#f1dcb6', '#8c5a34', .42, [('#4a2a18', .022, 330, 'grain')]),
 'cafe-praline': ('#c79a68', '#7d4d28', .45, [('#8d5a2c', .07, 40, 'bloc')]),
 'kinder-maxi': ('#f9ecd2', '#6d3b20', .48, [('#7a4526', .11, 16, 'bloc')]),
 'kinder-cereales': ('#f3ddb0', '#7a4727', .44, [('#d9a558', .08, 60, 'bloc')]),
 'chocolat-mars': ('#8f5b3b', '#c27a2c', .47, [('#4b2617', .11, 20, 'bloc')]),
 'popcorn-caramel': ('#f4d793', '#b8681c', .46, [('#ffedc0', .125, 10, 'popcorn'), ('#c77a26', .05, 26, 'bloc')]),
 'bubble-gum': ('#f7a6c6', '#ec7fae', .38, [('#e8508f', .08, 9, 'boule')]),
 'citron': ('#f9efa0', '#f3e27c', .0, [('#e4c63c', .03, 40, 'eclat')]),
 'bissap': ('#8a0f22', '#5e0716', .36, [('#c23a55', .025, 90, 'grain')]),
 'mastixa': ('#fcf5ea', '#c81f2d', .47, []),
 'ricotta-fraise': ('#fbeee2', '#da4353', .52, [('#cf3344', .10, 20, 'bloc')]),
 'amarena': ('#fbeee6', '#6e0a1c', .50, [('#43060f', .17, 7, 'boule')]),
}

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def mat(name, col, rough=.5, sss=0, col2=None, seuil=0, bump=.0, bscale=30, metal=0, img=None, clear=0, trans=0, spec=.4):
    m = bpy.data.materials.new(name); m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF']
    c = hexc(col); b.inputs['Base Color'].default_value = c
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    b.inputs['Specular'].default_value = spec
    b.inputs['Clearcoat'].default_value = clear; b.inputs['Transmission'].default_value = trans
    if sss:
        b.inputs['Subsurface'].default_value = sss
        b.inputs['Subsurface Radius'].default_value = (.35, .22, .15)
        b.inputs['Subsurface Color'].default_value = c
    tc = n.new('ShaderNodeTexCoord')
    if col2:
        # variation douce + veines nettes et brillantes
        ns = n.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value = 3.2; ns.inputs['Detail'].default_value = 5
        l.new(tc.outputs['Object'], ns.inputs['Vector'])
        r0 = n.new('ShaderNodeValToRGB'); r0.color_ramp.elements[0].position = .35; r0.color_ramp.elements[1].position = .8
        r0.color_ramp.elements[0].color = c; k = hexc(col2)
        r0.color_ramp.elements[1].color = tuple(c[i]*.72+k[i]*.28 for i in range(3))+(1,)
        l.new(ns.outputs['Fac'], r0.inputs['Fac']); out = r0.outputs['Color']
        if seuil:
            mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (.42, 1.0, 2.7); mp.inputs['Rotation'].default_value = (.35, .25, .4+len(name)*.7); mp.inputs['Location'].default_value = (sum(map(ord, name)) % 23*1.7, len(name)*.9, 0)
            l.new(tc.outputs['Object'], mp.inputs['Vector'])
            nv = n.new('ShaderNodeTexNoise'); nv.inputs['Scale'].default_value = 1.7; nv.inputs['Detail'].default_value = 2.2; nv.inputs['Roughness'].default_value = .42; nv.inputs['Distortion'].default_value = .7
            l.new(mp.outputs['Vector'], nv.inputs['Vector'])
            rv = n.new('ShaderNodeValToRGB'); e = rv.color_ramp.elements; w = .625-(seuil-.36)*.45   # coulees d'un seul cote du bruit
            e[0].position = w-.03; e[0].color = (0, 0, 0, 1); e[1].position = w+.012; e[1].color = (1, 1, 1, 1)
            l.new(nv.outputs['Fac'], rv.inputs['Fac'])
            mx = n.new('ShaderNodeMixRGB'); mx.inputs['Color2'].default_value = k
            l.new(rv.outputs['Color'], mx.inputs['Fac']); l.new(out, mx.inputs['Color1']); out = mx.outputs['Color']
            mr = n.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = rough; mr.inputs['To Max'].default_value = .2
            l.new(rv.outputs['Color'], mr.inputs['Value']); l.new(mr.outputs['Result'], b.inputs['Roughness'])
        l.new(out, b.inputs['Base Color'])
        if sss: l.new(out, b.inputs['Subsurface Color'])
    if img:
        t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(img); l.new(tc.outputs['UV'], t.inputs['Vector'])
        l.new(t.outputs['Color'], b.inputs['Base Color'])
    if bump:
        nb = n.new('ShaderNodeTexNoise'); nb.inputs['Scale'].default_value = bscale; nb.inputs['Detail'].default_value = 6
        l.new(tc.outputs['Object'], nb.inputs['Vector'])
        bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .03
        l.new(nb.outputs['Fac'], bp.inputs['Height']); l.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m

def add(name, verts, faces, m, uv=None, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    if uv:
        u = me.uv_layers.new()
        for p in me.polygons:
            for li, vi in zip(p.loop_indices, p.vertices): u.data[li].uv = uv[vi]
    if smooth: me.polygons.foreach_set('use_smooth', [True]*len(me.polygons))
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    if m: me.materials.append(m)
    return o

def grid_faces(nu, nv, wrap=True):
    f = []
    for j in range(nv-1):
        for i in range(nu if wrap else nu-1):
            a = j*nu+i; b = j*nu+(i+1) % nu
            f.append((a, b, b+nu, a+nu))
    return f

def lathe(name, prof, m, seg=96, a0=0, a1=2*math.pi, vh=None):
    full = abs(a1-a0-2*math.pi) < 1e-4; nu = seg if full else seg+1
    H = vh or (prof[0][1], prof[-1][1]); v = []; uv = []
    for r, z in prof:
        for i in range(nu):
            a = a0+(a1-a0)*i/seg
            v.append((r*math.sin(a), -r*math.cos(a), z))
            uv.append((((a+math.pi) % (2*math.pi))/(2*math.pi), (z-H[0])/((H[1]-H[0]) or 1)))
    if full and vh:   # raccord UV propre a l'arriere
        return lathe(name, prof, m, seg, -math.pi, math.pi-1e-3, vh)
    return add(name, v, grid_faces(nu, len(prof), full), m, uv)

def nz(p, s, sx=(1, 1, 1), o=0): return noise.noise(Vector((p.x*s*sx[0]+o, p.y*s*sx[1]+o*.7, p.z*s*sx[2]-o)))

def lisse(x): x = min(1, max(0, x)); return x*x*(3-2*x)
def scoop_r(d, seed):
    """rayon d'une boule raclee a la cuillere : zones lisses striees, zones dechirees, collerette"""
    q = Matrix.Rotation(.5+seed*1.3, 3, 'Z') @ Matrix.Rotation(.35, 3, 'X') @ d
    r = 1+.035*nz(d, 1.3, o=seed*7)+.026*nz(q, 2.6, (.3, 1, 3), seed*3)+.014*nz(q, 7, (.22, 1, 3), seed*5)
    m = lisse((nz(q, 1.7, (.6, 1, 1.6), seed*2)+.10)*3)
    r += m*(.034*nz(d, 8, o=seed)+.026*nz(d, 17, o=seed)+.015*nz(d, 36, o=seed))+.004*nz(d, 45, o=seed)
    c = abs(nz(q, 1.6, (.4, 1, 2.2), seed*11)); r -= .022*max(0, 1-c/.09)**2*m
    if d.z < -.02:                                   # collerette dechiree au ras de la cuillere
        t = lisse((-.02-d.z)/.26); a = Vector((d.x, d.y, 0)).normalized()
        k = .55+1.1*nz(a, 2.3, o=seed*13)+.6*nz(a, 6, o=seed*4)
        r += t*(.05+.13*max(0, k)+.05*nz(d, 11, o=seed)+.03*nz(d, 24, o=seed))
    return r

def sphere(nu=520, nv=330, cap=-1.0):
    out = []
    for j in range(nv):
        t = math.acos(cap)*(j/(nv-1))
        for i in range(nu):
            a = 2*math.pi*i/nu; s = math.sin(max(t, 1e-3)); out.append(Vector((s*math.sin(a), -s*math.cos(a), math.cos(t))))
    return out, nu, nv

def scoop(fid, seed=1, at=(0, 0, 0), holdout=False, scale=1.0):
    base, col2, seuil, ch = F[fid]
    ds, nu, nv = sphere(); v = []
    for d in ds:
        p = d*scoop_r(d, seed)
        if p.z < -.46: p.z = -.46-(-.46-p.z)*.10
        v.append(p)
    m = mat(fid, base, .55, .16, col2, seuil, .35, 48, spec=.3) if not holdout else hold()
    o = add('boule', v, [f[::-1] for f in grid_faces(nu, nv)], m); o.location = at; o.scale = (scale,)*3
    if not holdout:
        rnd = random.Random(seed*97+len(fid)*31+ord(fid[0]))
        for col, size, n, kind in ch:
            chunks(o, col, size, n, kind, rnd, seed)
    return o

def blob(size, kind, rnd):
    """petit solide irregulier"""
    if kind == 'grain': k = (1, 1, 1); sub = 1
    elif kind == 'eclat': k = (rnd.uniform(.9, 2.0), rnd.uniform(.5, 1), .28); sub = 1
    elif kind == 'bloc': k = (rnd.uniform(.7, 1.3), rnd.uniform(.7, 1.2), rnd.uniform(.6, 1)); sub = 2
    elif kind == 'popcorn': k = (1.2, 1.1, 1); sub = 4
    else: k = (1, 1, .95); sub = 3
    import bmesh
    bm = bmesh.new()
    if kind == 'bloc':
        bmesh.ops.create_cube(bm, size=1.5); bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=3, use_grid_fill=True)
    else: bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
    o = rnd.random()*50; vs = []
    for x in bm.verts:
        p = x.co.copy()
        if kind == 'bloc': p = p.lerp(p.normalized()*1.0, .35)
        if kind != 'grain': p *= 1+(.35 if kind != 'boule' else .06)*noise.noise(p*1.3+Vector((o, o, o)))
        if kind == 'popcorn': p *= .8+.95*abs(noise.noise(p*1.5+Vector((o, 0, 3))))**.7+.12*noise.noise(p*5)
        vs.append(Vector((p.x*k[0], p.y*k[1], p.z*k[2]))*size)
    bm.verts.index_update(); fs = [tuple(w.index for w in f.verts) for f in bm.faces]; bm.free()
    return vs, fs

def scatter(points, col, size, kind, rnd, rough=.35, parent=None, sink=.35, shape=None, cols=None):
    groups = {}
    for p, nrm in points:
        c = rnd.choice(cols) if cols else col
        V, Fc = groups.setdefault(c, ([], []))
        vs, fs = (shape or (lambda: blob(size*rnd.uniform(.65, 1.25), kind, rnd)))()
        q = nrm.to_track_quat('Z', 'Y').to_matrix() @ Matrix.Rotation(rnd.random()*6.28, 3, 'Z') @ Matrix.Rotation(rnd.uniform(-.35, .35), 3, 'X')
        off = len(V); V += [q @ x+p+nrm*size*(.5-sink) for x in vs]; Fc += [tuple(i+off for i in f) for f in fs]
    for c, (V, Fc) in groups.items():
        o = add('eclats', V, Fc, mat('e'+c, c, rough, .08, bump=.25 if kind == 'bloc' else 0), smooth=kind != 'eclat')
        if parent: o.parent = parent

def surf_points(n, rnd, seed, zmin=-.35, zmax=1, mind=0):
    pts = []; tries = 0
    while len(pts) < n and tries < n*30:
        tries += 1; z = rnd.uniform(zmin, zmax); a = rnd.random()*6.283; s = math.sqrt(1-z*z)
        d = Vector((s*math.cos(a), s*math.sin(a), z)); p = d*scoop_r(d, seed)
        if mind and any((p-q).length < mind for q, _ in pts): continue
        pts.append((p, d))
    return pts

def chunks(o, col, size, n, kind, rnd, seed):
    scatter(surf_points(n, rnd, seed, mind=size*1.2 if size > .05 else 0), col, size, kind, rnd, {'grain': .6, 'boule': .14, 'eclat': .4}.get(kind, .5), o, sink={'eclat': .75, 'grain': .6, 'popcorn': .8}.get(kind, 1.0))

def hold():
    m = bpy.data.materials.new('hold'); m.use_nodes = True; n = m.node_tree.nodes; n.clear()
    h = n.new('ShaderNodeHoldout'); o = n.new('ShaderNodeOutputMaterial'); m.node_tree.links.new(h.outputs[0], o.inputs[0]); return m

def light(loc, size, power, col=(1, 1, 1), target=(0, 0, 0)):
    d = bpy.data.lights.new('l', 'AREA'); d.size = size; d.energy = power; d.color = col
    o = bpy.data.objects.new('l', d); bpy.context.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(target)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler()

KQ = float(os.environ.get('Q', '1'))
def studio(w, h, center=(0, 0, 0), ortho=True, elev=ELEV, dist=30, lens=85, spp=64, ppu=PPU, sol=None):
    """w,h en unites (ortho) ; sol = altitude du recepteur d'ombre"""
    ppu *= KQ; spp = max(16, int(spp*min(1, KQ)*.75)); sc = bpy.context.scene; wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True
    wd.node_tree.nodes['Background'].inputs[0].default_value = (.93, .97, 1, 1); wd.node_tree.nodes['Background'].inputs[1].default_value = .42
    light((-6, -5, 9), 4, 1180, (1, .965, .92)); light((7, -6, 4), 6, 230, (.93, .97, 1)); light((3, 8, 6), 4, 520)
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(o); sc.camera = o
    dv = Vector((0, -math.cos(elev), math.sin(elev))); o.location = Vector(center)+dv*dist
    o.rotation_euler = (-dv).to_track_quat('-Z', 'Y').to_euler()
    if ortho: c.type = 'ORTHO'; c.ortho_scale = max(w, h)
    else: c.lens = lens
    if sol is not None:
        g = add('sol', [(-40, -40, sol), (40, -40, sol), (40, 40, sol), (-40, 40, sol)], [(0, 1, 2, 3)], None, smooth=False); g.is_shadow_catcher = True
    r = sc.render; r.engine = 'CYCLES'; r.film_transparent = True; r.resolution_x = round(w*ppu); r.resolution_y = round(h*ppu)
    r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; sc.view_settings.view_transform = 'Standard'
    cy = sc.cycles; cy.device = 'CPU'; cy.samples = spp; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'
    cy.max_bounces = 6; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .03; r.threads_mode = 'FIXED'; r.threads = int(os.environ.get('THREADS', '4'))

def shoot(name):
    bpy.context.scene.render.filepath = f'{OUT}/{name}.png'; bpy.ops.render.render(write_still=True); print('OK', name, flush=True)

# ---------- objets ----------
def cup_prof(): return [(1.16, 0), (1.2, .02), (1.62, 2.0)]
def cup(front=False, label='pot.png', seg=128):
    a = (-math.pi/2, math.pi/2) if front else (-math.pi, math.pi-1e-3)
    m = mat('pot', '#ffffff', .35, img=f'{TEX}/{label}', clear=.25)
    lathe('ext', cup_prof(), m, seg, a[0], a[1], (0, 2.0)); w = mat('int', '#e6dfd6', .6)
    rim = [(1.62+.055*math.cos(t), 2.0+.055*math.sin(t)) for t in np.linspace(-math.pi, math.pi, 13)]
    lathe('bord', rim, w, seg, a[0], a[1])
    if not front: lathe('int', [(1.58, 2.0), (1.3, .6), (0.001, .6)], w, seg)

def cone(top=1.02, h=3.3):
    nu, nv = 360, 260; v = []
    for j in range(nv):
        t = j/(nv-1); r = .10+(top-.10)*t**.92
        for i in range(nu):
            a = 2*math.pi*i/nu; u1 = (i/nu*14+t*7) % 1; u2 = (i/nu*14-t*7) % 1
            g = max(math.exp(-((u1-.5)/.10)**2), math.exp(-((u2-.5)/.10)**2)); rr = r+.045*g*min(1, t*4)
            if t > .955: rr = r+.05
            lip = .05*math.sin(a*3)*(t > .9)*(t-.9)*10
            v.append((rr*math.sin(a), -rr*math.cos(a), h*(t-1)+lip*.4))
    m = mat('gaufrette', '#d99a4e', .55, .12, '#b06d2a', 0, .35, 40)
    add('cone', v, grid_faces(nu, nv), m); lathe('fond', [(top+.02, -.02), (top-.1, -.35), (.001, -.5)], m)
    lathe('socle', [(.98, -h), (1.0, -h+.05), (.72, -h+1.55), (.68, -h+1.57), (.66, -h+1.5)], mat('so', '#e99bad', .5))

def waffle():
    nx, ny = 300, 240; W, D = 3.9, 3.0; v = []
    def se(x): return 1/(1+math.exp(-x*22))
    for j in range(ny):
        for i in range(nx):
            x = (i/(nx-1)-.5)*W; y = (j/(ny-1)-.5)*D
            ex = 1-(abs(x)/(W/2))**14; ey = 1-(abs(y)/(D/2))**14; edge = max(0, min(ex, ey))**.45
            cx = abs(((x/W/.88+.5)*5) % 1-.5) if abs(x) < .44*W else .5; cy = abs(((y/D/.86+.5)*4) % 1-.5) if abs(y) < .43*D else .5
            z = .62*edge-.34*se(.33-cx)*se(.33-cy)+.02*noise.noise(Vector((x*5, y*5, 0)))
            v.append((x*(1+.015*noise.noise(Vector((y*2, 1, 0)))), y, z))
    m = mat('gaufre', '#e0a04c', .5, .15, '#a9611f', 0, .5, 22); add('gaufre', v, grid_faces(nx, ny, False), m)

def rbox(name, x0, x1, y0, y1, z0, z1, m, bev=.05):
    import bmesh
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for x in bm.verts: x.co = Vector((x0+(x.co.x+.5)*(x1-x0), y0+(x.co.y+.5)*(y1-y0), z0+(x.co.z+.5)*(z1-z0)))
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bev, segments=3, affect='EDGES', profile=.5)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(m)
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o

def decal(x0, x1, z0, z1, y, img, top=False, z=0):
    v = [(x0, z0, z), (x1, z0, z), (x1, z1, z), (x0, z1, z)] if top else [(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)]
    add('visuel', v, [(0, 1, 2, 3)], mat('v'+img, '#ffffff', .45, img=f'{TEX}/{img}'), [(0, 0), (1, 0), (1, 1), (0, 1)], False)

BX, BY, BZ, SEP = 4.6, 2.5, 1.35, 1.35
def boite():
    m = mat('carton', '#7cc4bd', .5); c = mat('creme', '#fdf3ee', .6); t = .09
    rbox('fond', -BX, BX, -BY, BY, -.1, 0, c, .02)
    for a in [(-BX, -BX+t, -BY, BY), (BX-t, BX, -BY, BY), (-BX, BX, BY-t, BY), (-BX, BX, -BY, -BY+t)]: rbox('p', *a, -.1, BZ, m, .03)
    rbox('sep', SEP, SEP+t, -BY, BY, -.05, BZ-.1, m, .03)
    decal(-BX+.03, BX-.03, -.08, BZ-.03, -BY-.004, 'boite-face.png')
    decal(SEP+t+.05, BX-t-.05, -BY+t+.05, BY-t-.05, 0, 'papier.png', True, .012)
def boite_fermee():
    m = mat('carton', '#7cc4bd', .5); rbox('b', -BX, BX, -BY, BY, -.1, BZ, m, .06)
    decal(-BX+.06, BX-.06, -BY+.06, BY-.06, 0, 'boite-dessus.png', True, BZ+.004); decal(-BX+.05, BX-.05, -.05, BZ-.06, -BY-.004, 'boite-face.png')

def flacon(kind):
    col = {'chocolat': '#4a2514', 'caramel': '#c06f17', 'fraise': '#c61f33'}[kind]
    p = [(.001, 0), (.5, 0), (.56, .05), (.57, .3), (.57, 1.75), (.5, 1.95), (.3, 2.08)]
    lathe('corps', p, mat('c', col, .28, .2, clear=.5), 96)
    lathe('etiq', [(.576, .45), (.576, 1.55)], mat('et', '#ffffff', .5, img=f'{TEX}/flacon-{kind}.png'), 96, vh=(.45, 1.55))
    lathe('bouchon', [(.36, 2.03), (.37, 2.2), (.3, 2.26), (.17, 2.36), (.07, 2.95), (.05, 3.0), (.001, 3.0)], mat('b', '#fdf3ee', .4))

SAUCES = {'chocolat': '#3a1a0d', 'caramel': '#b9650f', 'fraise': '#c0142a'}
def flaque_r(a): k = Vector((math.cos(a), math.sin(a), 0)); return .98+.26*noise.noise(k*1.7)+.2*lisse(noise.noise(k*3.2+Vector((5, 1, 2)))*2+.3)
def flaque_h(t): return .13*math.sqrt(max(0, 1-t**5))
def flaque(kind):
    nu, nv = 420, 90; v = []
    for j in range(nv):
        t = (j/(nv-1))**.7
        for i in range(nu):
            a = 6.283*i/nu; q = flaque_r(a)*t; x, y = q*math.cos(a), q*math.sin(a)
            v.append((x, y, flaque_h(t)+.03*noise.noise(Vector((x*2.2, y*2.2, 3)))*(1-t**4)))
    add('flaque', v, grid_faces(nu, nv), mat('s', SAUCES[kind], .07, .12, clear=1, spec=.6))
def semis(kind):
    rnd = random.Random(6); pts = []
    for _ in range({'vermicelles': 170, 'noisettes': 85, 'biscuits': 36}[kind]):
        a = rnd.random()*6.283; q = 1.02*math.sqrt(rnd.random()); pts.append((Vector((q*math.cos(a), q*math.sin(a), .13)), Vector((rnd.uniform(-.3, .3), rnd.uniform(-.3, .3), 1)).normalized()))
    garnir(pts, kind, rnd)
def ramequin(fill):
    st = mat('inox', '#d8dcdd', .24, metal=1)
    lathe('bol', [(.001, 0), (.55, 0), (.8, .35), (.9, .7), (.95, .72), (.9, .74), (.85, .7), (.76, .4), (.001, .3)], st)
    if fill in SAUCES:
        v = []; nu, nv = 200, 60
        for j in range(nv):
            q = j/(nv-1)*.835
            for i in range(nu): a = 6.283*i/nu; v.append((q*math.cos(a), q*math.sin(a), .60+.035*math.sin(q*13-a*1.0)*math.exp(-q*2.2)+.03*(q/.83)**10))
        add('nappe', v, grid_faces(nu, nv), mat('s', SAUCES[fill], .07, .12, clear=1, spec=.6)); return
    rnd = random.Random(4); pts = []
    for _ in range({'vermicelles': 1500, 'noisettes': 330, 'biscuits': 150, 'cerise': 9, 'chantilly': 0}[fill]):
        r = .70*math.sqrt(rnd.random()); a = rnd.random()*6.283; h = .55+.24*(1-(r/.82)**2)
        pts.append((Vector((r*math.cos(a), r*math.sin(a), h-rnd.random()*.05)), Vector((rnd.uniform(-.6, .6), rnd.uniform(-.6, .6), 1)).normalized()))
    base = {'vermicelles': '#e0708f', 'noisettes': '#b98146', 'biscuits': '#7a4a2a', 'cerise': '#7a0c1f', 'chantilly': '#efe6d6'}[fill]
    lathe('dessous', [(.001, .74), (.5, .68), (.84, .5)], mat('d', base, .7))
    if fill == 'chantilly': chantilly(.74, .62)
    elif fill == 'cerise':
        for i in range(7): cerise((.5*math.cos(i*1.047)*(i > 0), .5*math.sin(i*1.047)*(i > 0), .72+.16*(i == 0)), .27, i)
    else: garnir(pts, fill, rnd)

VERM = ['#e8557f', '#7cc4bd', '#f6c945', '#ffffff', '#8b5bb5', '#ef8a3c']
def tige(rnd, L=.09, R=.017):
    v = []; f = []; n = 7
    for zz, rr in [(-L, .3), (-L*.86, 1), (L*.86, 1), (L, .3)]:
        for i in range(n): a = 6.283*i/n; v.append(Vector((zz, rr*R*math.cos(a), rr*R*math.sin(a))))
    for j in range(3):
        for i in range(n): f.append((j*n+i, j*n+(i+1) % n, (j+1)*n+(i+1) % n, (j+1)*n+i))
    return v, f
def garnir(pts, kind, rnd):
    if kind == 'vermicelles': scatter(pts, '', .03, 'x', rnd, .3, sink=0, shape=lambda: tige(rnd), cols=VERM)
    if kind == 'noisettes': scatter(pts, '', .075, 'bloc', rnd, .5, sink=.1, cols=['#c9925a', '#e3bd86', '#9a6231'])
    if kind == 'biscuits': scatter(pts, '', .12, 'bloc', rnd, .65, sink=.1, cols=['#b9803f', '#d3a05b', '#8f5a29'])

def cerise(at=(0, 0, 0), r=.3, s=0):
    ds, nu, nv = sphere(64, 40); m = mat('cer', '#a00f26', .08, .25, clear=1, spec=.6)
    o = add('cerise', [Vector((d.x, d.y, d.z*.92-.22*math.exp(-((1-d.z)/.06))))*r for d in ds], [f[::-1] for f in grid_faces(nu, nv)], m); o.location = at
    v = []; n = 8; K = 16
    for j in range(K):
        t = j/(K-1); c = Vector((.45*t*t*math.cos(s*2.1+.4), .45*t*t*math.sin(s*2.1+.4), .7+1.5*t))*r
        for i in range(n): a = 6.283*i/n; v.append(c+Vector((math.cos(a), math.sin(a), 0))*.045*r*(1.5 if t > .9 else 1))
    q = add('queue', v, grid_faces(n, K), mat('q', '#5b6b2a', .5)); q.location = at

def chantilly(R=.78, z=0.0):
    nu, nv = 280, 150; v = []
    for j in range(nv):
        t = j/(nv-1); r = R*(1-t)**.75*(1+.06*math.sin(t*22)); h = z+1.15*R*t
        for i in range(nu):
            a = 2*math.pi*i/nu; rr = r*(1+.17*abs(math.sin(3.5*(a+t*3.4)))**.8-.08); v.append((rr*math.sin(a), -rr*math.cos(a), h+.03*math.sin(7*(a+t*3.4))))
    add('chantilly', v, grid_faces(nu, nv), mat('ch', '#f1e8d8', .5, .12))

def sauce(kind, seed=1):
    col = {'chocolat': '#3a1a0d', 'caramel': '#b9650f', 'fraise': '#c0142a'}[kind]
    nu, nv = 420, 130; v = []; rnd = random.Random(3)
    lim = []
    for i in range(nu):
        a = i/nu*6.283; k = Vector((math.cos(a), math.sin(a), 0)); l = .95+.28*noise.noise(k*2.1)
        lim.append(l+.34*lisse(noise.noise(k*3.0+Vector((5, 1, 2)))*2+.35))
    for j in range(nv):
        t = j/(nv-1)
        for i in range(nu):
            a = i/nu*6.283; th = max(1e-3, lim[i]*t); d = Vector((math.sin(th)*math.sin(a), -math.sin(th)*math.cos(a), math.cos(th)))
            e = min(1, (1-t)*9); v.append(d*(scoop_r(d, seed)*.15+.85*1.0+.055*math.sqrt(max(0, 1-(1-e)**2))+.012*(t > .75)-.02*(1-e)))
    add('sauce', v, [f[::-1] for f in grid_faces(nu, nv)], mat('s', col, .07, .12, clear=1, spec=.6))

def bac(fid):
    base, col2, seuil, ch = F[fid]; st = mat('inox', '#d3d8d9', .22, metal=1)
    X, Y, H = 1.35, 1.05, .75; t = .05
    rbox('f', -X, X, -Y, Y, 0, .05, st, .01)
    for a in [(-X, -X+t, -Y, Y), (X-t, X, -Y, Y), (-X, X, Y-t, Y), (-X, X, -Y, -Y+t)]: rbox('p', *a, 0, H, st, .02)
    for a in [(-X-.1, X+.1, -Y-.1, -Y+.04), (-X-.1, X+.1, Y-.04, Y+.1), (-X-.1, -X+.04, -Y, Y), (X-.04, X+.1, -Y, Y)]: rbox('r', *a, H-.04, H+.02, st, .02)
    n = 190; v = []; s = sum(map(ord, fid)) % 17
    def hgt(x, y):
        e = (1-(abs(x)/(X-t))**6)*(1-(abs(y)/(Y-t))**6); p = Vector((x, y, 0))
        w = math.sin((y+.18*math.sin(x*2+s))*7.5); 
        return .5+max(0, e)**.5*(.42+.11*w+.10*noise.noise(p*1.6+Vector((s, 0, 0))))+.03*noise.noise(p*7)+.012*noise.noise(p*19)
    for j in range(n):
        for i in range(n):
            x = (i/(n-1)*2-1)*(X-t); y = (j/(n-1)*2-1)*(Y-t); v.append((x, y, hgt(x, y)))
    add('glace', v, grid_faces(n, n, False), mat(fid, base, .55, .14, col2, seuil, .35, 48, spec=.3))
    rnd = random.Random(s)
    for col, size, k, kind in ch:
        pts = [(Vector((x, y, hgt(x, y))), Vector((0, 0, 1))) for x, y in [(rnd.uniform(-1.1, 1.1), rnd.uniform(-.85, .85)) for _ in range(k)]]
        scatter(pts, col, size*1.15, kind, rnd)

def esquimau():
    nx, ny = 150, 240; V = []; 
    for side in (1, -1):
        v = []; hors = []
        for j in range(ny):
            for i in range(nx):
                x = (i/(nx-1)-.5)*1.9; y = (j/(ny-1)-.5)*3.0
                ry = max(0, abs(y)-.6 if y > 0 else abs(y)-1.3); rr = (abs(x)/.95)**6+((ry/.9) if y > 0 else ry/.2)**2+(0 if y < 0 or abs(x) < 1 else 0)
                if y > .55: rr = (x/.95)**2*min(1, (y-.55)/.3)+(abs(x)/.95)**6*(1-min(1, (y-.55)/.3))+((y-.55)/.95)**2
                hors.append(rr >= 1); v.append((x, y, side*.34*max(0, 1-rr)**.28+.012*noise.noise(Vector((x*4, y*4, side)))))
        f = [q for q in grid_faces(nx, ny, False) if not all(hors[k] for k in q)]; add('e', v, f if side > 0 else [q[::-1] for q in f], mat('choc', '#4b2415', .2, .05, clear=.5, bump=.15, bscale=8))
    rnd = random.Random(2); pts = [(Vector((x, y, .33)), Vector((0, 0, 1))) for x, y in [(rnd.uniform(-.72, .72), rnd.uniform(-1.25, .95)) for _ in range(70)]]
    garnir(pts, 'noisettes', rnd); rbox('baton', -.2, .2, -2.6, -1.3, -.07, .07, mat('bois', '#e0bd8a', .6, bump=.2, bscale=14), .06)

def granite():
    g = bpy.data.materials.new('g')
    lathe('int', [(.001, .05), (.62, .05), (.86, 1.9), (.5, 2.18), (.001, 2.3)], mat('gr', '#e8324f', .22, .5, '#ff8a5c', 0, 1, 16, clear=.4))
    lathe('verre', [(.66, 0), (.92, 2.1), (.95, 2.12), (.9, 2.14)], mat('v', '#ffffff', .05, img=None, trans=.95))
    lathe('bande', [(.755, .75), (.835, 1.4)], mat('e', '#7cc4bd', .5, img=f'{TEX}/bande.png'), vh=(.75, 1.4))
    p = mat('paille', '#7cc4bd', .4); o = lathe('paille', [(.09, 0), (.09, 2.3)], p, 24); o.location = (.2, .1, 1.5); o.rotation_euler = (0, .22, 0)

def tiramisu():
    c1 = mat('cr', '#fbeed5', .5, .3, bump=.4); b = mat('bi', '#a8703c', .7, .1, '#6a3d1d', 0, .8, 12)
    for z0, z1, m in [(.05, .45, b), (.45, .85, c1), (.85, 1.2, b), (1.2, 1.62, c1)]:
        lathe('c', [(.001, z0), (.72+z0*.2, z0), (.72+z1*.2, z1), (.001, z1)], m)
    ds, nu, nv = sphere(160, 60, 0.0); add('dome', [Vector((d.x*1.03, d.y*1.03, 1.58+.24*d.z+.03*noise.noise(d*4))) for d in ds], [f[::-1] for f in grid_faces(nu, nv)], mat('cacao', '#5f3820', .9, 0, '#3e2212', 0, 1, 60))
    lathe('verre', [(.76, 0), (1.09, 1.75), (1.12, 1.78), (1.07, 1.79)], mat('v', '#ffffff', .03, trans=.97))

HERO = {'amarena': ['amarena', 'amarena', 'amarena'], 'bissap': ['bissap']*3, 'bubble-gum': ['bubble-gum']*3, 'popcorn-caramel': ['popcorn-caramel']*3, 'nutella': ['nutella']*3, 'citron': ['citron']*3}
def hero(fid):
    cup(label='pot-hero.png', seg=200)
    for i, (x, y, z) in enumerate([(-.62, .35, 2.25), (.66, .3, 2.3), (.03, -.5, 2.45), (.02, .05, 3.35)]): scoop(fid, i+2, (x, y, z), scale=.98).rotation_euler = (0, 0, i*1.9)
    if fid == 'amarena': cerise((.1, -.15, 4.42), .34, 3)
    studio(5.4, 6.6, (0, 0, 2.45), False, math.radians(11), 19, 104, 72, 150); bpy.context.scene.camera.data.sensor_width = 34

def gaufre_garnie():
    waffle(); rnd = random.Random(8)
    for i, (f, x, y) in enumerate([('vanille', -.95, .3), ('ricotta-fraise', .95, .3), ('chocolat', 0, -.35)]):
        o = scoop(f, i+1, (x, y, 1.12), scale=.9)
    n = set(bpy.data.objects); sauce('chocolat'); 
    for q in set(bpy.data.objects)-n: q.location = (.95, .3, 1.12); q.scale = (.93,)*3
    n = set(bpy.data.objects); sauce('caramel')
    for q in set(bpy.data.objects)-n: q.location = (-.95, .3, 1.12); q.scale = (.93,)*3
    cerise((0, -.3, 2.1), .3, 2)

def run(n):
    reset(); k, _, a = n.partition('_')
    if k == 'boule': scoop(a, 1+sum(map(ord, a)) % 5); studio(2.7, 2.5, spp=72)
    elif k == 'bac': bac(a); studio(3.1, 2.7, (0, 0, .5), sol=0, ppu=100)
    elif k == 'hero': hero(a)
    elif k == 'pot': cup(a == 'avant'); studio(3.8, 3.8, (0, 0, 1))
    elif k == 'cornet': cone(); studio(3, 4.2, (0, 0, -1.65))
    elif k == 'gaufre': waffle(); studio(4.4, 2.8, (0, 0, .2), sol=0)
    elif n == 'gaufre-garnie': gaufre_garnie(); studio(4.9, 3.9, (0, 0, .85), sol=0, ppu=200)
    elif k == 'boite': (boite if a == 'ouverte' else boite_fermee)(); studio(10.4, 5.4, (0, 0, .4), sol=-.1, ppu=130)
    elif k == 'flacon': flacon(a); studio(2, 3.4, (0, 0, 1.4), elev=math.radians(18))
    elif k == 'ramequin': ramequin(a); studio(2.4, 2.2, (0, 0, .4), sol=0, ppu=130)
    elif k == 'flaque': flaque(a); studio(2.7, 2.5)
    elif k == 'semis': semis(a); studio(2.7, 2.5)
    elif k == 'sauce': scoop('vanille', 1, holdout=True); sauce(a); studio(2.7, 2.5)
    elif k == 'garni':
        rnd = random.Random(8); scoop('vanille', 1, holdout=True)
        garnir(surf_points({'vermicelles': 230, 'noisettes': 90, 'biscuits': 34}[a], rnd, 1, .0, 1, .05), a, rnd); studio(2.7, 2.5)
    elif k == 'cerise': cerise((0, 0, 0), .42, 1); studio(1.4, 1.6, (0, 0, .25))
    elif k == 'chantilly': chantilly(); studio(2.1, 2, (0, 0, .35))
    elif k == 'cote': {'esquimau': esquimau, 'granite': granite, 'tiramisu': tiramisu}[a](); studio(3.2, 3.8, (0, 0, 0 if a == 'esquimau' else 1), sol=-.35 if a == 'esquimau' else 0, ppu=240)
    shoot(n)

for n in sys.argv[3:]:
    try: run(n)
    except Exception as e:
        import traceback; traceback.print_exc(); print('ECHEC', n, flush=True)
