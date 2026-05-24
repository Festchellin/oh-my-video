package handlers

import (
	"fmt"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strings"

	"oh-my-video/backend/config"
	"oh-my-video/backend/models"
	"oh-my-video/backend/services"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"gorm.io/gorm"
)

type VideoHandler struct {
	db         *gorm.DB
	minio      *services.MinIOService
	transcoder *services.TranscoderService
	config     *config.Config
}

func NewVideoHandler(db *gorm.DB, minio *services.MinIOService, transcoder *services.TranscoderService, cfg *config.Config) *VideoHandler {
	return &VideoHandler{db: db, minio: minio, transcoder: transcoder, config: cfg}
}

// List 获取视频列表
func (h *VideoHandler) List(c *gin.Context) {
	var videos []models.Video
	query := h.db.Preload("User").Where("status = ?", models.VideoStatusReady)

	userID := c.GetString("user_id")
	if userID == "" {
		query = query.Where("visibility = ?", models.VisibilityPublic)
	} else {
		query = query.Where(
			"visibility = ? OR user_id = ? OR id IN (SELECT video_id FROM video_grants WHERE user_id = ?)",
			models.VisibilityPublic, userID, userID,
		)
	}

	page := 1
	pageSize := 20
	if p := c.Query("page"); p != "" {
		fmt.Sscanf(p, "%d", &page)
	}
	if ps := c.Query("page_size"); ps != "" {
		fmt.Sscanf(ps, "%d", &pageSize)
	}

	var total int64
	query.Model(&models.Video{}).Count(&total)
	query.Offset((page - 1) * pageSize).Limit(pageSize).Find(&videos)

	// 转换视频URL
	for i := range videos {
		videos[i].VideoURL = h.minio.GetFileURL(videos[i].VideoURL)
		if videos[i].CoverURL != "" {
			videos[i].CoverURL = h.minio.GetFileURL(videos[i].CoverURL)
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"code":    0,
		"message": "success",
		"data": gin.H{
			"items":     videos,
			"total":     total,
			"page":      page,
			"page_size": pageSize,
		},
	})
}

// Get 获取视频详情
func (h *VideoHandler) Get(c *gin.Context) {
	id := c.Param("id")

	var video models.Video
	if err := h.db.Preload("User").Preload("Category").First(&video, "id = ?", id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "视频不存在"})
		return
	}

	userID := c.GetString("user_id")
	if video.Visibility == models.VisibilityPrivate {
		if userID == "" || video.UserID.String() != userID {
			var count int64
			h.db.Model(&models.VideoGrant{}).Where("video_id = ? AND user_id = ?", id, userID).Count(&count)
			if count == 0 {
				c.JSON(http.StatusForbidden, gin.H{"error": "无权访问"})
				return
			}
		}
	}

	video.VideoURL = h.minio.GetFileURL(video.VideoURL)
	if video.CoverURL != "" {
		video.CoverURL = h.minio.GetFileURL(video.CoverURL)
	}

	c.JSON(http.StatusOK, gin.H{
		"code":    0,
		"message": "success",
		"data":    video,
	})
}

// Create 创建视频（上传）
func (h *VideoHandler) Create(c *gin.Context) {
	userID := c.GetString("user_id")

	file, err := c.FormFile("video")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请选择视频文件"})
		return
	}

	if file.Size > h.config.Upload.MaxSize {
		c.JSON(http.StatusBadRequest, gin.H{"error": "文件过大"})
		return
	}

	ext := filepath.Ext(file.Filename)
	allowedExts := map[string]bool{".mp4": true, ".avi": true, ".mkv": true, ".webm": true, ".mov": true}
	if !allowedExts[ext] {
		c.JSON(http.StatusBadRequest, gin.H{"error": "不支持的视频格式"})
		return
	}

	objectName := services.GenerateVideoPath(userID, file.Filename)

	// 先保存到临时文件
	tmpDir := h.config.FFmpeg.TempDir
	tmpFile := filepath.Join(tmpDir, objectName)
	if err := os.MkdirAll(filepath.Dir(tmpFile), 0755); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "创建临时目录失败"})
		return
	}
	if err := c.SaveUploadedFile(file, tmpFile); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "保存临时文件失败"})
		return
	}
	defer h.transcoder.CleanupTemp(tmpFile)

	// 获取视频信息
	duration, width, height, _ := h.transcoder.GetVideoInfo(c.Request.Context(), tmpFile)
	log.Printf("Video info: duration=%ds, width=%d, height=%d", duration, width, height)

	// 生成封面（从视频第一帧提取）
	coverObjectName := services.GenerateCoverPath(uuid.New().String())
	coverTmp := filepath.Join(tmpDir, coverObjectName)
	if err := os.MkdirAll(filepath.Dir(coverTmp), 0755); err != nil {
		log.Printf("Failed to create cover temp dir: %v", err)
		coverObjectName = ""
	} else {
		coverErr := h.transcoder.GenerateCover(c.Request.Context(), tmpFile, coverTmp)
		if coverErr != nil {
			log.Printf("Cover generation failed: %v", coverErr)
			coverObjectName = ""
		} else {
			log.Printf("Cover generated: %s", coverTmp)
			coverFile, err := os.Open(coverTmp)
			if err == nil {
				coverStat, err := coverFile.Stat()
				if err == nil {
					_, err = h.minio.UploadFile(c.Request.Context(), coverObjectName, coverFile, coverStat.Size(), "image/jpeg")
					if err != nil {
						log.Printf("Cover upload failed: %v", err)
						coverObjectName = ""
					} else {
						log.Printf("Cover uploaded: %s", coverObjectName)
					}
				}
				coverFile.Close()
			}
			h.transcoder.CleanupTemp(coverTmp)
		}
	}

	// 上传到MinIO
	src, err := os.Open(tmpFile)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "打开临时文件失败"})
		return
	}
	defer src.Close()

	if _, err := h.minio.UploadFile(c.Request.Context(), objectName, src, file.Size, "video/mp4"); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "上传失败: " + err.Error()})
		return
	}

	uid, _ := uuid.Parse(userID)

	var tags []string
	if tagsStr := c.PostForm("tags"); tagsStr != "" {
		for _, t := range strings.Split(tagsStr, ",") {
			t = strings.TrimSpace(t)
			if t != "" {
				tags = append(tags, t)
			}
		}
	}

	video := models.Video{
		ID:          uuid.New(),
		Title:       c.PostForm("title"),
		Description: c.PostForm("description"),
		VideoURL:    objectName,
		CoverURL:    coverObjectName,
		Duration:    duration,
		FileSize:    file.Size,
		Width:       width,
		Height:      height,
		UserID:      uid,
		Visibility:  models.Visibility(c.DefaultPostForm("visibility", "public")),
		Status:      models.VideoStatusPending,
		ShareCode:   uuid.New().String()[:8],
	}

	if len(tags) > 0 {
		video.Tags = models.JSON{"tags": tags}
	}

	if err := h.db.Create(&video).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "创建记录失败"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"code":    0,
		"message": "上传成功",
		"data":    video,
	})
}

