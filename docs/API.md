# SilentVox API reference

Base URL: `http://localhost:5000/api` locally, `https://<your-service>.onrender.com/api` in production.

## Conventions

**Authentication.** Protected endpoints need the header `Authorization: Bearer <token>`. You get a token from register or login.

**Errors.** Every error has the same JSON shape:

```json
{ "message": "Title is required (max 100 characters)", "errors": { "title": "Title is required (max 100 characters)" } }
```

`errors` (per field) is only present for validation failures.

| Status | Meaning |
|---|---|
| 400 | Invalid input, invalid id, malformed JSON |
| 401 | Missing, invalid or expired token |
| 403 | Logged in, but not allowed (e.g. editing someone else's video) |
| 404 | Resource doesn't exist |
| 409 | Conflict (email already registered) |
| 413 | File or body too large |
| 429 | Rate limit reached |
| 500 | Server error (details hidden in production) |

**Pagination.** List endpoints accept `?page=1&limit=12` (limit capped at 50) and return:

```json
{
  "videos": [ ... ],
  "pagination": { "page": 1, "limit": 12, "total": 37, "totalPages": 4, "hasMore": true }
}
```

**Video object**

```json
{
  "_id": "6b2a7b5cecd7321f601d06d1",
  "title": "Sunrise over the Deccan plateau",
  "description": "Six seconds of a slow sunrise.",
  "videoUrl": "https://res.cloudinary.com/.../video/upload/v1/silentvox/videos/abc.mp4",
  "thumbnailUrl": "https://res.cloudinary.com/.../video/upload/so_1/.../abc.jpg",
  "duration": 6,
  "tags": ["nature", "sunrise"],
  "uploadedBy": { "_id": "6b2a...", "name": "Priya Sharma", "subscribersCount": 12 },
  "views": 120,
  "likesCount": 8,
  "commentsCount": 3,
  "storageProvider": "cloudinary",
  "createdAt": "2026-12-22T13:10:00.000Z",
  "updatedAt": "2026-12-22T13:10:00.000Z"
}
```

---

## Auth

### POST /auth/register

```json
{ "name": "Lasya", "email": "lasya@example.com", "password": "Password123" }
```

Password: 8+ characters with at least one letter and one number. Email is stored in lowercase.

`201` → `{ "user": { "_id", "name", "email", "bio", "subscribersCount", "createdAt", "updatedAt" }, "token": "eyJ..." }`
`400` invalid fields, `409` email already registered.

### POST /auth/login

```json
{ "email": "lasya@example.com", "password": "Password123" }
```

`200` → `{ "user": {...}, "token": "eyJ..." }`
`401` "Invalid email or password". The message is the same for an unknown email and a wrong password.

### GET /auth/me 🔒

`200` → `{ "user": {...} }`. (`/auth/profile` is kept as an alias.)

---

## Videos

### GET /videos

Query: `page`, `limit`, `sort` = `latest` (default) | `popular` | `oldest`, `q` (optional search), `tag`.

### GET /videos/search?q=react

Searches title, description and tags, case-insensitively. Special characters are treated as plain text. `q` is required (400 if missing, empty, repeated or longer than 100 characters). Same query options and response as `GET /videos`.

### POST /videos/upload 🔒

`multipart/form-data`:

| Field | Type | Required | Rules |
|---|---|---|---|
| `video` | file | yes | MP4, WebM, MOV, MKV or OGG; max 300 MB (`MAX_VIDEO_MB`). Cloudinary's free plan rejects files over 100 MB with a 413 |
| `thumbnail` | file | no | JPG, PNG or WebP; generated from the video if omitted |
| `title` | text | yes | 1–100 characters |
| `description` | text | no | up to 5000 characters |
| `tags` | text | no | comma-separated, max 10 |

`201` → `{ "message": "Video uploaded successfully", "video": {...} }`
`400` missing/invalid fields or file type, `413` file too large, `429` more than 20 uploads in an hour.

### GET /videos/mine 🔒 · GET /videos/liked 🔒 · GET /videos/subscriptions 🔒

Paginated lists: my uploads, videos I liked (most recent like first), and videos from channels I follow.

### GET /videos/:id

Token optional. `200` → `{ "video": {...}, "isLiked": false, "isSubscribed": false }`. `isLiked` and `isSubscribed` are only true for a logged-in viewer.
`400` invalid id, `404` not found.

### PATCH /videos/:id 🔒 owner only

```json
{ "title": "New title", "description": "New description", "tags": "a, b" }
```

All fields optional. `200` → `{ "message": "Video updated", "video": {...} }`. `403` if you're not the uploader.

### DELETE /videos/:id 🔒 owner only

Deletes the video, its likes and comments, and its files in storage. `200` → `{ "message": "Video deleted" }`. `403` if you're not the uploader.

### GET /videos/:id/related

`?limit=10` (max 20). Videos sharing tags first (most viewed), then the same creator, then popular videos. Never includes the video itself.

### POST /videos/:id/view

`200` → `{ "views": 121 }`. Called by the player when playback starts.

### POST /videos/:id/like 🔒 · DELETE /videos/:id/like 🔒

Both are idempotent: liking twice still counts once, and unliking never takes the count below zero.
`200` → `{ "liked": true, "likesCount": 9 }`

---

## Comments

### GET /videos/:id/comments

Paginated (default 20), newest first. → `{ "comments": [ { "_id", "text", "user": { "_id", "name" }, "video", "createdAt", "updatedAt" } ], "pagination": {...} }`

### POST /videos/:id/comments 🔒

`{ "text": "Great video!" }` (1–1000 characters, trimmed). `201` → `{ "comment": {...} }`

### PATCH /comments/:commentId 🔒 author only

`{ "text": "Edited" }` → `{ "comment": {...} }`

### DELETE /comments/:commentId 🔒 author or video owner

`200` → `{ "message": "Comment deleted" }`. `403` for anyone else.

---

## Users and subscriptions

### GET /users/:id

Token optional. → `{ "user": { "_id", "name", "bio", "subscribersCount", "createdAt" }, "stats": { "videosCount": 4, "totalViews": 310 }, "isSubscribed": false, "isOwnProfile": false }`. Never includes the email.

### GET /users/:id/videos

Paginated; `sort` = `latest` | `popular`.

### PATCH /users/me 🔒

`{ "name": "New name", "bio": "About my channel" }` (name 1–50, bio up to 300). → `{ "user": {...} }`

### POST /users/:id/subscribe 🔒 · DELETE /users/:id/subscribe 🔒

Idempotent. `400` if you try to subscribe to yourself. → `{ "subscribed": true, "subscribersCount": 13 }`

### GET /users/me/subscriptions 🔒

→ `{ "channels": [ { "_id", "name", "subscribersCount" } ], "pagination": {...} }`

---

## Health

### GET /health

`{ "status": "ok", "database": "connected" }`. Used by Render's health check.
