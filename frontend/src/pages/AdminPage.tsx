import { useEffect, useState, useCallback } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  Users, Video, MessageSquare, FolderTree, Settings, BarChart3,
  Check, X, Trash2, Ban, Shield, Edit, Plus, Save, Search,
  ChevronLeft, ChevronRight, Loader2, Eye, Play
} from 'lucide-react'
import { adminApi } from '../api'
import { useAuthStore } from '../store'
import {
  PieChart, Pie, Cell, ResponsiveContainer, Tooltip,
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
} from 'recharts'

const TABS = [
  { key: 'dashboard', label: '概览', icon: BarChart3 },
  { key: 'users', label: '用户', icon: Users },
  { key: 'videos', label: '视频', icon: Video },
  { key: 'comments', label: '评论', icon: MessageSquare },
  { key: 'categories', label: '分类', icon: FolderTree },
  { key: 'settings', label: '设置', icon: Settings },
]

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    pending: 'bg-yellow-500/20 text-yellow-500',
    processing: 'bg-blue-500/20 text-blue-500',
    ready: 'bg-green-500/20 text-green-500',
    error: 'bg-red-500/20 text-red-500',
  }
  const labels: Record<string, string> = {
    pending: '待审核', processing: '处理中', ready: '已通过', error: '错误',
  }
  return (
    <span className={`px-2 py-0.5 text-xs rounded ${map[status] || 'bg-gray-500/20 text-gray-500'}`}>
      {labels[status] || status}
    </span>
  )
}

function VisibilityBadge({ v }: { v: string }) {
  const map: Record<string, string> = {
    public: 'bg-green-500/20 text-green-500',
    unlisted: 'bg-yellow-500/20 text-yellow-500',
    private: 'bg-red-500/20 text-red-500',
  }
  const labels: Record<string, string> = { public: '公开', unlisted: '非公开', private: '私有' }
  return (
    <span className={`px-2 py-0.5 text-xs rounded ${map[v] || 'bg-gray-500/20 text-gray-500'}`}>
      {labels[v] || v}
    </span>
  )
}

function Pagination({ page, pageSize, total, onPageChange }: { page: number; pageSize: number; total: number; onPageChange: (p: number) => void }) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  if (totalPages <= 1) return null
  return (
    <div className="flex items-center justify-between mt-4 text-sm text-muted-foreground">
      <span>共 {total} 条</span>
      <div className="flex items-center gap-2">
        <button disabled={page <= 1} onClick={() => onPageChange(page - 1)} className="p-1 rounded hover:bg-accent disabled:opacity-30"><ChevronLeft className="h-4 w-4" /></button>
        <span>{page} / {totalPages}</span>
        <button disabled={page >= totalPages} onClick={() => onPageChange(page + 1)} className="p-1 rounded hover:bg-accent disabled:opacity-30"><ChevronRight className="h-4 w-4" /></button>
      </div>
    </div>
  )
}

// ========== Dashboard Tab ==========
const STATUS_COLORS: Record<string, string> = {
  pending: '#eab308',
  processing: '#3b82f6',
  ready: '#22c55e',
  error: '#ef4444',
}
const STATUS_LABELS: Record<string, string> = {
  pending: '待审核', processing: '处理中', ready: '已通过', error: '错误',
}

