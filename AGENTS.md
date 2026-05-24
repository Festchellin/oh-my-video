# AGENTS.md

This file provides guidance to Qoder (qoder.com) when working with code in this repository.

## Project Overview

Oh My Video is a personal learning video streaming platform (Bilibili-style) with:
- **Backend**: Go + Gin + GORM (supports MySQL/PostgreSQL/SQLite)
- **Frontend**: React 18 + Vite + shadcn/ui + Tailwind CSS
- **Storage**: MinIO object storage
- **Video Processing**: FFmpeg (local transcoding)
- **Real-time**: WebSocket for comments/danmaku

## Development Commands

### Backend (Go)

```bash
cd backend
go mod tidy           # Install dependencies
go run main.go        # Run dev server (default port 8080)
go build -o ../oh-my-video   # Build production binary
```

### Frontend (React)

```bash
cd frontend
npm install           # Install dependencies
npm run dev           # Dev server with --host flag
npm run build         # Production build (tsc && vite build)
npm run lint          # ESLint check
npm run preview       # Preview production build
```

### Infrastructure (Docker)

```bash
docker-compose up -d  # Start PostgreSQL + MinIO + MinIO init bucket
```

### Build & Deploy

```bash
# Frontend build
cd frontend && npm run build
cp -r frontend/dist backend/embed/dist

# Backend build
cd backend && go build -o ../oh-my-video
```

## Architecture

### Backend Structure (`backend/`)

```
main.go                    # Entry point - loads config, inits DB, sets up routes, embeds frontend
config/
  config.go               # Viper-based config with defaults + env overrides
  config.yaml             # YAML config (server, database, minio, ffmpeg, auth, upload)
database/
  database.go             # DB initialization entry point
  mysql.go / postgres.go / sqlite.go  # Driver implementations
  migrate.go              # Auto-migration logic
models/
  user.go                 # User, Role, Permission, UserRole, RolePermission
  video.go                # Video, Category (with visibility/status enums)
  interaction.go          # Danmaku, Comment, Favorite, WatchHistory, VideoGrant
  playlist.go             # Playlist, PlaylistVideo
  site_config.go          # SiteConfig
handlers/                 # HTTP request handlers (Gin)
  auth.go                 # Login, Register, GetMe, UpdateMe
  video.go                # CRUD, List, Upload, Transcoding trigger
  danmaku.go              # Danmaku list/create
  comment.go              # Comment list/create with WebSocket notifications
  playlist.go             # Playlist CRUD, video management, position updates
  notification.go         # Notification list
  websocket.go            # WebSocket handler
  file.go                 # File serving from MinIO
  config.go               # Site config get/update
middleware/
  auth.go                 # JWTAuth middleware, GenerateToken utility
  permission.go           # Permission checking middleware
services/
  minio.go                # MinIO client initialization, upload/download
  transcoder.go           # FFmpeg exec wrapper for video transcoding
  websocket.go            # WebSocket Hub for real-time messaging
routes/
  routes.go               # Route setup: CORS, handler initialization, route definitions
embed/dist/               # Frontend build artifacts (Go embed)
```

### Frontend Structure (`frontend/src/`)

```
App.tsx                   # Router setup (HomePage, VideoPlayerPage, UploadPage, LoginPage, RegisterPage, ProfilePage, PlaylistPage)
main.tsx                  # React entry point
api/
  index.ts                # Axios instance with interceptors, all API modules (auth, video, danmaku, comment, playlist, config, notification)
store/
  index.ts                # Zustand stores: useAuthStore (persisted token), useConfigStore
types/
  index.ts                # TypeScript interfaces for all entities (User, Video, Danmaku, Comment, Playlist, SiteConfig, etc.)
pages/                    # Page components
  HomePage.tsx            # Video listing
  VideoPlayerPage.tsx     # Video playback with danmaku + comments
  UploadPage.tsx          # Video upload with metadata form
  LoginPage.tsx           # Login form
  RegisterPage.tsx        # Registration form
  ProfilePage.tsx         # User profile with video management
  PlaylistPage.tsx        # Playlist view
components/
  Header.tsx              # Navigation header
  VideoCard.tsx           # Video thumbnail card
  PlaylistCard.tsx        # Playlist card
  VideoManageCard.tsx     # Video management UI
  Danmaku.tsx             # Danmaku overlay component
  Comment.tsx             # Comment section with nested replies
hooks/
  useWebSocket.ts         # WebSocket connection hook
```

### Key Design Patterns

- **Single Binary Deployment**: Frontend build artifacts are embedded in Go binary via `go:embed`, served by Gin
- **SPA Routing**: Gin's `NoRoute` handler serves `index.html` for non-API paths, enabling client-side routing
- **JWT Auth**: Token-based auth with `Authorization: Bearer` header, middleware sets `user_id` and `username` in Gin context
- **Zustand State**: `useAuthStore` persists token to localStorage, auto-loads user on startup
- **Axios Interceptors**: Auto-attaches JWT token, handles 401 by redirecting to `/login`
- **MinIO Integration**: Videos stored in MinIO bucket, served via direct URLs or proxied through `/api/files/*`
- **FFmpeg Transcoding**: Called as external process, outputs to temp directory, uploads results to MinIO
- **WebSocket Hub**: Centralized `Hub` pattern for managing WebSocket connections, used by comment handler

### Database

- Uses GORM with UUID primary keys (`github.com/google/uuid`)
- Supports MySQL, PostgreSQL, SQLite via config switch (`database.driver`)
- Default: PostgreSQL (see docker-compose.yml)
- Auto-migration on startup via GORM `AutoMigrate`
- Many-to-many relationships: User<->Role, Role<->Permission

### Configuration

Config loaded via Viper with this priority: YAML file > environment variables > defaults.

Key config sections in `backend/config/config.yaml`:
- `server`: port (8080), mode (debug/release/test)
- `database`: driver, host, port, credentials
- `minio`: endpoint, access_key, secret_key, bucket
- `ffmpeg`: path, temp_dir
- `auth`: jwt_secret, jwt_expire
- `upload`: max_size (5GB default), allowed_types

### API Route Summary

| Method | Path | Auth | Handler |
|--------|------|------|---------|
| POST | /api/auth/login | No | authHandler.Login |
| POST | /api/auth/register | No | authHandler.Register |
| GET | /api/videos | No | videoHandler.List |
| GET | /api/videos/:id | No | videoHandler.Get |
| POST | /api/videos | Yes | videoHandler.Create |
| PATCH | /api/videos/:id | Yes | videoHandler.Update |
| DELETE | /api/videos/:id | Yes | videoHandler.Delete |
| GET | /api/playlists | No | playlistHandler.List |
| POST | /api/playlists | Yes | playlistHandler.Create |
| GET | /api/ws | No | wsHandler.HandleWS |
| PUT | /api/admin/config/site | Yes | configHandler.UpdateSiteConfig |

Full route definitions in `backend/routes/routes.go`.

## Important Notes

- The `server` binary in the root is a pre-built artifact - do not modify it directly
- `backend/config/config.yaml` is gitignored; create it from scratch if needed
- Frontend builds must be copied to `backend/embed/dist/` before building the Go binary
- The `.gitignore` excludes `backend/embed/dist/*` except `.gitkeep` - rebuild frontend after pulling
- Docker compose starts PostgreSQL (port 5432) and MinIO (ports 9000/9001) with default credentials
- Default database in `config.yaml` is PostgreSQL with user `ohmyvideo` / password `ohmyvideo123`
