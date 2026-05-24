import { useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Upload as UploadIcon, X, FileVideo } from 'lucide-react'
import { videoApi } from '../api'

export function UploadPage() {
  const [dragOver, setDragOver] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [error, setError] = useState('')
  
  // 视频信息
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [tags, setTags] = useState('')
  const [visibility, setVisibility] = useState('public')
  
  const fileInputRef = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()

  const handleFileSelect = (selectedFile: File) => {
    const allowedTypes = ['video/mp4', 'video/avi', 'video/mkv', 'video/webm', 'video/quicktime', 'video/x-msvideo']
    if (!allowedTypes.includes(selectedFile.type)) {
      setError('不支持的视频格式')
      return
    }
    if (selectedFile.size > 5 * 1024 * 1024 * 1024) {
      setError('文件大小不能超过5GB')
      return
    }
    setFile(selectedFile)
    setError('')
    // 自动填充标题
    if (!title) {
      setTitle(selectedFile.name.replace(/\.[^/.]+$/, ''))
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    const droppedFile = e.dataTransfer.files[0]
    if (droppedFile) handleFileSelect(droppedFile)
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0]
    if (selectedFile) handleFileSelect(selectedFile)
  }

  const handleUpload = async () => {
    if (!file) {
      setError('请先选择视频文件')
      return
    }
    if (!title.trim()) {
      setError('请输入视频标题')
      return
    }

    setUploading(true)
    setError('')
    
    try {
      const formData = new FormData()
      formData.append('video', file)
      formData.append('title', title)
      formData.append('description', description)
      formData.append('visibility', visibility)
      if (tags) {
        formData.append('tags', tags)
      }

      await videoApi.create(formData)
      navigate('/')
    } catch (err: any) {
      setError(err.response?.data?.error || '上传失败')
    } finally {
      setUploading(false)
      setUploadProgress(0)
    }
  }

  const removeFile = () => {
    setFile(null)
    setUploadProgress(0)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">上传视频</h1>
      
      {error && (
        <div className="mb-4 p-3 rounded-md bg-destructive/10 text-destructive text-sm">
          {error}
        </div>
      )}
      
      {/* 上传区域 */}
      {!file ? (
        <div
          className={`tech-card border-2 border-dashed p-12 text-center transition-colors cursor-pointer ${
            dragOver ? 'border-primary bg-primary/5' : 'border-border'
          }`}
          onDragOver={(e) => {
            e.preventDefault()
            setDragOver(true)
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="video/*"
            onChange={handleInputChange}
            className="hidden"
          />
          <UploadIcon className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
          <h3 className="text-lg font-medium mb-2">拖拽视频文件到此处</h3>
          <p className="text-sm text-muted-foreground mb-4">
            支持 MP4, AVI, MKV, WebM 格式，最大 5GB
          </p>
          <button 
            type="button"
            className="btn-gradient inline-flex items-center justify-center rounded-md text-sm font-medium h-9 px-4 py-2"
            onClick={(e) => {
              e.stopPropagation()
              fileInputRef.current?.click()
            }}
          >
            选择文件
          </button>
        </div>
      ) : (
        <div className="tech-card">
          <div className="flex items-center gap-4">
            <div className="flex-shrink-0 w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center">
              <FileVideo className="h-6 w-6 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{file.name}</p>
              <p className="text-xs text-muted-foreground">
                {(file.size / 1024 / 1024).toFixed(2)} MB
              </p>
            </div>
            <button
              type="button"
              onClick={removeFile}
              className="flex-shrink-0 text-muted-foreground hover:text-foreground"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          
          {uploadProgress > 0 && (
            <div className="mt-4">
              <div className="w-full bg-muted rounded-full h-2">
                <div
                  className="bg-primary h-2 rounded-full transition-all duration-300"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
              <p className="text-xs text-muted-foreground mt-2">{uploadProgress}%</p>
            </div>
          )}
        </div>
      )}
      
      {/* 视频信息表单 */}
      <div className="mt-6 tech-card">
        <h3 className="font-medium mb-4">视频信息</h3>
        <div className="space-y-4">
          <div>
            <label className="text-sm font-medium mb-2 block">标题</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="输入视频标题"
              className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
          </div>
          <div>
            <label className="text-sm font-medium mb-2 block">简介</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="输入视频简介"
              rows={4}
              className="flex min-h-[80px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
          </div>
          <div>
            <label className="text-sm font-medium mb-2 block">标签</label>
            <input
              type="text"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="用逗号分隔标签"
              className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
          </div>
          <div>
            <label className="text-sm font-medium mb-2 block">可见性</label>
            <select
              value={visibility}
              onChange={(e) => setVisibility(e.target.value)}
              className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <option value="public">公开</option>
              <option value="unlisted">隐藏 (仅链接访问)</option>
              <option value="private">私有</option>
            </select>
          </div>
        </div>
        
        <button
          type="button"
          onClick={handleUpload}
          disabled={uploading || !file}
          className="btn-gradient w-full mt-6 inline-flex items-center justify-center rounded-md text-sm font-medium h-9 px-4 py-2 disabled:opacity-50"
        >
          {uploading ? '上传中...' : '发布视频'}
        </button>
      </div>
    </div>
  )
}
