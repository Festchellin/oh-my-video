import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { Upload, User, Search, LogOut, Bell, Shield } from 'lucide-react'
import { useConfigStore, useAuthStore } from '../store'
import { notificationApi } from '../api'
import { useWebSocket } from '../hooks/useWebSocket'

export function Header() {
  const config = useConfigStore((s) => s.config)
  const { user, isAuthenticated, notifCount, notifViewed, logout, addNotification, setNotifCount } = useAuthStore()
  const countLoaded = useRef(false)
  const isAdmin = (user as any)?.roles?.some((r: any) => r.name === 'admin' || r.name === 'super_admin')

  // 初始化加载未读通知数（仅一次，退出登录后重置）
  useEffect(() => {
    if (!isAuthenticated) {
      countLoaded.current = false
      return
    }
    if (countLoaded.current) return
    countLoaded.current = true
    // 如果用户已经查看过消息，不从后端重新加载
    if (notifViewed) return
    notificationApi.list().then(({ data }) => {
      const res = data.data as any
      const count = typeof res === 'object' && res !== null ? (res.unread_count ?? 0) : (Array.isArray(res) ? res.length : 0)
      setNotifCount(count)
    }).catch(() => {})
  }, [isAuthenticated, notifViewed, setNotifCount])

  // WebSocket 实时通知
  useWebSocket((notif) => {
    addNotification()
    // 浏览器通知（如果支持）
    if ('Notification' in window && Notification.permission === 'granted') {
      const title = notif.type === 'reply' ? '有人回复了你的评论' : '有人评论了你的视频'
      new Notification(title, {
        body: `${notif.username}: ${notif.content.slice(0, 50)}`,
      })
    }
  })

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container flex h-14 items-center">
        <div className="mr-4 hidden md:flex">
          <Link to="/" className="mr-6 flex items-center space-x-2">
            <span className="hidden font-bold sm:inline-block text-primary">
              {config?.site_name || 'Oh My Video'}
            </span>
          </Link>
          <nav className="flex items-center space-x-6 text-sm font-medium">
            <Link to="/" className="transition-colors hover:text-foreground/80 text-foreground/60">
              首页
            </Link>
            <Link to="/category" className="transition-colors hover:text-foreground/80 text-foreground/60">
              分类
            </Link>
          </nav>
        </div>

        <div className="flex flex-1 items-center justify-between space-x-2 md:justify-end">
          <div className="w-full flex-1 md:w-auto md:flex-none">
            <div className="relative">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <input
                placeholder="搜索视频..."
                className="flex h-9 w-full rounded-md border border-input bg-transparent pl-8 pr-3 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring md:w-[300px]"
              />
            </div>
          </div>
          <nav className="flex items-center space-x-2">
            {isAuthenticated ? (
              <>
                <Link
                  to="/upload"
                  className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring btn-gradient h-9 px-4 py-2"
                >
                  <Upload className="mr-2 h-4 w-4" />
                  上传
                </Link>
                {isAdmin && (
                  <Link
                    to="/admin"
                    className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors border border-input bg-transparent h-9 px-3 py-2 hover:bg-accent hover:text-accent-foreground"
                    title="管理后台"
                  >
                    <Shield className="h-4 w-4" />
                  </Link>
                )}
                <Link
                  to={`/user/${user?.id}?tab=notifications`}
                  className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors border border-input bg-transparent h-9 px-4 py-2 hover:bg-accent hover:text-accent-foreground relative"
                >
                  <Bell className="h-4 w-4" />
                  {notifCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white text-[10px] rounded-full flex items-center justify-center">
                      {notifCount > 9 ? '9+' : notifCount}
                    </span>
                  )}
                </Link>
                <Link
                  to={`/user/${user?.id}`}
                  className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors border border-input bg-transparent h-9 px-4 py-2 hover:bg-accent hover:text-accent-foreground"
                >
                  <User className="mr-2 h-4 w-4" />
                  {user?.username}
                </Link>
                <button
                  onClick={logout}
                  className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors border border-input bg-transparent h-9 px-3 hover:bg-accent hover:text-accent-foreground text-muted-foreground"
                  title="退出登录"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </>
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring border border-input bg-transparent h-9 px-4 py-2 hover:bg-accent hover:text-accent-foreground"
              >
                <User className="mr-2 h-4 w-4" />
                登录
              </Link>
            )}
          </nav>
        </div>
      </div>
    </header>
  )
}
