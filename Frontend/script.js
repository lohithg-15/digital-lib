// ============================================================
// LIBRARIUM — Digital Library Management System v2.0
// script.js — All frontend logic
// ============================================================

const API_URL = "http://127.0.0.1:8000";

// Spine colors for books without cover images
const SPINE_COLORS = [
  ["#8b2020","#6b1515"], ["#2d5a3d","#1e3d29"],
  ["#c8882a","#a06a18"], ["#1e2d50","#131d36"],
  ["#6b4226","#4a2d18"], ["#5a2d82","#3d1e5a"],
  ["#1a5a6b","#103d4a"], ["#7a6b2a","#5a4d18"],
];

// ============================================================
// APP STATE
// ============================================================

const state = {
  token: null,
  user: null,
  role: null,
  allBooks: [],          // for manage table
  currentEditBook: null
};

// ============================================================
// UTILITIES
// ============================================================

function esc(str) {
  if (!str) return "";
  const d = document.createElement("div");
  d.textContent = str;
  return d.innerHTML;
}

function spineColor(text) {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = text.charCodeAt(i) + ((h << 5) - h);
  return SPINE_COLORS[Math.abs(h) % SPINE_COLORS.length];
}

function msg(container, text, type) {
  container.innerHTML = `<div class="msg ${type}">${text}</div>`;
}

function clearArea(container) { container.innerHTML = ""; }

// ============================================================
// AUTH HELPERS
// ============================================================

function saveToken(t) { localStorage.setItem("lib_token", t); state.token = t; }
function getToken()   { return localStorage.getItem("lib_token"); }
function clearAuth()  {
  localStorage.removeItem("lib_token");
  state.token = state.user = state.role = null;
}
function authHeaders() { return { "Authorization": `Bearer ${state.token}` }; }

// ============================================================
// BACKEND STATUS
// ============================================================

async function checkStatus() {
  const pill = document.getElementById("backendStatus");
  const txt  = pill?.querySelector(".status-text");
  try {
    const r = await fetch(`${API_URL}/status/`);
    const d = await r.json();
    const ok = d.backend_running && d.database_ready;
    if (pill) { pill.className = `status-pill ${ok ? "ready" : "initializing"}`; }
    if (txt)  { txt.textContent = ok ? "Backend Ready" : "Backend Initializing..."; }
  } catch {
    if (pill) { pill.className = "status-pill offline"; }
    if (txt)  { txt.textContent = "Backend Offline — start the server"; }
  }
}

// ============================================================
// API CALLS
// ============================================================

async function apiLogin(username, password) {
  const fd = new FormData();
  fd.append("username", username);
  fd.append("password", password);
  try {
    const r = await fetch(`${API_URL}/auth/login/`, { method: "POST", body: fd });
    const d = await r.json();
    if (!r.ok) throw new Error(d.detail || "Login failed");
    return { ok: true, data: d };
  } catch (e) { return { ok: false, error: e.message }; }
}

async function apiSearch(query) {
  try {
    const r = await fetch(`${API_URL}/search-book/?query=${encodeURIComponent(query)}`);
    const d = await r.json();
    if (!r.ok) throw new Error(d.error || "Search failed");
    return { ok: true, data: d };
  } catch (e) { return { ok: false, error: e.message }; }
}

async function apiAddBook(payload) {
  try {
    const r = await fetch(`${API_URL}/add-book-manual/`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify(payload)
    });
    const d = await r.json();
    if (!r.ok) throw new Error(d.detail || "Failed to add book");
    return { ok: true, data: d };
  } catch (e) { return { ok: false, error: e.message }; }
}

async function apiGetBooks() {
  try {
    const r = await fetch(`${API_URL}/books-for-edit/`, { headers: authHeaders() });
    const d = await r.json();
    if (!r.ok) throw new Error(d.detail || "Failed to fetch books");
    return { ok: true, data: d };
  } catch (e) { return { ok: false, error: e.message }; }
}

async function apiUpdateBook(payload) {
  try {
    const r = await fetch(`${API_URL}/update-book/`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify(payload)
    });
    const d = await r.json();
    if (!r.ok) throw new Error(d.detail || "Update failed");
    return { ok: true, data: d };
  } catch (e) { return { ok: false, error: e.message }; }
}

