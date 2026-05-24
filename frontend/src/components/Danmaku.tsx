import { useEffect, useState, useRef, useCallback } from 'react'
import { danmakuApi } from '../api'
import type { Danmaku } from '../types'

interface DanmakuLayerProps {
  videoId: string
  danmakus: Danmaku[]
  currentTime: number
  enabled: boolean
  isPlaying: boolean
}

interface ActiveDanmaku extends Danmaku {
  top: number
  animDuration: number // 总动画时长(秒)
  progress: number     // 当前进度 0~1
}

export function DanmakuLayer({ videoId: _videoId, danmakus, currentTime, enabled, isPlaying }: DanmakuLayerProps) {
  const [active, setActive] = useState<ActiveDanmaku[]>([])
  const shownIdsRef = useRef<Set<string>>(new Set())
  const prevTimeRef = useRef(-1)
  const rafRef = useRef<number>(0)
  const lastTickRef = useRef(0)

  // 弹幕触发逻辑
  useEffect(() => {
    if (!enabled) {
      setActive([])
      shownIdsRef.current.clear()
      prevTimeRef.current = -1
      return
    }

    if (currentTime < prevTimeRef.current - 2) {
      shownIdsRef.current.clear()
    }
    prevTimeRef.current = currentTime

    const list = Array.isArray(danmakus) ? danmakus : []
    const newOnes = list.filter(
      (d) => Math.round(d.time_point) === currentTime && !shownIdsRef.current.has(d.id)
    )

    if (newOnes.length > 0) {
      shownIdsRef.current = new Set([...shownIdsRef.current, ...newOnes.map(d => d.id)])
      setActive((prev) => [
        ...prev,
        ...newOnes.map((d) => ({
          ...d,
          top: Math.floor(Math.random() * 10) * 8 + 2,
          animDuration: 10 + Math.random() * 5,
          progress: 0,
        })),
      ])
    }
  }, [currentTime, enabled, danmakus])

  // 用 rAF 驱动弹幕进度（只在播放时更新）
  useEffect(() => {
    if (!isPlaying || active.length === 0) return

    const tick = () => {
      const now = Date.now()
      const delta = lastTickRef.current ? (now - lastTickRef.current) / 1000 : 0
      lastTickRef.current = now

      setActive((prev) => {
        if (prev.length === 0) return prev
        const next = prev.map((d) => ({
          ...d,
          progress: d.progress + delta / d.animDuration,
        })).filter((d) => d.progress < 1)

        return next
      })

      rafRef.current = requestAnimationFrame(tick)
    }

    lastTickRef.current = Date.now()
    rafRef.current = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(rafRef.current)
      lastTickRef.current = 0
    }
  }, [isPlaying, active.length])

  // 动画结束后移除
  const handleDone = useCallback((id: string) => {
    setActive((prev) => prev.filter((d) => d.id !== id))
  }, [])

  if (active.length === 0) return null

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden" style={{ zIndex: 10 }}>
      {active.map((d) => {
        // progress 0→1: 从右到左
        // 起始: right: 0%, translateX(100%) → 弹幕完全在屏幕右侧外
        // 结束: right: 100%, translateX(100%) → 弹幕完全在屏幕左侧外
        const rightPct = d.progress * 100
        return (
          <div
            key={d.id}
            className="absolute whitespace-nowrap"
            style={{
              top: `${d.top}%`,
              right: `${rightPct}%`,
              transform: 'translateX(100%)',
              color: d.color,
              fontSize: `${Math.max(d.font_size || 25, 16)}px`,
              fontWeight: 'bold',
              textShadow: '1px 1px 2px rgba(0,0,0,0.8), -1px -1px 2px rgba(0,0,0,0.8)',
              transition: isPlaying ? 'none' : 'none',
            }}
            onTransitionEnd={() => handleDone(d.id)}
          >
            {d.content}
          </div>
        )
      })}
    </div>
  )
}

interface DanmakuInputProps {
  videoId: string
  currentTime: number
  onSend: (danmaku: Danmaku) => void
  setDanmakus: React.Dispatch<React.SetStateAction<Danmaku[]>>
}

const COLORS = ['#FFFFFF', '#FF6B6B', '#4ECDC4', '#45B7D1', '#FED330', '#A29BFE', '#FD79A8']

export function DanmakuInput({ videoId, currentTime, onSend, setDanmakus }: DanmakuInputProps) {
  const [content, setContent] = useState('')
  const [color, setColor] = useState('#FFFFFF')
  const [showColors, setShowColors] = useState(false)

  const handleSend = async () => {
    if (!content.trim()) return
    try {
      const { data } = await danmakuApi.create(videoId, {
        content: content.trim(),
        time_point: currentTime,
        color,
        mode: 1,
        font_size: 25,
      })
      onSend(data.data)
      setDanmakus((prev) => [...prev, data.data])
      setContent('')
    } catch (err: any) {
      const msg = err.response?.data?.error || '发送弹幕失败'
      alert(msg)
    }
  }

  return (
    <div className="flex items-center gap-2">
      <div className="relative">
        <button
          onClick={() => setShowColors(!showColors)}
          className="w-8 h-8 rounded-full border-2 border-border shrink-0"
          style={{ backgroundColor: color }}
        />
        {showColors && (
          <div className="absolute bottom-full left-0 mb-2 p-2 bg-card border border-border rounded-lg shadow-lg flex gap-1.5">
            {COLORS.map((c) => (
              <button
                key={c}
                onClick={() => { setColor(c); setShowColors(false) }}
                className="w-6 h-6 rounded-full border-2 shrink-0"
                style={{ backgroundColor: c, borderColor: color === c ? 'white' : 'transparent' }}
              />
            ))}
          </div>
        )}
      </div>
      <input
        value={content}
        onChange={(e) => setContent(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && handleSend()}
        placeholder="发条弹幕吧..."
        className="flex-1 px-3 py-1.5 bg-background border border-border rounded text-sm"
        maxLength={500}
      />
      <button
        onClick={handleSend}
        className="px-4 py-1.5 bg-primary text-primary-foreground rounded text-sm shrink-0"
      >
        发送
      </button>
    </div>
  )
}
