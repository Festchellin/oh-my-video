import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Eye, Edit2, Trash2, Save, X, Globe, Lock, Link as LinkIcon, Plus } from 'lucide-react'
import { videoApi, playlistApi } from '../api'
import type { Video, Playlist } from '../types'

interface VideoManageCardProps {
  video: Video
  onDelete: (id: string) => void
  onUpdate: (video: Video) => void
  isOwnProfile?: boolean
  userId?: string
}

const VISIBILITY_OPTIONS = [
  { value: 'public', label: '公开', icon: Globe },
  { value: 'unlisted', label: '仅链接', icon: LinkIcon },
  { value: 'private', label: '私有', icon: Lock },
] as const

export function VideoManageCard({ video, onDelete, onUpdate, isOwnProfile = false, userId }: VideoManageCardProps) {
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(video.title)
  const [description, setDescription] = useState(video.description || '')
  const [visibility, setVisibility] = useState(video.visibility)
  const [saving, setSaving] = useState(false)
  const [showPlaylistMenu, setShowPlaylistMenu] = useState(false)
  const [playlists, setPlaylists] = useState<Playlist[]>([])
  const [adding, setAdding] = useState(false)

  const handleSave = async () => {
    setSaving(true)
    try {
      await videoApi.update(video.id, { title, description, visibility })
      onUpdate({ ...video, title, description, visibility })
      setEditing(false)
    } catch {
      alert('保存失败')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!confirm('确定要删除这个视频吗？此操作不可撤销。')) return
    try {
      await videoApi.delete(video.id)
      onDelete(video.id)
    } catch {
      alert('删除失败')
    }
  }

  const handleOpenPlaylistMenu = async () => {
    if (!showPlaylistMenu) {
      const uid = userId || video.user_id
      if (!uid) {
        setPlaylists([])
        setShowPlaylistMenu(true)
        return
      }
      try {
        const { data } = await playlistApi.userPlaylists(uid)
        setPlaylists(Array.isArray(data.data) ? data.data : [])
      } catch {
        setPlaylists([])
      }
    }
    setShowPlaylistMenu(!showPlaylistMenu)
  }

  const handleAddToPlaylist = async (playlistId: string) => {
    setAdding(true)
    try {
      await playlistApi.addVideo(playlistId, video.id)
      alert('已添加到合集')
      setShowPlaylistMenu(false)
    } catch (err: any) {
      alert(err.response?.data?.error || '添加失败')
    } finally {
      setAdding(false)
    }
  }

  const formatDuration = (seconds: number): string => {
    const h = Math.floor(seconds / 3600)
    const m = Math.floor((seconds % 3600) / 60)
    const s = seconds % 60
    if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
    return `${m}:${s.toString().padStart(2, '0')}`
  }

  const VisibilityIcon = VISIBILITY_OPTIONS.find((o) => o.value === visibility)?.icon || Globe

  return (
    <div className="bg-card border border-border rounded-xl">
      {/* 封面 */}
      <div className="relative aspect-video bg-muted overflow-hidden rounded-t-xl">
        {video.cover_url ? (
          <img src={video.cover_url} alt={video.title} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-muted-foreground">
            暂无封面
          </div>
        )}
        {/* 时长 */}
        <span className="absolute bottom-2 right-2 px-2 py-0.5 bg-black/80 text-xs rounded text-white">
          {formatDuration(video.duration)}
        </span>
        {/* 可见性标识 */}
        <span className="absolute top-2 left-2 px-2 py-0.5 bg-black/70 text-xs rounded text-white flex items-center gap-1">
          <VisibilityIcon className="h-3 w-3" />
          {VISIBILITY_OPTIONS.find((o) => o.value === visibility)?.label}
        </span>
      </div>

      {/* 内容区 */}
      {editing ? (
        <div className="p-3 space-y-3">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-2 py-1.5 bg-background border border-border rounded text-sm font-medium"
            placeholder="视频标题"
          />
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            className="w-full px-2 py-1.5 bg-background border border-border rounded text-xs resize-none"
            placeholder="视频简介"
          />
          <div className="flex gap-1">
            {VISIBILITY_OPTIONS.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                onClick={() => setVisibility(value)}
                className={`flex-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded text-xs border transition-colors ${
                  visibility === value
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border text-muted-foreground hover:bg-accent'
                }`}
              >
                <Icon className="h-3 w-3" />
                {label}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 bg-primary text-primary-foreground rounded text-xs disabled:opacity-50"
            >
              <Save className="h-3 w-3" />
              {saving ? '保存中...' : '保存'}
            </button>
            <button
              onClick={() => {
                setTitle(video.title)
                setDescription(video.description || '')
                setVisibility(video.visibility)
                setEditing(false)
              }}
              className="flex items-center justify-center gap-1 px-2 py-1.5 bg-muted rounded text-xs"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        </div>
      ) : (
        <div className="p-3">
          <Link to={`/video/${video.id}`} className="text-sm font-medium line-clamp-2 hover:text-primary transition-colors">
            {video.title}
          </Link>
          <div className="mt-2 flex items-center gap-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <Eye className="h-3 w-3" />
              {video.view_count}
            </span>
            <span>{new Date(video.created_at).toLocaleDateString('zh-CN')}</span>
          </div>

          {/* 操作按钮 */}
          <div className="mt-3 flex gap-2 pt-3 border-t border-border relative">
            {isOwnProfile && (
              <div className="relative">
                <button
                  onClick={handleOpenPlaylistMenu}
                  className="flex items-center justify-center gap-1 px-2 py-1.5 bg-blue-500/10 hover:bg-blue-500/20 text-blue-500 rounded text-xs transition-colors"
                >
                  <Plus className="h-3 w-3" />
                  加入合集
                </button>
                {showPlaylistMenu && (
                  <div className="absolute top-full left-0 mt-1 w-48 bg-card border border-border rounded shadow-lg z-10 max-h-48 overflow-y-auto">
                    {playlists.length === 0 ? (
                      <div className="px-3 py-2 text-xs text-muted-foreground">暂无合集</div>
                    ) : (
                      playlists.map((playlist) => (
                        <button
                          key={playlist.id}
                          onClick={() => handleAddToPlaylist(playlist.id)}
                          disabled={adding}
                          className="w-full text-left px-3 py-2 text-xs hover:bg-accent transition-colors"
                        >
                          {playlist.title}
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            )}
            <button
              onClick={() => setEditing(true)}
              className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 bg-muted hover:bg-accent rounded text-xs transition-colors"
            >
              <Edit2 className="h-3 w-3" />
              编辑
            </button>
            <button
              onClick={handleDelete}
              className="flex items-center justify-center gap-1 px-2 py-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-500 rounded text-xs transition-colors"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
