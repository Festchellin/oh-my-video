# Oh My Video 项目规划文档

> 个人学习视频点播平台 - 类Bilibili风格

---

## 项目概述

**项目名称**: oh-my-video  
**定位**: 个人学习视频点播平台  
**部署**: 本地部署，多平台支持  
**视频来源**: 本地上传  
**用户**: 多用户+权限管理  
**预算**: 完全免费（全部使用开源方案）

---

## 一、技术选型

### 后端 (Go + Gin)

| 组件 | 推荐方案 | 说明 |
|------|----------|------|
| Web框架 | **Gin** | 高性能HTTP框架 |
| ORM | **GORM** | 支持MySQL/PostgreSQL/SQLite切换 |
| 数据库驱动 | gorm.io/driver/mysql, postgres, sqlite | 多数据库支持 |
| 对象存储 | **MinIO SDK** (minio-go) | 视频存储 |
| 视频转码 | **FFmpeg** (exec调用) | 本地转码后上传MinIO |
| 配置管理 | **Viper** | 支持多格式配置 |
| JWT认证 | **golang-jwt/jwt** | 用户认证 |
| WebSocket | **gorilla/websocket** | 弹幕实时通信 |

### 前端 (React + shadcn/ui)

| 组件 | 推荐方案 | 说明 |
|------|----------|------|
| 框架 | **React 18 + Vite** | 快速开发 |
| UI组件 | **shadcn/ui** | 基于Radix UI，高度可定制 |
| 样式 | **Tailwind CSS** | shadcn/ui依赖 |
| 视频播放器 | **Vidstack** 或 **React Player** | 支持多清晰度 |
| 状态管理 | **Zustand** | 轻量级状态管理 |
| 路由 | **React Router v6** | 路由管理 |
| API请求 | **Axios** 或 **TanStack Query** | 数据请求 |
| 表单 | **React Hook Form + Zod** | 表单验证 |

### 存储与部署

| 组件 | 推荐方案 | 说明 |
|------|----------|------|
| 视频存储 | **MinIO** | 对象存储，支持S3协议 |
| 数据库 | **MySQL / PostgreSQL / SQLite** | 通过配置切换 |
| 打包工具 | **Go build + Vite build** | 前后端分别打包 |
| 安装包 | **Go embed嵌入前端静态文件** | 单一可执行文件 |

---

## 二、系统架构

```
┌─────────────────────────────────────────────────────────────────────┐
│                        单一安装包 (oh-my-video)                       │
│                                                                       │
│  ┌──────────────────────────────────────────────────────────────┐   │
│  │                    Go Embed 嵌入的静态资源                      │   │
│  │              (React + shadcn/ui 构建产物)                      │   │
│  └──────────────────────────────────────────────────────────────┘   │
│                              ↑  serve                               │
│  ┌──────────────────────────────────────────────────────────────┐   │
│  │                      Gin HTTP Server                          │   │
│  │  ┌────────── ┌────────── ───────┐ ┌──────────┐ ┌────────┐ │   │
│  │  │ 用户认证 │ │ 视频管理 │ │ 弹幕 │ │ 评论   │ │ 权限  │ │   │
│  │  └──────────┘ └──────────┘ └──────┘ └──────────┘ └────────┘ │   │
│  │                              ↑                               │   │
│  │  ┌──────────────────────────────────────────────────────┐    │   │
│  │  │                    GORM (ORM层)                        │    │   │
│  │  │         通过配置切换 MySQL / PostgreSQL / SQLite       │    │   │
│  │  └──────────────────────────────────────────────────────┘    │   │
│  └──────────────────────────────────────────────────────────────┘   │
│                              ↓  S3 API                              │
└─────────────────────────────────────────────────────────────────────┘
                              ↓
┌──────────────────────┐        ┌──────────────────────┐
│    MinIO 对象存储     │        │      数据库           │
│  ┌────────────────┐  │        │  MySQL / PostgreSQL  │
│  │ /videos/       │  │        │  SQLite (可选)       │
│  │ /covers/       │  │        └──────────────────────┘
│  │ /thumbnails/   │  │
│  └────────────────  │
└──────────────────────┘
```

