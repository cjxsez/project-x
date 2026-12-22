// Exercise real schema, predicates and writes with a local, in-memory SQLite
// database. Wrap each batch in a transaction just like a D1 binding.
import { DatabaseSync } from 'node:sqlite'

export function memoryD1(t) {
  const sqlite = new DatabaseSync(':memory:')
  t.after(() => sqlite.close())

  function prepare(sql, args = {}) {
    const statement = () => sqlite.prepare(sql)
    return {
      bind(...values) {
        return prepare(sql, Object.fromEntries(values.map((value, i) => ['?' + (i + 1), value])))
      },
      first: () => statement().get(args) ?? null,
      run: () => statement().run(args),
      all: () => ({ results: statement().all(args) }),
    }
  }
  const db = {
    prepare,
    async batch(queries) {
      sqlite.exec('BEGIN')
      try {
        const result = queries.map((query) => query.all())
        sqlite.exec('COMMIT')
        return result
      } catch (err) {
        sqlite.exec('ROLLBACK')
        throw err
      }
    },
  }
  return { sqlite, db }
}