async function apiDebugBooks() {
  try {
    const r = await fetch(`${API_URL}/debug/all-books/`, { headers: authHeaders() });
    const d = await r.json();
    if (!r.ok) throw new Error(d.detail || "Failed");
    return { ok: true, data: d };
  } catch (e) { return { ok: false, error: e.message }; }
}

async function apiListUsers() {
  try {
    const r = await fetch(`${API_URL}/debug/list-users/`, { headers: authHeaders() });
    const d = await r.json();
    if (!r.ok) throw new Error(d.detail || "Failed");
    return { ok: true, data: d };
  } catch (e) { return { ok: false, error: e.message }; }
}

async function apiResetDB() {
  try {
    const r = await fetch(`${API_URL}/debug/reset-database/`, { method: "POST", headers: authHeaders() });
    const d = await r.json();
    if (!r.ok) throw new Error(d.detail || "Failed");
    return { ok: true };
  } catch (e) { return { ok: false, error: e.message }; }
}

// ============================================================
// PAGE ROUTING
// ============================================================

function showLogin() {
  document.getElementById("loginContainer").style.display = "block";
  document.getElementById("appContainer").style.display  = "none";
}

function showApp() {
  document.getElementById("loginContainer").style.display = "none";
  document.getElementById("appContainer").style.display   = "flex";

  const isAdmin = state.role === "admin";

  document.querySelectorAll(".admin-only").forEach(el => {
    el.style.display = isAdmin ? "flex" : "none";
  });

  // Sidebar user info
  const name = state.user?.username || "Guest";
  const cap  = name.charAt(0).toUpperCase() + name.slice(1);
  document.getElementById("sidebarName").textContent   = cap;
  document.getElementById("sidebarRole").textContent   = isAdmin ? "Administrator" : "Guest Reader";
  document.getElementById("sidebarAvatar").textContent = name.charAt(0).toUpperCase();

  goSection("search");
}

function goSection(name) {
  const map = { search:"searchSection", add:"addSection", manage:"manageSection", debug:"debugSection" };
  document.querySelectorAll(".content-section").forEach(s => { s.classList.remove("active"); s.style.display = "none"; });
  document.querySelectorAll(".nav-item").forEach(n => n.classList.remove("active"));

  const sec = document.getElementById(map[name]);
  if (sec) { sec.style.display = "block"; sec.classList.add("active"); }

  const btn = document.querySelector(`.nav-item[data-section="${name}"]`);
  if (btn) btn.classList.add("active");

  closeSidebar();
}

function closeSidebar() {
  document.getElementById("sidebar")?.classList.remove("open");
  document.getElementById("sidebarOverlay")?.classList.remove("show");
}

// ============================================================
// BOOK COVER RENDERING
// ============================================================

function buildCover(title, author, coverUrl) {
  if (coverUrl) {
    const short  = title.length > 20 ? title.slice(0, 20) + "…" : title;
    const [c1, c2] = spineColor(title + author);
    const fallback = `<div class="book-spine" style="background:linear-gradient(175deg,${c1},${c2})">${esc(short)}</div>`;
    return `<img src="${esc(coverUrl)}" alt="${esc(title)}"
      onerror="this.outerHTML='${fallback.replace(/'/g,"&#39;")}'">`;
  }
  const short  = title.length > 22 ? title.slice(0, 22) + "…" : title;
  const [c1, c2] = spineColor(title + author);
  return `<div class="book-spine" style="background:linear-gradient(175deg,${c1},${c2})">${esc(short)}</div>`;
}

function availBadge(qty) {
  if (qty === 0)  return `<span class="avail-badge out">Out of Stock</span>`;
  if (qty <= 2)   return `<span class="avail-badge low">Low: ${qty}</span>`;
  return `<span class="avail-badge available">${qty} Available</span>`;
}

// ============================================================
// SEARCH
// ============================================================

