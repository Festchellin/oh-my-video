import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { Eye, Clock } from 'lucide-react'
import { playlistApi } from '../api'
import type { Playlist, Video } from '../types'

export function PlaylistPage() {
  const { id } = useParams()
  const [playlist, setPlaylist] = useState<Playlist | null>(null)
  const [videos, setVideos] = useState<Video[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!id) return
    playlistApi.get(id).then(({ data }) => {
      const result = data.data as { playlist: Playlist; videos: Video[] }
      setPlaylist(result.playlist)
      setVideos(result.videos || [])
    }).catch(() => {
      setPlaylist(null)
    }).finally(() => {
      setLoading(false)
    })
  }, [id])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-muted-foreground">
        加载中...
      </div>
    )
  }

  if (!playlist) {
    return (
      <div className="text-center py-20">
        <h2 className="text-xl font-bold mb-2">合集不存在</h2>
        <Link to="/" className="text-primary hover:underline">返回首页</Link>
      </div>
    )
  }

  const formatDuration = (seconds: number): string => {
    const h = Math.floor(seconds / 3600)
    const m = Math.floor((seconds % 3600) / 60)
    const s = seconds % 60
    if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
    return `${m}:${s.toString().padStart(2, '0')}`
  }

  return (
    <div>
      {/* 合集信息 */}
      <div className="tech-card p-6 mb-6">
        <div className="flex gap-6">
          <div className="w-48 aspect-video bg-muted rounded-lg flex items-center justify-center flex-shrink-0">
            {playlist.cover_url ? (
              <img src={playlist.cover_url} alt="" className="w-full h-full object-cover rounded-lg" />
            ) : (
              <span className="text-muted-foreground">暂无封面</span>
            )}
          </div>
          <div className="flex-1">
            <h1 className="text-2xl font-bold mb-2">{playlist.title}</h1>
            {playlist.description && (
              <p className="text-muted-foreground mb-2">{playlist.description}</p>
            )}
            <div className="flex items-center gap-4 text-sm text-muted-foreground">
              <span>{playlist.video_count} 个视频</span>
              <span>{playlist.total_views} 次播放</span>
              {playlist.user && (
                <Link to={`/user/${playlist.user_id}`} className="text-primary hover:underline">
                  {playlist.user.username}
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 视频列表 */}
      <h2 className="text-xl font-bold mb-4">视频列表</h2>
      {videos.length === 0 ? (
        <p className="text-muted-foreground text-center py-12">暂无视频</p>
      ) : (
        <div className="space-y-3">
          {videos.map((video, index) => (
            <Link
              key={video.id}
              to={`/video/${video.id}?playlist=${playlist.id}&index=${index}`}
              className="flex gap-4 p-4 bg-card rounded-xl hover:bg-accent transition-colors"
            >
              <div className="relative aspect-video w-40 bg-muted rounded overflow-hidden flex-shrink-0">
                {video.cover_url ? (
                  <img src={video.cover_url} alt={video.title} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                    暂无封面
                  </div>
                )}
                <span className="absolute top-2 left-2 px-2 py-0.5 bg-black/80 text-xs rounded text-white">
                  {index + 1}
                </span>
                <span className="absolute bottom-2 right-2 px-2 py-0.5 bg-black/80 text-xs rounded text-white flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {formatDuration(video.duration)}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-medium line-clamp-2 hover:text-primary transition-colors">
                  {video.title}
                </h3>
                <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                  {video.description || '暂无简介'}
                </p>
                <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Eye className="h-3 w-3" />
                    {video.view_count}
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}