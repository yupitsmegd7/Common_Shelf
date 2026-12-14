export type Taste = { genre: string[]; book: string[]; theme: string[]; author: string[]; intent: string[] }
export const dimensions = ['genre', 'book', 'theme', 'author', 'intent'] as const
export type Dimension = (typeof dimensions)[number]
const weights: Record<Dimension, number> = { genre: 35, book: 30, theme: 15, author: 10, intent: 10 }
export function measure(a: Taste, b: Taste) {
  const shared = {} as Taste
  let points = 0,
    available = 0
  for (const k of dimensions) {
    const left = new Set(a[k]),
      right = new Set(b[k])
    shared[k] = [...left].filter((v) => right.has(v))
    if (!left.size || !right.size) continue
    points += (weights[k] * shared[k].length) / new Set([...left, ...right]).size
    available += weights[k]
  }
  return {
    score: available ? points / available : 0,
    shared,
    qualified: !!(shared.genre.length || shared.book.length || shared.author.length || shared.theme.length),
  }
}
