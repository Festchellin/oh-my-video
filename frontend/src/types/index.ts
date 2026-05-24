// API响应类型
export interface ApiResponse<T = any> {
  code: number
  message: string
  data: T
}

// 分页响应
export interface PaginatedResponse<T> {
  items: T[]
  total: number
  page: number
  page_size: number
}

// 用户类型
export interface User {
  id: string
  username: string
  email?: string
  avatar_url?: string
  bio?: string
  roles?: Role[]
  created_at: string
}

// 角色类型
export interface Role {
  id: string
  name: string
  display_name: string
}

// 视频类型
export interface Video {
  id: string
  title: string
  description?: string
  cover_url?: string
  video_url: string
  duration: number
  file_size: number
  width?: number
  height?: number
  category_id?: string
  user_id: string
  user?: User
  visibility: 'public' | 'unlisted' | 'private'
  status: 'pending' | 'processing' | 'ready' | 'error'
  view_count: number
  like_count: number
  tags?: string[]
  quality?: VideoQuality[]
  created_at: string
  updated_at: string
}

// 视频清晰度
export interface VideoQuality {
  quality: string
  url: string
  width: number
  height: number
}

// 分类类型
export interface Category {
  id: string
  name: string
  slug: string
  description?: string
  parent_id?: string
}

// 弹幕类型
export interface Danmaku {
  id: string
  video_id: string
  user_id?: string
  user?: User
  content: string
  time_point: number
  color: string
  mode: number
  font_size: number
  created_at: string
}

// 评论类型
export interface Comment {
  id: string
  video_id: string
  user_id: string
  user?: User
  content: string
  parent_id?: string
  parent?: Comment
  replies?: Comment[]
  like_count: number
  created_at: string
}

// 网站配置类型
export interface SiteConfig {
  id: number
  site_name: string
  site_logo?: string
  site_favicon?: string
  site_description: string
  site_keywords?: string
  welcome_text: string
  footer_text?: string
  default_avatar?: string
  max_upload_size: number
  allow_register: boolean
  allow_danmaku: boolean
  video_autoplay: boolean
  theme: 'dark' | 'light'
  icp?: string
}

// 登录请求
export interface LoginRequest {
  username: string
  password: string
}

// 注册请求
export interface RegisterRequest {
  username: string
  email?: string
  password: string
}

// 认证响应
export interface AuthResponse {
  token: string
  user: User
}

// 合集类型
export interface Playlist {
  id: string
  title: string
  description?: string
  cover_url?: string
  user_id: string
  user?: User
  visibility: 'public' | 'unlisted' | 'private'
  is_public: boolean
  video_count: number
  total_views: number
  created_at: string
  updated_at: string
}
