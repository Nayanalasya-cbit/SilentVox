# SilentVox

A full-stack video sharing platform built with the MERN stack (MongoDB, Express, React, Node.js). Creators upload videos, viewers watch, search, like, comment and subscribe, and every creator gets a channel page and a dashboard to manage their uploads.

**Live demo:** _add your Vercel link here after deploying_
**API:** _add your Render link here_

![Home page](docs/screenshots/home-desktop.png)

## Features

**Viewers**
- Browse a feed of videos sorted by newest or most viewed, with infinite scroll
- Search by title, description or tag
- Custom video player: play/pause, seek bar with buffered progress, volume, playback speed, full screen and keyboard shortcuts (Space/K, J/L, arrow keys, M, F)
- "Up next" recommendations based on shared tags, then the same creator, then popularity
- Like videos, comment, and edit or delete your own comments
- Subscribe to creators and get a subscriptions feed
- Liked videos page
- Dark and light themes, responsive from phones to wide desktops

**Creators**
- Upload videos up to 300 MB with drag and drop, file checks, a live progress bar and cancel (large files are streamed to disk and sent to Cloudinary in chunks)
- Optional custom thumbnail (otherwise one is generated from the video by Cloudinary)
- Tags for discovery
- "My videos" dashboard with totals for views, likes and comments, plus edit and delete
- Channel page with bio, subscriber count and total views
- Moderate comments on your own videos

**Engineering**
- JWT authentication with bcrypt password hashing
- Ownership checks on every edit and delete (server-side, returns 403)
- Input validation on every endpoint, which also blocks NoSQL injection
- Centralised error handling with consistent JSON errors and correct HTTP status codes
- Rate limiting, Helmet security headers and a CORS allow-list
- Pagination on every list, with database indexes matching each query
- Atomic counters (`$inc`) and unique compound indexes so likes and subscriptions can't be double-counted
- Storage layer with two drivers: Cloudinary in production, local disk for development
- 59 automated API tests (Jest and Supertest)

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, React Router 7, Axios, Vite |
| Styling | Plain CSS with design tokens (custom properties); self-hosted fonts |
| Backend | Node.js, Express 5 |
| Database | MongoDB Atlas with Mongoose |
| Video storage | Cloudinary |
| Auth | JSON Web Tokens and bcryptjs |
| Security | Helmet, express-rate-limit, CORS |
| Testing | Jest and Supertest |
| Hosting | Vercel (frontend), Render (backend) |

## Architecture

```
 Browser (React SPA on Vercel)
   │  Axios: JSON, or multipart/form-data for uploads
   │  Authorization: Bearer <JWT>
   ▼
 Express API (Render)
   helmet → cors → rate limit → route → auth middleware → validation → controller
   │                                                                     │
   ▼                                                                     ▼
 MongoDB Atlas                                                   Cloudinary
 users, videos, likes,                                           video files,
 comments, subscriptions                                         thumbnails
```

A request, end to end (liking a video):

1. `LikeButton` updates the UI straight away (optimistic update) and calls `videoApi.like(id)`.
2. The Axios interceptor adds the JWT header and sends `POST /api/videos/:id/like`.
3. Express runs `protect`, which verifies the token and loads the user.
4. The controller creates a `Like` document. A unique index on `(user, video)` makes a second like impossible, then `$inc` adds 1 to `likesCount`.
5. The API returns `{ liked: true, likesCount }`. The button shows the server's number, or rolls back if the request failed.

More detail, including the reasons behind each design decision, is in [docs/LEARNING_GUIDE.md](docs/LEARNING_GUIDE.md).

## Folder structure

```
SilentVox/
├── client/                    React frontend
│   ├── src/
│   │   ├── api/               axios instance + one function per endpoint
│   │   ├── components/
│   │   │   ├── auth/          ProtectedRoute
│   │   │   ├── layout/        Layout, Navbar, Sidebar, Logo
│   │   │   ├── social/        LikeButton, SubscribeButton, CommentSection
│   │   │   ├── ui/            Icon, Avatar, Modal, ConfirmDialog, States
│   │   │   └── video/         VideoPlayer, VideoCard, VideoGrid, Thumbnail
│   │   ├── context/           AuthContext, ToastContext
│   │   ├── hooks/             usePaginatedList, useInfiniteScroll, useTheme
│   │   ├── pages/             one file per screen
│   │   ├── styles/index.css   design tokens + all styles
│   │   └── utils/format.js    view counts, durations, "3 days ago"
│   └── vercel.json            SPA routing on Vercel
├── server/                    Express backend
│   ├── config/                db, cloudinary, env checks
│   ├── controllers/           auth, video, comment, user
│   ├── middleware/            auth, upload, errorHandler, rateLimit
│   ├── models/                User, Video, Like, Comment, Subscription
│   ├── routes/                URL → controller mapping
│   ├── services/storage/      Cloudinary and local-disk drivers
│   ├── utils/                 AppError, validators, pagination
│   ├── tests/                 Jest + Supertest API tests
│   ├── app.js                 builds the Express app
│   └── server.js              connects to MongoDB, then starts listening
├── docs/                      API reference, learning guide, screenshots
└── render.yaml                Render deployment blueprint
```

## Running locally

You need Node.js 20 or newer, a MongoDB Atlas cluster (the free tier works) and, optionally, a Cloudinary account.

**1. Backend**

```bash
cd server
npm install
cp .env.example .env     # on Windows: copy .env.example .env
```

Fill in `.env` (see the table below), then:

