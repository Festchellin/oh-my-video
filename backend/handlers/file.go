package handlers

import (
	"io"
	"net/http"
	"strings"

	"oh-my-video/backend/services"

	"github.com/gin-gonic/gin"
)

type FileHandler struct {
	minio *services.MinIOService
}

func NewFileHandler(minio *services.MinIOService) *FileHandler {
	return &FileHandler{minio: minio}
}

// Serve 代理请求到MinIO，直接流式返回
func (h *FileHandler) Serve(c *gin.Context) {
	objectName := strings.TrimPrefix(c.Param("object"), "/")

	obj, err := h.minio.GetObject(c.Request.Context(), objectName)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "文件不存在"})
		return
	}
	defer obj.Close()

	contentType := GetMimeType(objectName)
	c.Header("Content-Type", contentType)
	c.Header("Accept-Ranges", "bytes")

	io.Copy(c.Writer, obj)
}

// GetMimeType 根据文件扩展名获取MIME类型
func GetMimeType(objectName string) string {
	ext := strings.ToLower(objectName[strings.LastIndex(objectName, "."):])
	switch ext {
	case ".mp4":
		return "video/mp4"
	case ".webm":
		return "video/webm"
	case ".avi":
		return "video/x-msvideo"
	case ".mkv":
		return "video/x-matroska"
	case ".mov":
		return "video/quicktime"
	case ".jpg", ".jpeg":
		return "image/jpeg"
	case ".png":
		return "image/png"
	default:
		return "application/octet-stream"
	}
}
