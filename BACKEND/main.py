from fastapi import FastAPI, Form, Depends, HTTPException, Header
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
import os
import sys
from typing import Optional

sys.path.insert(0, os.path.dirname(__file__))

from database import (
    create_table, insert_book, search_books, search_books_fuzzy,
    get_all_books, delete_all_books, update_book, get_books_with_ids
)
from auth import (
    create_users_table, login_user, register_user, verify_token,
    get_user_by_id, list_all_users, ROLE_ADMIN, ROLE_CUSTOMER
)

app = FastAPI(title="Librarium - Digital Library Management System", version="2.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ====================== MODELS ======================

class AddBookRequest(BaseModel):
    title: str
    author: str
    quantity: int
    shelf: str
    genre: Optional[str] = None
    description: Optional[str] = None
    cover_url: Optional[str] = None

class UpdateBookRequest(BaseModel):
    book_id: int
    title: Optional[str] = None
    author: Optional[str] = None
    quantity: Optional[int] = None
    shelf: Optional[str] = None
    genre: Optional[str] = None
    description: Optional[str] = None

BACKEND_READY = {"database": False, "auth": False}

# ====================== AUTH DEPENDENCIES ======================

async def get_current_user(authorization: Optional[str] = Header(None)):
    if not authorization:
        raise HTTPException(status_code=401, detail="Missing authorization header")
    try:
        scheme, token = authorization.split()
        if scheme.lower() != "bearer":
            raise HTTPException(status_code=401, detail="Invalid authorization scheme")
    except ValueError:
        raise HTTPException(status_code=401, detail="Invalid authorization format")
    payload = verify_token(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    return payload

async def get_admin_user(current_user: dict = Depends(get_current_user)):
    if current_user.get("role") != ROLE_ADMIN:
        raise HTTPException(status_code=403, detail="Admin access required")
    return current_user

# ====================== STARTUP ======================

@app.on_event("startup")
def startup():
    print("\n" + "="*60)
    print("  LIBRARIUM - Digital Library System v2.0")
    print("="*60)
    create_table()
    BACKEND_READY["database"] = True
    print("✅ Database initialized")
    create_users_table()
    BACKEND_READY["auth"] = True
    print("✅ Authentication initialized")
    print("✅ Backend ready at http://127.0.0.1:8000")
    print("="*60 + "\n")

# ====================== STATUS ======================

@app.get("/")
def home():
    return {"message": "Librarium Backend running", "version": "2.0"}

@app.get("/status/")
def status():
    all_ready = all(BACKEND_READY.values())
    return {
        "backend_running": True,
        "database_ready": BACKEND_READY["database"],
        "auth_ready": BACKEND_READY["auth"],
        "status": "ready" if all_ready else "initializing",
        "message": "All systems ready!" if all_ready else "Initializing..."
    }

# ====================== AUTHENTICATION ======================

@app.post("/auth/register/")
def register(
    username: str = Form(...),
    password: str = Form(...),
    role: str = Form(default=ROLE_CUSTOMER)
):
    result = register_user(username, password, role)
    if "error" in result:
        raise HTTPException(status_code=400, detail=result["error"])
    return result

@app.post("/auth/login/")
def login(username: str = Form(...), password: str = Form(...)):
    result = login_user(username, password)
    if not result.get("success"):
        raise HTTPException(status_code=401, detail=result.get("error", "Login failed"))
    return result

@app.get("/auth/me/")
async def get_me(current_user: dict = Depends(get_current_user)):
    user = get_user_by_id(current_user["user_id"])
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user

@app.post("/auth/logout/")
async def logout(current_user: dict = Depends(get_current_user)):
    return {"message": "Logged out successfully", "status": "success"}

# ====================== BOOK SEARCH (PUBLIC) ======================

@app.get("/search-book/")
def search_book(query: str):
    """Search books by title or author — public endpoint, no login needed."""
    try:
        if not query or not query.strip():
            return {"count": 0, "books": [], "status": "error", "error": "Query cannot be empty"}

        results = search_books(query)
        did_you_mean = None

        if not results:
            fuzzy_results, suggested = search_books_fuzzy(query)
            if fuzzy_results:
                results = fuzzy_results
                did_you_mean = suggested

        books = [
            {
                "title": r[0] or "Unknown",
                "author": r[1] or "Unknown",
                "quantity": r[2] or 0,
                "shelf": r[3] or "N/A"
            }
            for r in results
        ]

        out = {
            "count": len(books),
            "books": books,
            "status": "success" if books else "not_found",
            "query": query
        }
        if did_you_mean:
            out["did_you_mean"] = did_you_mean
        return out

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Search failed: {str(e)}")

# ====================== ADD BOOK MANUALLY (ADMIN) ======================

@app.post("/add-book-manual/")
async def add_book_manual(
    request: AddBookRequest,
    admin: dict = Depends(get_admin_user)
):
    """Manually add a book — Admin only. No image upload required."""
    try:
        if not request.title or len(request.title.strip()) < 2:
            raise HTTPException(status_code=400, detail="Title must be at least 2 characters")
        if not request.author or len(request.author.strip()) < 2:
            raise HTTPException(status_code=400, detail="Author must be at least 2 characters")
        if request.quantity < 1:
            raise HTTPException(status_code=400, detail="Quantity must be at least 1")
        if not request.shelf or not request.shelf.strip():
            raise HTTPException(status_code=400, detail="Shelf location cannot be empty")

        ok = insert_book(request.title, request.author, request.quantity, request.shelf, isbn=None)
        if not ok:
            raise HTTPException(status_code=500, detail="Failed to save book to database")

        print(f"✅ Book added by {admin['username']}: '{request.title}' by '{request.author}'")
        return {
            "message": "Book added successfully",
            "title": request.title,
            "author": request.author,
            "quantity": request.quantity,
            "shelf": request.shelf,
            "genre": request.genre,
            "added_by": admin["username"]
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to add book: {str(e)}")

# ====================== MANAGE BOOKS (ADMIN) ======================

@app.get("/books-for-edit/")
async def get_books_for_edit(admin: dict = Depends(get_admin_user)):
    """Get all books with IDs for editing — Admin only."""
    try:
        books = get_books_with_ids()
        return {
            "total_books": len(books),
            "accessed_by": admin["username"],
            "books": [
                {"id": b[0], "title": b[1], "author": b[2], "quantity": b[3], "shelf": b[4], "isbn": b[5]}
                for b in books
            ]
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.put("/update-book/")
async def update_book_endpoint(
    request: UpdateBookRequest,
    admin: dict = Depends(get_admin_user)
):
    """Update a book's details — Admin only."""
    try:
        if request.title is not None and len(request.title.strip()) < 2:
            raise HTTPException(status_code=400, detail="Title must be at least 2 characters")
        if request.author is not None and len(request.author.strip()) < 2:
            raise HTTPException(status_code=400, detail="Author must be at least 2 characters")
        if request.quantity is not None and request.quantity < 1:
            raise HTTPException(status_code=400, detail="Quantity must be at least 1")

        ok = update_book(request.book_id, request.title, request.author, request.quantity, request.shelf)
        if not ok:
            raise HTTPException(status_code=404, detail=f"Book ID {request.book_id} not found")

        print(f"✅ Book {request.book_id} updated by {admin['username']}")
        return {"message": "Book updated successfully", "book_id": request.book_id, "updated_by": admin["username"]}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Update failed: {str(e)}")

# ====================== DEBUG TOOLS (ADMIN) ======================

@app.get("/debug/all-books/")
async def debug_all_books(admin: dict = Depends(get_admin_user)):
    try:
        books = get_all_books()
        return {
            "total_books": len(books),
            "accessed_by": admin["username"],
            "books": [{"title": b[0], "author": b[1], "quantity": b[2], "shelf": b[3]} for b in books]
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/debug/reset-database/")
async def reset_database(admin: dict = Depends(get_admin_user)):
    try:
        delete_all_books()
        print(f"⚠️  Database reset by {admin['username']}")
        return {"message": "Database reset successfully", "reset_by": admin["username"], "status": "success"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/debug/list-users/")
async def list_users(admin: dict = Depends(get_admin_user)):
    users = list_all_users()
    return {"total_users": len(users), "accessed_by": admin["username"], "users": users}