```bash
npm run dev
```

You should see `MongoDB Connected` and then `Server running on port 5000`. Check `http://localhost:5000/api/health`.

**2. Frontend** (in a second terminal)

```bash
cd client
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:5173`.

**3. Tests**

```bash
cd server
npm test
```

The tests use their own database: `MONGO_URL_TEST`, or `mongodb://127.0.0.1:27017/silentvox_test` by default. They refuse to run against a database whose name doesn't contain `test`, because they delete it when they finish. Cloudinary is never called during tests.

### Environment variables

**server/.env**

| Variable | Required | Description |
|---|---|---|
| `MONGO_URL` | yes | MongoDB Atlas connection string |
| `JWT_SECRET` | yes | Long random string used to sign tokens (32+ characters in production) |
| `JWT_EXPIRES_IN` | no | Token lifetime, default `7d` |
| `PORT` | no | Default `5000` |
| `NODE_ENV` | no | `development`, `production` or `test` |
| `CLIENT_URL` | no | Allowed frontend origin(s), comma-separated. Default `http://localhost:5173` |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | in production | Without them, development uploads are saved to `server/uploads` |
| `MAX_VIDEO_MB` | no | Upload size limit, default 300. Cloudinary's free plan only accepts videos up to 100 MB |
| `MONGO_URL_TEST` | for tests | Database used by `npm test` |

**client/.env**

| Variable | Description |
|---|---|
| `VITE_API_URL` | Backend URL ending in `/api`, e.g. `http://localhost:5000/api` |

## API overview

Full request and response examples are in [docs/API.md](docs/API.md).

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/register` | | Create account, returns user and token |
| POST | `/api/auth/login` | | Log in, returns user and token |
| GET | `/api/auth/me` | ✓ | Current user |
| GET | `/api/videos` | | List videos (`page`, `limit`, `sort`, `q`, `tag`) |
| GET | `/api/videos/search?q=` | | Search videos |
| POST | `/api/videos/upload` | ✓ | Upload (multipart: `video`, `thumbnail`, `title`, `description`, `tags`) |
| GET | `/api/videos/mine` | ✓ | My uploads |
| GET | `/api/videos/liked` | ✓ | Videos I liked |
| GET | `/api/videos/subscriptions` | ✓ | Feed from channels I follow |
| GET | `/api/videos/:id` | optional | Video details (+ `isLiked`, `isSubscribed`) |
| PATCH | `/api/videos/:id` | owner | Edit title, description, tags |
| DELETE | `/api/videos/:id` | owner | Delete video, its likes, comments and files |
| GET | `/api/videos/:id/related` | | Recommendations |
| POST | `/api/videos/:id/view` | | Count a view |
| POST / DELETE | `/api/videos/:id/like` | ✓ | Like / unlike |
| GET / POST | `/api/videos/:id/comments` | POST ✓ | List / add comments |
| PATCH | `/api/comments/:id` | author | Edit comment |
| DELETE | `/api/comments/:id` | author or video owner | Delete comment |
| GET | `/api/users/:id` | optional | Channel profile and stats |
| GET | `/api/users/:id/videos` | | Channel videos |
| PATCH | `/api/users/me` | ✓ | Update name and bio |
| POST / DELETE | `/api/users/:id/subscribe` | ✓ | Subscribe / unsubscribe |
| GET | `/api/users/me/subscriptions` | ✓ | Channels I follow |
| GET | `/api/health` | | Server and database status |

## Deployment

**Backend on Render**

1. Push the repo to GitHub.
2. In Render: **New → Blueprint**, pick the repo. Render reads `render.yaml`.
3. Enter `MONGO_URL`, `CLIENT_URL` (your Vercel URL, added after step 2 of the frontend) and the three Cloudinary values. `JWT_SECRET` is generated for you.
4. In MongoDB Atlas → Network Access, allow Render to connect. Render's free tier has no fixed IP, so this usually means `0.0.0.0/0`. Your database password is then the only thing protecting the data, so make it long and random.
5. Check `https://<your-service>.onrender.com/api/health` shows `"database":"connected"`.

**Frontend on Vercel**

1. **New Project**, import the repo, set **Root Directory** to `client`.
2. Add the environment variable `VITE_API_URL=https://<your-service>.onrender.com/api`.
3. Deploy, then put the Vercel URL into the backend's `CLIENT_URL` on Render and redeploy the backend.

Render's free tier sleeps after about 15 minutes without traffic, so the first request after that takes up to a minute.

## Screenshots

| Watch page | Mobile |
|---|---|
| ![Watch](docs/screenshots/watch-desktop.png) | ![Mobile](docs/screenshots/mobile.png) |

| My videos | Upload |
|---|---|
| ![Studio](docs/screenshots/studio.png) | ![Upload](docs/screenshots/upload.png) |

## Future improvements

- Refresh tokens in httpOnly cookies instead of a token in localStorage
- Adaptive streaming (HLS) through Cloudinary streaming profiles
- Check uploaded files' real type from their first bytes, not only the declared MIME type
- Unique views per viewer (a `View` collection with a TTL index) instead of counting every play
- MongoDB Atlas Search for typo-tolerant, relevance-ranked search
- Playlists, watch history and notifications
- Frontend tests with Vitest and React Testing Library, and Playwright end-to-end tests in CI
- GitHub Actions to run the tests on every push

## Author

Built by Lasya as a full-stack portfolio project.

**Live demo:** https://silentvox.onrender.com
**API:** https://silentvox-api.onrender.com/api/health
