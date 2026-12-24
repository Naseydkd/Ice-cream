import { SUPPORTS, PARFUMS, NAPPAGES, GARNITURES, COTES, PRIX, PRIX_CONFIRMES, WHATSAPP, parfum, fcfa, type Option } from './data'

type Zone = 'support' | 'boule' | 'nappage' | 'garniture' | 'cote'
interface Boule { uid: number; id: string }
interface Support { uid: number; type: string; boules: Boule[]; nappage: string | null; garnitures: string[] }
/** Ce qui est dans la boîte sans être sur un support. `attend` : ira sur le prochain support posé. */
interface Apart { uid: number; zone: 'boule' | 'nappage' | 'garniture'; id: string; attend: boolean }
interface Boite { supports: Support[]; apart: Apart[]; cotes: Boule[]; actif: number }
const ZONES: Zone[] = ['support', 'boule', 'nappage', 'garniture', 'cote']
const ETAPES = ['Supports', 'Boules', 'Nappage', 'Garnitures', 'À côté']
const MAX_SUPPORTS = 10, MAX_APART = 6
const vide = (): Boite => ({ supports: [], apart: [], cotes: [], actif: 0 })
const calme = matchMedia('(prefers-reduced-motion: reduce)')
const lit = <T extends Option>(o: T[], id: string) => o.find(x => x.id === id)!
const type = (s: Support) => lit(SUPPORTS, s.type)

/* Projection commune aux rendus 3D : caméra orthographique inclinée de 35°, 100 px par unité */
const U = 100, OX = 520, OY = 480, C = Math.cos(35 * Math.PI / 180), S = Math.sin(35 * Math.PI / 180)
type P3 = [number, number, number]
const loc = ([x, y, z]: P3): [number, number] => [x * U, -(z * C + y * S) * U]
const px = (p: P3): [number, number] => { const [x, y] = loc(p); return [OX + x, OY + y] }
const GX = -1.68, DX = 3.02, CLOISON = OX + 1.54 * U // centres des deux compartiments, cloison
const KC = .72 // le cornet et son socle sont réduits pour tenir dans la boîte

/** place du i-ème de n supports dans le grand compartiment : [x, y, échelle] ; au-delà de quatre, deux rangées */
function emplacement(n: number, i: number, t: string): P3 {
  const large = t === 'gaufre'
  if (n <= 4) {
    const s = [1, .8, .55, .43][n - 1] * (n > 2 && large ? .86 : 1), pas = [0, 3.1, 1.98, 1.52][n - 1]
    return [GX + (i - (n - 1) / 2) * pas + (n > 2 ? .07 : 0), (large ? 1.05 : .45) * (.4 + .6 * s), s]
  }
  const c = Math.ceil(n / 2), fond = i < c, k = fond ? c : n - c, s = ({ 3: .46, 4: .4, 5: .34 } as Record<number, number>)[c]
  return [GX + .05 + ((fond ? i : i - c) - (k - 1) / 2) * 6.1 / c, fond ? 1.85 : large ? .3 : .12, s * (large ? .86 : 1)]
}
/** place des choses posées dans le petit compartiment : [x, y, échelle] */
function casier(n: number, i: number): P3 {
  if (n === 1) return [0, .4, .92]
  if (n === 2) return ([[-.72, 1.0, .72], [.7, .25, .72]] as P3[])[i]
  if (n === 3) return ([[-.8, 1.35, .62], [.8, 1.0, .62], [-.05, -.45, .62]] as P3[])[i]
  if (n === 4) return ([[-.8, 1.4, .54], [.82, 1.25, .54], [-.78, -.4, .54], [.82, -.55, .54]] as P3[])[i]
  const r = Math.ceil(n / 3); return [(i % 3 - 1) * 1.1, 1.4 - Math.floor(i / 3) * 3.4 / r, r > 2 ? .34 : .42]
}

/** position de chaque boule selon le support et le nombre : [x, y, z, échelle] */
const POSES: Record<string, [number, number, number, number][][]> = {
  pot: [[[0, 0, 2.05, 1.3]], [[-.6, .15, 2.1, 1.02], [.62, -.1, 2.15, 1.02]], [[-.66, .4, 2.15, .97], [.68, .36, 2.18, .97], [0, -.5, 2.3, .97]], [[-.66, .4, 2.15, .97], [.68, .36, 2.18, .97], [0, -.5, 2.3, .97], [.02, .1, 3.3, .95]]],
  cornet: [[[0, 0, 2.95, .95]], [[0, 0, 2.95, .95], [.03, 0, 4.05, .88]], [[0, 0, 2.95, .92], [.03, 0, 3.95, .86], [-.03, 0, 4.85, .8]]],
  gaufre: [[[0, 0, 1.25, 1.1]], [[-.85, .1, 1.15, .95], [.85, -.05, 1.15, .95]], [[-1.0, .25, 1.1, .9], [1.0, .25, 1.1, .9], [0, -.35, 1.2, .95]]],
}

/** contours pour attraper un support, en pixels locaux : gauche, haut, droite, bas */
const PRISES: Record<string, [number, number, number, number]> = { pot: [-165, -255, 165, 75], cornet: [-78, -200, 78, 60], gaufre: [-198, -150, 198, 95] }

