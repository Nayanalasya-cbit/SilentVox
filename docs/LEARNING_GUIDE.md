# SilentVox: how it works, and how to explain it

This guide is for understanding the code well enough to change it and to talk about it in an interview. Read it alongside the code: every important file also has comments explaining *why* it's written the way it is.

## 1. What changed from the earlier version

The earlier backend had register, login, upload and list. These are the changes you need to know about:

| Before | Now | Why |
|---|---|---|
| `server.js` started listening, then connected to MongoDB in the background | Connects first, starts listening only after that succeeds | Requests no longer wait 10 s and fail with "buffering timed out"; a bad database URL stops the server with a clear message |
| `server.js` did everything | `app.js` builds the app, `server.js` starts it | Tests can import the app without opening a port |
| try/catch in every controller | Controllers `throw new AppError(msg, status)`; one `errorHandler` sends the response | Express 5 passes errors from async functions to the error handler automatically |
| Login and register returned different shapes | Both return `{ user, token }` | Users are logged in right after registering |
| `GET /api/videos` returned a plain array | Returns `{ videos, pagination }` | Every list is paginated the same way |
| Uploader `email` shown in every video | Only `name` and `subscribersCount` | Privacy: emails were visible to anyone |
| `likes: Number` on the video | `Like` collection + `likesCount` counter | You can't know *who* liked a video from a number, so unlike was impossible |
| Any file type accepted | Only video types, 300 MB limit, JSON error messages | Upload errors now return 400 or 413 instead of 500 |
| `multer-storage-cloudinary` (unused) | Removed; Cloudinary SDK upgraded to v2 | Fewer dependencies |
| `/api/auth/profile` | `/api/auth/me` (old path still works) | Conventional name |

## 2. The request lifecycle

Every API request goes through the same pipeline, configured in `server/app.js`:

```
request
  → helmet()            security headers
  → cors()              is this website allowed to call us?
  → express.json()      parse JSON body (max 20 KB)
  → apiLimiter          max 1000 requests / 15 min per IP
  → router              match URL + method to a controller
  → protect             (if the route needs login) verify JWT, load user
  → multer              (uploads only) parse multipart, check file type/size
  → controller          validate input, talk to MongoDB / storage, send JSON
  → errorHandler        (if anything threw) choose status code, send JSON error
```

On the frontend:

```
Component → services.js function → axios instance (adds token) → API
         ← data or error ← (interceptor logs out on 401) ←
```

## 3. Database design

Five collections:

```
User ──< Video            one user uploads many videos   (Video.uploadedBy)
User ──< Like >── Video   many-to-many: who liked what   (unique: user + video)
User ──< Comment >── Video
User ──< Subscription >── User   subscriber follows channel (unique pair)
```

**Why a separate `Like` collection instead of an array of user ids inside each video?**
A popular video could have millions of likes. MongoDB documents are limited to 16 MB, and a huge array makes every read of the video slower. A separate collection grows without limit, and the compound unique index `{ user: 1, video: 1 }` means the *database* guarantees one like per user, even if two requests arrive at the same moment.

**Why also store `likesCount`, `commentsCount`, `subscribersCount`?**
This is called denormalisation. The home page shows 12 videos with like counts. Counting likes for each one would be 12 extra queries per page view. Instead we keep a counter and update it with `$inc` whenever a like is added or removed. The trade-off is that the counter and the real number could drift apart if a request crashes half-way. In a bigger system you'd use a transaction or a periodic job to reconcile them.

**Why `$inc` instead of `video.views += 1; video.save()`?**
With read-modify-write, two viewers at the same time both read 100, both write 101, and one view is lost (a race condition). `$inc` is a single atomic operation inside MongoDB.

**Indexes** (in the model files) match the queries the app actually runs: `createdAt` for the newest-first feed, `views` for "Most viewed", `uploadedBy + createdAt` for channel pages, `tags` for recommendations, `video + createdAt` for comments. Without an index MongoDB scans every document (a collection scan); with one it jumps straight to the right ones.

## 4. Authentication and authorisation

**Authentication** (who are you?):

1. Register: the password is hashed with bcrypt (cost 10, random salt). The plain password is never stored.
2. Login: `bcrypt.compare` checks the password; on success the server signs a JWT containing `{ id }` with `JWT_SECRET`.
3. The frontend stores the token in `localStorage`. The axios interceptor adds `Authorization: Bearer <token>` to every request.
4. `protect` middleware verifies the signature and expiry, then loads the user. If the account was deleted, the token is rejected even though it's still valid.

