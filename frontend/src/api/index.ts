import axios from 'axios'
import type { ApiResponse } from '../types'

const api = axios.create({
  baseURL: '/api',
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// 请求拦截器 - 添加token，并阻止空路径参数的请求
api.interceptors.request.use((config) => {
  // 检查URL中是否有空路径段（如 /users//playlists），阻止这种请求
  if (config.url && /\/\//.test(config.url)) {
    return Promise.reject(new Error('Invalid URL: empty path segment'))
  }
  const token = localStorage.getItem('token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// 响应拦截器 - 处理错误
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      if (!window.location.pathname.startsWith('/login')) {
        localStorage.removeItem('token')
        // 使用 replace 避免重定向循环
        window.location.replace('/login')
      }
    }
    return Promise.reject(error)
  }
)

// 认证API
export const authApi = {
  login: (username: string, password: string) =>
    api.post<ApiResponse>('/auth/login', { username, password }),
  register: (username: string, email: string, password: string) =>
    api.post<ApiResponse>('/auth/register', { username, email, password }),
  logout: () => api.post('/auth/logout'),
  me: () => api.get<ApiResponse>('/auth/me'),
  updateMe: (data: { email?: string; bio?: string }) =>
    api.put<ApiResponse>('/auth/me', data),
}

// 视频API
export const videoApi = {
  list: (params?: { page?: number; page_size?: number; category_id?: string; visibility?: string }) =>
    api.get<ApiResponse>('/videos', { params }),
  get: (id: string) => api.get<ApiResponse>(`/videos/${id}`),
  create: (data: FormData) =>
    api.post<ApiResponse>('/videos', data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  update: (id: string, data: any) =>
    api.patch<ApiResponse>(`/videos/${id}`, data),
  delete: (id: string) => api.delete<ApiResponse>(`/videos/${id}`),
  incrementView: (id: string) =>
    api.post<ApiResponse>(`/videos/${id}/view`),
  userVideos: (userId: string, params?: { page?: number; page_size?: number }) => {
    if (!userId || !userId.trim()) return Promise.resolve({ data: { data: { items: [], total: 0, page: 1, page_size: 20 } } })
    return api.get<ApiResponse>(`/users/${userId}/videos`, { params })
  },
}

// 弹幕API
export const danmakuApi = {
  list: (videoId: string) =>
    api.get<ApiResponse>(`/videos/${videoId}/danmaku`),
  create: (videoId: string, data: any) =>
    api.post<ApiResponse>(`/videos/${videoId}/danmaku`, data),
}

// 评论API
export const commentApi = {
  list: (videoId: string, params?: { page?: number; page_size?: number }) =>
    api.get<ApiResponse>(`/videos/${videoId}/comments`, { params }),
  create: (videoId: string, data: any) =>
    api.post<ApiResponse>(`/videos/${videoId}/comments`, data),
}

// 分类API
export const categoryApi = {
  list: () => api.get<ApiResponse>('/categories'),
}

// 网站配置API
export const configApi = {
  getSiteConfig: () => api.get<ApiResponse>('/config/site'),
  updateSiteConfig: (data: any) =>
    api.put<ApiResponse>('/admin/config/site', data),
}

// 通知API
export const notificationApi = {
  list: () => api.get<ApiResponse>('/notifications'),
  markRead: () => api.post<ApiResponse>('/notifications/read'),
}

// 管理API
export const adminApi = {
  stats: () => api.get<ApiResponse>('/admin/stats'),
  listUsers: (params?: { page?: number; page_size?: number; search?: string; banned?: string }) =>
    api.get<ApiResponse>('/admin/users', { params }),
  getUser: (id: string) => api.get<ApiResponse>(`/admin/users/${id}`),
  updateUser: (id: string, data: { role_ids?: string[]; banned?: boolean }) =>
    api.patch<ApiResponse>(`/admin/users/${id}`, data),
  deleteUser: (id: string) => api.delete<ApiResponse>(`/admin/users/${id}`),
  listVideos: (params?: { page?: number; page_size?: number; status?: string; visibility?: string; user_id?: string; search?: string }) =>
    api.get<ApiResponse>('/admin/videos', { params }),
  updateVideoStatus: (id: string, data: { status?: string; visibility?: string }) =>
    api.patch<ApiResponse>(`/admin/videos/${id}/status`, data),
  deleteVideo: (id: string) => api.delete<ApiResponse>(`/admin/videos/${id}`),
  listComments: (params?: { page?: number; page_size?: number; video_id?: string; user_id?: string; search?: string }) =>
    api.get<ApiResponse>('/admin/comments', { params }),
  deleteComment: (id: string) => api.delete<ApiResponse>(`/admin/comments/${id}`),
  listCategories: () => api.get<ApiResponse>('/admin/categories'),
  createCategory: (data: { name: string; slug: string; description?: string; sort_order?: number; parent_id?: string }) =>
    api.post<ApiResponse>('/admin/categories', data),
  updateCategory: (id: string, data: { name?: string; slug?: string; description?: string; sort_order?: number; parent_id?: string }) =>
    api.patch<ApiResponse>(`/admin/categories/${id}`, data),
  deleteCategory: (id: string) => api.delete<ApiResponse>(`/admin/categories/${id}`),
}

// 合集API
export const playlistApi = {
  list: (params?: { page?: number; page_size?: number; user_id?: string }) =>
    api.get<ApiResponse>('/playlists', { params }),
  get: (id: string) => api.get<ApiResponse>(`/playlists/${id}`),
  create: (data: { title: string; description?: string; is_public?: boolean }) =>
    api.post<ApiResponse>('/playlists', data),
  update: (id: string, data: { title?: string; description?: string; is_public?: boolean }) =>
    api.patch<ApiResponse>(`/playlists/${id}`, data),
  delete: (id: string) => api.delete<ApiResponse>(`/playlists/${id}`),
  videoPlaylists: (videoId: string) =>
    api.get<ApiResponse>(`/videos/${videoId}/playlists`),
  userPlaylists: (userId: string) => {
    if (!userId || !userId.trim()) {
      return Promise.resolve({ data: { data: [] } })
    }
    return api.get<ApiResponse>(`/users/${userId}/playlists`)
  },
  addVideo: (playlistId: string, videoId: string) =>
    api.post<ApiResponse>(`/playlists/${playlistId}/videos`, { video_id: videoId }),
  removeVideo: (playlistId: string, videoId: string) =>
    api.delete<ApiResponse>(`/playlists/${playlistId}/videos`, { params: { video_id: videoId } }),
  updatePosition: (playlistId: string, videoId: string, position: number) =>
    api.put<ApiResponse>(`/playlists/${playlistId}/videos/position`, { video_id: videoId, position }),
}

export default api
