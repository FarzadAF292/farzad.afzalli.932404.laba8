const { DatabaseSync } = require("node:sqlite");
const path = require("node:path");
const fs = require("node:fs");
function openDatabase(filename = path.join(__dirname, "database.db")) {
  const db = new DatabaseSync(filename);
  db.exec(fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8"));
  return db;
}
module.exports = { openDatabase };
