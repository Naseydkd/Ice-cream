import '@fontsource-variable/parkinsans/index.css'
import './style.css'
import { ACCUEIL } from './data'
import { atelier } from './atelier'

const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s)!
const calme = matchMedia('(prefers-reduced-motion: reduce)')
const at = atelier($('.atelier'), $<HTMLDialogElement>('.ticket'))
const versAtelier = () => $('#commande').scrollIntoView({ behavior: calme.matches ? 'auto' : 'smooth' })

/* ---------- accueil : le parfum choisi passe en avant ---------- */
const scene = $('.scene'), fonds = $('.fonds'), nom = $('.scene-nom'), socle = $('.scene-pot'), note = $('.scene-note'), dock = $('.dock')
dock.innerHTML = ACCUEIL.map(p => `<li><button type="button" data-avant="${p.id}" aria-label="${p.nom}"><img src="/img/boule_${p.id}.webp" alt="" width="432" height="400"><span>${p.nom}</span></button></li>`).join('')
const lum = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(c => c <= .04 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4).reduce((s, c, i) => s + c * [.2126, .7152, .0722][i], 0)
const pot = (id: string) => { const im = new Image(810, 990); im.src = `/img/hero_${id}.webp`; im.alt = ''; return im }
let ici = -1, tour = 0

/** le nom occupe toute la largeur, quel que soit le nombre de lettres */
function ajuste() {
  nom.style.fontSize = '100px'
  const l = nom.scrollWidth || 1; nom.style.fontSize = Math.min(100 * scene.clientWidth * .93 / l, scene.clientHeight * .44) + 'px'
}
async function avance(i: number, de?: HTMLElement) {
  const n = (i + ACCUEIL.length) % ACCUEIL.length; if (n === ici) return
  const premier = ici < 0, sens = n > ici ? 1 : -1, p = ACCUEIL[n], moi = ++tour; ici = n
  const im = pot(p.id); if (!premier) await im.decode().catch(() => {}); if (moi !== tour) return // un autre parfum a été choisi entre-temps
  dock.querySelectorAll('button').forEach((b, j) => { b.classList.toggle('ici', j === n); j === n ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current') })
  const actif = dock.children[n] as HTMLElement; dock.scrollTo({ left: actif.offsetLeft - dock.clientWidth / 2 + actif.offsetWidth / 2, behavior: calme.matches || premier ? 'auto' : 'smooth' })
  const clair = 1.05 / (lum(p.fond) + .05) > (lum(p.fond) + .05) / .062
  scene.style.setProperty('--encre', clair ? '#fff' : '#2b1a14'); document.documentElement.style.setProperty('--parfum', p.fond); scene.classList.toggle('sombre', !clair)
  $('meta[name=theme-color]').setAttribute('content', p.fond)
  nom.textContent = p.nom; note.innerHTML = `<b>${p.nom}</b> ${p.note}`; ajuste()
  const fond = document.createElement('div'); fond.style.background = p.fond; fonds.append(fond)
  const vieux = [...socle.children] as HTMLElement[]; socle.append(im)
  if (premier || calme.matches) { vieux.forEach(v => v.remove()); [...fonds.children].slice(0, -1).forEach(f => f.remove()); return }
  // la couleur part de la boule touchée, le pot en sort et prend toute la place
  const s = scene.getBoundingClientRect(), r = (de ?? actif).getBoundingClientRect(), b = im.getBoundingClientRect()
  const visible = r.bottom > 0 && r.top < innerHeight, cx = visible ? r.left + r.width / 2 - s.left : s.width / 2, cy = visible ? r.top + r.height / 2 - s.top : s.height
  fond.animate([{ clipPath: `circle(0 at ${cx}px ${cy}px)` }, { clipPath: `circle(${Math.hypot(s.width, s.height)}px at ${cx}px ${cy}px)` }], { duration: 900, easing: 'cubic-bezier(.6,0,.2,1)' }).onfinish = () => { while (fonds.firstChild !== fond && fond.isConnected) fonds.firstChild!.remove() }
  im.animate([{ transform: `translate(${s.left + cx - b.left - b.width / 2}px,${s.top + cy - b.top - b.height / 2}px) scale(.08) rotate(${-14 * sens}deg)`, opacity: 0 }, { opacity: 1, offset: .25 }, { transform: 'none' }], { duration: 850, easing: 'cubic-bezier(.3,.9,.25,1)' })
  vieux.forEach(v => { v.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${-60 * sens}%,18%) scale(.55) rotate(${-10 * sens}deg)`, opacity: 0 }], { duration: 480, easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'forwards' }).onfinish = () => v.remove() })
  nom.animate([{ transform: `translate(calc(-50% + ${8 * sens}vw),0)`, opacity: 0 }, { transform: 'translate(-50%,0)', opacity: 1 }], { duration: 650, easing: 'cubic-bezier(.2,.8,.2,1)' })
}
avance(0); document.fonts.ready.then(ajuste); addEventListener('resize', ajuste)
document.addEventListener('click', e => {
  const b = (e.target as Element).closest<HTMLElement>('[data-avant]'); if (!b) return
  if (!scene.contains(b)) scene.scrollIntoView({ behavior: calme.matches ? 'auto' : 'smooth' })
  avance(ACCUEIL.findIndex(p => p.id === b.dataset.avant), scene.contains(b) ? b : undefined)
})
scene.querySelectorAll<HTMLButtonElement>('[data-sens]').forEach(b => b.onclick = () => avance(ici + Number(b.dataset.sens)))
dock.addEventListener('keydown', e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); avance(ici + d); (dock.children[ici].firstElementChild as HTMLElement).focus({ preventScroll: true }) } })
let x0: number | null = null
scene.addEventListener('touchstart', e => { x0 = (e.target as Element).closest('.dock') ? null : e.touches[0].clientX }, { passive: true })
scene.addEventListener('touchend', e => { if (x0 === null) return; const d = e.changedTouches[0].clientX - x0; if (Math.abs(d) > 50) avance(ici + (d < 0 ? 1 : -1)) })
$('.prendre').onclick = () => { versAtelier(); at.commence('boule', ACCUEIL[ici].id) }

/* ---------- la carte : le panneau touché s'ouvre ---------- */
const pans = [...document.querySelectorAll<HTMLElement>('.pan')]
const deplie = (p: HTMLElement) => pans.forEach(x => { x.classList.toggle('ouvert', x === p); $('.pan-ouvre', x).setAttribute('aria-expanded', String(x === p)); $<HTMLElement>('.pan-bas', x).inert = x !== p })
pans.forEach(p => {
  p.addEventListener('click', () => deplie(p)); p.addEventListener('focusin', () => deplie(p))
  p.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') deplie(p) })
  $<HTMLButtonElement>('.btn', p).onclick = e => { const { zone, id } = (e.currentTarget as HTMLElement).dataset; versAtelier(); at.commence(zone as 'cote', id!) }
})
deplie(pans[0])
$('.panier').onclick = () => at.ouvreTicket()

/* ---------- barre ---------- */
const barre = $('.barre'), liens = [...document.querySelectorAll<HTMLAnchorElement>('.barre nav a')]
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { barre.dataset.section = e.target.id; liens.forEach(l => l.hash === '#' + e.target.id ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current')) } }), { rootMargin: '-6% 0px -93%' })
document.querySelectorAll('main section').forEach(s => io.observe(s))