const CHART_COLORS = ['#3b82f6', '#22c55e', '#eab308', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#f97316']

function DashboardTab() {
  const [stats, setStats] = useState<Record<string, any> | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    adminApi.stats().then(({ data }) => {
      if (!cancelled) setStats(data.data as Record<string, any>)
    }).catch((err) => {
      if (!cancelled) {
        console.error('获取统计失败:', err)
        setStats({})
      }
    }).finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])

  if (loading) return <div className="flex justify-center py-12 text-muted-foreground"><Loader2 className="h-6 w-6 animate-spin" /> 加载中...</div>
  if (!stats) return null

  const cards = [
    { label: '用户', value: stats.user_count, icon: Users, color: 'text-blue-500' },
    { label: '视频', value: stats.video_count, icon: Video, color: 'text-green-500' },
    { label: '待审核', value: stats.pending_videos, icon: Eye, color: 'text-yellow-500' },
    { label: '评论', value: stats.comment_count, icon: MessageSquare, color: 'text-purple-500' },
    { label: '弹幕', value: stats.danmaku_count, icon: MessageSquare, color: 'text-cyan-500' },
    { label: '总播放', value: stats.total_views, icon: Play, color: 'text-orange-500' },
    { label: '分类', value: stats.category_count, icon: FolderTree, color: 'text-pink-500' },
  ]

  // 状态分布数据
  const statusData = (stats.status_dist || []).map((s: any) => ({
    name: STATUS_LABELS[s.status] || s.status,
    value: s.count,
    status: s.status,
  }))

  // Top 视频数据
  const topVideoData = (stats.top_videos || []).map((v: any) => ({
    name: v.title.length > 12 ? v.title.slice(0, 12) + '...' : v.title,
    views: v.view_count || 0,
    username: v.username || '-',
  }))

  // 分类分布数据
  const catData = (stats.category_dist || [])
    .filter((c: any) => c.name)
    .map((c: any) => ({ name: c.name, value: c.count }))
    .sort((a: any, b: any) => b.value - a.value)

  return (
    <div className="space-y-6">
      {/* 统计卡片 */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {cards.map(c => (
          <div key={c.label} className="tech-card p-4 flex items-center gap-4">
            <c.icon className={`h-8 w-8 ${c.color}`} />
            <div>
              <div className="text-2xl font-bold">{c.value}</div>
              <div className="text-sm text-muted-foreground">{c.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* 图表行 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 视频状态分布 - 饼图 */}
        <div className="tech-card p-4">
          <h3 className="font-medium mb-4">视频状态分布</h3>
          {statusData.length > 0 ? (
            <div className="flex items-center gap-2">
              <ResponsiveContainer width="50%" height={220}>
                <PieChart>
                  <Pie
                    data={statusData}
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={75}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {statusData.map((entry: any, i: number) => (
                      <Cell key={i} fill={STATUS_COLORS[entry.status] || CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex flex-col gap-2 text-sm">
                {statusData.map((s: any, i: number) => (
                  <div key={i} className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-sm" style={{ background: STATUS_COLORS[s.status] || CHART_COLORS[i] }} />
                    <span className="text-muted-foreground">{s.name}</span>
                    <span className="font-medium">{s.value}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground text-sm">暂无数据</div>
          )}
        </div>

        {/* Top 10 视频 - 柱状图 */}
        <div className="tech-card p-4 lg:col-span-2">
          <h3 className="font-medium mb-4">播放量 Top 10 视频</h3>
          {topVideoData.length > 0 ? (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={topVideoData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} angle={-30} textAnchor="end" height={50} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="views" fill="#3b82f6" radius={[4, 4, 0, 0]} maxBarSize={40} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="text-center py-8 text-muted-foreground text-sm">暂无数据</div>
          )}
        </div>
      </div>

      {/* 分类分布 + 快速排行 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 分类视频数量 - 横向柱状图 */}
        <div className="tech-card p-4">
          <h3 className="font-medium mb-4">分类视频数量</h3>
          {catData.length > 0 ? (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={catData} layout="vertical" margin={{ top: 5, right: 20, left: 60, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 12 }} width={60} />
                <Tooltip />
                <Bar dataKey="value" radius={[0, 4, 4, 0]} maxBarSize={20}>
                  {catData.map((_: any, i: number) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="text-center py-8 text-muted-foreground text-sm">暂无数据</div>
          )}
        </div>

        {/* Top 视频详细列表 */}
        <div className="tech-card p-4">
          <h3 className="font-medium mb-4">热门视频排行</h3>
          {topVideoData.length > 0 ? (
            <div className="space-y-2">
              {topVideoData.map((v: any, i: number) => (
                <div key={i} className="flex items-center gap-3 py-2 border-b border-border/50 last:border-0">
                  <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                    i === 0 ? 'bg-yellow-500/20 text-yellow-500' :
                    i === 1 ? 'bg-gray-400/20 text-gray-400' :
                    i === 2 ? 'bg-orange-500/20 text-orange-500' :
                    'bg-muted text-muted-foreground'
                  }`}>
                    {i + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{v.name}</div>
                    <div className="text-xs text-muted-foreground">{v.username}</div>
                  </div>
                  <div className="text-sm font-medium text-primary">{v.views.toLocaleString()} 次播放</div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground text-sm">暂无数据</div>
          )}
        </div>
      </div>
    </div>
  )
}

// ========== Users Tab ==========
function UsersTab() {
  const [users, setUsers] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [editId, setEditId] = useState<string | null>(null)
  const [editRoles, setEditRoles] = useState<string[]>([])
  const [allRoles, setAllRoles] = useState<any[]>([])

  const fetchUsers = useCallback(() => {
    setLoading(true)
    adminApi.listUsers({ page, page_size: 20, search: search || undefined }).then(({ data }) => {
      const res = data.data as any
      setUsers(res.items || [])
      setTotal(res.total || 0)
    }).finally(() => setLoading(false))
  }, [page, search])

  useEffect(() => { fetchUsers() }, [fetchUsers])

  useEffect(() => {
    let cancelled = false
    // 获取所有角色用于选择
    adminApi.listUsers({ page: 1, page_size: 100 }).then(({ data }) => {
      if (cancelled) return
      const res = data.data as any
      // 从返回的用户数据中提取角色信息
      const roleMap = new Map<string, any>()
      for (const u of (res.items || [])) {
        for (const r of (u.roles || [])) {
          if (!roleMap.has(r.id)) roleMap.set(r.id, r)
        }
      }
      setAllRoles(Array.from(roleMap.values()))
    })
    return () => { cancelled = true }
  }, [])

  const handleBan = async (id: string, banned: boolean) => {
    await adminApi.updateUser(id, { banned })
    fetchUsers()
  }

  const handleDelete = async (id: string) => {
    if (!confirm('确定删除此用户？')) return
    await adminApi.deleteUser(id)
    fetchUsers()
  }

  const handleSaveRoles = async (id: string) => {
    await adminApi.updateUser(id, { role_ids: editRoles })
    setEditId(null)
    fetchUsers()
  }

  if (loading) return <div className="flex justify-center py-12 text-muted-foreground"><Loader2 className="h-6 w-6 animate-spin" /> 加载中...</div>

  return (
    <div>
      <div className="flex items-center gap-2 mb-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
          <input
            className="pl-8 pr-3 py-2 w-full bg-background border border-border rounded text-sm"
            placeholder="搜索用户..."
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1) }}
          />
        </div>
      </div>
      <div className="tech-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-border">
            <tr className="text-left text-muted-foreground">
              <th className="p-3">用户名</th>
              <th className="p-3">邮箱</th>
              <th className="p-3">角色</th>
              <th className="p-3">状态</th>
              <th className="p-3 text-right">操作</th>
            </tr>
          </thead>
          <tbody>
            {users.map(u => (
              <tr key={u.id} className="border-b border-border/50 hover:bg-accent/50">
                <td className="p-3 font-medium">{u.username}</td>
                <td className="p-3 text-muted-foreground">{u.email || '-'}</td>
                <td className="p-3">
                  {editId === u.id ? (
                    <div className="flex gap-1 flex-wrap">
                      {allRoles.map(r => (
                        <button key={r.id} onClick={() => setEditRoles(prev => prev.includes(r.id) ? prev.filter(x => x !== r.id) : [...prev, r.id])}
                          className={`px-2 py-0.5 text-xs rounded border ${editRoles.includes(r.id) ? 'bg-primary text-primary-foreground border-primary' : 'border-border'}`}>
                          {r.display_name}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="flex gap-1 flex-wrap">
                      {(u.roles || []).map((r: any) => (
                        <span key={r.id} className="px-2 py-0.5 text-xs rounded bg-primary/20 text-primary">{r.display_name}</span>
                      ))}
                    </div>
                  )}
                </td>
                <td className="p-3">
                  {u.banned ? <span className="px-2 py-0.5 text-xs rounded bg-red-500/20 text-red-500">已封禁</span> : <span className="text-green-500">正常</span>}
                </td>
                <td className="p-3 text-right">
                  <div className="flex items-center justify-end gap-1">
                    {editId === u.id ? (
                      <>
                        <button onClick={() => handleSaveRoles(u.id)} className="p-1 rounded hover:bg-accent" title="保存"><Save className="h-4 w-4" /></button>
                        <button onClick={() => setEditId(null)} className="p-1 rounded hover:bg-accent" title="取消"><X className="h-4 w-4" /></button>
                      </>
                    ) : (
                      <button onClick={() => { setEditId(u.id); setEditRoles((u.roles || []).map((r: any) => r.id)) }} className="p-1 rounded hover:bg-accent" title="编辑角色"><Edit className="h-4 w-4" /></button>
                    )}
                    <button onClick={() => handleBan(u.id, !u.banned)} className="p-1 rounded hover:bg-accent" title={u.banned ? '解封' : '封禁'}>
                      <Ban className={`h-4 w-4 ${u.banned ? 'text-green-500' : 'text-red-500'}`} />
                    </button>
                    <button onClick={() => handleDelete(u.id)} className="p-1 rounded hover:bg-accent text-destructive" title="删除"><Trash2 className="h-4 w-4" /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {users.length === 0 && <div className="text-center py-8 text-muted-foreground">暂无用户</div>}
      </div>
      <Pagination page={page} pageSize={20} total={total} onPageChange={setPage} />
    </div>
  )
}

// ========== Videos Tab ==========
function VideosTab() {
  const [videos, setVideos] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState('')
  const [search, setSearch] = useState('')

  const fetchVideos = useCallback(() => {
    setLoading(true)
    adminApi.listVideos({ page, page_size: 20, status: statusFilter || undefined, search: search || undefined }).then(({ data }) => {
      const res = data.data as any
      setVideos(res.items || [])
      setTotal(res.total || 0)
    }).finally(() => setLoading(false))
  }, [page, statusFilter, search])

  useEffect(() => { fetchVideos() }, [fetchVideos])

  const handleStatus = async (id: string, status: string) => {
    await adminApi.updateVideoStatus(id, { status })
    fetchVideos()
  }

  const handleDelete = async (id: string) => {
    if (!confirm('确定删除此视频？')) return
    await adminApi.deleteVideo(id)
    fetchVideos()
  }

  if (loading) return <div className="flex justify-center py-12 text-muted-foreground"><Loader2 className="h-6 w-6 animate-spin" /> 加载中...</div>

  return (
    <div>
      <div className="flex items-center gap-2 mb-4">
        <select className="px-3 py-2 bg-background border border-border rounded text-sm" value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1) }}>
          <option value="">全部状态</option>
          <option value="pending">待审核</option>
          <option value="processing">处理中</option>
          <option value="ready">已通过</option>
          <option value="error">错误</option>
        </select>
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
          <input className="pl-8 pr-3 py-2 w-full bg-background border border-border rounded text-sm" placeholder="搜索视频..." value={search} onChange={e => { setSearch(e.target.value); setPage(1) }} />
        </div>
      </div>
      <div className="tech-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-border">
            <tr className="text-left text-muted-foreground">
              <th className="p-3">标题</th>
              <th className="p-3">作者</th>
              <th className="p-3">状态</th>
              <th className="p-3">可见性</th>
              <th className="p-3">播放</th>
              <th className="p-3 text-right">操作</th>
            </tr>
          </thead>
          <tbody>
            {videos.map(v => (
              <tr key={v.id} className="border-b border-border/50 hover:bg-accent/50">
                <td className="p-3 font-medium max-w-[200px] truncate">{v.title}</td>
                <td className="p-3 text-muted-foreground">{v.user?.username || '-'}</td>
                <td className="p-3"><StatusBadge status={v.status} /></td>
                <td className="p-3"><VisibilityBadge v={v.visibility} /></td>
                <td className="p-3 text-muted-foreground">{v.view_count || 0}</td>
                <td className="p-3 text-right">
                  <div className="flex items-center justify-end gap-1">
                    {v.status === 'pending' && (
                      <>
                        <button onClick={() => handleStatus(v.id, 'ready')} className="p-1 rounded hover:bg-accent text-green-500" title="通过"><Check className="h-4 w-4" /></button>
                        <button onClick={() => handleStatus(v.id, 'error')} className="p-1 rounded hover:bg-accent text-red-500" title="拒绝"><X className="h-4 w-4" /></button>
                      </>
                    )}
                    {v.status === 'ready' && (
                      <button onClick={() => handleStatus(v.id, 'pending')} className="p-1 rounded hover:bg-accent text-yellow-500" title="取消通过"><Ban className="h-4 w-4" /></button>
                    )}
                    <button onClick={() => handleDelete(v.id)} className="p-1 rounded hover:bg-accent text-destructive" title="删除"><Trash2 className="h-4 w-4" /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {videos.length === 0 && <div className="text-center py-8 text-muted-foreground">暂无视频</div>}
      </div>
      <Pagination page={page} pageSize={20} total={total} onPageChange={setPage} />
    </div>
  )
}

// ========== Comments Tab ==========
function CommentsTab() {
  const [comments, setComments] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)

  const fetchComments = useCallback(() => {
    setLoading(true)
    adminApi.listComments({ page, page_size: 20 }).then(({ data }) => {
      const res = data.data as any
      setComments(res.items || [])
      setTotal(res.total || 0)
    }).finally(() => setLoading(false))
  }, [page])

  useEffect(() => { fetchComments() }, [fetchComments])

  const handleDelete = async (id: string) => {
    if (!confirm('确定删除此评论？')) return
    await adminApi.deleteComment(id)
    fetchComments()
  }

  if (loading) return <div className="flex justify-center py-12 text-muted-foreground"><Loader2 className="h-6 w-6 animate-spin" /> 加载中...</div>

  return (
    <div>
      <div className="tech-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-border">
            <tr className="text-left text-muted-foreground">
              <th className="p-3">内容</th>
              <th className="p-3">作者</th>
              <th className="p-3">视频</th>
              <th className="p-3">时间</th>
              <th className="p-3 text-right">操作</th>
            </tr>
          </thead>
          <tbody>
            {comments.map(c => (
              <tr key={c.id} className="border-b border-border/50 hover:bg-accent/50">
                <td className="p-3 max-w-[300px] truncate">{c.content}</td>
                <td className="p-3 text-muted-foreground">{c.user?.username || '-'}</td>
                <td className="p-3 text-muted-foreground max-w-[150px] truncate">{c.video?.title || '-'}</td>
                <td className="p-3 text-muted-foreground text-xs">{new Date(c.created_at).toLocaleString('zh-CN')}</td>
                <td className="p-3 text-right">
                  <button onClick={() => handleDelete(c.id)} className="p-1 rounded hover:bg-accent text-destructive" title="删除"><Trash2 className="h-4 w-4" /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {comments.length === 0 && <div className="text-center py-8 text-muted-foreground">暂无评论</div>}
      </div>
      <Pagination page={page} pageSize={20} total={total} onPageChange={setPage} />
    </div>
  )
}

// ========== Categories Tab ==========
function CategoriesTab() {
  const [categories, setCategories] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editSlug, setEditSlug] = useState('')
  const [newName, setNewName] = useState('')
  const [newSlug, setNewSlug] = useState('')

  const fetchCategories = useCallback(() => {
    setLoading(true)
    adminApi.listCategories().then(({ data }) => {
      setCategories(data.data as any[] || [])
    }).finally(() => setLoading(false))
  }, [])

  useEffect(() => { fetchCategories() }, [fetchCategories])

  const handleCreate = async () => {
    if (!newName.trim() || !newSlug.trim()) return
    await adminApi.createCategory({ name: newName, slug: newSlug })
    setNewName('')
    setNewSlug('')
    fetchCategories()
  }

  const handleSave = async (id: string) => {
    await adminApi.updateCategory(id, { name: editName, slug: editSlug })
    setEditing(null)
    fetchCategories()
  }

  const handleDelete = async (id: string) => {
    if (!confirm('确定删除此分类？')) return
    await adminApi.deleteCategory(id)
    fetchCategories()
  }

  if (loading) return <div className="flex justify-center py-12 text-muted-foreground"><Loader2 className="h-6 w-6 animate-spin" /> 加载中...</div>

  return (
    <div>
      <div className="tech-card mb-4 p-4">
        <h3 className="font-medium mb-3">添加分类</h3>
        <div className="flex gap-2">
          <input className="flex-1 px-3 py-2 bg-background border border-border rounded text-sm" placeholder="名称" value={newName} onChange={e => setNewName(e.target.value)} />
          <input className="flex-1 px-3 py-2 bg-background border border-border rounded text-sm" placeholder="别名" value={newSlug} onChange={e => setNewSlug(e.target.value)} />
          <button onClick={handleCreate} className="px-4 py-2 bg-primary text-primary-foreground rounded text-sm flex items-center gap-1"><Plus className="h-4 w-4" /> 添加</button>
        </div>
      </div>
      <div className="tech-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-border">
            <tr className="text-left text-muted-foreground">
              <th className="p-3">名称</th>
              <th className="p-3">别名</th>
              <th className="p-3">排序</th>
              <th className="p-3 text-right">操作</th>
            </tr>
          </thead>
          <tbody>
            {categories.map(c => (
              <tr key={c.id} className="border-b border-border/50 hover:bg-accent/50">
                <td className="p-3">
                  {editing === c.id ? (
                    <input className="px-2 py-1 bg-background border border-border rounded text-sm" value={editName} onChange={e => setEditName(e.target.value)} />
                  ) : (c.name)}
                </td>
                <td className="p-3 text-muted-foreground">
                  {editing === c.id ? (
                    <input className="px-2 py-1 bg-background border border-border rounded text-sm" value={editSlug} onChange={e => setEditSlug(e.target.value)} />
                  ) : (c.slug)}
                </td>
                <td className="p-3 text-muted-foreground">{c.sort_order || 0}</td>
                <td className="p-3 text-right">
                  <div className="flex items-center justify-end gap-1">
                    {editing === c.id ? (
                      <>
                        <button onClick={() => handleSave(c.id)} className="p-1 rounded hover:bg-accent text-green-500" title="保存"><Save className="h-4 w-4" /></button>
                        <button onClick={() => setEditing(null)} className="p-1 rounded hover:bg-accent" title="取消"><X className="h-4 w-4" /></button>
                      </>
                    ) : (
                      <button onClick={() => { setEditing(c.id); setEditName(c.name); setEditSlug(c.slug) }} className="p-1 rounded hover:bg-accent" title="编辑"><Edit className="h-4 w-4" /></button>
                    )}
                    <button onClick={() => handleDelete(c.id)} className="p-1 rounded hover:bg-accent text-destructive" title="删除"><Trash2 className="h-4 w-4" /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {categories.length === 0 && <div className="text-center py-8 text-muted-foreground">暂无分类</div>}
      </div>
    </div>
  )
}

// ========== Settings Tab ==========
function SettingsTab() {
  const [siteName, setSiteName] = useState('')
  const [description, setDescription] = useState('')
  const [keywords, setKeywords] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const { useConfigStore } = require('../store')
    const s = useConfigStore.getState()
    if (s.config) {
      setSiteName(s.config.site_name || '')
      setDescription(s.config.site_description || '')
      setKeywords(s.config.site_keywords || '')
    }
  }, [])

  const handleSave = async () => {
    setSaving(true)
    setError('')
    try {
      const { configApi } = await import('../api')
      const { useConfigStore } = await import('../store')
      const updated = {
        site_name: siteName,
        site_description: description,
        site_keywords: keywords,
      }
      await configApi.updateSiteConfig(updated)
      // 更新本地 store
      useConfigStore.getState().updateConfig(updated)
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch (e: any) {
      setError(e.response?.data?.error || '保存失败')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="tech-card p-6 max-w-lg">
      <h3 className="font-medium text-lg mb-4">网站设置</h3>
      {error && <div className="mb-4 px-3 py-2 bg-red-500/10 text-red-500 rounded text-sm">{error}</div>}
      <div className="space-y-4">
        <div>
          <label className="block text-sm text-muted-foreground mb-1">网站名称</label>
          <input className="w-full px-3 py-2 bg-background border border-border rounded text-sm" value={siteName} onChange={e => setSiteName(e.target.value)} />
        </div>
        <div>
          <label className="block text-sm text-muted-foreground mb-1">网站描述</label>
          <textarea className="w-full px-3 py-2 bg-background border border-border rounded text-sm" rows={3} value={description} onChange={e => setDescription(e.target.value)} />
        </div>
        <div>
          <label className="block text-sm text-muted-foreground mb-1">关键词</label>
          <input className="w-full px-3 py-2 bg-background border border-border rounded text-sm" value={keywords} onChange={e => setKeywords(e.target.value)} />
        </div>
        <div className="flex items-center gap-2">
          <button onClick={handleSave} disabled={saving} className="px-4 py-2 bg-primary text-primary-foreground rounded text-sm disabled:opacity-50">
            {saving ? '保存中...' : '保存'}
          </button>
          {saved && <span className="text-green-500 text-sm">已保存</span>}
        </div>
      </div>
    </div>
  )
}

// ========== Main Admin Page ==========
export function AdminPage() {
  const { user, isAuthenticated } = useAuthStore()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const tab = searchParams.get('tab') || 'dashboard'

  useEffect(() => {
    if (!isAuthenticated) { navigate('/login'); return }
  }, [isAuthenticated, navigate])

  // 检查角色信息是否已加载
  const roles = (user as any)?.roles || []
  const hasAdminRole = roles.some((r: any) => r.name === 'admin' || r.name === 'super_admin')

  const setActiveTab = (key: string) => setSearchParams({ tab: key })

  // 如果角色信息已加载且不是管理员，显示无权限
  if (user && roles.length > 0 && !hasAdminRole) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
        <Shield className="h-16 w-16 mb-4 text-red-500" />
        <h2 className="text-xl font-bold text-foreground mb-2">无权访问</h2>
        <p className="text-sm">您需要管理员权限才能访问管理后台</p>
        <button onClick={() => navigate('/')} className="mt-4 px-4 py-2 bg-primary text-primary-foreground rounded text-sm">返回首页</button>
      </div>
    )
  }

  // 角色信息未加载时，先尝试加载
  if (user && roles.length === 0) {
    return (
      <div className="flex justify-center py-12 text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin" /> 加载用户信息...
      </div>
    )
  }

  const renderTab = () => {
    switch (tab) {
      case 'users': return <UsersTab />
      case 'videos': return <VideosTab />
      case 'comments': return <CommentsTab />
      case 'categories': return <CategoriesTab />
      case 'settings': return <SettingsTab />
      default: return <DashboardTab />
    }
  }

  return (
    <div>
      <div className="flex items-center gap-2 mb-6">
        <Shield className="h-5 w-5 text-primary" />
        <h1 className="text-xl font-bold">管理后台</h1>
      </div>
      <div className="flex gap-1 mb-6 border-b border-border">
        {TABS.map(t => {
          const Icon = t.icon
          return (
            <button
              key={t.key}
              onClick={() => setActiveTab(t.key)}
              className={`flex items-center gap-2 px-4 py-2 text-sm border-b-2 transition-colors ${
                tab === t.key ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          )
        })}
      </div>
      {renderTab()}
    </div>
  )
}
