// ------------------------------------------------------------------
//  Tout ce que le gérant peut vouloir changer se trouve dans ce fichier.
// ------------------------------------------------------------------

/** Passer à true quand Glacimo a validé les prix ci-dessous : la mention « prix indicatifs » disparaît. */
export const PRIX_CONFIRMES = false

/**
 * Numéro qui reçoit les commandes WhatsApp (indicatif compris) : celui de Glacimo.
 * Pour des essais, le réglage VITE_WHATSAPP (fichier .env.local ou Vercel) le remplace sans toucher au code.
 */
export const WHATSAPP = (import.meta.env.VITE_WHATSAPP || '22794958383').replace(/\D/g, '')

export const PRIX = { boule: 500 }

export interface Option { id: string; nom: string; prix: number }
export interface Support extends Option { max: number }

export const SUPPORTS: Support[] = [
  { id: 'pot', nom: 'Pot', prix: 0, max: 4 },
  { id: 'cornet', nom: 'Cornet', prix: 0, max: 3 },
  { id: 'gaufre', nom: 'Gaufre', prix: 1000, max: 3 },
]
export const NAPPAGES: Option[] = [
  { id: 'chocolat', nom: 'Chocolat', prix: 200 },
  { id: 'caramel', nom: 'Caramel', prix: 200 },
  { id: 'fraise', nom: 'Fraise', prix: 200 },
]
export const GARNITURES: Option[] = [
  { id: 'vermicelles', nom: 'Vermicelles', prix: 100 },
  { id: 'noisettes', nom: 'Noisettes', prix: 200 },
  { id: 'biscuits', nom: 'Biscuit', prix: 200 },
  { id: 'chantilly', nom: 'Chantilly', prix: 300 },
  { id: 'cerise', nom: 'Cerise', prix: 100 },
]
export const COTES: Option[] = [
  { id: 'esquimau', nom: 'Esquimau', prix: 500 },
  { id: 'granite', nom: 'Granité', prix: 1000 },
  { id: 'tiramisu', nom: 'Tiramisu', prix: 1500 },
]

/** `fond` : couleur qui envahit l'accueil quand le parfum est mis en avant. */
export interface Parfum { id: string; nom: string; note: string; fond: string }
/** Les vingt parfums publiés par Glacimo sur sa page Facebook. */
export const PARFUMS: Parfum[] = [
  { id: 'amarena', nom: 'Amarena', note: 'Crème et cerises griottes', fond: '#c2385d' },
  { id: 'bissap', nom: 'Bissap Citron Gingembre', note: 'Sorbet naturel', fond: '#f2a7b8' },
  { id: 'vanille', nom: 'Vanille', note: 'Aux grains de gousse', fond: '#2a8a81' },
  { id: 'popcorn-caramel', nom: 'Popcorn Caramel', note: 'Soufflé et coulant', fond: '#c25c14' },
  { id: 'bubble-gum', nom: 'Bubble Gum', note: 'Rose, comme il se doit', fond: '#b5245f' },
  { id: 'nutella', nom: 'Nutella', note: 'Noisette et cacao', fond: '#f0c08a' },
  { id: 'citron', nom: 'Sorbet Citron', note: 'Sorbet naturel', fond: '#20774b' },
  { id: 'mastixa', nom: 'Mastixa', note: 'Nappée de coulis de fraise', fond: '#dd5560' },
  { id: 'tiramisu', nom: 'Tiramisù', note: 'Café, crème, cacao', fond: '#8a5a3a' },
  { id: 'ricotta-fraise', nom: 'Ricotta Fraise', note: 'Fromage frais et fraise', fond: '#dc5f78' },
  { id: 'chocolat', nom: 'Chocolat', note: 'Au lait', fond: '#f3b7a0' },
  { id: 'chocolat-noir', nom: 'Chocolat Noir', note: 'Intense', fond: '#e8c7a4' },
  { id: 'americana', nom: 'Americana', note: 'Crème et copeaux de chocolat', fond: '#5c3524' },
  { id: 'brownies', nom: 'Brownies', note: 'Avec de vrais morceaux', fond: '#eab58f' },
  { id: 'cheesecake-caramel', nom: 'Cheesecake Caramel', note: 'Biscuit et caramel', fond: '#cf7419' },
  { id: 'tarte-aux-pommes', nom: 'Tarte aux Pommes', note: 'Pommes fondantes, pâte dorée', fond: '#6f9738' },
  { id: 'cafe-praline', nom: 'Café Praliné', note: 'Café et éclats pralinés', fond: '#f1d3a3' },
  { id: 'kinder-maxi', nom: 'Kinder Maxi', note: 'Lait et chocolat', fond: '#d4432b' },
  { id: 'kinder-cereales', nom: 'Kinder Céréales', note: 'Céréales croustillantes', fond: '#d97f14' },
  { id: 'chocolat-mars', nom: 'Chocolat Mars', note: 'Caramel et chocolat', fond: '#f2b441' },
]
export const parfum = (id: string) => PARFUMS.find(p => p.id === id)!

/** Les dix parfums mis en avant sur l'accueil. Chacun a besoin de son image public/img/hero_<id>.webp. */
export const ACCUEIL = ['amarena', 'bissap', 'vanille', 'popcorn-caramel', 'bubble-gum', 'nutella', 'citron', 'mastixa', 'chocolat', 'tiramisu'].map(parfum)

export const fcfa = (n: number) => n.toLocaleString('fr-FR').replace(/\u202f|\u00a0/g, ' ') + ' F'
