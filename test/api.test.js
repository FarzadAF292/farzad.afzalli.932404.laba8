const { test } = require("node:test");
const assert = require("node:assert/strict");
const { openDatabase } = require("../database");
const { createApp } = require("../server");
test("HTTP API: CRUD, filters, goals and errors", async () => {
  const db = openDatabase(":memory:");
  const server = createApp(db).listen(0, "127.0.0.1");
  try {
    await new Promise((resolve, reject) => {
      server.once("listening", resolve);
      server.once("error", reject);
    });
    const base = `http://127.0.0.1:${server.address().port}`;
    async function request(path, method = "GET", body) {
      const res = await fetch(base + path, {
        method,
        headers:
          body === undefined ? {} : { "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      return [res.status, await res.json()];
    }
    const data = {
      book_title: "Clean Code",
      pages_read: 20,
      date: "2026-12-10",
      notes: "Chapter 1",
    };
    assert.deepEqual(await request("/api/reading"), [200, []]);
    const [status, record] = await request("/api/reading", "POST", data);
    assert.equal(status, 201);
    const url = "/api/reading/" + record.id;
    assert.equal(
      (await request(url, "PUT", { ...data, pages_read: 30 }))[1].pages_read,
      30,
    );
    assert.equal(
      (await request("/api/reading?period=week&date=2026-12-13"))[1].length,
      1,
    );
    assert.equal(
      (await request("/api/reading?period=month&date=2026-11-01"))[1].length,
      0,
    );
    assert.equal(
      (
        await request("/api/goals", "PUT", {
          book_title: "Clean Code",
          total_pages: 200,
        })
      )[0],
      200,
    );
    const stats = (await request("/api/reading/stats"))[1];
    assert.equal(stats.pages, 30);
    assert.equal(stats.book_progress[0].total_pages, 200);
    assert.equal(
      (await request("/api/reading", "POST", { ...data, pages_read: 0 }))[0],
      400,
    );
    assert.equal((await request("/api/reading?period=bad"))[0], 400);
    assert.equal((await request("/api/reading/abc", "DELETE"))[0], 400);
    assert.equal((await request(url, "DELETE"))[0], 200);
    assert.equal((await request(url, "DELETE"))[0], 404);
    assert.equal((await request(url, "PUT", data))[0], 404);
    assert.equal((await fetch(base + "/")).status, 200);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    db.close();
  }
});
