# 📚 Librarium — Digital Library Management System v2.0

A beautiful, fully-featured digital library system with role-based access, fuzzy search, manual book entry, and book cover image support.

---

## 📁 Project Structure

```
digital-lib-v2/
├── BACKEND/
│   ├── main.py          ← FastAPI app (all routes)
│   ├── database.py      ← SQLite database operations
│   ├── auth.py          ← JWT authentication & users
│   └── requirements.txt ← Python dependencies
├── Frontend/
│   ├── index.html       ← Main HTML structure
│   ├── style.css        ← All styling
│   └── script.js        ← All frontend logic
├── START_APP.bat        ← Windows one-click startup
├── SETUP.md             ← Quick setup instructions
├── .gitignore
└── README.md
```

---

## 🚀 How to Run

See **SETUP.md** for full instructions. Quick version:

```bash
cd BACKEND
pip install -r requirements.txt
python -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
```
Then open `Frontend/index.html` in your browser.

**On Windows:** Double-click `START_APP.bat`

---

## 🔑 Default Credentials

| Username | Password | Role |
|----------|----------|------|
| `admin`  | `admin123` | Admin |
| *(none)* | *(none)* | Guest (browse only) |

---

## ✨ Features

### Frontend
- Warm editorial design — Playfair Display + DM Sans fonts
- Sidebar navigation with role-based menu items
- Book search with colored spine fallback cards (or real cover images)
- Live preview while adding a new book
- Modal-based book editing
- Quick-search genre chips
- Responsive — works on mobile and desktop
- Fuzzy / typo-tolerant search with "Did you mean?" suggestions

### Backend
- FastAPI + SQLite (no extra database setup needed)
- JWT-based authentication with 24-hour tokens
- Role-based access (Admin / Customer)
- Manual book entry only — no image upload or AI dependency
- Fuzzy search using Python's built-in difflib
- Auto-creates database and default admin on first run

### No Dependencies Removed vs Original
- ❌ Removed: Gemini Vision API (image upload & AI extraction)
- ❌ Removed: `gemini_service.py`, `book_lookup.py`, `list_models.py`, `test_gemini.py`
- ❌ Removed: `GEMINI_API_KEY` requirement
- ✅ Kept: All auth, search, manual add, edit, debug tools
- ✅ Added: Genre, description, cover URL fields for books

---

## 🛠 API Reference

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/status/` | — | Backend health check |
| POST | `/auth/register/` | — | Register new user |
| POST | `/auth/login/` | — | Login → returns JWT |
| GET | `/auth/me/` | User | Get current user info |
| GET | `/search-book/?query=` | — | Search books (public) |
| POST | `/add-book-manual/` | Admin | Add book manually |
| GET | `/books-for-edit/` | Admin | All books with IDs |
| PUT | `/update-book/` | Admin | Update book details |
| GET | `/debug/all-books/` | Admin | View all books |
| GET | `/debug/list-users/` | Admin | View all users |
| POST | `/debug/reset-database/` | Admin | Delete all books |