**Authorisation** (are you allowed?): `assertOwner` in the video controller compares `video.uploadedBy` with `req.user._id` and returns **403** if they differ. Comments can be deleted by their author *or* the video's owner.

The frontend's `ProtectedRoute` only improves the experience (it redirects to login). It is not security: anyone can call the API directly with Postman. All real checks happen on the server.

**Why JWT instead of sessions?** The server doesn't need to remember anything about logged-in users (it's stateless), which makes it easy to run several server instances. The downside: a token can't be revoked before it expires. Short expiry plus refresh tokens solve that, and that's listed as a future improvement.

**Why is the token in localStorage?** It's simple and works across domains (Vercel frontend, Render backend). The risk is XSS: if an attacker can run JavaScript on the page, they can read it. React escapes all rendered text by default, which reduces that risk. The more secure option is an httpOnly cookie, which JavaScript can't read.

## 5. Video upload and playback

**Upload:**

1. `UploadPage` checks the type and size in the browser for instant feedback.
2. It builds a `FormData` (multipart/form-data) and sends it with axios. `onUploadProgress` drives the progress bar, and an `AbortController` lets the user cancel.
3. On the server, multer writes the file to a temporary folder on disk (not memory: a 300 MB file in RAM could crash a 512 MB server) and rejects wrong types or sizes.
4. The storage service sends the file to Cloudinary with `upload_large`, in 20 MB chunks. Cloudinary returns a URL, a `public_id` and the duration. The temp files are deleted in a `finally` block, whether the upload worked or not.
5. The thumbnail URL is built from the video's `public_id` (Cloudinary can render any frame as a JPG just by changing the URL).
6. The metadata is saved in MongoDB. If that fails, the uploaded file is deleted again so storage doesn't fill up with orphans (a "compensating action").

**Storage strategy pattern:** `services/storage/index.js` returns either the Cloudinary driver or the local-disk driver. Both have the same functions (`saveVideo`, `saveImage`, `remove`), so the controller doesn't care which one it uses. Local disk is development-only, because Render deletes files on every deploy.

**Playback:** the `<video>` element downloads the file in pieces using **HTTP Range requests** (status 206 Partial Content). That's why you can jump to the middle of a video without downloading the start. `VideoPlayer.jsx` hides the browser's default controls and draws its own, driven by the video element's events (`timeupdate`, `progress`, `volumechange`...).

## 6. Frontend architecture

