export const brand = 'CommonShelf'
export type Book = {
  id: string
  title: string
  author: string
  isbn?: string
  art?: number
  genres?: string[]
}
export const catalogue: Book[] = [
  {
    id: 'ackroyd',
    title: 'The Murder of Roger Ackroyd',
    author: 'Agatha Christie',
    isbn: '9780062073563',
    art: 0,
    genres: ['Classic mysteries', 'Mystery'],
  },
  {
    id: 'dune',
    title: 'Dune',
    author: 'Frank Herbert',
    isbn: '9780441172719',
    art: 1,
    genres: ['Science fiction', 'Speculative fiction'],
  },
  {
    id: 'winter',
    title: 'The Left Hand of Darkness',
    author: 'Ursula K. Le Guin',
    isbn: '9780441478125',
    art: 2,
    genres: ['Speculative fiction', 'Science fiction'],
  },
  {
    id: 'earthsea',
    title: 'A Wizard of Earthsea',
    author: 'Ursula K. Le Guin',
    isbn: '9780547773742',
    art: 3,
    genres: ['Fantasy'],
  },
  {
    id: 'pride',
    title: 'Pride and Prejudice',
    author: 'Jane Austen',
    isbn: '9780141439518',
    art: 4,
    genres: ['Classics', 'Romance'],
  },
  {
    id: 'namesake',
    title: 'The Namesake',
    author: 'Jhumpa Lahiri',
    isbn: '9780618485222',
    art: 5,
    genres: ['Literary fiction'],
  },
  {
    id: 'orient',
    title: 'Murder on the Orient Express',
    author: 'Agatha Christie',
    isbn: '9780062693662',
    genres: ['Classic mysteries'],
  },
  { id: 'sea', title: 'The Sea of Monsters', author: 'Rick Riordan', genres: ['Fantasy'] },
  {
    id: 'bengal',
    title: 'Selected Short Stories',
    author: 'Rabindranath Tagore',
    genres: ['Short stories', 'Translation'],
  },
  {
    id: 'gardens',
    title: 'The Garden of Forking Paths',
    author: 'Jorge Luis Borges',
    genres: ['Short stories'],
  },
  { id: 'andromeda', title: 'The Andromeda Strain', author: 'Michael Crichton', genres: ['Science fiction'] },
  { id: '1984', title: '1984', author: 'George Orwell', genres: ['Speculative fiction'] },
  { id: 'poems', title: 'Gitanjali', author: 'Rabindranath Tagore', genres: ['Poetry'] },
  { id: 'beloved', title: 'Beloved', author: 'Toni Morrison', genres: ['Literary fiction'] },
  { id: 'fellowship', title: 'The Fellowship of the Ring', author: 'J. R. R. Tolkien', genres: ['Fantasy'] },
]
export const genres = [
  'Classic mysteries',
  'Science fiction',
  'Speculative fiction',
  'Fantasy',
  'Mystery',
  'Literary fiction',
  'Poetry',
  'Classics',
  'Short stories',
  'Translation',
  'Romance',
  'Nonfiction',
  'History',
  'Horror',
  'Philosophy',
  'Memoir',
]
export const themes = [
  'Unreliable narrators',
  'World-building',
  'Political systems',
  'Fair-play mysteries',
  'Found family',
  'Time travel',
  'Identity',
  'Coming of age',
  'Folklore',
  'First contact',
  'Memory',
  'Nature',
]
export const intents = [
  'Book discussions',
  'Buddy reading',
  'Recommendations',
  'Writing feedback',
  'Finding collaborators',
]
export const purposes = [
  'Spoiler-free discussion',
  'Discuss the ending',
  'Read together',
  'Exchange feedback',
  'Share recommendations',
  'Explore a collaboration',
]
export const purposeIntent = [0, 0, 1, 3, 2, 4]
export const shelves = ['Reading', 'Finished', 'Want to read', 'Favourites']
export const kinds = [
  'Book club',
  'Writing collaboration',
  'Literary podcast',
  'Translation project',
  'Beta reading',
  'Original story',
]
export const fold = (v: string) => v.trim().replace(/\s+/g, ' ').normalize('NFKC').toLowerCase()
export const names = (v: string[]) => new Intl.ListFormat('en', { type: 'conjunction' }).format(v)
export const list = (v: string) =>
  v
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
export const promptFor = (label: string) =>
  /ackroyd|narrator|myster/i.test(label)
    ? 'What makes you trust a narrator?'
    : /dune|world-building|earthsea|fantasy/i.test(label)
      ? 'Which detail makes a fictional world feel real to you?'
      : /translat|fiction|writing/i.test(label)
        ? 'Is there a phrase you wish you could read in the original language?'
        : 'Which character would tell this story differently?'
