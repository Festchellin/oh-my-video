import { useEffect, useState } from 'react'
import { useParams, Link, useNavigate, useSearchParams } from 'react-router-dom'
import { authApi, videoApi, playlistApi, notificationApi } from '../api'
import { useAuthStore } from '../store'
import { VideoManageCard } from '../components/VideoManageCard'
import { X, Plus, List, Edit, Trash2 } from 'lucide-react'
import type { User, Video, PaginatedResponse, Playlist } from '../types'

type Tab = 'videos' | 'playlists' | 'notifications'

export function ProfilePage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { user: currentUser, markNotifViewed } = useAuthStore()
  const [profileUser, setProfileUser] = useState<User | null>(null)
  const [videos, setVideos] = useState<Video[]>([])
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(false)
  const [bio, setBio] = useState('')
  const [email, setEmail] = useState('')
  const [tab, setTab] = useState<Tab>(() => {
    const t = searchParams.get('tab')
    if (t === 'notifications' || t === 'playlists') return t
    return 'videos'
  })

  const [notifications, setNotifications] = useState<any[]>([])
  const [playlists, setPlaylists] = useState<Playlist[]>([])
  const [showCreatePlaylist, setShowCreatePlaylist] = useState(false)
  const [newPlaylistTitle, setNewPlaylistTitle] = useState('')
  const [newPlaylistDesc, setNewPlaylistDesc] = useState('')
  const [editingPlaylist, setEditingPlaylist] = useState<Playlist | null>(null)

  const handleSetTab = (newTab: Tab) => {
    // 切换标签页时清空之前的状态，避免数据泄漏
    if (newTab === 'playlists') {
      setNotifications([])
    } else if (newTab === 'notifications') {
      setPlaylists([])
    }
    setTab(newTab)
    setSearchParams({ tab: newTab }, { replace: true })
  }

  const isOwnProfile = currentUser?.id === id

  const handleDeleteVideo = (id: string) => {
    setVideos((prev) => prev.filter((v) => v.id !== id))
  }

  const handleUpdateVideo = (updated: Video) => {
    setVideos((prev) => prev.map((v) => (v.id === updated.id ? updated : v)))
  }

  useEffect(() => {
    if (!id) return
    const fetchProfile = async () => {
      try {
        setLoading(true)
        if (isOwnProfile && currentUser) {
          setProfileUser(currentUser)
          setBio(currentUser.bio || '')
          setEmail(currentUser.email || '')
        }

        const { data } = await videoApi.userVideos(id || '')
        setVideos((data.data as PaginatedResponse<Video>).items || [])
      } catch {
        setVideos([])
      } finally {
        setLoading(false)
      }
    }
    fetchProfile()
  }, [id, currentUser, isOwnProfile])

  useEffect(() => {
    if (!isOwnProfile || tab !== 'notifications' || !currentUser) return
    // 查看消息时调用后端 API 标记已读，并将前端未读计数清零
    notificationApi.markRead().catch(() => {})
    markNotifViewed()
  }, [tab, isOwnProfile, currentUser, markNotifViewed])

  useEffect(() => {
    if (!isOwnProfile || tab !== 'notifications' || !currentUser) return
    // 先清空旧数据
    setNotifications([])
    let cancelled = false
    notificationApi.list().then(({ data }) => {
      if (!cancelled) {
        const res = data.data as any
        const items = typeof res === 'object' && res !== null ? (res.items ?? []) : (Array.isArray(res) ? res : [])
        setNotifications(items)
      }
    }).catch(() => {
      if (!cancelled) setNotifications([])
    })
    return () => { cancelled = true }
  }, [tab, isOwnProfile, currentUser])

  useEffect(() => {
    if (!isOwnProfile || tab !== 'playlists') return
    // 先清空旧数据
    setPlaylists([])
    if (id) {
      let cancelled = false
      playlistApi.userPlaylists(id).then(({ data }) => {
        if (!cancelled) {
          setPlaylists(Array.isArray(data.data) ? data.data : [])
        }
      }).catch(() => {
        if (!cancelled) setPlaylists([])
      })
      return () => { cancelled = true }
    }
  }, [tab, isOwnProfile, id])

  const handleSave = async () => {
    try {
      const { data } = await authApi.updateMe({ bio, email })
      setProfileUser(data.data)
      setEditing(false)
    } catch {
      alert('更新失败')
    }
  }

  const handleCreatePlaylist = async () => {
    if (!newPlaylistTitle.trim()) return
    try {
      const { data } = await playlistApi.create({
        title: newPlaylistTitle,
        description: newPlaylistDesc,
      })
      setPlaylists(prev => [data.data, ...prev])
      setShowCreatePlaylist(false)
      setNewPlaylistTitle('')
      setNewPlaylistDesc('')
    } catch {
      alert('创建合集失败')
    }
  }

  const handleUpdatePlaylist = async () => {
    if (!editingPlaylist) return
    try {
      const { data } = await playlistApi.update(editingPlaylist.id, {
        title: editingPlaylist.title,
        description: editingPlaylist.description,
      })
      setPlaylists(prev => prev.map(p => p.id === data.data.id ? data.data : p))
      setEditingPlaylist(null)
    } catch {
      alert('更新合集失败')
    }
  }

  const handleDeletePlaylist = async (id: string) => {
    if (!confirm('确定要删除这个合集吗？')) return
    try {
      await playlistApi.delete(id)
      setPlaylists(prev => prev.filter(p => p.id !== id))
    } catch {
      alert('删除合集失败')
    }
  }

  if (!profileUser && loading) {
    return (
      <div className="flex items-center justify-center py-20 text-muted-foreground">
        加载中...
      </div>
    )
  }

  if (!profileUser) {
    return (
      <div className="text-center py-20">
        <h2 className="text-xl font-bold mb-2">用户不存在</h2>
      </div>
    )
  }

  return (
    <div>
      {/* 用户信息 */}
      <div className="tech-card p-6 mb-6">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-4">
            <div className="w-20 h-20 rounded-full bg-primary/20 flex items-center justify-center text-2xl font-bold text-primary">
              {profileUser.username[0].toUpperCase()}
            </div>
            <div>
              <h1 className="text-2xl font-bold">{profileUser.username}</h1>
              {editing ? (
                <div className="mt-2 space-y-2">
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="邮箱"
                    className="w-full px-3 py-1.5 bg-background border border-border rounded text-sm"
                  />
                  <textarea
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="个人简介"
                    rows={2}
                    className="w-full px-3 py-1.5 bg-background border border-border rounded text-sm resize-none"
                  />
                  <div className="flex gap-2">
                    <button onClick={handleSave} className="px-3 py-1 bg-primary text-primary-foreground rounded text-sm">
                      保存
                    </button>
                    <button onClick={() => setEditing(false)} className="px-3 py-1 bg-muted rounded text-sm">
                      取消
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {profileUser.bio && <p className="text-muted-foreground mt-1">{profileUser.bio}</p>}
                  {isOwnProfile && (
                    <button
                      onClick={() => setEditing(true)}
                      className="mt-2 text-sm text-primary hover:underline"
                    >
                      编辑资料
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 标签页 */}
      <div className="flex gap-4 border-b border-border mb-6">
        <button
          onClick={() => handleSetTab('videos')}
          className={`px-4 py-2 text-sm font-medium border-b-2 ${tab === 'videos' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
        >
          我的视频
        </button>
        {isOwnProfile && (
          <>
            <button
              onClick={() => handleSetTab('playlists')}
              className={`px-4 py-2 text-sm font-medium border-b-2 ${tab === 'playlists' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
            >
              我的合集
            </button>
            <button
              onClick={() => handleSetTab('notifications')}
              className={`px-4 py-2 text-sm font-medium border-b-2 ${tab === 'notifications' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
            >
              我的消息
            </button>
          </>
        )}
      </div>

      {/* 内容 */}
      <div key={tab}>
        {tab === 'videos' ? (
        loading ? (
          <p className="text-muted-foreground text-center py-12">加载中...</p>
        ) : videos.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {videos.map((video) => (
              <VideoManageCard
                key={video.id}
                video={video}
                onDelete={handleDeleteVideo}
                onUpdate={handleUpdateVideo}
                isOwnProfile={isOwnProfile}
                userId={id}
              />
            ))}
          </div>
        ) : (
          <p className="text-muted-foreground text-center py-12">暂无视频</p>
        )
      ) : tab === 'playlists' ? (
        <div>
          {isOwnProfile && (
            <div className="mb-4">
              <button
                onClick={() => setShowCreatePlaylist(true)}
                className="px-4 py-2 bg-primary text-primary-foreground rounded text-sm flex items-center gap-2"
              >
                <Plus className="h-4 w-4" />
                创建合集
              </button>
            </div>
          )}

          {/* 创建合集弹窗 */}
          {showCreatePlaylist && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
              <div className="tech-card p-6 w-full max-w-md">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-bold">创建合集</h3>
                  <button onClick={() => setShowCreatePlaylist(false)}>
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <div className="space-y-4">
                  <div>
                    <label className="text-sm font-medium mb-1 block">合集名称</label>
                    <input
                      type="text"
                      value={newPlaylistTitle}
                      onChange={(e) => setNewPlaylistTitle(e.target.value)}
                      placeholder="输入合集名称"
                      className="w-full px-3 py-2 bg-background border border-border rounded text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-1 block">合集描述</label>
                    <textarea
                      value={newPlaylistDesc}
                      onChange={(e) => setNewPlaylistDesc(e.target.value)}
                      placeholder="输入合集描述（可选）"
                      rows={3}
                      className="w-full px-3 py-2 bg-background border border-border rounded text-sm resize-none"
                    />
                  </div>
                  <div className="flex gap-2 justify-end">
                    <button
                      onClick={() => setShowCreatePlaylist(false)}
                      className="px-4 py-2 bg-muted rounded text-sm"
                    >
                      取消
                    </button>
                    <button
                      onClick={handleCreatePlaylist}
                      className="px-4 py-2 bg-primary text-primary-foreground rounded text-sm"
                    >
                      创建
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 编辑合集弹窗 */}
          {editingPlaylist && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
              <div className="tech-card p-6 w-full max-w-md">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-bold">编辑合集</h3>
                  <button onClick={() => setEditingPlaylist(null)}>
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <div className="space-y-4">
                  <div>
                    <label className="text-sm font-medium mb-1 block">合集名称</label>
                    <input
                      type="text"
                      value={editingPlaylist.title}
                      onChange={(e) => setEditingPlaylist({ ...editingPlaylist, title: e.target.value })}
                      className="w-full px-3 py-2 bg-background border border-border rounded text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-1 block">合集描述</label>
                    <textarea
                      value={editingPlaylist.description || ''}
                      onChange={(e) => setEditingPlaylist({ ...editingPlaylist, description: e.target.value })}
                      rows={3}
                      className="w-full px-3 py-2 bg-background border border-border rounded text-sm resize-none"
                    />
                  </div>
                  <div className="flex gap-2 justify-end">
                    <button
                      onClick={() => setEditingPlaylist(null)}
                      className="px-4 py-2 bg-muted rounded text-sm"
                    >
                      取消
                    </button>
                    <button
                      onClick={handleUpdatePlaylist}
                      className="px-4 py-2 bg-primary text-primary-foreground rounded text-sm"
                    >
                      保存
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 合集列表 */}
          {playlists.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {playlists.map((playlist) => (
                <div key={playlist.id} className="tech-card p-4">
                  <div className="aspect-video bg-muted rounded-lg mb-3 flex items-center justify-center">
                    {playlist.cover_url ? (
                      <img src={playlist.cover_url} alt="" className="w-full h-full object-cover rounded-lg" />
                    ) : (
                      <List className="h-8 w-8 text-muted-foreground" />
                    )}
                  </div>
                  <h3 className="font-medium line-clamp-1">{playlist.title}</h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    {playlist.video_count} 个视频
                  </p>
                  <div className="flex gap-2 mt-3">
                    <button
                      onClick={() => navigate(`/playlist/${playlist.id}`)}
                      className="flex-1 px-3 py-1.5 bg-primary/20 text-primary rounded text-xs"
                    >
                      查看
                    </button>
                    {isOwnProfile && (
                      <>
                        <button
                          onClick={() => setEditingPlaylist(playlist)}
                          className="p-1.5 hover:bg-muted rounded"
                        >
                          <Edit className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDeletePlaylist(playlist.id)}
                          className="p-1.5 hover:bg-muted rounded text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground text-center py-12">暂无合集</p>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {notifications.length === 0 ? (
            <p className="text-muted-foreground text-center py-12">暂无消息</p>
          ) : (
            notifications.map((n) => (
              <Link
                key={n.id}
                to={`/video/${n.video_id}`}
                className="block p-4 bg-card rounded-xl hover:bg-accent transition-colors"
              >
                <div className="flex items-center gap-2">
                  <span className={`px-2 py-0.5 text-xs rounded ${n.type === 'comment' ? 'bg-blue-500/20 text-blue-500' : 'bg-green-500/20 text-green-500'}`}>
                    {n.type === 'comment' ? '评论' : '回复'}
                  </span>
                  <span className="text-xs text-muted-foreground">{n.created_at}</span>
                </div>
                <p className="mt-1 text-sm">
                  <span className="font-medium text-primary">{n.username}</span>
                  {' '}
                  {n.type === 'comment' ? '评论了你的视频' : '回复了你的评论'}
                  {n.video_title && <span className="text-muted-foreground">「{n.video_title}」</span>}
                </p>
                <p className="mt-1 text-xs text-muted-foreground line-clamp-1">{n.content}</p>
              </Link>
            ))
          )}
        </div>
      )}
      </div>
    </div>
  )
}