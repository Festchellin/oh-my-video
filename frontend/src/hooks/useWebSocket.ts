import { useEffect, useRef, useCallback } from 'react'
import { useAuthStore } from '../store'

interface WSNotification {
  type: 'comment' | 'reply'
  video_id: string
  video_title: string
  content: string
  username: string
}

interface WSMessage {
  type: string
  data: WSNotification
}

export function useWebSocket(onNotification: (notif: WSNotification) => void) {
  const { token, isAuthenticated } = useAuthStore()
  const wsRef = useRef<WebSocket | null>(null)
  const reconnectTimer = useRef<ReturnType<typeof setTimeout>>()
  const onNotificationRef = useRef(onNotification)
  onNotificationRef.current = onNotification

  const connect = useCallback(() => {
    if (!isAuthenticated || !token || wsRef.current?.readyState === WebSocket.OPEN) return

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const wsUrl = `${protocol}//${window.location.host}/api/ws?token=${token}`

    const ws = new WebSocket(wsUrl)
    wsRef.current = ws

    ws.onopen = () => {
      // 连接成功
    }

    ws.onmessage = (event) => {
      try {
        const msg: WSMessage = JSON.parse(event.data)
        if (msg.type === 'notification') {
          onNotificationRef.current(msg.data)
        }
      } catch {
        // 忽略解析错误
      }
    }

    ws.onclose = () => {
      wsRef.current = null
      // 5秒后重连
      reconnectTimer.current = setTimeout(() => {
        connect()
      }, 5000)
    }

    ws.onerror = () => {
      ws.close()
    }
  }, [isAuthenticated, token])

  useEffect(() => {
    connect()
    return () => {
      if (reconnectTimer.current) {
        clearTimeout(reconnectTimer.current)
      }
      if (wsRef.current) {
        wsRef.current.close()
        wsRef.current = null
      }
    }
  }, [connect])

  return wsRef
}