- **Pages** (`pages/`) are screens; **components** are reusable pieces.
- **Global state** uses React Context, not Redux: only two things are truly global (the logged-in user and toasts). Redux would be extra complexity for this size of app.
- **`usePaginatedList`** is a custom hook that every list uses: loading, error, "load more", reload. It ignores responses from outdated requests (if you type a new search before the old one finishes, the old results can't overwrite the new ones).
- **`useInfiniteScroll`** uses `IntersectionObserver` to load the next page when the bottom of the list comes into view. That's cheaper than listening to every scroll event.
- **Optimistic updates:** the like and subscribe buttons change instantly and roll back if the request fails.
- **Code splitting:** `React.lazy` loads each page's code only when you open it, so the first load is smaller.
- **Design tokens:** colours, spacing and type sizes are CSS custom properties in `styles/index.css`. The light theme only redefines the colour variables.

## 7. Security checklist

| Threat | What it is | How SilentVox handles it |
|---|---|---|
| Password theft from the DB | Attacker dumps the users collection | bcrypt hashes with salt; `password` has `select: false` and is removed from JSON |
| NoSQL injection | Sending `{ "email": { "$ne": null } }` to log in without a password | Every field is checked to be a string before it reaches a query (tested) |
| Regex DoS / injection | Searching for `.*` or catastrophic patterns | Search text is escaped before being used in `$regex` (tested) |
| Broken access control | Editing or deleting someone else's video | Ownership checked on the server, 403 (tested) |
| User enumeration | Learning which emails are registered from login errors | Same 401 message for unknown email and wrong password |
| Brute force | Guessing passwords | Rate limit: 20 auth attempts per 15 minutes per IP |
| Malicious uploads | Uploading an .exe or a 5 GB file | Allowed MIME types + 300 MB limit; files go to Cloudinary, never executed |
| Path traversal | A stored filename like `../../.env` | Local driver uses `path.basename` before deleting |
| CORS abuse | Another website calling the API from a user's browser | Only origins in `CLIENT_URL` are allowed |
| Leaking internals | Stack traces in error responses | 500 errors show a generic message in production |
| Secrets in Git | API keys committed | `.env` is git-ignored; `.env.example` documents the variables without values |
| Data exposure | Emails shown publicly | Public responses only include name, bio and counts |

One known gap to mention honestly: multer trusts the MIME type the browser declares. A stronger check reads the file's first bytes (its "magic number"). Cloudinary also rejects files that aren't real videos, which limits the damage.

## 8. Testing

`server/tests/` has 59 tests across auth, videos, comments, profiles, subscriptions and the Cloudinary driver, covering both success and failure cases (400, 401, 403, 404, 409). They run against a separate test database and use the local storage driver, so Cloudinary is never called. The Cloudinary driver itself is tested with a **mock** of the SDK.

Run them with `cd server && npm test`.

## 9. Interview questions you should be ready for

**"Walk me through your project."** (aim for about 60 seconds)
> SilentVox is a video sharing platform I built with the MERN stack. Users can upload videos, which are stored on Cloudinary while the metadata lives in MongoDB. Viewers can search, watch with a custom player, like, comment and subscribe to creators. The backend is an Express REST API with JWT authentication, ownership checks, validation, rate limiting and centralised error handling, and it has 59 automated tests. For the data model I used separate collections for likes and subscriptions with unique compound indexes, plus denormalised counters updated atomically with `$inc`, so the feed stays fast and likes can't be double-counted. The frontend is React with Context for auth, a reusable pagination hook with infinite scroll, and optimistic updates. It's deployed on Vercel and Render.

**"Why MongoDB and not SQL?"** The data is document-shaped (a video with tags, counters and an uploader reference), the schema changed a lot while building, and Mongoose makes it quick to work with. Likes and subscriptions are relational, so I modelled them as separate collections with references, much like join tables in SQL. For heavy reporting or complex transactions, SQL would be a strong choice.

**"How do you stop a user deleting someone else's video?"** The `protect` middleware identifies the user from the JWT. The controller loads the video and compares `uploadedBy` with `req.user._id` and returns 403 if they don't match. The check is on the server because the frontend can be bypassed.

**"What happens if two people like a video at the same moment?"** Each like is a separate document with a unique index on `(user, video)`, and the counter uses `$inc`, which is atomic. Both likes are counted, and the same user can't like twice. A duplicate insert fails with error code 11000, which the controller treats as "already liked".

**"How does pagination work? What are its limits?"** Offset pagination with `skip` and `limit`. It's simple and supports page numbers, but `skip` gets slower on very large collections, and items can shift if new videos are added while you scroll. Cursor pagination (`createdAt < lastSeen`) fixes both, at the cost of not being able to jump to page 7.

**"How would you scale this to millions of users?"**
- Adaptive streaming (HLS) through a CDN.
- Cache hot feeds in Redis.
- Use cursor pagination.
- Move view counting to a queue or batch job.
- Use Atlas Search for search.
- Run several stateless API instances behind a load balancer (JWT makes that easy).

**"What was the hardest bug?"** A real one from this project: the server started listening before MongoDB connected. When Atlas was unreachable (the cluster had paused), every query waited 10 seconds and failed with "buffering timed out", which hid the real cause. The fix was to fail fast: connect first, and only start the server once the connection succeeds.

**"What is CORS?"** A browser security rule: JavaScript on one origin (`silentvox.vercel.app`) can't read responses from another origin (`silentvox-api.onrender.com`) unless that server says it's allowed, using the `Access-Control-Allow-Origin` header. It protects users, not the server: Postman ignores CORS completely.

**"What's in a JWT? Is it encrypted?"** It has three parts: header, payload and signature. The payload is only Base64-encoded, so anyone can read it. The signature stops anyone from changing it without the secret. That's why it holds only the user id, never a password.

**"Why Express 5?"** Its main improvement here is that errors thrown in async route handlers go to the error middleware automatically. In Express 4 every controller needed try/catch or an `asyncHandler` wrapper.

## 10. Ideas to extend it yourself

These are good next steps that make strong interview stories:

1. Watch history (a new collection plus a page) and "continue watching".
2. Refresh tokens in httpOnly cookies.
3. Frontend tests with Vitest and React Testing Library.
4. A GitHub Actions workflow that runs `npm test` on every push.
5. Playlists (a many-to-many between users and videos, with ordering).