---

## 三、数据库设计

### 数据库抽象层设计

```
database/
├── driver.go          # 数据库驱动接口定义
├── mysql.go           # MySQL驱动实现
├── postgres.go        # PostgreSQL驱动实现
└── sqlite.go          # SQLite驱动实现
```

### 核心表结构

```sql
-- 用户表
users (
    id          UUID PRIMARY KEY,
    username    VARCHAR(50) UNIQUE NOT NULL,
    password    VARCHAR(255) NOT NULL,    -- bcrypt加密
    email       VARCHAR(100),
    avatar_url  VARCHAR(500),             -- MinIO中的头像路径
    role        VARCHAR(20) DEFAULT 'user', -- admin/user
    bio         TEXT,
    created_at  TIMESTAMP DEFAULT NOW(),
    updated_at  TIMESTAMP DEFAULT NOW()
);

-- 角色表
roles (
    id          UUID PRIMARY KEY,
    name        VARCHAR(50) UNIQUE NOT NULL,
    display_name VARCHAR(50) NOT NULL,
    description TEXT,
    is_system   BOOLEAN DEFAULT false,
    created_at  TIMESTAMP DEFAULT NOW()
);

-- 权限表
permissions (
    id          UUID PRIMARY KEY,
    name        VARCHAR(100) UNIQUE NOT NULL,
    display_name VARCHAR(100) NOT NULL,
    module      VARCHAR(50) NOT NULL,
    created_at  TIMESTAMP DEFAULT NOW()
);

-- 角色权限关联表
role_permissions (
    id              UUID PRIMARY KEY,
    role_id         UUID REFERENCES roles(id) ON DELETE CASCADE,
    permission_id   UUID REFERENCES permissions(id) ON DELETE CASCADE,
    UNIQUE(role_id, permission_id)
);

-- 用户角色关联表
user_roles (
    id          UUID PRIMARY KEY,
    user_id     UUID REFERENCES users(id) ON DELETE CASCADE,
    role_id     UUID REFERENCES roles(id) ON DELETE CASCADE,
    UNIQUE(user_id, role_id)
);

-- 分类表
categories (
    id          UUID PRIMARY KEY,
    name        VARCHAR(50) NOT NULL,
    slug        VARCHAR(50) UNIQUE NOT NULL,
    description TEXT,
    sort_order  INT DEFAULT 0,
    parent_id   UUID REFERENCES categories(id),
    created_at  TIMESTAMP DEFAULT NOW()
);

-- 视频表
videos (
    id              UUID PRIMARY KEY,
    title           VARCHAR(200) NOT NULL,
    description     TEXT,
    cover_url       VARCHAR(500),
    video_url       VARCHAR(500) NOT NULL,
    duration        INT,
    file_size       BIGINT,
    width           INT,
    height          INT,
    category_id     UUID REFERENCES categories(id),
    user_id         UUID REFERENCES users(id),
    visibility      VARCHAR(20) DEFAULT 'public', -- public/unlisted/private
    status          VARCHAR(20) DEFAULT 'pending', -- pending/processing/ready/error
    view_count      INT DEFAULT 0,
    like_count      INT DEFAULT 0,
    tags            JSON,
    quality         JSON,
    share_code      VARCHAR(50) UNIQUE,
    created_at      TIMESTAMP DEFAULT NOW(),
    updated_at      TIMESTAMP DEFAULT NOW()
);

-- 弹幕表
danmaku (
    id          UUID PRIMARY KEY,
    video_id    UUID REFERENCES videos(id) ON DELETE CASCADE,
    user_id     UUID REFERENCES users(id),
    content     VARCHAR(500) NOT NULL,
    time_point  FLOAT NOT NULL,
    color       VARCHAR(7) DEFAULT '#FFFFFF',
    mode        INT DEFAULT 1,
    font_size   INT DEFAULT 25,
    created_at  TIMESTAMP DEFAULT NOW()
);

-- 评论表
comments (
    id          UUID PRIMARY KEY,
    video_id    UUID REFERENCES videos(id) ON DELETE CASCADE,
    user_id     UUID REFERENCES users(id),
    content     TEXT NOT NULL,
    parent_id   UUID REFERENCES comments(id),
    like_count  INT DEFAULT 0,
    created_at  TIMESTAMP DEFAULT NOW(),
    updated_at  TIMESTAMP DEFAULT NOW()
);

-- 收藏表
favorites (
    id          UUID PRIMARY KEY,
    user_id     UUID REFERENCES users(id),
    video_id    UUID REFERENCES videos(id),
    created_at  TIMESTAMP DEFAULT NOW(),
    UNIQUE(user_id, video_id)
);

-- 观看历史表
watch_history (
    id          UUID PRIMARY KEY,
    user_id     UUID REFERENCES users(id),
    video_id    UUID REFERENCES videos(id),
    progress    FLOAT DEFAULT 0,
    updated_at  TIMESTAMP DEFAULT NOW(),
    UNIQUE(user_id, video_id)
);

-- 视频授权表 (私有视频授权)
video_grants (
    id          UUID PRIMARY KEY,
    video_id    UUID REFERENCES videos(id) ON DELETE CASCADE,
    user_id     UUID REFERENCES users(id),
    permission  VARCHAR(20) DEFAULT 'view',
    created_at  TIMESTAMP DEFAULT NOW(),
    UNIQUE(video_id, user_id)
);

-- 网站配置表
site_configs (
    id              INT PRIMARY KEY DEFAULT 1,
    site_name       VARCHAR(100) DEFAULT 'Oh My Video',
    site_logo       VARCHAR(500),
    site_favicon    VARCHAR(500),
    site_description TEXT DEFAULT '我的学习视频平台',
    site_keywords   VARCHAR(500),
    welcome_text    VARCHAR(500) DEFAULT '欢迎使用 Oh My Video',
    footer_text     VARCHAR(500),
    default_avatar  VARCHAR(500),
    max_upload_size BIGINT DEFAULT 5242880000,
    allow_register  BOOLEAN DEFAULT true,
    allow_danmaku   BOOLEAN DEFAULT true,
    video_autoplay  BOOLEAN DEFAULT false,
    theme           VARCHAR(20) DEFAULT 'dark',
    icp             VARCHAR(100),
    updated_at      TIMESTAMP DEFAULT NOW()
);
```