async function doSearch(query) {
  const area = document.getElementById("searchResult");
  if (!query.trim()) { area.innerHTML = `<div class="state-box"><div class="s-icon">🔍</div><div class="s-title">Enter a search term</div><div class="s-msg">Type a book title or author name above and press Search.</div></div>`; return; }

  area.innerHTML = `<div class="state-box"><div class="s-icon">⏳</div><div class="s-title">Searching...</div><div class="s-msg">Looking through the catalog for "<strong>${esc(query)}</strong>"</div></div>`;

  const res = await apiSearch(query);
  if (!res.ok) {
    area.innerHTML = `<div class="state-box"><div class="s-icon">⚠️</div><div class="s-title">Error</div><div class="s-msg">${esc(res.error)}<br><small>Make sure the backend server is running.</small></div></div>`;
    return;
  }

  if (res.data.count === 0) {
    area.innerHTML = `<div class="state-box"><div class="s-icon">📭</div><div class="s-title">No books found</div><div class="s-msg">No results for "<strong>${esc(query)}</strong>". Try a different title or author.</div></div>`;
    return;
  }

  let html = "";
  if (res.data.did_you_mean) {
    html += `<div class="did-you-mean">🔎 Did you mean: <strong>${esc(res.data.did_you_mean)}</strong>? (showing closest matches)</div>`;
  }
  html += `<div class="result-count">${res.data.count} book${res.data.count !== 1 ? "s" : ""} found for "<strong>${esc(query)}</strong>"</div>`;
  html += `<div class="books-grid">`;

  res.data.books.forEach((book, i) => {
    const delay = `${i * 0.045}s`;
    html += `
      <div class="book-card" style="animation-delay:${delay}">
        <div class="book-cover-area">
          ${buildCover(book.title, book.author, book.cover_url || "")}
          ${availBadge(book.quantity)}
        </div>
        <div class="book-card-body">
          <div class="book-card-title">${esc(book.title)}</div>
          <div class="book-card-author">by ${esc(book.author)}</div>
          <div class="book-card-tags">
            <span class="book-tag shelf">📍 ${esc(book.shelf)}</span>
            <span class="book-tag">${book.quantity > 0 ? "✓ Available" : "✗ Unavailable"}</span>
          </div>
        </div>
      </div>`;
  });

  html += "</div>";
  area.innerHTML = html;
}

// ============================================================
// LIVE PREVIEW (Add Book Form)
// ============================================================

function updatePreview() {
  const title    = document.getElementById("manualTitle")?.value    || "";
  const author   = document.getElementById("manualAuthor")?.value   || "";
  const qty      = document.getElementById("manualQuantity")?.value || "—";
  const shelf    = document.getElementById("manualShelf")?.value    || "";
  const genre    = document.getElementById("manualGenre")?.value    || "";
  const coverUrl = document.getElementById("manualCoverUrl")?.value || "";

  document.getElementById("previewTitle").textContent  = title  || "Book Title";
  document.getElementById("previewAuthor").textContent = author || "Author Name";
  document.getElementById("previewQty").textContent    = `Qty: ${qty}`;
  document.getElementById("previewShelf").textContent  = shelf ? `Shelf: ${shelf}` : "Shelf: —";
  document.getElementById("previewGenre").textContent  = genre;

  const coverEl = document.getElementById("previewCover");
  if (coverUrl) {
    const [c1, c2] = spineColor((title || "x") + (author || "y"));
    const shortT   = title.length > 16 ? title.slice(0, 16) + "…" : title;
    const fallback = `<div class="book-spine" style="background:linear-gradient(175deg,${c1},${c2});width:100%;height:100%;writing-mode:vertical-rl;font-size:0.7rem;font-weight:700;font-family:'Playfair Display',serif;color:rgba(255,255,255,0.9);display:flex;align-items:center;justify-content:center;padding:0.75rem 0.5rem;">${esc(shortT)}</div>`;
    coverEl.innerHTML = `<img src="${esc(coverUrl)}" style="width:100%;height:100%;object-fit:cover;" onerror="this.outerHTML='${fallback.replace(/'/g,"&#39;")}'" />`;
  } else {
    const [c1, c2] = spineColor((title || "x") + (author || "y"));
    const shortT   = title.length > 16 ? title.slice(0, 16) + "…" : title;
    coverEl.innerHTML = `<div class="book-spine" style="background:linear-gradient(175deg,${c1},${c2});width:100%;height:100%;writing-mode:vertical-rl;font-size:0.7rem;font-weight:700;font-family:'Playfair Display',serif;color:rgba(255,255,255,0.9);display:flex;align-items:center;justify-content:center;padding:0.75rem 0.5rem;">${esc(shortT)}</div>`;
  }
}

