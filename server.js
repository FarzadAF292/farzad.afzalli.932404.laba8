const express = require("express");
const path = require("node:path");
const { openDatabase } = require("./database");
const { createRepository, validateLog, periodRange } = require("./reading");
function createApp(db) {
  const app = express();
  const reading = createRepository(db);
  app.use(express.json({ limit: "32kb" }));
  app.use(express.static(path.join(__dirname, "public")));
  function range(req, res, next) {
    try {
      req.range = periodRange(req.query.period, req.query.date);
      next();
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
  }
  function id(req, res, next) {
    req.noteId = Number(req.params.id);
    if (
      !/^\d+$/.test(req.params.id) ||
      !Number.isSafeInteger(req.noteId) ||
      req.noteId <= 0
    )
      return res.status(400).json({ error: "Invalid record ID" });
    next();
  }
  function validate(req, res, next) {
    const error = validateLog(req.body);
    if (error) return res.status(400).json({ error });
    next();
  }
  app.get("/api/reading", range, (req, res) =>
    res.json(reading.list(req.range)),
  );
  app.get("/api/reading/stats", range, (req, res) =>
    res.json(reading.stats(req.range)),
  );
  app.post("/api/reading", validate, (req, res) =>
    res.status(201).json(reading.create(req.body)),
  );
  app.put("/api/reading/:id", id, validate, (req, res) => {
    const log = reading.update(req.noteId, req.body);
    if (!log)
      return res.status(404).json({ error: "Reading record not found" });
    res.json(log);
  });
  app.delete("/api/reading/:id", id, (req, res) => {
    if (!reading.remove(req.noteId))
      return res.status(404).json({ error: "Reading record not found" });
    res.json({ message: "Reading record deleted" });
  });
  app.put("/api/goals", (req, res) => {
    const { book_title, total_pages } = req.body || {};
    if (
      typeof book_title !== "string" ||
      !book_title.trim() ||
      book_title.length > 200 ||
      !Number.isSafeInteger(total_pages) ||
      total_pages <= 0 ||
      total_pages > 1000000
    )
      return res
        .status(400)
        .json({ error: "Enter a valid book title and positive page goal." });
    reading.setGoal(book_title.trim(), total_pages);
    res.json({ book_title: book_title.trim(), total_pages });
  });
  app.use("/api", (req, res) =>
    res.status(404).json({ error: "API route not found" }),
  );
  app.use((err, req, res, next) => {
    if (err.status === 400 || err.status === 413)
      return res.status(err.status).json({
        error:
          err.status === 413 ? "Request is too large" : "Invalid JSON body",
      });
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  });
  return app;
}
if (require.main === module) {
  const db = openDatabase();
  const port = process.env.PORT || 3001;
  createApp(db).listen(port, () =>
    console.log(`Reading Tracker: http://localhost:${port}`),
  );
}
module.exports = { createApp };
