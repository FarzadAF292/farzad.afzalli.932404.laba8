CREATE TABLE IF NOT EXISTS reading_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  book_title TEXT NOT NULL CHECK(length(trim(book_title)) > 0),
  pages_read INTEGER NOT NULL CHECK(typeof(pages_read) = 'integer' AND pages_read > 0),
  date TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_reading_date ON reading_logs(date);
-- A separate table keeps a single configurable page goal per book.
CREATE TABLE IF NOT EXISTS book_goals (
  book_title TEXT PRIMARY KEY,
  total_pages INTEGER NOT NULL CHECK(typeof(total_pages) = 'integer' AND total_pages > 0)
);
