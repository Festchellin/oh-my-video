import { useEffect, useState } from 'react'
import { VideoCard } from '../components/VideoCard'
import { videoApi } from '../api'
import type { Video } from '../types'

export function HomePage() {
  const [videos, setVideos] = useState<Video[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchVideos = async () => {
      try {
        const { data } = await videoApi.list()
        setVideos(data.data.items || [])
      } catch (e) {
        console.error('Failed to fetch videos:', e)
      } finally {
        setLoading(false)
      }
    }
    fetchVideos()
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-muted-foreground">加载中...</div>
      </div>
    )
  }

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">推荐视频</h1>
        <p className="text-muted-foreground mt-2">发现优质学习内容</p>
      </div>
      
      {videos.length === 0 ? (
        <div className="text-center py-20">
          <p className="text-muted-foreground">暂无视频，快去上传吧！</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 auto-rows-fr">
          {videos.map((video) => (
            <VideoCard key={video.id} video={video} />
          ))}
        </div>
      )}
    </div>
  )
}