// Update 更新视频信息
func (h *VideoHandler) Update(c *gin.Context) {
	id := c.Param("id")
	userID := c.GetString("user_id")

	var video models.Video
	if err := h.db.First(&video, "id = ?", id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "视频不存在"})
		return
	}

	if video.UserID.String() != userID {
		c.JSON(http.StatusForbidden, gin.H{"error": "无权修改"})
		return
	}

	var req struct {
		Title       string `json:"title"`
		Description string `json:"description"`
		Visibility  string `json:"visibility"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请求参数错误"})
		return
	}

	updates := map[string]interface{}{}
	if req.Title != "" {
		updates["title"] = req.Title
	}
	updates["description"] = req.Description
	if req.Visibility != "" {
		updates["visibility"] = req.Visibility
	}

	if err := h.db.Model(&video).Updates(updates).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "更新失败"})
		return
	}

	// 重新加载
	h.db.First(&video, "id = ?", id)
	video.VideoURL = h.minio.GetFileURL(video.VideoURL)
	if video.CoverURL != "" {
		video.CoverURL = h.minio.GetFileURL(video.CoverURL)
	}

	c.JSON(http.StatusOK, gin.H{
		"code":    0,
		"message": "更新成功",
		"data":    video,
	})
}

// Delete 删除视频
func (h *VideoHandler) Delete(c *gin.Context) {
	id := c.Param("id")
	userID := c.GetString("user_id")

	var video models.Video
	if err := h.db.First(&video, "id = ?", id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "视频不存在"})
		return
	}

	if video.UserID.String() != userID {
		c.JSON(http.StatusForbidden, gin.H{"error": "无权删除"})
		return
	}

	h.minio.DeleteFile(c.Request.Context(), video.VideoURL)
	if video.CoverURL != "" {
		h.minio.DeleteFile(c.Request.Context(), video.CoverURL)
	}
	h.db.Delete(&video)

	c.JSON(http.StatusOK, gin.H{
		"code":    0,
		"message": "删除成功",
	})
}

// IncrementView 增加播放次数
func (h *VideoHandler) IncrementView(c *gin.Context) {
	id := c.Param("id")

	var video models.Video
	if err := h.db.First(&video, "id = ?", id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "视频不存在"})
		return
	}

	h.db.Model(&video).Update("view_count", gorm.Expr("view_count + 1"))

	c.JSON(http.StatusOK, gin.H{
		"code":    0,
		"message": "success",
	})
}

// UserVideos 获取指定用户的视频列表
func (h *VideoHandler) UserVideos(c *gin.Context) {
	targetUserID := c.Param("id")

	var videos []models.Video
	query := h.db.Preload("User").Where("status = ? AND user_id = ?", models.VideoStatusReady, targetUserID)

	page := 1
	pageSize := 20
	if p := c.Query("page"); p != "" {
		fmt.Sscanf(p, "%d", &page)
	}
	if ps := c.Query("page_size"); ps != "" {
		fmt.Sscanf(ps, "%d", &pageSize)
	}

	var total int64
	query.Model(&models.Video{}).Count(&total)
	query.Offset((page - 1) * pageSize).Limit(pageSize).Find(&videos)

	for i := range videos {
		videos[i].VideoURL = h.minio.GetFileURL(videos[i].VideoURL)
		if videos[i].CoverURL != "" {
			videos[i].CoverURL = h.minio.GetFileURL(videos[i].CoverURL)
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"code":    0,
		"message": "success",
		"data": gin.H{
			"items":     videos,
			"total":     total,
			"page":      page,
			"page_size": pageSize,
		},
	})
}
