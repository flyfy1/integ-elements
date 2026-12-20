// Other Integ Life sites. Shared by the app (Sister.tsx) and scripts/prerender.ts (static <footer>, llms.txt, JSON-LD).
// `id` is the closed enum sent as the GA `sister_click {site}` parameter.
import type { Lang } from './locales.ts'
export type SisterId = 'home' | 'games' | 'visual' | 'lab' | 'knock' | 'purr' | 'smash'
export type Sister = { id: SisterId; url: string; en: string; zh: string; ja: string; es: string; id_l: string; about: string }
export const SISTER_TITLE: Record<Lang, string> = {
  en: 'More from Integ Life',
  zh: 'Integ Life 的其他作品',
  ja: 'Integ Life のほかの作品',
  es: 'Más de Integ Life',
  id: 'Lainnya dari Integ Life',
}
export const sisterName = (s: Sister, l: Lang) => (l === 'id' ? s.id_l : s[l])
export const SISTERS: readonly Sister[] = [
  { id: 'home', url: 'https://integ.life/', en: 'Integ Life', zh: 'Integ Life 主页', ja: 'Integ Life ホーム', es: 'Integ Life', id_l: 'Integ Life', about: 'Integ Life home: one identity, many tools' },
  { id: 'games', url: 'https://games.integ.life/', en: 'Games & tiny toys', zh: '小游戏和解压玩具', ja: 'ミニゲーム＆トイ', es: 'Juegos y juguetes', id_l: 'Gim & mainan mini', about: 'Integ Games: small browser games and tiny stress-relief toys' },
  { id: 'visual', url: 'https://knowledge.integ.life/', en: 'Knowledge Graph', zh: '知识图谱', ja: 'ナレッジグラフ', es: 'Grafo de conocimiento', id_l: 'Graf Pengetahuan', about: 'Knowledge Graph (知识图谱): interactive pages that explain hard ideas with pictures you can play with' },
  { id: 'lab', url: 'https://lab.integ.life/?from=elements', en: 'Lab: new experiments', zh: '实验室：新玩意儿', ja: 'ラボ：実験室', es: 'Laboratorio', id_l: 'Lab: eksperimen', about: 'Integ Lab: new small web toys, puzzles, visual essays and tools' },
  { id: 'knock', url: 'https://knock.integ.life/', en: 'Knock on Wood', zh: '敲木鱼', ja: '木魚をたたく', es: 'Toca madera', id_l: 'Ketuk kayu', about: 'Tap a wooden fish. Merit +1' },
  { id: 'purr', url: 'https://purr.integ.life/', en: 'Lap Cat', zh: '撸猫', ja: 'ひざの上の猫', es: 'Gato en el regazo', id_l: 'Kucing pangkuan', about: 'Pet a soft, purring cat on your screen' },
  { id: 'smash', url: 'https://smash.integ.life/', en: 'Glass Smash', zh: '砸玻璃', ja: 'ガラス割り', es: 'Romper cristal', id_l: 'Pecahkan kaca', about: 'Smash a pane of glass with the word you hate written on it' },
]