export function atelier(racine: HTMLElement, dialog: HTMLDialogElement) {
  const q = <T extends HTMLElement = HTMLElement>(s: string) => racine.querySelector<T>(s)!
  const comptoir = q('.comptoir'), plan = q('.plan'), plateau = q('.plateau'), annonce = q('.annonce'), liste = q('.dedans'), zones = q('.zones'), large = matchMedia('(min-width: 1001px)')
  let vaVers = -1, uid = 1, g = vide(), etape = 0, historique: string[] = [], ech = 1
  let panier: Boite[] = lirePanier()

  /* ---------- panier ---------- */
  function lirePanier(): Boite[] {
    try {
      const ok = (o: Option[] | typeof PARFUMS, id: unknown) => (o as { id: string }[]).some(x => x.id === id)
      const boules = (l: Boule[]) => l.filter(b => ok(PARFUMS, b.id)).map(b => ({ uid: uid++, id: b.id }))
      return (JSON.parse(localStorage.getItem('glacimo-panier') || '[]') as any[]).map((x): Boite => {
        if (!x.supports) x = { supports: [{ type: x.support, boules: x.boules, nappage: x.nappage, garnitures: x.garnitures }], apart: [], cotes: x.cotes.map((id: string) => ({ id })) } // ancien format
        return {
          supports: x.supports.filter((s: Support) => ok(SUPPORTS, s.type)).sort((a: Support, b: Support) => (a.uid || 0) - (b.uid || 0)).map((s: Support) => ({ uid: uid++, type: s.type, boules: boules(s.boules), nappage: ok(NAPPAGES, s.nappage) ? s.nappage : null, garnitures: s.garnitures.filter(i => ok(GARNITURES, i)) })),
          apart: x.apart.filter((a: Apart) => ok(a.zone === 'boule' ? PARFUMS : a.zone === 'nappage' ? NAPPAGES : GARNITURES, a.id)).map((a: Apart) => ({ ...a, uid: uid++ })),
          cotes: x.cotes.filter((c: Boule) => ok(COTES, c.id)).map((c: Boule) => ({ uid: uid++, id: c.id })), actif: 0,
        }
      }).filter(x => !rien(x))
    } catch { return [] }
  }
  const garde = () => { try { localStorage.setItem('glacimo-panier', JSON.stringify(panier)) } catch { /* navigation privée */ } majPanier() }
  function majPanier() { const n = document.querySelector<HTMLElement>('.panier-n')!; n.hidden = !panier.length; n.textContent = String(panier.length) }

  /* ---------- prix et libellés ---------- */
  type Ligne = [string, number]
  /** supports dans l'ordre où le client les a choisis, même s'il les a déplacés ensuite */
  const choisis = (b: Boite) => [...b.supports].sort((x, y) => x.uid - y.uid)
  function nomme(s: Support, b = g) { const m = choisis(b).filter(x => x.type === s.type); return type(s).nom + (m.length > 1 ? ' ' + (m.indexOf(s) + 1) : '') }
  function groupeBoules(l: { id: string }[]): Ligne[] {
    const n = new Map<string, number>(); l.forEach(b => n.set(b.id, (n.get(b.id) || 0) + 1))
    return [...n].map(([id, k]) => [`${k} boule${k > 1 ? 's' : ''} ${parfum(id).nom}`, k * PRIX.boule])
  }
  const nomNappage = (id: string) => `Nappage ${lit(NAPPAGES, id).nom.toLowerCase()}`
  const topping = (a: { zone: string; id: string }): Ligne => a.zone === 'nappage' ? [nomNappage(a.id), lit(NAPPAGES, a.id).prix] : [lit(GARNITURES, a.id).nom, lit(GARNITURES, a.id).prix]
  /** la commande, regroupée par support : titre, prix du titre, lignes */
  function groupes(b: Boite): { titre: string; prix: number; lignes: Ligne[] }[] {
    const r = choisis(b).map(s => ({ titre: nomme(s, b), prix: type(s).prix, lignes: [...groupeBoules(s.boules), ...(s.nappage ? [topping({ zone: 'nappage', id: s.nappage })] : []), ...s.garnitures.map(id => topping({ zone: 'garniture', id }))] }))
    const seules = groupeBoules(b.apart.filter(a => a.zone === 'boule')), autres = b.apart.filter(a => a.zone !== 'boule').map(topping)
    if (seules.length) r.push({ titre: 'Sans support', prix: 0, lignes: seules })
    if (autres.length) r.push({ titre: 'Servi à part', prix: 0, lignes: autres })
    if (b.cotes.length) {
      const n = new Map<string, number>(); b.cotes.forEach(c => n.set(c.id, (n.get(c.id) || 0) + 1))
      r.push({ titre: 'À côté', prix: 0, lignes: [...n].map(([id, k]): Ligne => [lit(COTES, id).nom + (k > 1 ? ` × ${k}` : ''), k * lit(COTES, id).prix]) })
    }
    return r
  }
  const total = (b: Boite) => groupes(b).reduce((s, x) => s + x.prix + x.lignes.reduce((t, l) => t + l[1], 0), 0)
  function rien(b: Boite) { return !b.supports.length && !b.apart.length && !b.cotes.length }

  /* ---------- étals ---------- */
  const bouton = (zone: Zone, o: { id: string; nom: string }, img: string, prix: string, w: number, h: number) =>
    `<button type="button" class="item" data-zone="${zone}" data-id="${o.id}"><img src="/img/${img}.webp" alt="" width="${w}" height="${h}" loading="lazy"><span>${o.nom}${prix ? `<small>${prix}</small>` : ''}</span></button>`
  const plus = (n: number) => n ? '+ ' + fcfa(n) : ''
  q('.z-support .choix').innerHTML = SUPPORTS.map(o => bouton('support', o, o.id, plus(o.prix), 608, 608)).join('')
  q('.z-boules .choix').innerHTML = PARFUMS.map(o => bouton('boule', o, 'bac_' + o.id, '', 310, 270)).join('')
  q('.z-nappage .choix').innerHTML = NAPPAGES.map(o => bouton('nappage', o, 'flacon_' + o.id, plus(o.prix), 320, 544)).join('')
  q('.z-garniture .choix').innerHTML = GARNITURES.map(o => bouton('garniture', o, 'ramequin_' + o.id, plus(o.prix), 312, 286)).join('')
  q('.z-cote .choix').innerHTML = COTES.map(o => bouton('cote', o, 'cote_' + o.id, plus(o.prix), 512, 608)).join('')
  q('.etapes').innerHTML = ETAPES.map((e, i) => `<li><button type="button" data-etape="${i}"><i></i>${e}</button></li>`).join('')
  const item = (zone: string, id: string) => q(`.item[data-zone="${zone}"][data-id="${id}"]`)

  /* ---------- la boîte ---------- */
  const el = new Map<string, HTMLElement>()
  /** image centrée sur l'origine de son parent */
  function image(src: string, w: number, h: number) {
    const im = new Image(); im.src = `/img/${src}.webp`; im.alt = ''; im.draggable = false
    im.style.cssText = `left:${-w * U / 2}px;top:${-h * U / 2}px;width:${w * U}px;height:${h * U}px`; return im
  }
  const carton = (src: string, z: number) => { const e = image(src, 10.4, 5.4), [x, y] = px([0, 0, .4]); e.style.transform = `translate(${x}px,${y}px)`; e.style.zIndex = String(z); plan.append(e); return e }
  carton('boite_ouverte', 1)
  carton('boite_ouverte', 900).style.clipPath = `inset(${OY + .277 * U - (px([0, 0, .4])[1] - 270)}px 0 0 0)`
  const couvercle = carton('boite_fermee', 950)
  const halo = document.createElement('div'); halo.className = 'halo'; plan.append(halo)

  const vus = new Set<string>()
  function pose(cle: string, parent: HTMLElement, fait: () => HTMLElement, z: number, [x, y]: [number, number], s: number, miroir = false) {
    vus.add(cle); let e = el.get(cle)
    if (!e) { e = fait(); el.set(cle, e) }
    if (e.parentElement !== parent) { e.style.transition = 'none'; parent.append(e); void e.offsetWidth }
    e.style.zIndex = String(z); e.style.transform = `translate(${x}px,${y}px) scale(${miroir ? -s : s},${s})`
    requestAnimationFrame(() => { e.style.transition = '' })
    return e
  }
  const boite0 = () => { const d = document.createElement('div'); d.className = 'groupe'; return d }
  const place = (i: number) => emplacement(g.supports.length, i, g.supports[i].type)
  const COUCHES = ['vermicelles', 'noisettes', 'biscuits']
  function habille(d: HTMLElement, nappage: string | null, garnitures: string[], retard: number) {
    const neuf = !d.dataset.pret; d.dataset.pret = '1'
    for (const [t, src] of [...NAPPAGES.map(n => [n.id === nappage, 'sauce_' + n.id] as const), ...COUCHES.map(n => [garnitures.includes(n), 'garni_' + n] as const)]) {
      const im = d.querySelector<HTMLImageElement>(`[data-c="${src}"]`)
      if (t && !im) {
        const n = image(src, 2.7, 2.5); n.dataset.c = src; n.style.zIndex = src[0] === 's' ? '1' : '2'; d.append(n)
        if (!calme.matches && !neuf) n.animate([{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 700, delay: retard, easing: 'ease-in', fill: 'backwards' })
      } else if (!t && im) im.remove()
    }
  }
  const uneBoule = (id: string) => () => { const d = document.createElement('div'); d.className = 'boule'; d.append(image('boule_' + id, 2.7, 2.5)); return d }

  function dessine() {
    vus.clear()
    g.supports.forEach((s, i) => {
      const [x, y, k] = place(i), G = pose('s' + s.uid, plan, boite0, 200 + i * 10, px([x, y, 0]), k), u = s.uid, n = s.boules.length
      const kc = s.type === 'cornet' ? KC / .82 : 1
      if (s.type === 'pot') { pose('p' + u, G, () => image('pot', 3.8, 3.8), 10, loc([0, 0, 1]), 1); pose('q' + u, G, () => image('pot_avant', 3.8, 3.8), 400, loc([0, 0, 1]), 1) }
      else if (s.type === 'cornet') pose('p' + u, G, () => image('cornet', 3, 4.2), 10, loc([0, 0, 1.65 * KC]), KC)
      else pose('p' + u, G, () => image('gaufre', 4.4, 2.8), 10, loc([0, 0, .2]), 1)
      s.boules.forEach((b, j) => {
        const [bx, by, bz, bs] = POSES[s.type][n - 1][j]
        // dans le pot, les boules hautes passent devant le bord, les basses derrière
        const z = s.type === 'cornet' ? 100 + j * 10 : s.type === 'pot' && bz > 3 ? 500 : 100 + Math.round(bz * 40 - by * 30)
        habille(pose('b' + b.uid, G, uneBoule(b.id), z, loc([bx, by, bz * kc]), bs * kc), s.nappage, s.garnitures, 420)
      })
      // sans boule, le nappage et les garnitures vont directement sur le support
      const fond: [P3, number] = s.type === 'pot' ? [[0, 0, 1.0], 1.22] : s.type === 'cornet' ? [[0, 0, 3.27 * KC], .52] : [[0, 0, .62], 1.2]
      if (!n && s.nappage) pose('n' + s.nappage + u, G, () => image('flaque_' + s.nappage, 2.7, 2.5), 50, loc(fond[0]), fond[1])
      if (!n) COUCHES.forEach((c, j) => { if (s.garnitures.includes(c)) pose(c + u, G, () => image('semis_' + c, 2.7, 2.5), 60 + j, loc(fond[0]), fond[1] * .95) })
      const haut: P3 = s.type === 'pot' ? [0, [0, 0, -.1, -.1, .1][n], [.6, 3.15, 2.75, 3.0, 4.1][n]] : s.type === 'cornet' ? [0, 0, [2.75, 3.72, 4.76, 5.5][n]] : [0, n ? .05 : 0, [.4, 2.2, 1.85, 2.0][n]]
      const ks = s.type === 'cornet' ? .72 : .85, ch = s.garnitures.includes('chantilly'), zc = s.type === 'pot' && !n ? 300 : 600
      if (ch) pose('chantilly' + u, G, () => image('chantilly', 2.1, 2), zc, loc([haut[0], haut[1], (haut[2] + .3) * kc]), ks * kc)
      if (s.garnitures.includes('cerise')) pose('cerise' + u, G, () => image('cerise', 1.4, 1.6), zc + 10, loc([haut[0], haut[1], (haut[2] + (ch ? 1.0 : .25)) * kc]), .8 * kc)
    })
    const seules = g.supports.length ? [] : g.apart.filter(a => a.zone === 'boule')
    seules.forEach((a, i) => { const n = seules.length, s = n < 3 ? 1.05 : n === 3 ? .9 : .72; pose('b' + a.uid, plan, uneBoule(a.id), 200 + i, px([GX + (i - (n - 1) / 2) * 1.95 * s, .5, .8 * s]), s); habille(el.get('b' + a.uid)!, null, [], 0) })
    const droite = [...g.cotes.map(c => ({ ...c, zone: 'cote' })), ...g.apart.filter(a => !seules.includes(a))]
    droite.forEach((c, i) => {
      const [x, y, s] = casier(droite.length, i), z = 100 - Math.round(y * 20)
      if (c.zone === 'cote') pose('c' + c.uid, plan, () => image('cote_' + c.id, 3.2, 3.8), z, px([DX + x, y, (c.id === 'esquimau' ? .35 : 1) * s]), s)
      else if (c.zone === 'boule') habille(pose('b' + c.uid, plan, uneBoule(c.id), z, px([DX + x, y, .8 * s]), s * 1.05), null, [], 0)
      else pose('a' + c.uid, plan, () => image('ramequin_' + c.id, 2.4, 2.2), z, px([DX + x, y, .4 * s]), s * 1.15)
    })
    for (const [c, e] of el) if (!vus.has(c)) { e.remove(); el.delete(c) }
    etat()
  }

  /* ---------- état affiché ---------- */
  const actif = () => g.supports.find(s => s.uid === g.actif) ?? g.supports[g.supports.length - 1]
  function etat() {
    const a = actif(), sup = g.supports, part = (z: string) => g.apart.filter(x => x.zone === z).length
    const n = [sup.length, sup.reduce((t, s) => t + s.boules.length, 0) + part('boule'), sup.filter(s => s.nappage).length + part('nappage'), sup.reduce((t, s) => t + s.garnitures.length, 0) + part('garniture'), g.cotes.length]
    racine.querySelectorAll('.etapes li').forEach((li, i) => { li.classList.toggle('fait', n[i] > 0); li.classList.toggle('active', i === etape); li.querySelector('i')!.textContent = n[i] ? String(n[i]) : ''; const b = li.querySelector('button')!; i === etape ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current') })
    racine.querySelectorAll<HTMLElement>('.zone').forEach(z => z.classList.toggle('active', Number(z.dataset.etape) === etape))
    racine.querySelectorAll<HTMLButtonElement>('.item').forEach(b => {
      const { zone, id } = b.dataset as { zone: Zone; id: string }; b.querySelector('b')?.remove()
      if (zone === 'nappage' || zone === 'garniture') {
        b.setAttribute('aria-pressed', String(a ? (zone === 'nappage' ? a.nappage === id : a.garnitures.includes(id)) : g.apart.some(x => x.zone === zone && x.id === id)))
      } else {
        const k = zone === 'support' ? sup.filter(s => s.type === id).length : zone === 'cote' ? g.cotes.filter(c => c.id === id).length : [...sup.flatMap(s => s.boules), ...g.apart.filter(x => x.zone === 'boule')].filter(x => x.id === id).length
        b.classList.toggle('pris', k > 0); if (k) { const t = document.createElement('b'); t.textContent = String(k); b.append(t) }
      }
    })
    q('.compte').textContent = a ? `${nomme(a)} : ${a.boules.length} sur ${type(a).max}` : ''
    q('.total span').textContent = fcfa(total(g))
    q<HTMLButtonElement>('.annuler').disabled = !historique.length
    q<HTMLButtonElement>('.valider').disabled = !total(g)
    const i = a ? sup.indexOf(a) : -1; halo.hidden = sup.length < 2
    if (i >= 0) { const [x, y, s] = place(i), [hx, hy] = px([x, y, 0]); halo.style.transform = `translate(${hx}px,${hy}px) scale(${s})` }
    // tout ce que contient la boîte, retirable d'un geste
    const puce = (cle: string, nom: string, cls = '') => `<span class="puce ${cls}">${nom}<button type="button" data-ote="${cle}" aria-label="Retirer ${nom}">×</button></span>`
    liste.innerHTML = choisis(g).map(s => `<span class="puce support${s === a ? ' actif' : ''}"><button type="button" class="nom" data-sel="${s.uid}" aria-pressed="${s === a}">${nomme(s)}</button><button type="button" data-ote="s${s.uid}" aria-label="Retirer ${nomme(s)} et son contenu">×</button></span>`
      + (s === a ? [...s.boules.map(b => puce('b' + b.uid, parfum(b.id).nom)), ...(s.nappage ? [puce('n' + s.uid, nomNappage(s.nappage))] : []), ...s.garnitures.map(id => puce(`g${s.uid}:${id}`, lit(GARNITURES, id).nom))].join('') : '')).join('')
      + g.apart.map(x => puce((x.zone === 'boule' ? 'b' : 'a') + x.uid, x.zone === 'boule' ? parfum(x.id).nom : topping(x)[0], 'libre')).join('') + g.cotes.map(c => puce('c' + c.uid, lit(COTES, c.id).nom, 'libre')).join('')
    const ac = liste.querySelector<HTMLElement>('.actif'); if (ac) liste.scrollLeft = ac.offsetLeft - 60
  }

  /* ---------- mouvements ---------- */
  const visuel = (e: HTMLElement) => e instanceof HTMLImageElement ? e : e.querySelector('img')!
  const rect = (e: HTMLElement) => visuel(e).getBoundingClientRect()
  const rebond = (e: HTMLElement, delay: number) => { const c = e.classList.contains('groupe') ? [...e.children] as HTMLElement[] : [visuel(e)]; c.forEach(im => im.animate([{ scale: '1 1' }, { scale: '1.07 .9' }, { scale: '.98 1.03' }, { scale: '1 1' }], { duration: 320, delay, easing: 'ease-out' })) }
  /** au clic : l'objet s'envole de l'étal et retombe dans la boîte */
  function vole(de: HTMLElement, vers: HTMLElement, src: string) {
    if (calme.matches) return
    const a = rect(de), b = rect(vers); if (!a.width || !b.width) return
    const f = new Image(); f.src = src; f.className = 'vol'; f.style.width = b.width + 'px'; document.body.append(f)
    const k0 = Math.max(.3, a.width / b.width), x0 = a.left + a.width / 2 - b.width / 2, y0 = a.top + a.height / 2 - b.height / 2
    const kf = Array.from({ length: 13 }, (_, i) => { const t = i / 12, arc = Math.sin(t * Math.PI) * 130; return { transform: `translate(${x0 + (b.left - x0) * t}px,${y0 + (b.top - y0) * t - arc}px) scale(${k0 + (1 - k0) * t}) rotate(${(1 - t) * -25}deg)` } })
    f.animate(kf, { duration: 480, easing: 'cubic-bezier(.4,0,.7,1)' }).onfinish = () => f.remove()
    vers.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 470 }); rebond(vers, 470)
  }
  /** au lâcher : l'objet finit sa course depuis la main */
  function tombe(e: HTMLElement, de: DOMRect) {
    if (calme.matches || !de.width) return
    const b = rect(e), parent = e.parentElement === plan ? ech : ech * (new DOMMatrix(getComputedStyle(e.parentElement!).transform).a || 1)
    e.animate([{ translate: `${(de.left + de.width / 2 - b.left - b.width / 2) / parent}px ${(de.top + de.height / 2 - b.top - b.height / 2) / parent}px` }, { translate: '0 0' }], { duration: 190, easing: 'cubic-bezier(.5,0,.9,.6)' }); rebond(e, 190)
  }
  /** le flacon se retourne et verse au-dessus du support, puis retourne sur l'étagère */
  function verse(id: string, s: Support, main?: DOMRect) {
    if (calme.matches) return
    const b = item('nappage', id).querySelector('img')!, a = b.getBoundingClientRect(); if (!a.width) return
    const r = (s.boules.length ? s.boules.map(x => el.get('b' + x.uid)!) : [el.get('p' + s.uid)!]).map(rect)
    const x1 = Math.min(...r.map(x => x.left)), l = Math.max(...r.map(x => x.right)) - x1, haut = Math.min(...r.map(x => x.top))
    const f = b.cloneNode() as HTMLImageElement; f.className = 'vol'; f.style.cssText = `width:${a.width}px;height:${a.height}px`; document.body.append(f)
    const y = Math.max(8, haut - a.height * .78), t = (x: number, yy: number, rot: number) => ({ transform: `translate(${x - a.width / 2}px,${yy}px) rotate(${rot}deg)` }), d = main?.width ? main : a
    b.style.visibility = 'hidden'
    f.animate([{ ...t(d.left + d.width / 2, d.top, 0), offset: 0 }, { ...t(x1 + l * .3, y, 170), offset: main ? .22 : .32 }, { ...t(x1 + l * .72, y + 6, 190), offset: .48 }, { ...t(x1 + l * .3, y, 170), offset: .62 }, { ...t(x1 + l * .65, y + 4, 186), offset: .74 }, { ...t(a.left + a.width / 2, a.top, 360), offset: 1 }], { duration: 1500, easing: 'ease-in-out' }).onfinish = () => { f.remove(); b.style.visibility = '' }
  }
  function pluie(id: string, s: Support) {
    const cs = { vermicelles: ['#e8557f', '#7cc4bd', '#f6c945', '#fff', '#8b5bb5'], noisettes: ['#c9925a', '#e3bd86', '#9a6231'], biscuits: ['#b9803f', '#d3a05b', '#8f5a29'] }[id]
    if (!cs || calme.matches) return
    for (const e of s.boules.length ? s.boules.map(x => el.get('b' + x.uid)!) : [el.get('p' + s.uid)!]) {
      const r = rect(e)
      for (let i = 0; i < 16; i++) {
        const d = document.createElement('i'); d.className = 'vol grain'; const w = id === 'vermicelles' ? 12 : 9
        d.style.cssText = `width:${w}px;height:${id === 'vermicelles' ? 4 : 8}px;background:${cs[i % cs.length]}`; document.body.append(d)
        const x = r.left + r.width * (.25 + Math.random() * .5), y = r.top + r.height * (.15 + Math.random() * .35), a = Math.random() * 360
        d.animate([{ transform: `translate(${x}px,${y - 220 - Math.random() * 90}px) rotate(${a}deg)`, opacity: 0 }, { opacity: 1, offset: .2 }, { transform: `translate(${x}px,${y}px) rotate(${a + 260}deg)`, opacity: 1 }], { duration: 450 + Math.random() * 380, easing: 'ease-in' }).onfinish = () => d.remove()
      }
    }
  }

  /* ---------- actions ---------- */
  const INVITE = 'Glissez ce que vous voulez dans la boîte'
  let minuteur = 0
  function dit(t: string) { annonce.textContent = t; annonce.classList.remove('passe'); clearTimeout(minuteur); if (t !== INVITE) minuteur = window.setTimeout(() => rien(g) ? dit(INVITE) : annonce.classList.add('passe'), 2600) }
  const memo = () => { historique.push(JSON.stringify(g)); if (historique.length > 60) historique.shift() }
  function ouvre() {
    if (!comptoir.classList.contains('ferme')) return
    comptoir.classList.remove('ferme')
    const fin = () => { couvercle.style.display = 'none' }
    if (calme.matches) fin()
    else couvercle.animate([{ translate: '0 0', opacity: 1 }, { translate: '0 -60px', rotate: '-1deg', opacity: 1, offset: .35 }, { translate: '0 -560px', rotate: '-9deg', opacity: 0 }], { duration: 850, easing: 'cubic-bezier(.5,0,.6,1)', fill: 'forwards' }).onfinish = fin
    dit(INVITE)
  }
  /** où l'on dépose : un support précis, à part, ou laissé au choix du comptoir (clic) */
  interface Cible { sup?: Support; apart?: boolean; rang?: number }
  /** `main` : rectangle de l'objet au moment du lâcher ; absent quand on a simplement cliqué */
  function ajoute(zone: Zone, id: string, c: Cible = {}, main?: DOMRect) {
    etape = ZONES.indexOf(zone)
    const arrive = (cle: string, src: string) => { const e = el.get(cle)!; main ? tombe(e, main) : vole(item(zone, id), e, `/img/${src}.webp`) }
    const pleine = () => { if (g.apart.length + g.cotes.length < MAX_APART) return false; etat(); dit('Le petit casier est plein : retirez quelque chose'); return true }
    if (zone === 'support') {
      if (g.supports.length >= MAX_SUPPORTS) { etat(); return dit(`${MAX_SUPPORTS} supports par boîte : validez, puis ouvrez-en une autre`) }
      memo(); const s: Support = { uid: uid++, type: id, boules: [], nappage: null, garnitures: [] }
      g.supports.push(s); g.actif = s.uid
      // ce qui avait été choisi avant le support vient s'y poser
      g.apart = g.apart.filter(a => {
        if (!a.attend) return true
        if (a.zone === 'boule' && s.boules.length < type(s).max) { s.boules.push({ uid: a.uid, id: a.id }); return false }
        if (a.zone === 'nappage' && !s.nappage) { s.nappage = a.id; return false }
        if (a.zone === 'garniture' && !s.garnitures.includes(a.id)) { s.garnitures.push(a.id); return false }
        return true
      })
      dessine(); arrive('s' + s.uid, id); return dit(`${type(s).nom} ajouté`.replace('Gaufre ajouté', 'Gaufre ajoutée'))
    }
    if (zone === 'cote') {
      if (pleine()) return
      memo(); const x = { uid: uid++, id }; g.cotes.push(x); dessine(); arrive('c' + x.uid, 'cote_' + id); return dit(`${lit(COTES, id).nom} à côté`)
    }
    if (zone === 'boule') {
      const libre = (s?: Support) => s && s.boules.length < type(s).max ? s : undefined
      if (c.sup && !libre(c.sup)) { etat(); return dit(`${nomme(c.sup)} complet : ${type(c.sup).max} boules au plus`) }
      const s = c.apart ? undefined : c.sup ?? libre(actif()) ?? g.supports.find(x => libre(x)), b = { uid: uid++, id }
      if (s) { memo(); s.boules.push(b); g.actif = s.uid } else {
        if (g.supports.length ? pleine() : g.apart.filter(a => a.zone === 'boule').length >= 4) { if (!g.supports.length) { etat(); dit('Ajoutez un support pour continuer') } return }
        memo(); g.apart.push({ ...b, zone, attend: !c.apart || !g.supports.length })
      }
      dessine(); arrive('b' + b.uid, 'boule_' + id)
      return dit(s ? `${parfum(id).nom} dans ${nomme(s)}` : c.apart || !g.supports.length ? `${parfum(id).nom}, sans support pour l’instant` : 'Supports pleins : boule posée à côté')
    }
    // nappage ou garniture : sur un support, avec ou sans boule, ou à part dans une coupelle
    const s = c.apart ? undefined : c.sup ?? actif(), nom = topping({ zone, id })[0]
    if (s) {
      const deja = zone === 'nappage' ? s.nappage === id : s.garnitures.includes(id)
      if (deja && main) { etat(); return dit(`${nom} : déjà sur ${nomme(s)}`) }
      memo(); g.actif = s.uid
      if (zone === 'nappage') s.nappage = deja ? null : id; else s.garnitures = deja ? s.garnitures.filter(x => x !== id) : [...s.garnitures, id]
      dessine()
      if (!deja) {
        if (zone === 'nappage') verse(id, s, main)
        else if (COUCHES.includes(id)) pluie(id, s)
        else { const e = el.get(id + s.uid)!; main ? tombe(e, main) : calme.matches || e.animate([{ translate: '0 -260px', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.5,0,.8,1)' }) }
      }
      return dit(`${nom} ${deja ? 'retiré de' : 'sur'} ${nomme(s)}`)
    }
    const dejaLa = !main && g.apart.find(a => a.zone === zone && a.id === id); if (dejaLa) return ote('a' + dejaLa.uid)
    if (pleine()) return
    memo(); const a: Apart = { uid: uid++, zone, id, attend: !c.apart }; g.apart.push(a); dessine(); arrive('a' + a.uid, 'ramequin_' + id); dit(`${nom} dans une coupelle à part`)
  }
  /** retire par clé : s support, b boule, n nappage, g garniture, a à part, c à côté */
  function ote(cle: string) {
    memo(); const u = parseInt(cle.slice(1)); let nom = ''
    if (cle[0] === 's') { const s = g.supports.find(x => x.uid === u)!; nom = nomme(s); g.supports = g.supports.filter(x => x !== s) }
    else if (cle[0] === 'c') { nom = lit(COTES, g.cotes.find(x => x.uid === u)!.id).nom; g.cotes = g.cotes.filter(x => x.uid !== u) }
    else if (cle[0] === 'n') { const s = g.supports.find(x => x.uid === u)!; nom = nomNappage(s.nappage!); s.nappage = null }
    else if (cle[0] === 'g') { const s = g.supports.find(x => x.uid === u)!, id = cle.split(':')[1]; nom = lit(GARNITURES, id).nom; s.garnitures = s.garnitures.filter(x => x !== id) }
    else { const b = prend(u)!; nom = b.zone === 'boule' ? parfum(b.id).nom : topping(b)[0] }
    dessine(); dit(`${nom} : retiré`)
  }
  /** sort une boule ou une coupelle de l'endroit où elle se trouve */
  function prend(u: number): { zone: string; id: string } | undefined {
    for (const s of g.supports) { const i = s.boules.findIndex(b => b.uid === u); if (i >= 0) return { zone: 'boule', id: s.boules.splice(i, 1)[0].id } }
    const i = g.apart.findIndex(a => a.uid === u); if (i >= 0) return g.apart.splice(i, 1)[0]
  }
  /** déplace ce qui est déjà dans la boîte */
  function deplace(p: Prise, c: Cible, main: DOMRect) {
    const u = parseInt(p.cle!.slice(1))
    if (p.zone === 'support') {
      const i = g.supports.findIndex(s => s.uid === u), r = c.rang!
      if (r !== i) memo(); const [s] = g.supports.splice(i, 1); g.supports.splice(r, 0, s); g.actif = u; dit(r === i ? 'Reposé' : `${nomme(s)} : déplacé`)
    } else if (p.zone === 'cote') { dit('Reposé') } else {
      const avant = JSON.stringify(g), x = prend(u)!; let ok = true
      if (c.sup && p.zone === 'boule') { if (c.sup.boules.length < type(c.sup).max) { c.sup.boules.push({ uid: u, id: x.id }); g.actif = c.sup.uid; dit(`${parfum(x.id).nom} dans ${nomme(c.sup)}`) } else { ok = false; dit(`${nomme(c.sup)} complet : ${type(c.sup).max} boules au plus`) } }
      else if (c.sup) { if (p.zone === 'nappage') c.sup.nappage = x.id; else if (!c.sup.garnitures.includes(x.id)) c.sup.garnitures.push(x.id); g.actif = c.sup.uid; historique.push(avant); dessine(); p.zone === 'nappage' ? verse(x.id, c.sup, main) : pluie(x.id, c.sup); return dit(`${topping(x as Apart)[0]} sur ${nomme(c.sup)}`) }
      else g.apart.push({ uid: u, zone: p.zone as Apart['zone'], id: x.id, attend: !g.supports.length })
      if (ok) historique.push(avant); else g = JSON.parse(avant)
    }
    const e0 = el.get(p.cle!); if (e0) e0.style.transition = 'none'
    dessine(); const e = el.get(p.cle!); if (e) { e.style.transition = 'none'; tombe(e, main) }
  }

  /* ---------- glisser-déposer (souris, doigt, stylet) ---------- */
  interface Prise { zone: Zone; id: string; cle?: string }
  let tenu: { p: Prise; x: number; y: number; id: number; doigt: boolean; fantome?: HTMLElement; suit?: HTMLElement; cible?: Cible | null } | null = null, saute = false
  const auPlan = (x: number, y: number) => { const r = plan.getBoundingClientRect(); return [(x - r.left) / ech, (y - r.top) / ech] }
  /** l'objet de la boîte qui se trouve sous le pointeur */
  function touche(cx: number, cy: number): Prise | null {
    const [X, Y] = auPlan(cx, cy); if (Y > OY + .277 * U + 8) return null
    for (let i = g.supports.length - 1; i >= 0; i--) {
      const s = g.supports[i], [x, y, k] = place(i), [ox, oy] = px([x, y, 0]), lx = (X - ox) / k, ly = (Y - oy) / k, kc = s.type === 'cornet' ? KC / .82 : 1, [a, b, c, d] = PRISES[s.type], corps = lx > a && lx < c && ly > b && ly < d
      if (s.type === 'pot' && corps && ly > -115 + Math.abs(lx) * -.1) return { zone: 'support', id: s.type, cle: 's' + s.uid } // la paroi du pot cache le bas des boules
      for (let j = s.boules.length - 1; j >= 0; j--) { const [bx, by, bz, bs] = POSES[s.type][s.boules.length - 1][j], [sx, sy] = loc([bx, by, bz * kc]); if (Math.hypot(lx - sx, ly - sy) < 92 * bs * kc) return { zone: 'boule', id: s.boules[j].id, cle: 'b' + s.boules[j].uid } }
      if (corps) return { zone: 'support', id: s.type, cle: 's' + s.uid }
    }
    const libres = [...g.cotes.map(c => ({ c, zone: 'cote' as Zone, k: 'c' })), ...g.apart.map(c => ({ c, zone: c.zone as Zone, k: c.zone === 'boule' ? 'b' : 'a' }))].map(o => ({ ...o, e: el.get(o.k + o.c.uid)! })).sort((a, b) => +b.e.style.zIndex - +a.e.style.zIndex)
    for (const o of libres) { const r = rect(o.e), mx = r.width * .22, my = r.height * .16; if (cx > r.left + mx && cx < r.right - mx && cy > r.top + my && cy < r.bottom - my) return { zone: o.zone, id: o.c.id, cle: o.k + o.c.uid } }
    return null
  }
  function vise(p: Prise, cx: number, cy: number): Cible | null {
    const [X, Y] = auPlan(cx, cy); if (X < -10 || X > 1050 || Y > 668 || Y < (g.supports.length ? -40 : 60)) return null
    const loin = ([x, y, k]: P3) => { const [a, b] = px([x, y, .9 * k]); return Math.hypot(a - X, (b - Y) * .8) }
    const proche = (n: number, f: (i: number) => P3) => Array.from({ length: n }, (_, i) => i).sort((a, b) => loin(f(a)) - loin(f(b)))[0]
    if (p.zone === 'support') { const n = g.supports.filter(s => 's' + s.uid !== p.cle).length + 1; return { rang: proche(n, i => emplacement(n, i, 'pot')) } }
    if (p.zone === 'cote') return {}
    if (X > CLOISON) return { apart: true }
    if (!g.supports.length) return {}
    return { sup: g.supports[proche(g.supports.length, place)] }
  }
  function leve() {
    const t = tenu!, p = t.p, f = document.createElement('div'), s = document.createElement('div'); f.className = 'vol main'; s.className = 'suit'; f.append(s); t.fantome = f; t.suit = s
    if (p.cle) { // on soulève l'objet lui-même, avec ce qu'il porte
      const e = el.get(p.cle)!, r = plan.getBoundingClientRect(), c = document.createElement('div'); c.className = 'plan'; c.style.cssText = `left:${r.left}px;top:${r.top}px;transform:scale(${ech})`
      const copie = e.cloneNode(true) as HTMLElement
      if (e.parentElement !== plan) { const G = e.parentElement!.cloneNode(false) as HTMLElement; G.append(copie); c.append(G) } else c.append(copie)
      s.append(c); e.style.visibility = 'hidden'
    } else {
      const a = rect(item(p.zone, p.id)), n = Math.min(MAX_SUPPORTS, g.supports.length + 1), sa = actif() ? place(g.supports.indexOf(actif()!))[2] : 1, direct = p.id === 'chantilly' || p.id === 'cerise'
      const [src, w] = p.zone === 'support' ? [p.id, ({ pot: 380, cornet: 300 * KC, gaufre: 440 } as Record<string, number>)[p.id] * emplacement(n, 0, 'pot')[2] * ech] : p.zone === 'boule' ? ['boule_' + p.id, 270 * sa * ech] : p.zone === 'cote' ? ['cote_' + p.id, 230 * ech] : direct ? [p.id, (p.id === 'cerise' ? 112 : 178) * sa * ech] : [p.zone === 'nappage' ? 'flacon_' + p.id : 'ramequin_' + p.id, a.width * 1.08]
      const im = new Image(); im.src = `/img/${src}.webp`; im.alt = ''; const W = Math.max(w, 64); im.style.cssText = `width:${W}px;left:${t.x}px;top:${t.y}px`; s.append(im)
      if (!calme.matches) im.animate([{ scale: String(Math.min(1, a.width / W)), opacity: .5 }, { scale: '1', opacity: 1 }], { duration: 160, easing: 'ease-out' })
      if (p.zone === 'nappage') item(p.zone, p.id).querySelector('img')!.style.visibility = 'hidden'
    }
    document.body.append(f); racine.classList.add('glisse'); dit(p.cle ? 'Lâchez hors de la boîte pour retirer' : 'Lâchez dans la boîte')
    clearTimeout(minuteur)
  }
  function eclaire(c: Cible | null | undefined) {
    const s = c?.sup, t = tenu?.p
    g.supports.forEach(x => el.get('s' + x.uid)?.classList.toggle('vise', x === s)); racine.classList.toggle('dessus', !!c)
    const plein = !!s && t?.zone === 'boule' && s.boules.length >= type(s).max && !s.boules.some(b => 'b' + b.uid === t.cle)
    tenu?.fantome?.classList.toggle('refus', plein || (!c && !!t?.cle)); if (plein) dit(`${nomme(s!)} complet`)
  }
  function lache(annule: boolean) {
    const t = tenu; if (!t) return
    window.removeEventListener('pointermove', bouge); window.removeEventListener('pointerup', leveMain); window.removeEventListener('pointercancel', coupe); window.removeEventListener('keydown', touches)
    if (!t.fantome) { tenu = null; if (!annule && t.p.cle) { const s = g.supports.find(x => 's' + x.uid === t.p.cle || x.boules.some(b => 'b' + b.uid === t.p.cle)); if (s) { g.actif = s.uid; etat() } } return }
    const main = t.suit!.querySelector('img')!.getBoundingClientRect(), c = annule ? undefined : t.cible, p = t.p
    eclaire(null); tenu = null; racine.classList.remove('glisse', 'dessus'); t.fantome.remove(); saute = true; setTimeout(() => { saute = false })
    if (p.cle) { const e = el.get(p.cle); if (e) e.style.visibility = '' }
    if (!p.cle && p.zone === 'nappage') item(p.zone, p.id).querySelector('img')!.style.visibility = ''
    if (c) p.cle ? deplace(p, c, main) : ajoute(p.zone, p.id, c, main)
    else if (p.cle && !annule) ote(p.cle)
    else { dit(rien(g) ? INVITE : 'Reposé'); if (p.cle) tombe(el.get(p.cle)!, main) }
  }
  function bouge(e: PointerEvent) {
    const t = tenu; if (!t || e.pointerId !== t.id) return
    if (!t.fantome) { if (Math.hypot(e.clientX - t.x, e.clientY - t.y) < 7) return; leve() }
    const haut = t.doigt ? 46 : 0 // au doigt, l'objet reste visible au-dessus
    t.suit!.style.transform = `translate(${e.clientX - t.x}px,${e.clientY - t.y - haut}px)`
    t.cible = vise(t.p, e.clientX, e.clientY - haut); eclaire(t.cible)
  }
  const leveMain = (e: PointerEvent) => { if (tenu && e.pointerId === tenu.id) lache(false) }
  const coupe = (e: PointerEvent) => { if (tenu && e.pointerId === tenu.id) lache(true) }
  const touches = (e: KeyboardEvent) => { if (e.key === 'Escape') lache(true) }
  comptoir.addEventListener('pointerdown', e => {
    if (e.button || tenu || comptoir.classList.contains('ferme')) return
    const t = e.target as Element, b = t.closest<HTMLElement>('.item')
    const p = b ? { zone: b.dataset.zone as Zone, id: b.dataset.id! } : t.closest('.plateau') && !t.closest('button') ? touche(e.clientX, e.clientY) : null
    if (!p) return
    tenu = { p, x: e.clientX, y: e.clientY, id: e.pointerId, doigt: e.pointerType === 'touch' }
    window.addEventListener('pointermove', bouge); window.addEventListener('pointerup', leveMain); window.addEventListener('pointercancel', coupe); window.addEventListener('keydown', touches)
  })
  // au doigt : saisir un objet de la boîte ne doit pas faire défiler la page
  plateau.addEventListener('touchstart', e => { const t = e.touches[0]; if (!(e.target as Element).closest('button') && touche(t.clientX, t.clientY)) e.preventDefault() }, { passive: false })
  plateau.addEventListener('pointermove', e => { if (!tenu) plateau.style.cursor = touche(e.clientX, e.clientY) ? 'grab' : '' })
  comptoir.addEventListener('dragstart', e => e.preventDefault())

  racine.addEventListener('click', e => {
    if (saute) return
    const t = e.target as Element, b = t.closest<HTMLButtonElement>('.item'), s = t.closest<HTMLElement>('.etapes button'), o = t.closest<HTMLElement>('[data-ote]'), n = t.closest<HTMLElement>('[data-sel]')
    if (b) ajoute(b.dataset.zone as Zone, b.dataset.id!)
    else if (s) {
      etape = Number(s.dataset.etape); etat(); const z = racine.querySelectorAll<HTMLElement>('.zone')[etape]
      vaVers = etape; if (large.matches) zones.scrollTo({ top: z.offsetTop - zones.offsetTop, behavior: calme.matches ? 'auto' : 'smooth' })
    }
    else if (o) { ote(o.dataset.ote!); (liste.querySelector<HTMLElement>('button') ?? item('support', 'pot')).focus({ preventScroll: true }) }
    else if (n) { g.actif = Number(n.dataset.sel); etat(); liste.querySelector<HTMLElement>('.actif .nom')?.focus({ preventScroll: true }) }
  })
  // sur grand écran toutes les rubriques sont ouvertes : l'onglet suit le défilement
  zones.addEventListener('scroll', () => {
    if (!large.matches) return
    const l = [...racine.querySelectorAll<HTMLElement>('.zone')], haut = zones.scrollTop + zones.offsetTop + 60, fin = zones.scrollTop + zones.clientHeight > zones.scrollHeight - 4
    const i = fin ? l.length - 1 : l.reduce((m, z, j) => z.offsetTop <= haut ? j : m, 0)
    if (vaVers >= 0) { if (i === vaVers || fin) vaVers = -1; return }
    if (i !== etape) { etape = i; etat() }
  }, { passive: true })
  zones.addEventListener('wheel', () => { vaVers = -1 }, { passive: true })
  q('.ouvrir').onclick = () => { ouvre(); item('support', 'pot').focus({ preventScroll: true }) }
  q('.annuler').onclick = () => { const h = historique.pop(); if (h) { g = JSON.parse(h); dessine(); dit('Dernier geste annulé') } }
  q('.valider').onclick = () => { panier.push(g); garde(); g = vide(); historique = []; etape = 0; dessine(); dit(INVITE); ouvreTicket() }

  /* ---------- ticket ---------- */
  let nomClient = '', quand = 'Dès que possible', ou = 'Rond-point Gadafawa'
  function ouvreTicket() {
    const f = dialog.querySelector('form')!, somme = panier.reduce((s, x) => s + total(x), 0)
    f.innerHTML = `<header><h2>${panier.length ? 'Votre ticket' : 'Ticket vide'}</h2><button class="fermer" type="button" data-a="ferme" aria-label="Fermer">×</button></header>` + (panier.length ? panier.map((x, i) => `<section class="glace"><h3><span>Boîte ${i + 1}</span><span>${fcfa(total(x))}</span></h3>${groupes(x).map(gr => `<p class="gr"><span>${gr.titre}</span><span>${gr.prix ? fcfa(gr.prix) : ''}</span></p><ul>${gr.lignes.map(l => `<li><span>${l[0]}</span><span>${fcfa(l[1])}</span></li>`).join('')}</ul>`).join('')}<button type="button" data-a="modifie" data-i="${i}">Modifier</button> &nbsp; <button type="button" data-a="retire" data-i="${i}">Retirer</button></section>`).join('')
      + `<p class="somme"><span>Total</span><span>${fcfa(somme)}</span></p>${PRIX_CONFIRMES ? '' : '<p class="avis">Prix indicatifs. Glacimo vous confirme le montant avant de préparer.</p>'}
      <label>Votre nom<input name="nom" autocomplete="given-name" maxlength="60"></label>
      <label>Où la récupérer ?<select name="ou"><option>Rond-point Gadafawa</option><option>Centre aéré BCEAO</option></select></label>
      <label>Pour quelle heure ?<select name="quand"><option>Dès que possible</option>${['16h', '17h', '18h', '19h', '20h', '21h', '22h', '23h'].map(h => `<option>${h}</option>`).join('')}</select></label>
      <p class="err" role="alert"></p><div class="actions"><button type="button" class="btn plein" data-a="envoie">Envoyer sur WhatsApp</button><button type="button" class="btn" data-a="autre">Ajouter une autre boîte</button></div>`
      : `<p class="vide">Composez une première boîte, elle s’ajoutera ici.</p><button type="button" class="btn plein" data-a="autre">Composer ma glace</button>`)
    if (panier.length) { (f.elements.namedItem('nom') as HTMLInputElement).value = nomClient; (f.elements.namedItem('ou') as HTMLSelectElement).value = ou; (f.elements.namedItem('quand') as HTMLSelectElement).value = quand }
    if (!dialog.open) dialog.showModal()
  }
  /** une ligne par support : « Pot 1, 3 boules : Amarena, Vanille, Nutella + Nappage chocolat » */
  function resume(b: Boite) {
    const compte = (l: { id: string }[]) => { const n = new Map<string, number>(); l.forEach(x => n.set(x.id, (n.get(x.id) || 0) + 1)); return [...n].map(([id, k]) => (k > 1 ? `${k} × ` : '') + parfum(id).nom).join(', ') }
    const tas = (l: { id: string }[]) => l.length ? `${l.length} boule${l.length > 1 ? 's' : ''} : ${compte(l)}` : ''
    const nb = b.supports.length
    return [...choisis(b).map(s => `- *${nomme(s, b)}*, ${tas(s.boules) || 'sans boule'}${[...(s.nappage ? [nomNappage(s.nappage)] : []), ...s.garnitures.map(id => lit(GARNITURES, id).nom)].map(t => ' + ' + t).join('')}`),
      ...groupes(b).slice(nb).map(gr => `- *${gr.titre}* : ${gr.lignes.map(l => l[0]).join(', ')}`)].join('\n')
  }
  const message = () => [`Bonjour Glacimo, je voudrais commander :`, ...panier.map((x, i) => `\n*Boîte ${i + 1}* (${fcfa(total(x))})\n${resume(x)}`), `\n*Total${PRIX_CONFIRMES ? '' : ' indicatif'} : ${fcfa(panier.reduce((s, x) => s + total(x), 0))}*`, `Nom : ${nomClient}`, `Retrait : ${ou}`, `Heure : ${quand}`].join('\n')
  const retient = () => { const f = dialog.querySelector('form')!, v = (n: string, d: string) => (f.elements.namedItem(n) as HTMLInputElement | null)?.value ?? d; nomClient = v('nom', nomClient).trim(); ou = v('ou', ou); quand = v('quand', quand) }
  dialog.addEventListener('submit', e => e.preventDefault())
  dialog.addEventListener('click', e => {
    if (e.target === dialog) return dialog.close()
    const b = (e.target as Element).closest<HTMLElement>('[data-a]'); if (!b) return
    retient(); const a = b.dataset.a, i = Number(b.dataset.i)
    if (a === 'ferme') dialog.close()
    if (a === 'retire') { panier.splice(i, 1); garde(); ouvreTicket() }
    if (a === 'modifie') {
      if (!rien(g)) panier.push(g) // la boîte en cours n'est pas perdue
      g = panier.splice(i, 1)[0]; historique = []; etape = 0; garde(); dialog.close(); ouvre(); dessine(); racine.scrollIntoView()
    }
    if (a === 'autre') { dialog.close(); ouvre(); racine.scrollIntoView() }
    if (a === 'envoie') {
      if (!nomClient) { dialog.querySelector('.err')!.textContent = 'Écrivez votre nom pour que le comptoir vous appelle.'; dialog.querySelector<HTMLInputElement>('[name=nom]')!.focus(); return }
      document.querySelector('.ticket .err')!.textContent = ''
      window.open(`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(message())}`, '_blank', 'noopener')
    }
  })

  /* ---------- mise à l'échelle ---------- */
  new ResizeObserver(() => {
    const w = plateau.clientWidth, h = plateau.clientHeight - 44, k = ech = Math.min(w / 1060, h / 645, 1.1)
    plan.style.transform = `scale(${k}) translate(-50%,0)`; plan.style.top = (h - 645 * k) * (large.matches ? .62 : 1) + 'px'
  }).observe(plateau)
  majPanier(); etat()
  return { ouvreTicket, commence(zone: Zone, id: string) { ouvre(); setTimeout(() => ajoute(zone, id), calme.matches ? 0 : 700) } }
}