// ============================================================
// MANAGE BOOKS TABLE
// ============================================================

function renderTable(books) {
  if (!books.length) {
    return `<div class="state-box" style="border-radius:0;border:none;">
      <div class="s-icon">📭</div>
      <div class="s-title">No books in library</div>
      <div class="s-msg">Add books first using the Add Book section.</div>
    </div>`;
  }
  return `<table class="books-table">
    <thead>
      <tr><th>#</th><th>Title</th><th>Author</th><th>Qty</th><th>Shelf</th><th>Action</th></tr>
    </thead>
    <tbody>
      ${books.map((b, i) => `
        <tr>
          <td style="color:var(--ink-faint);font-size:0.78rem;">${i + 1}</td>
          <td style="font-weight:600;font-family:'Playfair Display',serif;">${esc(b.title)}</td>
          <td>${esc(b.author)}</td>
          <td><span class="qty-pill">${b.quantity}</span></td>
          <td><span class="shelf-pill">${esc(b.shelf)}</span></td>
          <td>
            <button class="edit-btn" data-id="${b.id}">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4z"/></svg>
              Edit
            </button>
          </td>
        </tr>
      `).join("")}
    </tbody>
  </table>`;
}

function attachEditBtns(tableDiv) {
  tableDiv.querySelectorAll(".edit-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const book = state.allBooks.find(b => b.id === parseInt(btn.dataset.id));
      if (book) openModal(book);
    });
  });
}

// ============================================================
// EDIT MODAL
// ============================================================

function openModal(book) {
  state.currentEditBook = book;
  document.getElementById("editTitle").value    = book.title;
  document.getElementById("editAuthor").value   = book.author;
  document.getElementById("editQuantity").value = book.quantity;
  document.getElementById("editShelf").value    = book.shelf;
  clearArea(document.getElementById("editModalResult"));
  document.getElementById("editModal").style.display = "flex";
}

function closeModal() {
  document.getElementById("editModal").style.display = "none";
  state.currentEditBook = null;
}

// ============================================================
// MAIN EVENT LISTENERS
// ============================================================

