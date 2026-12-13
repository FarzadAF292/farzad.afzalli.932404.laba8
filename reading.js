// Validate dates without allowing JavaScript to normalize invalid calendar dates.
function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const date = new Date(value + "T00:00:00Z");
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}
function validateLog(data) {
  if (!data || typeof data !== "object" || Array.isArray(data))
    return "Invalid request body";
  if (
    typeof data.book_title !== "string" ||
    !data.book_title.trim() ||
    data.book_title.length > 200
  )
    return "Enter a book title (1–200 characters).";
  if (
    !Number.isSafeInteger(data.pages_read) ||
    data.pages_read <= 0 ||
    data.pages_read > 1000000
  )
    return "Pages read must be a positive whole number (up to 1,000,000).";
  if (!validDate(data.date)) return "Enter a valid reading date.";
  if (
    data.notes !== undefined &&
    (typeof data.notes !== "string" || data.notes.length > 2000)
  )
    return "Notes must be text (up to 2,000 characters).";
  return null;
}
function periodRange(period = "all", anchor) {
  if (!["all", "week", "month"].includes(period))
    throw new Error("Invalid period");
  if (period === "all") return null;
  if (!validDate(anchor)) throw new Error("Invalid date");
  const start = new Date(anchor + "T00:00:00Z");
  const end = new Date(start);
  if (period === "week") {
    start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
    end.setTime(start.getTime());
    end.setUTCDate(end.getUTCDate() + 6);
  } else {
    start.setUTCDate(1);
    end.setUTCMonth(end.getUTCMonth() + 1, 0);
  }
  return [start.toISOString().slice(0, 10), end.toISOString().slice(0, 10)];
}
function createRepository(db) {
  const get = (id) =>
    db.prepare("SELECT * FROM reading_logs WHERE id = ?").get(id) || null;
  function list(range) {
    return range
      ? db
          .prepare(
            "SELECT * FROM reading_logs WHERE date BETWEEN ? AND ? ORDER BY date DESC, id DESC",
          )
          .all(...range)
      : db
          .prepare("SELECT * FROM reading_logs ORDER BY date DESC, id DESC")
          .all();
  }
  function create(data) {
    const result = db
      .prepare(
        "INSERT INTO reading_logs (book_title,pages_read,date,notes) VALUES (?,?,?,?)",
      )
      .run(
        data.book_title.trim(),
        data.pages_read,
        data.date,
        data.notes || "",
      );
    return get(result.lastInsertRowid);
  }
  function update(id, data) {
    const result = db
      .prepare(
        "UPDATE reading_logs SET book_title=?,pages_read=?,date=?,notes=? WHERE id=?",
      )
      .run(
        data.book_title.trim(),
        data.pages_read,
        data.date,
        data.notes || "",
        id,
      );
    return result.changes ? get(id) : null;
  }
  function remove(id) {
    return (
      db.prepare("DELETE FROM reading_logs WHERE id=?").run(id).changes > 0
    );
  }
  function stats(range) {
    const where = range ? " WHERE date BETWEEN ? AND ?" : "";
    const args = range || [];
    const summary = db
      .prepare(
        "SELECT COALESCE(SUM(pages_read),0) AS pages, COUNT(DISTINCT book_title) AS books, COUNT(DISTINCT date) AS days, COUNT(*) AS records FROM reading_logs" +
          where,
      )
      .get(...args);
    // Book progress is lifetime progress, independent of the selected statistics period.
    const books = db
      .prepare(
        "SELECT l.book_title, SUM(l.pages_read) AS pages, g.total_pages FROM reading_logs l LEFT JOIN book_goals g ON l.book_title=g.book_title GROUP BY l.book_title,g.total_pages ORDER BY pages DESC, l.book_title",
      )
      .all();
    return { ...summary, book_progress: books };
  }
  function setGoal(title, total) {
    db.prepare(
      "INSERT INTO book_goals(book_title,total_pages) VALUES (?,?) ON CONFLICT(book_title) DO UPDATE SET total_pages=excluded.total_pages",
    ).run(title, total);
  }
  return { list, get, create, update, remove, stats, setGoal };
}
module.exports = { validDate, validateLog, periodRange, createRepository };
