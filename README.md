# Oh My Video

个人学习视频点播平台 - 类Bilibili风格

## 技术栈

- **前端**: React 18 + Vite + shadcn/ui + Tailwind CSS
- **后端**: Go + Gin + GORM
- **数据库**: MySQL / PostgreSQL / SQLite (可配置切换)
- **视频存储**: MinIO对象存储
- **视频转码**: FFmpeg

## 快速开始

### 环境要求

- Go 1.21+
- Node.js 20+
- FFmpeg
- MinIO (可选，SQLite模式不需要)

### 后端启动

```bash
cd backend
go mod tidy
go run main.go
```

### 前端开发

```bash
cd frontend
npm install
npm run dev
```

### 构建发布

```bash
# 前端构建
cd frontend && npm run build

# 复制前端产物
cp -r frontend/dist backend/embed/dist

# 后端构建
cd backend
go build -o ../oh-my-video
```

## 配置

配置文件位于 `backend/config/config.yaml`:

```yaml
database:
  driver: sqlite  # mysql, postgres, sqlite
  
minio:
  endpoint: localhost:9000
  access_key: minioadmin
  secret_key: minioadmin
```

## 许可证

MIT