document.addEventListener("DOMContentLoaded", () => {

  checkStatus();
  setInterval(checkStatus, 7000);

  // ---- Sidebar overlay (mobile) ----
  document.getElementById("menuToggle")?.addEventListener("click", () => {
    document.getElementById("sidebar").classList.toggle("open");
    document.getElementById("sidebarOverlay").classList.toggle("show");
  });
  document.getElementById("sidebarOverlay")?.addEventListener("click", closeSidebar);

  // ---- Role tabs on login page ----
  document.querySelectorAll(".role-tab").forEach(tab => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".role-tab").forEach(t => t.classList.remove("active"));
      tab.classList.add("active");
      const r = tab.dataset.role;
      document.getElementById("adminLoginSection").style.display  = r === "admin"    ? "block" : "none";
      document.getElementById("guestLoginSection").style.display  = r === "customer" ? "block" : "none";
    });
  });

  // ---- Password show/hide ----
  document.getElementById("togglePass")?.addEventListener("click", () => {
    const p = document.getElementById("password");
    p.type = p.type === "password" ? "text" : "password";
  });

  // ---- Login form ----
  document.getElementById("authForm").addEventListener("submit", async e => {
    e.preventDefault();
    const username = document.getElementById("username").value.trim();
    const password = document.getElementById("password").value;
    const errEl    = document.getElementById("loginError");
    const btn      = document.getElementById("loginBtn");

    errEl.style.display = "none";
    btn.disabled = true;
    btn.querySelector("span").textContent = "Signing in...";

    const res = await apiLogin(username, password);

    btn.disabled = false;
    btn.querySelector("span").textContent = "Sign In";

    if (res.ok) {
      saveToken(res.data.access_token);
      state.user = res.data.user;
      state.role = res.data.user.role;
      showApp();
    } else {
      errEl.textContent    = res.error;
      errEl.style.display  = "block";
    }
  });

  // ---- Guest login ----
  document.getElementById("customerBtn").addEventListener("click", () => {
    state.role = "customer";
    state.user = { username: "Guest", role: "customer" };
    showApp();
  });

  // ---- Logout ----
  const doLogout = () => { clearAuth(); showLogin(); };
  document.getElementById("logoutBtn")?.addEventListener("click", doLogout);
  document.getElementById("logoutBtnMobile")?.addEventListener("click", doLogout);

  // ---- Sidebar nav ----
  document.querySelectorAll(".nav-item").forEach(btn => {
    btn.addEventListener("click", () => goSection(btn.dataset.section));
  });

  // ---- Search ----
  document.getElementById("searchBtn").addEventListener("click", () => {
    doSearch(document.getElementById("searchQuery").value);
  });
  document.getElementById("searchQuery").addEventListener("keypress", e => {
    if (e.key === "Enter") doSearch(e.target.value);
  });
  document.querySelectorAll(".chip").forEach(chip => {
    chip.addEventListener("click", () => {
      document.getElementById("searchQuery").value = chip.dataset.q;
      doSearch(chip.dataset.q);
    });
  });

  // ---- Add Book: live preview ----
  ["manualTitle","manualAuthor","manualQuantity","manualShelf","manualGenre","manualCoverUrl"].forEach(id => {
    document.getElementById(id)?.addEventListener("input", updatePreview);
  });

  document.getElementById("clearFormBtn").addEventListener("click", () => {
    document.getElementById("manualBookForm").reset();
    clearArea(document.getElementById("manualBookResult"));
    updatePreview();
  });

  // ---- Add Book: submit ----
  document.getElementById("manualBookForm").addEventListener("submit", async e => {
    e.preventDefault();
    const resDiv = document.getElementById("manualBookResult");

    const title    = document.getElementById("manualTitle").value.trim();
    const author   = document.getElementById("manualAuthor").value.trim();
    const quantity = parseInt(document.getElementById("manualQuantity").value);
    const shelf    = document.getElementById("manualShelf").value.trim();
    const genre    = document.getElementById("manualGenre").value;
    const desc     = document.getElementById("manualDesc").value.trim();
    const coverUrl = document.getElementById("manualCoverUrl").value.trim();

    if (title.length < 2)  { msg(resDiv, "❌ Title must be at least 2 characters.", "error"); return; }
    if (author.length < 2) { msg(resDiv, "❌ Author must be at least 2 characters.", "error"); return; }
    if (!shelf)            { msg(resDiv, "❌ Please enter a shelf location.", "error"); return; }
    if (quantity < 1)      { msg(resDiv, "❌ Quantity must be at least 1.", "error"); return; }

    msg(resDiv, "⏳ Adding book to library...", "loading");

    const res = await apiAddBook({ title, author, quantity, shelf, genre, description: desc, cover_url: coverUrl });

    if (res.ok) {
      msg(resDiv, `✅ <strong>${esc(title)}</strong> by ${esc(author)} added successfully!`, "success");
      document.getElementById("manualBookForm").reset();
      updatePreview();
    } else {
      msg(resDiv, `❌ ${esc(res.error)}`, "error");
    }
  });

  // ---- Manage: load books ----
  document.getElementById("loadBooksBtn").addEventListener("click", async () => {
    const resDiv   = document.getElementById("manageBooksResult");
    const listDiv  = document.getElementById("booksList");
    const tableDiv = document.getElementById("booksTable");

    msg(resDiv, "⏳ Loading books...", "loading");
    tableDiv.innerHTML = "";

    const res = await apiGetBooks();
    clearArea(resDiv);

    if (res.ok) {
      state.allBooks = res.data.books;
      listDiv.style.display = "block";
      tableDiv.innerHTML = renderTable(res.data.books);
      attachEditBtns(tableDiv);
      msg(resDiv, `✓ ${res.data.books.length} book${res.data.books.length !== 1 ? "s" : ""} loaded`, "success");
    } else {
      msg(resDiv, `❌ ${esc(res.error)}`, "error");
      listDiv.style.display = "none";
    }
  });

  // ---- Manage: filter ----
  document.getElementById("manageFilter").addEventListener("input", e => {
    const q        = e.target.value.toLowerCase();
    const filtered = state.allBooks.filter(b =>
      b.title.toLowerCase().includes(q) ||
      b.author.toLowerCase().includes(q) ||
      b.shelf.toLowerCase().includes(q)
    );
    const tableDiv = document.getElementById("booksTable");
    tableDiv.innerHTML = renderTable(filtered);
    attachEditBtns(tableDiv);
  });

  // ---- Edit Modal ----
  document.getElementById("modalClose").addEventListener("click", closeModal);
  document.getElementById("modalCancelBtn").addEventListener("click", closeModal);
  document.getElementById("editModal").addEventListener("click", e => {
    if (e.target === document.getElementById("editModal")) closeModal();
  });

  document.getElementById("modalSaveBtn").addEventListener("click", async () => {
    const book = state.currentEditBook;
    if (!book) return;

    const title    = document.getElementById("editTitle").value.trim();
    const author   = document.getElementById("editAuthor").value.trim();
    const quantity = parseInt(document.getElementById("editQuantity").value);
    const shelf    = document.getElementById("editShelf").value.trim();
    const resDiv   = document.getElementById("editModalResult");

    if (title.length < 2 || author.length < 2 || !shelf || quantity < 1) {
      msg(resDiv, "❌ Please fill in all fields correctly.", "error");
      return;
    }

    msg(resDiv, "⏳ Saving changes...", "loading");

    const res = await apiUpdateBook({ book_id: book.id, title, author, quantity, shelf });

    if (res.ok) {
      msg(resDiv, "✅ Book updated successfully!", "success");
      setTimeout(() => {
        closeModal();
        document.getElementById("loadBooksBtn").click();
      }, 850);
    } else {
      msg(resDiv, `❌ ${esc(res.error)}`, "error");
    }
  });

  // ---- Debug: all books ----
  document.getElementById("debugBtn").addEventListener("click", async () => {
    const div = document.getElementById("debugResult");
    msg(div, "⏳ Loading...", "loading");
    const res = await apiDebugBooks();
    if (res.ok) {
      div.innerHTML = `
        <h4 style="font-family:'Playfair Display',serif;margin-bottom:1rem;">📚 ${res.data.total_books} Books in Database</h4>
        <table class="debug-table">
          <tr><th>Title</th><th>Author</th><th>Qty</th><th>Shelf</th></tr>
          ${res.data.books.map(b => `
            <tr>
              <td><strong>${esc(b.title)}</strong></td>
              <td>${esc(b.author)}</td>
              <td><span class="qty-pill">${b.quantity}</span></td>
              <td><span class="shelf-pill">${esc(b.shelf)}</span></td>
            </tr>
          `).join("")}
        </table>`;
    } else { msg(div, `❌ ${esc(res.error)}`, "error"); }
  });

  // ---- Debug: list users ----
  document.getElementById("listUsersBtn").addEventListener("click", async () => {
    const div = document.getElementById("debugResult");
    msg(div, "⏳ Loading...", "loading");
    const res = await apiListUsers();
    if (res.ok) {
      div.innerHTML = `
        <h4 style="font-family:'Playfair Display',serif;margin-bottom:1rem;">👥 ${res.data.total_users} Registered Users</h4>
        <table class="debug-table">
          <tr><th>Username</th><th>Role</th><th>Joined</th></tr>
          ${res.data.users.map(u => `
            <tr>
              <td>${esc(u.username)}</td>
              <td><span class="role-badge ${u.role}">${u.role}</span></td>
              <td>${new Date(u.created_at).toLocaleDateString()}</td>
            </tr>
          `).join("")}
        </table>`;
    } else { msg(div, `❌ ${esc(res.error)}`, "error"); }
  });

  // ---- Debug: reset DB ----
  document.getElementById("resetDbBtn").addEventListener("click", async () => {
    if (!confirm("⚠️ This will permanently delete ALL books from the database.\n\nAre you absolutely sure?")) return;
    const div = document.getElementById("debugResult");
    msg(div, "⏳ Resetting...", "loading");
    const res = await apiResetDB();
    if (res.ok) { msg(div, "✅ Database reset successfully. All books have been removed.", "success"); }
    else        { msg(div, `❌ ${esc(res.error)}`, "error"); }
  });

  // ---- Init: check if token already saved ----
  updatePreview();
  const token = getToken();
  if (token) {
    state.token = token;
    fetch(`${API_URL}/auth/me/`, { headers: authHeaders() })
      .then(r => r.json())
      .then(d => {
        if (d.username) {
          state.user = d;
          state.role = d.role;
          showApp();
        } else { clearAuth(); showLogin(); }
      })
      .catch(() => showLogin());
  } else {
    showLogin();
  }

});
