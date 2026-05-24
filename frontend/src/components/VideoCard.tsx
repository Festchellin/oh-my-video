import { Link } from 'react-router-dom'
import { Play, Eye, Clock } from 'lucide-react'
import type { Video } from '../types'

interface VideoCardProps {
  video: Video
}

function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const secs = seconds % 60
  
  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }
  return `${minutes}:${secs.toString().padStart(2, '0')}`
}

function formatNumber(num: number): string {
  if (num >= 10000) {
    return `${(num / 10000).toFixed(1)}万`
  }
  if (num >= 1000) {
    return `${(num / 1000).toFixed(1)}k`
  }
  return num.toString()
}

function timeAgo(date: string): string {
  const now = new Date()
  const past = new Date(date)
  const diff = Math.floor((now.getTime() - past.getTime()) / 1000)
  
  if (diff < 60) return '刚刚'
  if (diff < 3600) return `${Math.floor(diff / 60)}分钟前`
  if (diff < 86400) return `${Math.floor(diff / 3600)}小时前`
  if (diff < 604800) return `${Math.floor(diff / 86400)}天前`
  return past.toLocaleDateString('zh-CN')
}

export function VideoCard({ video }: VideoCardProps) {
  return (
    <Link to={`/video/${video.id}`} className="group block h-full">
      <div className="tech-card overflow-hidden p-0 h-full flex flex-col">
        {/* 封面 */}
        <div className="relative aspect-video overflow-hidden bg-muted flex-shrink-0">
          {video.cover_url ? (
            <img
              src={video.cover_url}
              alt={video.title}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-muted-foreground text-xs">
              暂无封面
            </div>
          )}
          {/* 时长 */}
          <span className="absolute bottom-2 right-2 px-2 py-0.5 bg-black/80 text-xs rounded text-white flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {formatDuration(video.duration)}
          </span>
          {/* 播放按钮悬停效果 */}
          <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity">
            <Play className="h-12 w-12 text-white" />
          </div>
        </div>
        
        {/* 信息 */}
        <div className="p-3 flex flex-col flex-1 min-h-0">
          <h3 className="text-sm font-medium line-clamp-2 group-hover:text-primary transition-colors h-10">
            {video.title}
          </h3>
          <div className="mt-auto pt-2 flex items-center justify-between text-xs text-muted-foreground">
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1">
                <Eye className="h-3 w-3" />
                {formatNumber(video.view_count)}
              </span>
              <span>{timeAgo(video.created_at)}</span>
            </div>
            <span className="truncate max-w-[80px]">
              {video.user?.username || '未知用户'}
            </span>
          </div>
        </div>
      </div>
    </Link>
  )
}
