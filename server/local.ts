import { mkdirSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import type { Repository } from './model'
import { seed } from './seed'
export function localRepo(dir = '.commonshelf', reset = false): Repository {
  mkdirSync(dir, { recursive: true })
  const db = new DatabaseSync(dir + '/readers.sqlite')
  db.exec(
    'PRAGMA busy_timeout=4000; PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS snapshot (id INTEGER PRIMARY KEY,revision INTEGER,value TEXT); CREATE TABLE IF NOT EXISTS materials (key TEXT PRIMARY KEY,bytes BLOB)',
  )
  if (reset) db.exec('DELETE FROM snapshot;DELETE FROM materials;')
  db.prepare('INSERT OR IGNORE INTO snapshot VALUES (1,0,?)').run(JSON.stringify(seed()))
  return {
    demo: true,
    localTests: true,
    async read() {
      const row = db.prepare('SELECT * FROM snapshot WHERE id=1').get()!
      return { revision: Number(row.revision), db: JSON.parse(String(row.value)) }
    },
    async commit(old, next) {
      return (
        db
          .prepare('UPDATE snapshot SET value=?,revision=revision+1 WHERE id=1 AND revision=?')
          .run(JSON.stringify(next), old.revision).changes === 1
      )
    },
    async put(k, b) {
      db.prepare('INSERT INTO materials VALUES(?,?)').run(k, b)
    },
    async get(k) {
      const row = db.prepare('SELECT bytes FROM materials WHERE key=?').get(k)
      return row ? new Uint8Array(row.bytes as Uint8Array).buffer : null
    },
    async remove(k) {
      db.prepare('DELETE FROM materials WHERE key=?').run(k)
    },
  }
}
