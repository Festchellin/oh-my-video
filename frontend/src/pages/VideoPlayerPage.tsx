import { useEffect, useState, useRef } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { videoApi, playlistApi } from '../api'
import { DanmakuLayer, DanmakuInput } from '../components/Danmaku'
import { CommentSection } from '../components/Comment'
import type { Video, Danmaku, Playlist } from '../types'

interface PlaylistWithVideos {
  playlist: Playlist
  videos: Video[]
}

export function VideoPlayerPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [video, setVideo] = useState<Video | null>(null)
  const [loading, setLoading] = useState(true)
  const [currentTime, setCurrentTime] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [danmakuEnabled, setDanmakuEnabled] = useState(true)
  const [danmakuCount, setDanmakuCount] = useState(0)
  const [danmakus, setDanmakus] = useState<Danmaku[]>([])
  const [videoPlaylists, setVideoPlaylists] = useState<PlaylistWithVideos[]>([])

  useEffect(() => {
    if (!id) return
    const fetchVideo = async () => {
      try {
        setLoading(true)
        const { data } = await videoApi.get(id)
        setVideo(data.data)
      } catch {
        setVideo(null)
      } finally {
        setLoading(false)
      }
    }
    fetchVideo()
  }, [id])

  // 加载视频所属的合集
  useEffect(() => {
    if (!id) return
    playlistApi.videoPlaylists(id).then(({ data }) => {
      const items = Array.isArray(data.data) ? data.data : []
      setVideoPlaylists(items)
    }).catch(() => {
      setVideoPlaylists([])
    })
  }, [id])

  // 加载弹幕数量
  useEffect(() => {
    if (!id) return
    import('../api').then(({ danmakuApi }) => {
      danmakuApi.list(id).then(({ data }) => {
        const items = Array.isArray(data.data) ? data.data : []
        setDanmakus(items)
        setDanmakuCount(items.length)
      }).catch(() => {})
    })
  }, [id])

  const handleDanmakuSent = (_: Danmaku) => {
    setDanmakuCount((c) => c + 1)
  }

  // 增加播放次数（仅首次开始播放时）
  const hasIncremented = useRef(false)
  useEffect(() => {
    if (isPlaying && !hasIncremented.current && id) {
      hasIncremented.current = true
      videoApi.incrementView(id).catch(() => {})
    }
  }, [isPlaying, id])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-muted-foreground">
        加载中...
      </div>
    )
  }

  if (!video) {
    return (
      <div className="text-center py-20">
        <h2 className="text-xl font-bold mb-2">视频不存在</h2>
        <Link to="/" className="text-blue-500 hover:underline">返回首页</Link>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2">
        {/* 播放器 */}
        <div className="relative aspect-video bg-black rounded-xl overflow-hidden mb-4">
          <video
            className="w-full h-full"
            controls
            src={video.video_url}
            onTimeUpdate={(e) => setCurrentTime(Math.floor(e.currentTarget.currentTime))}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onEnded={() => setIsPlaying(false)}
          />
          {/* 弹幕层 */}
          {id && (
            <DanmakuLayer
              videoId={id}
              danmakus={danmakus}
              currentTime={currentTime}
              enabled={danmakuEnabled && isPlaying}
              isPlaying={isPlaying}
            />
          )}
          {/* 弹幕开关 */}
          <button
            onClick={() => setDanmakuEnabled(!danmakuEnabled)}
            className="absolute top-2 right-2 z-20 px-2 py-1 bg-black/60 text-white text-xs rounded hover:bg-black/80"
          >
            {danmakuEnabled ? '弹幕 开' : '弹幕 关'}
          </button>
        </div>

        {/* 弹幕输入 */}
        <div className="mb-4">
          {id && (
            <DanmakuInput
              videoId={video.id}
              currentTime={currentTime}
              onSend={handleDanmakuSent}
              setDanmakus={setDanmakus}
            />
          )}
        </div>

        <h1 className="text-2xl font-bold">{video.title}</h1>
        <div className="mt-2 flex items-center gap-4 text-sm text-muted-foreground">
          <span>{video.view_count} 次播放</span>
          <span>{new Date(video.created_at).toLocaleDateString('zh-CN')}</span>
          <span>弹幕: {danmakuCount}</span>
        </div>

        {video.description && (
          <div className="mt-4 p-4 bg-card rounded-xl">
            <h3 className="font-medium mb-2">简介</h3>
            <p className="text-sm text-muted-foreground whitespace-pre-wrap">{video.description}</p>
          </div>
        )}

        {/* 评论 */}
        {id && <CommentSection videoId={id} videoOwnerId={video.user?.id} />}
      </div>

      <div className="lg:col-span-1 space-y-4">
        <div>
          <h2 className="text-lg font-bold mb-4">UP主</h2>
          <div className="p-4 bg-card rounded-xl">
            {video.user && (
              <Link to={`/user/${video.user.id}`} className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center text-sm font-bold">
                  {video.user.username[0].toUpperCase()}
                </div>
                <span className="font-medium">{video.user.username}</span>
              </Link>
            )}
          </div>
        </div>

        {/* 视频所属合集 */}
        {videoPlaylists.length > 0 && (
          <div>
            <h2 className="text-lg font-bold mb-4">所属合集</h2>
            <div className="space-y-3">
              {videoPlaylists.map(({ playlist, videos }) => (
                <div key={playlist.id} className="bg-card rounded-xl overflow-hidden">
                  <Link
                    to={`/playlist/${playlist.id}`}
                    className="block p-3 hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm truncate">{playlist.title}</span>
                      <span className="text-xs text-muted-foreground shrink-0">{videos.length}P</span>
                    </div>
                  </Link>
                  <div className="max-h-64 overflow-y-auto">
                    {videos.map((v, idx) => (
                      <button
                        key={v.id}
                        onClick={() => navigate(`/video/${v.id}`)}
                        className={`w-full text-left px-3 py-2 flex items-center gap-2 hover:bg-muted/50 transition-colors ${
                          v.id === id ? 'bg-muted/80' : ''
                        }`}
                      >
                        <span className="text-xs text-muted-foreground w-5 shrink-0 text-right">{idx + 1}</span>
                        <span className={`text-sm truncate ${v.id === id ? 'font-bold' : ''}`}>
                          {v.title}
                        </span>
                        {v.id === id && (
                          <span className="text-xs text-blue-500 shrink-0">播放中</span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
