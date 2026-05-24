import { useEffect, useState } from 'react'
import { commentApi } from '../api'
import { useAuthStore } from '../store'
import type { Comment } from '../types'

interface CommentSectionProps {
  videoId: string
  videoOwnerId?: string
}

export function CommentSection({ videoId, videoOwnerId }: CommentSectionProps) {
  const { isAuthenticated, user } = useAuthStore()
  const [comments, setComments] = useState<Comment[]>([])
  const [content, setContent] = useState('')
  const [loading, setLoading] = useState(true)
  const [posting, setPosting] = useState(false)

  useEffect(() => {
    commentApi.list(videoId).then(({ data }) => {
      setComments(Array.isArray(data.data) ? data.data : [])
    }).catch(() => {
      setComments([])
    }).finally(() => setLoading(false))
  }, [videoId])

  // 检查是否有回复我的评论
  const myReplyNotifications = comments.reduce<string[]>((acc, comment) => {
    if (comment.user_id === user?.id && comment.replies && comment.replies.length > 0) {
      const myReplies = comment.replies.filter((r) => r.user_id !== user?.id)
      if (myReplies.length > 0) {
        acc.push(`${myReplies.length} 人回复了你的评论「${comment.content.slice(0, 10)}...」`)
      }
    }
    return acc
  }, [])

  const handlePost = async () => {
    if (!content.trim()) return
    setPosting(true)
    try {
      const { data } = await commentApi.create(videoId, { content: content.trim() })
      setComments((prev) => [data.data, ...prev])
      setContent('')
    } catch (err: any) {
      if (err.response?.status === 401) {
        alert('请先登录后再发表评论')
      } else {
        alert('发送评论失败')
      }
    } finally {
      setPosting(false)
    }
  }

  return (
    <div className="mt-6">
      <h2 className="text-xl font-bold mb-4">评论</h2>

      {/* 回复通知 */}
      {isAuthenticated && myReplyNotifications.length > 0 && (
        <div className="mb-4 p-3 bg-primary/10 border border-primary/20 rounded-lg">
          <p className="text-sm text-primary font-medium">有新回复</p>
          {myReplyNotifications.map((n, i) => (
            <p key={i} className="text-xs text-primary/80 mt-1">{n}</p>
          ))}
        </div>
      )}

      {/* 输入框 */}
      {isAuthenticated ? (
        <div className="mb-6">
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="写下你的评论..."
            rows={3}
            className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm resize-none"
            maxLength={2000}
          />
          <div className="mt-2 flex justify-end">
            <button
              onClick={() => handlePost()}
              disabled={posting || !content.trim()}
              className="px-4 py-1.5 bg-primary text-primary-foreground rounded text-sm disabled:opacity-50"
            >
              {posting ? '发送中...' : '发送'}
            </button>
          </div>
        </div>
      ) : (
        <p className="text-muted-foreground text-sm mb-6">登录后即可发表评论</p>
      )}

      {/* 评论列表 */}
      {loading ? (
        <p className="text-muted-foreground text-sm">加载中...</p>
      ) : comments.length === 0 ? (
        <p className="text-muted-foreground text-sm">暂无评论，快来抢沙发吧</p>
      ) : (
        <div className="space-y-4">
          {comments.map((comment) => (
            <CommentItem
              key={comment.id}
              comment={comment}
              videoOwnerId={videoOwnerId}
              currentUserId={user?.id}
            />
          ))}
        </div>
      )}
    </div>
  )
}

interface CommentItemProps {
  comment: Comment
  videoOwnerId?: string
  currentUserId?: string
}

function CommentItem({ comment, videoOwnerId, currentUserId }: CommentItemProps) {
  const { isAuthenticated } = useAuthStore()
  const [showReply, setShowReply] = useState(false)
  const [replyContent, setReplyContent] = useState('')
  const [showReplies, setShowReplies] = useState(false)
  const [replies, setReplies] = useState<Comment[]>(comment.replies || [])

  const handleReply = async () => {
    if (!replyContent.trim()) return
    try {
      const { data } = await commentApi.create(comment.video_id, {
        content: replyContent.trim(),
        parent_id: comment.id,
      })
      setReplies((prev) => [...prev, data.data])
      setReplyContent('')
      setShowReply(false)
      setShowReplies(true)
    } catch {}
  }

  return (
    <div className="p-4 bg-card rounded-xl">
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-sm font-bold shrink-0">
          {comment.user?.username?.[0]?.toUpperCase() || '?'}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-medium">{comment.user?.username || '未知用户'}</span>
            {comment.user_id === videoOwnerId && (
              <span className="px-1.5 py-0.5 bg-primary/20 text-primary text-xs rounded">UP主</span>
            )}
            <span className="text-xs text-muted-foreground">{formatDate(comment.created_at)}</span>
          </div>
          <p className="mt-1 text-sm whitespace-pre-wrap">{comment.content}</p>
          <div className="mt-2 flex gap-3">
            {isAuthenticated && (
              <button
                onClick={() => setShowReply(!showReply)}
                className="text-xs text-muted-foreground hover:text-foreground"
              >
                回复
              </button>
            )}
            {replies.length > 0 && (
              <button
                onClick={() => setShowReplies(!showReplies)}
                className="text-xs text-muted-foreground hover:text-foreground"
              >
                {showReplies ? '收起' : `${replies.length} 条回复`}
              </button>
            )}
          </div>

          {/* 回复输入框 */}
          {showReply && (
            <div className="mt-2 flex gap-2">
              <input
                value={replyContent}
                onChange={(e) => setReplyContent(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleReply()}
                placeholder={`回复 ${comment.user?.username}...`}
                className="flex-1 px-2 py-1 bg-background border border-border rounded text-xs"
                maxLength={2000}
              />
              <button onClick={handleReply} className="px-2 py-1 bg-primary text-primary-foreground rounded text-xs">发送</button>
            </div>
          )}

          {/* 子评论（递归） */}
          {showReplies && replies.length > 0 && (
            <div className="mt-3 pl-3 border-l-2 border-border space-y-3">
              {replies.map((reply) => (
                <div key={reply.id}>
                  <CommentItem
                    comment={reply}
                    videoOwnerId={videoOwnerId}
                    currentUserId={currentUserId}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function formatDate(dateStr: string) {
  const date = new Date(dateStr)
  const now = new Date()
  const diff = Math.floor((now.getTime() - date.getTime()) / 1000)
  if (diff < 60) return '刚刚'
  if (diff < 3600) return `${Math.floor(diff / 60)}分钟前`
  if (diff < 86400) return `${Math.floor(diff / 3600)}小时前`
  if (diff < 604800) return `${Math.floor(diff / 86400)}天前`
  return date.toLocaleDateString('zh-CN')
}
