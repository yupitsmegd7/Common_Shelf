import { intents, purposes, shelves } from '../lib/books'
import { add, addBooks, day, empty, pair, profile, tag } from './model'

export function seed(now = Date.now()) {
  const d = empty()
  addBooks(d)
  function reader(
    id: string,
    alias: string,
    avatar: number,
    bio: string,
    books: string[],
    genres: string[],
    themes: string[],
    goals: number[],
    langs = ['English'],
    role = 'reader',
  ) {
    const p = profile(d, id, alias, avatar, role)
    Object.assign(p, {
      bio,
      languages: langs,
      intent: goals.map((i) => intents[i]),
      discover: true,
      ready: true,
    })
    for (const [i, book] of books.entries())
      add(d, 'shelf', {
        owner: id,
        book,
        status: shelves[(i + (id === 'fox' ? 1 : 0)) % 4],
        visible: true,
        note: '',
      })
    for (const g of genres) tag(d, id, 'genre', g, true)
    for (const t of themes) tag(d, id, 'theme', t, true)
    return p
  }
  reader(
    'fox',
    'InkFox',
    0,
    'I keep a notebook of suspicious first sentences.',
    ['ackroyd', 'dune', 'winter'],
    ['Classic mysteries', 'Science fiction', 'Speculative fiction'],
    ['Unreliable narrators', 'World-building', 'Political systems', 'Identity'],
    [0, 1, 2],
    ['English', 'Bengali'],
  )
  add(d, 'shelf', {
    owner: 'fox',
    book: 'pride',
    status: 'Finished',
    visible: false,
    note: 'A private margin note.',
  })
  tag(d, 'fox', 'author', 'Agatha Christie', true)
  tag(d, 'fox', 'author', 'Jane Austen', false)
  reader(
    'moon',
    'PaperMoon',
    1,
    'Chapter eight so far. I love comparing alibis and first impressions.',
    ['ackroyd'],
    ['Classic mysteries'],
    ['Unreliable narrators', 'Fair-play mysteries'],
    [0, 1, 2],
  )
  reader(
    'owl',
    'NightOwl',
    2,
    'Looking for company on a slow journey through the desert.',
    ['dune'],
    ['Science fiction', 'Speculative fiction'],
    ['World-building', 'Political systems'],
    [1],
    ['English', 'Hindi'],
  )
  reader(
    'cat',
    'VelvetInk',
    3,
    'Collecting stories that change the way we look at home.',
    ['winter'],
    ['Speculative fiction'],
    ['Identity', 'Political systems', 'World-building'],
    [2],
    ['English', 'Bengali'],
  )
  tag(d, 'moon', 'author', 'Agatha Christie', true)
  tag(d, 'owl', 'author', 'Frank Herbert', true)
  tag(d, 'cat', 'author', 'Ursula K. Le Guin', true)
  reader(
    'birch',
    'BirchSong',
    4,
    'I like a mystery with a map in the front.',
    ['orient'],
    ['Classic mysteries', 'Poetry'],
    ['Fair-play mysteries'],
    [0, 4],
  )
  reader(
    'bear',
    'EmberBear',
    5,
    'Reading worlds I can get lost in.',
    ['earthsea'],
    ['Fantasy', 'Speculative fiction'],
    ['World-building', 'Found family', 'First contact'],
    [4, 3],
  )
  reader(
    'quill',
    'QuietQuill',
    6,
    'Your neighbourhood circle keeper.',
    ['namesake'],
    ['Literary fiction', 'Short stories'],
    ['Memory'],
    [0, 4],
    ['English', 'Bengali'],
    'moderator',
  )
  reader(
    'moss',
    'MossType',
    7,
    'I write about improbable islands.',
    ['earthsea'],
    ['Fantasy'],
    ['Folklore'],
    [3, 4],
  ).accepts = []
  reader('fern', 'FernField', 8, 'Poems first, always.', ['poems'], ['Poetry'], ['Nature'], [0])
  for (const [id, name, description, current, genre, art, people] of [
    [
      'mystery',
      'The Midnight Mysteries',
      'Follow the clues in a different whodunit each month.',
      'The Murder of Roger Ackroyd',
      'Classic mysteries',
      0,
      ['quill', 'moon', 'birch', 'fox'],
    ],
    [
      'orbit',
      'Beyond the Stars',
      'A slow read through the politics and imagined worlds of science fiction.',
      'Dune',
      'Science fiction',
      1,
      ['quill', 'owl', 'cat', 'bear', 'fox'],
    ],
    [
      'magic',
      'The Enchanted Shelf',
      'Maps, myths and magic, with a monthly author conversation.',
      'A Wizard of Earthsea',
      'Fantasy',
      2,
      ['quill', 'moss', 'fern', 'moon', 'bear'],
    ],
    [
      'atelier',
      'The Translation Room',
      'A private workshop for translating one story at a time.',
      'Selected Short Stories',
      'Translation',
      0,
      ['quill', 'cat'],
    ],
  ] as const) {
    add(d, 'circles', {
      id,
      owner: 'quill',
      name,
      description,
      current,
      genre,
      art,
      language: id === 'atelier' ? 'Bengali' : 'English',
      goal: 'Monthly discussions',
      author:
        id === 'mystery'
          ? 'Agatha Christie'
          : id === 'orbit'
            ? 'Frank Herbert'
            : id === 'magic'
              ? 'Ursula K. Le Guin'
              : 'Rabindranath Tagore',
      private: id === 'atelier',
      rules: 'Tag spoilers. Critique the idea and be kind to the reader.',
    })
    people.forEach((user, i) => add(d, 'memberships', { circle: id, user, role: i ? 'member' : 'owner' }))
  }
  const post = (id: string, circle: string, body: string, options: string[] = []) =>
    add(d, 'posts', {
      id,
      owner: 'quill',
      circle,
      body,
      options,
      pinned: true,
      at: now - day,
      spoiler: false,
    })
  post('clue', 'mystery', 'Which detail in the first chapter caught your attention? No reveals, please.')
  post('poll', 'orbit', 'How many chapters should we read each week?', ['One', 'Two', 'Three'])
  post('sea', 'magic', 'This month we’re talking about the names people choose and the names they inherit.')
  post('draft', 'atelier', 'Bring a paragraph in both languages to our next meeting.')
  add(d, 'authors', {
    id: 'moss',
    pen: 'Mira Vale',
    bio: 'Fantasy writer and collector of fictional maps. I write about islands that move when nobody is looking.',
    books: 'The Glass Archipelago, Islands of Salt',
    link: '',
    verified: false,
  })
  add(d, 'sessions_qa', {
    id: 'map',
    owner: 'moss',
    circle: 'magic',
    title: 'How to write an island that feels alive',
    date: 'This month · ongoing discussion',
    open: true,
  })
  add(d, 'posts', {
    id: 'ask',
    qa: 'map',
    circle: 'magic',
    owner: 'fern',
    body: 'Do you draw the map before writing the first scene?',
    at: now - 3600000,
    answer: 'I draw the shoreline first. I let the characters find the roads.',
    options: [],
  })
  function pitch(
    id: string,
    owner: string,
    title: string,
    hook: string,
    description: string,
    help: string,
    genre: string,
    kind: string,
    circle = '',
  ) {
    add(d, 'pitches', {
      id,
      owner,
      title,
      hook,
      description,
      help,
      genre,
      kind,
      circle,
      status: 'published',
      at: now - day,
    })
  }
  pitch(
    'bengal',
    'quill',
    'Bengali stories in translation',
    'Let’s read one Bengali short story in translation every month.',
    'We’ll compare the original and translation where possible. First up is a story by Tagore. All levels of Bengali are welcome.',
    'A co-host and four readers',
    'Short stories',
    'Book club',
  )
  pitch(
    'radio',
    'birch',
    'The Unreliable Narrator',
    'A literary podcast about the stories we almost believed.',
    'Each episode revisits one clue in the first five pages. Bring a book and a question.',
    'An editor and a rotating co-host',
    'Classic mysteries',
    'Literary podcast',
  )
  pitch(
    'atlas',
    'bear',
    'An atlas of impossible places',
    'Help build a collection of travel guides to invented places.',
    'Each writer contributes a single page and a sketch.',
    'Writers and beta readers',
    'Fantasy',
    'Writing collaboration',
  )
  pitch(
    'hidden',
    'cat',
    'Letters from the Hooghly',
    'Test our untitled translation.',
    'Private manuscript excerpt',
    'Bilingual readers',
    'Translation',
    'Translation project',
    'atelier',
  )
  add(d, 'invites', {
    id: 'hello',
    from: 'bear',
    to: 'fox',
    pair: pair('bear', 'fox'),
    context: 'theme:world-building',
    topic: 'World-building',
    purpose: purposes[0],
    at: now - 3600000,
    expires: now + 6 * day,
    status: 'pending',
  })
  return d
}
