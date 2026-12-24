"""Nettoie les ombres au sol (voile uniforme, bords coupes) et convertit en WebP : vers-webp.py DOSSIER_PNG"""
import sys, glob, os, numpy as np
from PIL import Image
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/img')
for f in glob.glob(sys.argv[1]+'/*.png'):
    n = os.path.splitext(os.path.basename(f))[0]; dest = f'{D}/{n}.webp'
    if os.path.exists(dest) and os.path.getmtime(dest) > os.path.getmtime(f): continue   # deja a jour
    a = np.asarray(Image.open(f).convert('RGBA')).astype(float); al = a[..., 3]/255; h, w = al.shape
    sombre = (a[..., :3].max(-1) < 12) & (al < .97)                  # pixels qui ne sont que de l'ombre
    y, x = np.mgrid[0:h, 0:w]; m = np.minimum(np.minimum(x, w-1-x), np.minimum(y, h-1-y))/(.09*min(w, h))
    v = np.clip((al-.10)/.90, 0, 1)*np.clip(m, 0, 1)**1.3*.85
    a[..., 3] = np.where(sombre, v, al)*255
    Image.fromarray(a.astype('uint8')).save(dest, quality=86, method=6)
