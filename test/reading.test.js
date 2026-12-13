const { test } = require("node:test");
const assert = require("node:assert/strict");
const { openDatabase } = require("../database");
const { createRepository, validateLog, periodRange } = require("../reading");
const log = {
  book_title: "Clean Code",
  pages_read: 20,
  date: "2026-12-10",
  notes: "Chapter 1",
};
test("CRUD, exact ID, empty list", () => {
  const db = openDatabase(":memory:");
  try {
    const r = createRepository(db);
    assert.equal(r.list().length, 0);
    const a = r.create(log);
    assert.equal(r.get(a.id).pages_read, 20);
    assert.equal(r.update(a.id, { ...log, pages_read: 30 }).pages_read, 30);
    assert.equal(r.update(999, log), null);
    assert.equal(r.remove(a.id), true);
    assert.equal(r.remove(a.id), false);
    assert.equal(r.list().length, 0);
  } finally {
    db.close();
  }
});
test("validation", () => {
  assert.equal(validateLog(log), null);
  for (const data of [
    { ...log, pages_read: 0 },
    { ...log, pages_read: -1 },
    { ...log, pages_read: 1.5 },
    { ...log, date: "2026-02-30" },
    { ...log, book_title: " " },
    { ...log, pages_read: "20" },
  ])
    assert.ok(validateLog(data));
});
test("week and month boundaries", () => {
  assert.deepEqual(periodRange("week", "2026-12-13"), [
    "2026-12-07",
    "2026-12-13",
  ]);
  assert.deepEqual(periodRange("month", "2026-02-12"), [
    "2026-02-01",
    "2026-02-28",
  ]);
  assert.deepEqual(periodRange("week", "2026-01-01"), [
    "2025-12-29",
    "2026-01-04",
  ]);
  assert.throws(() => periodRange("bad", "2026-12-13"));
});
test("filtering, aggregate totals, goals", () => {
  const db = openDatabase(":memory:");
  try {
    const r = createRepository(db);
    r.create(log);
    r.create({ ...log, date: "2026-12-12", pages_read: 30 });
    r.create({
      ...log,
      date: "2026-11-30",
      book_title: "Another book",
      pages_read: 10,
    });
    r.setGoal("Clean Code", 200);
    const range = periodRange("week", "2026-12-13");
    assert.equal(r.list(range).length, 2);
    const s = r.stats(range);
    assert.equal(s.pages, 50);
    assert.equal(s.books, 1);
    assert.equal(s.days, 2);
    assert.equal(s.records, 2);
    assert.equal(s.book_progress[0].total_pages, 200);
    assert.equal(r.stats(null).pages, 60);
  } finally {
    db.close();
  }
});
test("file persistence", () => {
  const fs = require("node:fs"),
    os = require("node:os"),
    path = require("node:path");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "folio-"));
  try {
    const file = path.join(dir, "test.db");
    let db = openDatabase(file);
    createRepository(db).create(log);
    db.close();
    db = openDatabase(file);
    assert.equal(createRepository(db).list().length, 1);
    db.close();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
