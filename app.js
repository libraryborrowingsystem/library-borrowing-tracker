const form = document.querySelector("#book-form");
const titleInput = document.querySelector("#book-title");
const authorInput = document.querySelector("#book-author");
const searchInput = document.querySelector("#search-input");
const bookList = document.querySelector("#book-list");
const totalCount = document.querySelector("#total-count");
const availableCount = document.querySelector("#available-count");
const borrowedCount = document.querySelector("#borrowed-count");
const resultCount = document.querySelector("#result-count");
const dialog = document.querySelector("#borrow-dialog");
const borrowForm = document.querySelector("#borrow-form");
const borrowBookId = document.querySelector("#borrow-book-id");
const borrowBookTitle = document.querySelector("#borrow-book-title");
const borrowerName = document.querySelector("#borrower-name");
const dueDateInput = document.querySelector("#due-date");
const installButton = document.querySelector("#install-button");

const STORAGE_KEY = "library-borrowing-tracker-v1";
let activeFilter = "all";
let installPrompt = null;
let books = loadBooks();

function loadBooks() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function saveBooks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(books));
}

function formatDate(value) {
  if (!value) return "";
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(new Date(`${value}T12:00:00`));
}

function render() {
  const term = searchInput.value.trim().toLocaleLowerCase();
  const filtered = books.filter((book) => {
    const matchesText = `${book.title} ${book.author} ${book.borrower || ""}`.toLocaleLowerCase().includes(term);
    const matchesFilter = activeFilter === "all" || book.status === activeFilter;
    return matchesText && matchesFilter;
  });

  totalCount.textContent = String(books.length);
  availableCount.textContent = String(books.filter((book) => book.status === "available").length);
  borrowedCount.textContent = String(books.filter((book) => book.status === "borrowed").length);
  resultCount.textContent = `${filtered.length} ${filtered.length === 1 ? "book" : "books"}`;
  bookList.replaceChildren();

  if (filtered.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    const message = document.createElement("div");
    const icon = document.createElement("span");
    icon.textContent = term || activeFilter !== "all" ? "⌕" : "▤";
    const text = document.createElement("span");
    text.textContent = term || activeFilter !== "all" ? "No books match this search or filter." : "Your library is empty. Add the first book to get started.";
    message.append(icon, text);
    empty.append(message);
    bookList.append(empty);
    return;
  }

  for (const book of filtered) {
    const row = document.createElement("article");
    row.className = "book-row";
    const thumb = document.createElement("span");
    thumb.className = "book-thumb";
    thumb.textContent = "▤";

    const info = document.createElement("div");
    info.className = "book-info";
    const title = document.createElement("div");
    title.className = "book-title";
    title.textContent = book.title;
    const author = document.createElement("div");
    author.className = "book-author";
    author.textContent = `by ${book.author}`;
    info.append(title, author);

    const badge = document.createElement("span");
    badge.className = `status-badge${book.status === "borrowed" ? " borrowed" : ""}`;
    badge.textContent = book.status === "borrowed" ? "Borrowed" : "Available";
    if (book.status === "borrowed" && book.borrower) {
      const loan = document.createElement("div");
      loan.className = "book-meta";
      loan.textContent = `With ${book.borrower}${book.dueDate ? ` · Due ${formatDate(book.dueDate)}` : ""}`;
      info.append(loan);
    }

    const action = document.createElement("button");
    action.type = "button";
    action.className = `book-action${book.status === "borrowed" ? " return" : ""}`;
    action.textContent = book.status === "borrowed" ? "Mark returned" : "Borrow";
    action.addEventListener("click", () => book.status === "borrowed" ? returnBook(book.id) : openBorrowDialog(book));

    row.append(thumb, info, badge, action);
    if (book.status === "available") {
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "book-remove";
      remove.textContent = "×";
      remove.setAttribute("aria-label", `Remove ${book.title}`);
      remove.addEventListener("click", () => removeBook(book.id));
      row.append(remove);
    }
    bookList.append(row);
  }
}

function openBorrowDialog(book) {
  borrowBookId.value = book.id;
  borrowBookTitle.textContent = book.title;
  borrowerName.value = "";
  const due = new Date();
  due.setDate(due.getDate() + 14);
  dueDateInput.value = due.toISOString().slice(0, 10);
  dialog.showModal();
  borrowerName.focus();
}

function returnBook(id) {
  books = books.map((book) => book.id === id ? { ...book, status: "available", borrower: "", dueDate: "" } : book);
  saveBooks();
  render();
}

function removeBook(id) {
  books = books.filter((book) => book.id !== id);
  saveBooks();
  render();
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const title = titleInput.value.trim();
  const author = authorInput.value.trim();
  if (!title || !author) return;
  books.unshift({ id: `${Date.now()}-${Math.random().toString(16).slice(2)}`, title, author, status: "available", borrower: "", dueDate: "" });
  saveBooks();
  form.reset();
  titleInput.focus();
  render();
});

borrowForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const id = borrowBookId.value;
  const name = borrowerName.value.trim();
  if (!name || !dueDateInput.value) return;
  books = books.map((book) => book.id === id ? { ...book, status: "borrowed", borrower: name, dueDate: dueDateInput.value } : book);
  saveBooks();
  dialog.close();
  render();
});

document.querySelector("#close-dialog").addEventListener("click", () => dialog.close());
searchInput.addEventListener("input", render);
document.querySelectorAll(".filter").forEach((button) => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    document.querySelectorAll(".filter").forEach((filterButton) => filterButton.classList.toggle("active", filterButton === button));
    render();
  });
});

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event;
});
installButton.addEventListener("click", async () => {
  if (!installPrompt) {
    alert("To install, use your browser menu and choose Install app or Add to Home Screen.");
    return;
  }
  await installPrompt.prompt();
  installPrompt = null;
});
window.addEventListener("appinstalled", () => {
  installButton.textContent = "App installed";
  installButton.disabled = true;
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch((error) => console.error("Offline support could not start:", error));
  });
}

render();
