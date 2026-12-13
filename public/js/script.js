"use strict";
const $ = (id) => document.getElementById(id);
const localDate = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
let month = new Date();
month.setDate(1);
let editing = null,
  goalTitle = "",
  deleting = null,
  generation = 0;
function element(tag, text, className) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (className) el.className = className;
  return el;
}
function button(text, handler, label) {
  const b = element("button", text, "secondary");
  b.type = "button";
  if (label) b.setAttribute("aria-label", label);
  b.addEventListener("click", handler);
  return b;
}
async function api(url, method = "GET", data) {
  const options = { method };
  if (data !== undefined) {
    options.headers = { "Content-Type": "application/json" };
    options.body = JSON.stringify(data);
  }
  const res = await fetch(url, options);
  const result = await res.json();
  if (!res.ok) throw new Error(result.error || `HTTP ${res.status}`);
  return result;
}
function showStatus(message = "", error = false) {
  $("status").textContent = message;
  $("status").classList.toggle("error", error);
}
function renderLogs(logs) {
  $("logs").replaceChildren();
  $("count").textContent = `${logs.length} records`;
  if (!logs.length) {
    const tr = element("tr");
    const td = element(
      "td",
      "No reading records in this period. Add your first session.",
    );
    td.colSpan = 4;
    tr.append(td);
    $("logs").append(tr);
    return;
  }
  for (const log of logs) {
    const tr = element("tr"),
      book = element("td");
    book.append(element("strong", log.book_title), element("small", log.notes));
    const actions = element("td"),
      group = element("div", undefined, "actions");
    group.append(
      button(
        "Edit",
        () => openRecord(log),
        `Edit ${log.book_title} on ${log.date}`,
      ),
      button(
        "Delete",
        () => openDelete(log),
        `Delete ${log.book_title} on ${log.date}`,
      ),
    );
    actions.append(group);
    tr.append(
      book,
      element("td", log.date),
      element("td", log.pages_read),
      actions,
    );
    $("logs").append(tr);
  }
}
function renderProgress(books) {
  $("progress").replaceChildren();
  if (!books.length)
    $("progress").append(
      element(
        "p",
        "Your book progress will appear after your first session.",
        "muted",
      ),
    );
  for (const book of books) {
    const card = element("article", undefined, "book"),
      head = element("div", undefined, "section-head");
    head.append(
      element("h3", book.book_title),
      button(
        book.total_pages ? "Edit goal" : "Set goal",
        () => openGoal(book),
        `Set page goal for ${book.book_title}`,
      ),
    );
    card.append(head);
    const p = element("progress");
    p.max = book.total_pages || Math.max(book.pages, 1);
    p.value = book.total_pages ? Math.min(book.pages, book.total_pages) : 0;
    p.setAttribute("aria-label", `Reading progress for ${book.book_title}`);
    card.append(
      element(
        "p",
        book.total_pages
          ? `${book.pages} / ${book.total_pages} pages · ${Math.round((book.pages / book.total_pages) * 100)}% of goal`
          : `${book.pages} pages logged · set a goal to measure progress`,
        "muted",
      ),
      p,
    );
    $("progress").append(card);
  }
}
function renderCalendar(logs, displayMonth) {
  const y = displayMonth.getFullYear(),
    m = displayMonth.getMonth();
  const totals = new Map();
  for (const log of logs)
    totals.set(log.date, (totals.get(log.date) || 0) + log.pages_read);
  $("month-label").textContent = displayMonth.toLocaleDateString("en", {
    month: "long",
    year: "numeric",
  });
  $("calendar").replaceChildren();
  for (const day of ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"])
    $("calendar").append(element("span", day, "weekday"));
  const offset = (new Date(y, m, 1).getDay() + 6) % 7;
  for (let i = 0; i < offset; i++) $("calendar").append(element("span"));
  for (let day = 1; day <= new Date(y, m + 1, 0).getDate(); day++) {
    const key = localDate(new Date(y, m, day)),
      pages = totals.get(key) || 0;
    const cell = element(
      "div",
      undefined,
      `day${pages ? " active" : ""}${key === localDate() ? " today" : ""}`,
    );
    cell.append(element("span", day));
    if (pages) cell.append(element("small", `${pages} p`));
    cell.setAttribute("aria-label", `${key}: ${pages} pages read`);
    $("calendar").append(cell);
  }
}
async function refresh(message = "") {
  const token = ++generation,
    displayMonth = new Date(month),
    query = new URLSearchParams({
      period: $("period").value,
      date: $("anchor").value,
    }),
    calQuery = new URLSearchParams({
      period: "month",
      date: localDate(displayMonth),
    });
  try {
    const [logs, stats, calendar] = await Promise.all([
      api(`/api/reading?${query}`),
      api(`/api/reading/stats?${query}`),
      api(`/api/reading?${calQuery}`),
    ]);
    if (token !== generation) return;
    for (const key of ["pages", "books", "days", "records"])
      $(key).textContent = stats[key];
    renderLogs(logs);
    renderProgress(stats.book_progress);
    renderCalendar(calendar, displayMonth);
    showStatus(message);
  } catch (err) {
    if (token === generation)
      showStatus(`Unable to load records: ${err.message}`, true);
  }
}
function openRecord(log = null) {
  editing = log?.id ?? null;
  $("record-title").textContent = log
    ? "Edit reading record"
    : "Add reading record";
  $("book-title").value = log?.book_title ?? "";
  $("pages-read").value = log?.pages_read ?? "";
  $("reading-date").value = log?.date ?? localDate();
  $("notes").value = log?.notes ?? "";
  $("form-error").textContent = "";
  $("record-dialog").showModal();
}
function openGoal(book) {
  goalTitle = book.book_title;
  $("goal-book").textContent = goalTitle;
  $("total-pages").value = book.total_pages ?? "";
  $("goal-error").textContent = "";
  $("goal-dialog").showModal();
}
function openDelete(log) {
  deleting = log.id;
  $("delete-text").textContent =
    `Remove the reading session for ${log.book_title} on ${log.date}?`;
  $("delete-error").textContent = "";
  $("delete-dialog").showModal();
}
async function submit(form, errorId, action) {
  const submitter = form.querySelector("button[type=submit]");
  if (submitter.disabled) return;
  submitter.disabled = true;
  $(errorId).textContent = "";
  try {
    await action();
  } catch (err) {
    $(errorId).textContent = err.message;
  } finally {
    submitter.disabled = false;
  }
}
$("record-form").addEventListener("submit", (event) => {
  event.preventDefault();
  submit(event.currentTarget, "form-error", async () => {
    const data = {
      book_title: $("book-title").value.trim(),
      pages_read: $("pages-read").valueAsNumber,
      date: $("reading-date").value,
      notes: $("notes").value,
    };
    if (!data.book_title) throw new Error("Enter a book title.");
    await api(
      editing === null ? "/api/reading" : `/api/reading/${editing}`,
      editing === null ? "POST" : "PUT",
      data,
    );
    $("record-dialog").close();
    await refresh("Reading record saved.");
  });
});
$("goal-form").addEventListener("submit", (event) => {
  event.preventDefault();
  submit(event.currentTarget, "goal-error", async () => {
    await api("/api/goals", "PUT", {
      book_title: goalTitle,
      total_pages: $("total-pages").valueAsNumber,
    });
    $("goal-dialog").close();
    await refresh("Book goal saved.");
  });
});
$("confirm-delete").addEventListener("click", async () => {
  const b = $("confirm-delete");
  b.disabled = true;
  try {
    await api(`/api/reading/${deleting}`, "DELETE");
    $("delete-dialog").close();
    await refresh("Reading record deleted.");
  } catch (err) {
    $("delete-error").textContent = err.message;
  } finally {
    b.disabled = false;
  }
});
for (const b of document.querySelectorAll(".close"))
  b.addEventListener("click", () => b.closest("dialog").close());
$("add").addEventListener("click", () => openRecord());
$("anchor").value = localDate();
$("period").addEventListener("change", () => refresh());
$("anchor").addEventListener("change", () => {
  if ($("anchor").value) {
    month = new Date($("anchor").value + "T00:00:00");
    month.setDate(1);
    refresh();
  }
});
$("prev").addEventListener("click", () => {
  month.setMonth(month.getMonth() - 1);
  refresh();
});
$("next").addEventListener("click", () => {
  month.setMonth(month.getMonth() + 1);
  refresh();
});
function theme(dark) {
  document.body.classList.toggle("dark", dark);
  $("theme").textContent = dark ? "Light mode" : "Dark mode";
  $("theme").setAttribute("aria-pressed", String(dark));
}
try {
  theme(localStorage.getItem("folio-theme") === "dark");
} catch {
  theme(false);
}
$("theme").addEventListener("click", () => {
  const dark = !document.body.classList.contains("dark");
  theme(dark);
  try {
    localStorage.setItem("folio-theme", dark ? "dark" : "light");
  } catch {}
});
refresh();