---

## 四、权限系统设计

### 角色定义

```
角色层级:
┌─────────────────────────────────────────────────────┐
│                  Super Admin (超级管理员)             │
│              - 系统设置、用户管理、所有视频管理          │
├─────────────────────────────────────────────────────┤
│                    Admin (管理员)                     │
│              - 视频审核、分类管理、评论管理              │
├─────────────────────────────────────────────────────┤
│                   User (普通用户)                     │
│         - 上传视频、管理自己的视频、评论、弹幕           │
├─────────────────────────────────────────────────────┤
│                  Guest (访客)                         │
│              - 浏览公开视频、搜索                       │
└─────────────────────────────────────────────────────┘
```

### 权限矩阵

| 权限 | Guest | User | Admin | Super Admin |
|------|-------|------|-------|-------------|
| 浏览公开视频 | ✓ | ✓ | ✓ | ✓ |
| 浏览私有视频 | - | 自己的 | 所有 | 所有 |
| 上传视频 | - | ✓ | ✓ | ✓ |
| 删除自己的视频 | - | ✓ | ✓ | ✓ |
| 删除他人视频 | - | - | ✓ | ✓ |
| 管理用户 | - | - | - | ✓ |
| 系统设置 | - | - | - | ✓ |
| 发送弹幕 | - | ✓ | ✓ | ✓ |
| 评论 | - | ✓ | ✓ | ✓ |
| 收藏 | - | ✓ | ✓ | ✓ |

---

## 五、视频可见性设计

