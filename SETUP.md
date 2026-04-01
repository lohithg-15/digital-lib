# ⚡ Quick Setup — Librarium v2.0

## 1. Install Python dependencies

```powershell
cd BACKEND
pip install -r requirements.txt
```

## 2. Start the backend server

```powershell
cd BACKEND
python -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

Wait for:
```
✅ Database initialized
✅ Authentication initialized
✅ Backend ready at http://127.0.0.1:8000
```

## 3. Open the frontend

Open `Frontend/index.html` in your browser (Chrome, Edge, Firefox).

**Or on Windows:** Just double-click `START_APP.bat`

---

## Default Login

| Username | Password | Role |
|----------|----------|------|
| `admin`  | `admin123` | Admin |

Customers can browse without logging in — click **"Continue as Guest"**.

---

## What you can do

### Admin
1. **Add Book** — Enter title, author, quantity, shelf location, genre, optional cover image URL
2. **Manage Books** — View all books in a table, filter by name, edit any book
3. **Debug Tools** — View all books, list users, reset database

### Customer / Guest
- Search by title or author
- Typo-tolerant fuzzy search ("Did you mean...?" suggestions)
- View availability and shelf location for each book

---

## Adding Book Cover Images

When adding a book, paste an image URL in the "Cover URL" field.

**Free cover images from Open Library:**
```
https://covers.openlibrary.org/b/isbn/9780743273565-L.jpg
```
Replace the ISBN with your book's ISBN number.

**No cover URL?** — The system automatically shows a colored spine card with the book title.

---

## Troubleshooting

- **"Backend Offline" on login page** → Start the backend server first (Step 2)
- **Port 8000 already in use** → Run on a different port: `uvicorn main:app --port 8001` and update `API_URL` in `Frontend/script.js`
- **pip not found** → Try `pip3` instead
- **Module not found error** → Make sure you ran `pip install -r requirements.txt` inside the `BACKEND` folder
