import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";

// A local D1-compatible adapter for tests and the visual preview. Never uses remote credentials.
export function createLocalD1() {
  const database = new DatabaseSync(":memory:");
  database.exec(readFileSync(new URL("../drizzle/0000_harsh_scorpion.sql", import.meta.url), "utf8"));
  database.exec("CREATE TABLE IF NOT EXISTS demo_sessions (session_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, role TEXT NOT NULL, actor TEXT NOT NULL, person_id TEXT, expires_at TEXT NOT NULL, created_at TEXT NOT NULL)");
  function prepare(sql, params = []) {
    return {
      sql, params,
      bind(...values) { return prepare(sql, values); },
      async first() { return database.prepare(sql).get(...params) ?? null; },
      async all() { return { success: true, results: database.prepare(sql).all(...params) }; },
      async run() { const result = database.prepare(sql).run(...params); return { success: true, meta: result }; },
    };
  }
  return {
    prepare,
    async batch(statements) {
      database.exec("BEGIN");
      try {
        const results = [];
        for (const statement of statements) results.push(await statement.run());
        database.exec("COMMIT");
        return results;
      } catch (error) {
        database.exec("ROLLBACK");
        throw error;
      }
    },
    close() { database.close(); },
  };
}
