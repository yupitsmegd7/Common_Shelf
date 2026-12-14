import { type Book, catalogue, fold } from '../lib/books'
export interface Provider {
  search(q: string): Promise<Book[]>
}
const clean = (s: any) =>
  typeof s === 'string'
    ? s
        .replace(/[<>\u0000-\u001f]/g, '')
        .slice(0, 100)
        .trim()
    : ''
export const local: Provider = {
  async search(q) {
    return catalogue.filter((x) =>
      fold(x.title + ' ' + x.author + ' ' + (x.isbn || '')).includes(fold(q).replace(/(\d)-/g, '$1')),
    )
  },
}
const cache = new Map<string, { until: number; books: Book[] }>()
let after = 0
export const openLibrary: Provider = {
  async search(q) {
    const key = fold(q)
    if ((cache.get(key)?.until || 0) > Date.now()) return cache.get(key)!.books
    const fixture = await local.search(q)
    if (Date.now() < after || q.length < 2) return fixture
    after = Date.now() + 1200
    try {
      const res = await fetch(
        'https://openlibrary.org/search.json?limit=12&fields=key,title,author_name,isbn&q=' +
          encodeURIComponent(q),
        { signal: AbortSignal.timeout(3000), headers: { 'User-Agent': 'CommonShelf/1.0 (book discovery)' } },
      )
      if (res.status === 429) after = Date.now() + 60000
      if (!res.ok) return fixture
      const data: any = await res.json()
      const books = [...fixture]
      for (const row of data.docs.slice(0, 12)) {
        const id = clean(row.key),
          title = clean(row.title),
          author = clean(row.author_name?.[0]),
          isbn = clean(row.isbn?.[0])
        if (
          !/^\/works\/OL\d+W$/.test(id) ||
          !title ||
          !author ||
          books.some((b) => b.id === id || fold(b.title + b.author) === fold(title + author))
        )
          continue
        books.push({ id, title, author, isbn: /^(\d{9}[\dX]|\d{13})$/.test(isbn) ? isbn : '' })
      }
      if (cache.size > 200) cache.delete(cache.keys().next().value!)
      cache.set(key, { until: Date.now() + 3600000, books })
      return books
    } catch {
      return fixture
    }
  },
}