### 可见性级别

| 可见性 | 列表显示 | 搜索 | 链接访问 | 谁可以查看 |
|--------|----------|------|----------|------------|
| 公开 (public) | ✓ | ✓ | ✓ | 所有人 |
| 隐藏 (unlisted) | - | - | ✓ | 知道链接的人 + 管理员 |
| 私有 (private) | - | - | - | 仅上传者 + 指定用户 + 管理员 |

---

## 六、UI风格设计

### 色彩系统

```css
/* 主背景色 */
background: '#0a0a0f'
surface: '#12121a'
surface-hover: '#1a1a25'

/* 主色调 - 科技蓝 */
primary: '#3b82f6'
primary-glow: '#60a5fa'

/* 辅助色 - 紫色 */
accent: '#8b5cf6'
accent-glow: '#a78bfa'

/* 文字色 */
text-primary: '#f1f5f9'
text-secondary: '#94a3b8'
text-muted: '#64748b'
```

### 设计原则

1. 深色主题为主，搭配荧光蓝/紫色点缀
2. 大量留白，内容聚焦
3. 圆角卡片 + 微妙阴影
4. 渐变边框 / 发光效果
5. 平滑动画过渡
6. 等宽字体用于数据展示
7. 几何图标，线条简洁

---

## 七、项目目录结构

```
oh-my-video/
│
├── backend/                              # Go后端
│   ├── main.go
│   ├── go.mod
│   ├── config/
│   ├── database/
│   ├── models/
│   ├── handlers/
│   ├── middleware/
│   ├── services/
│   ├── routes/
│   └── embed/
│       └── dist/                         # 前端构建产物
│
├── frontend/                             # React前端
│   ├── src/
│   │   ├── pages/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── store/
│   │   ├── api/
│   │   └── types/
│   ├── dist/                             # 构建输出
│   ├── package.json
│   └── vite.config.ts
│
├── migrations/                           # 数据库迁移
├── scripts/                              # 构建脚本
├── dist/                                 # 发布产物
├── docker-compose.yml
└── doc/                                  # 项目文档
```

---

## 八、多平台部署方案

### 跨平台编译矩阵

| 平台 | 架构 | 产物 | 安装包 |
|------|------|------|--------|
| Windows | amd64 | .exe | MSI/NSIS安装包 |
| Windows | arm64 | .exe | - |
| Linux | amd64 | binary | .deb/.rpm |
| Linux | arm64 | binary | - |
| macOS | amd64 | binary | - |
| macOS | arm64 | binary | - |
| Docker | multi | image | docker-compose |

### 系统服务管理

| 平台 | 服务类型 | 管理命令 |
|------|----------|----------|
| Linux | systemd | `oh-my-video service install/start/stop` |
| Windows | Windows Service | `oh-my-video service install/start/stop` |
| macOS | launchd | `oh-my-video service install/start/stop` |

### 快速安装

```bash
# Linux
curl -sL https://github.com/your/oh-my-video/releases/latest/download/oh-my-video-linux-amd64 -o /usr/local/bin/oh-my-video
chmod +x /usr/local/bin/oh-my-video
oh-my-video service install && oh-my-video service start

# Windows
# 下载安装包后双击运行

# Docker
docker-compose up -d
```

---

## 九、开发阶段

### 第一阶段：基础架构
1. Go项目初始化 + GORM多数据库支持
2. MinIO集成 + 文件上传API
3. React + shadcn/ui项目初始化
4. 用户认证系统 (JWT)

### 第二阶段：核心功能
1. 视频上传 (分片上传 + 进度显示)
2. FFmpeg转码服务
3. 视频播放 (Vidstack播放器)
4. 视频列表和详情

### 第三阶段：互动功能
1. 弹幕系统 (WebSocket)
2. 评论系统
3. 收藏和历史

### 第四阶段：完善与打包
1. 权限管理
2. 管理后台
3. 网站配置
4. Go Embed嵌入前端
5. 跨平台打包

---

*最后更新: 2026-04-20*
