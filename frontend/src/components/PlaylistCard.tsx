import { Link } from 'react-router-dom'
import { Play, Eye, List } from 'lucide-react'

interface PlaylistCardProps {
  playlist: {
    id: string
    title: string
    description?: string
    cover_url?: string
    video_count: number
    total_views: number
    user?: { username: string }
    created_at: string
  }
}

export function PlaylistCard({ playlist }: PlaylistCardProps) {
  return (
    <Link to={`/playlist/${playlist.id}`} className="group block">
      <div className="tech-card overflow-hidden p-0 h-full flex flex-col">
        {/* 封面 */}
        <div className="relative aspect-video overflow-hidden bg-muted flex-shrink-0">
          {playlist.cover_url ? (
            <img
              src={playlist.cover_url}
              alt={playlist.title}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <List className="h-12 w-12 text-muted-foreground" />
            </div>
          )}
          {/* 视频数量 */}
          <span className="absolute bottom-2 right-2 px-2 py-0.5 bg-black/80 text-xs rounded text-white flex items-center gap-1">
            <Play className="h-3 w-3" />
            {playlist.video_count}
          </span>
          {/* 播放按钮悬停效果 */}
          <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity">
            <Play className="h-12 w-12 text-white" />
          </div>
        </div>

        {/* 信息 */}
        <div className="p-3 flex flex-col flex-1 min-h-0">
          <h3 className="text-sm font-medium line-clamp-2 group-hover:text-primary transition-colors h-10">
            {playlist.title}
          </h3>
          <div className="mt-auto pt-2 flex items-center justify-between text-xs text-muted-foreground">
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1">
                <Eye className="h-3 w-3" />
                {playlist.total_views}
              </span>
            </div>
            <span className="truncate max-w-[80px]">
              {playlist.user?.username || '未知用户'}
            </span>
          </div>
        </div>
      </div>
    </Link>
  )
}