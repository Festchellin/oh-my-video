package handlers

import (
	"net/http"
	"strconv"

	"oh-my-video/backend/models"
	"oh-my-video/backend/services"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"gorm.io/gorm"
)

// transformFileURL 将MinIO对象名转换为代理URL
func transformFileURL(objectName string, minioService *services.MinIOService) string {
	if objectName == "" || minioService == nil {
		return objectName
	}
	return minioService.GetFileURL(objectName)
}

// PlaylistHandler 合集处理器
type PlaylistHandler struct {
	db           *gorm.DB
	minioService *services.MinIOService
}

// NewPlaylistHandler 创建合集处理器
func NewPlaylistHandler(db *gorm.DB, minioService *services.MinIOService) *PlaylistHandler {
	return &PlaylistHandler{db: db, minioService: minioService}
}

// getUserID 从context获取用户ID
func (h *PlaylistHandler) getUserID(c *gin.Context) (uuid.UUID, bool) {
	uidStr := c.GetString("user_id")
	if uidStr == "" {
		return uuid.Nil, false
	}
	uid, err := uuid.Parse(uidStr)
	if err != nil {
		return uuid.Nil, false
	}
	return uid, true
}

// List 获取合集列表
func (h *PlaylistHandler) List(c *gin.Context) {
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	pageSize, _ := strconv.Atoi(c.DefaultQuery("page_size", "20"))
	userID := c.Query("user_id") // 可选：筛选用户

	var playlists []models.Playlist
	var total int64

	query := h.db.Model(&models.Playlist{}).Where("is_public = ?", true)

	if userID != "" {
		uid, err := uuid.Parse(userID)
		if err == nil {
			query = query.Where("user_id = ?", uid)
		}
	}

	query.Count(&total)

	offset := (page - 1) * pageSize
	if err := query.Preload("User").
		Order("created_at DESC").
		Offset(offset).Limit(pageSize).
		Find(&playlists).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "获取合集列表失败"})
		return
	}

	// 转换封面URL
	for i := range playlists {
		playlists[i].CoverURL = transformFileURL(playlists[i].CoverURL, h.minioService)
	}

	c.JSON(http.StatusOK, gin.H{
		"data": gin.H{
			"items":     playlists,
			"total":     total,
			"page":      page,
			"page_size": pageSize,
		},
	})
}

// Get 获取单个合集
func (h *PlaylistHandler) Get(c *gin.Context) {
	id := c.Param("id")
	uid, err := uuid.Parse(id)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的合集ID"})
		return
	}

	var playlist models.Playlist
	if err := h.db.Preload("User").First(&playlist, "id = ?", uid).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "合集不存在"})
		return
	}

	// 检查可见性
	if !playlist.IsPublic {
		tokenUID, ok := h.getUserID(c)
		if !ok || tokenUID != playlist.UserID {
			c.JSON(http.StatusForbidden, gin.H{"error": "无权访问此合集"})
			return
		}
	}

	// 获取合集中的视频
	var playlistVideos []models.PlaylistVideo
	if err := h.db.Where("playlist_id = ?", uid).
		Preload("Video").
		Order("position ASC").
		Find(&playlistVideos).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "获取合集视频失败"})
		return
	}

	// 转换视频URL
	videos := make([]models.Video, 0, len(playlistVideos))
	for _, pv := range playlistVideos {
		if pv.Video != nil {
			pv.Video.VideoURL = transformFileURL(pv.Video.VideoURL, h.minioService)
			pv.Video.CoverURL = transformFileURL(pv.Video.CoverURL, h.minioService)
			videos = append(videos, *pv.Video)
		}
	}

	playlist.CoverURL = transformFileURL(playlist.CoverURL, h.minioService)

	c.JSON(http.StatusOK, gin.H{
		"data": gin.H{
			"playlist": playlist,
			"videos":   videos,
		},
	})
}

// Create 创建合集
func (h *PlaylistHandler) Create(c *gin.Context) {
	userID, ok := h.getUserID(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "请先登录"})
		return
	}

	var req struct {
		Title       string `json:"title" binding:"required"`
		Description string `json:"description"`
		IsPublic    bool   `json:"is_public"`
		CoverURL    string `json:"cover_url"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请输入合集标题"})
		return
	}

	playlist := models.Playlist{
		Title:       req.Title,
		Description: req.Description,
		UserID:      userID,
		CoverURL:    req.CoverURL,
		IsPublic:    true, // 默认公开
	}

	if err := h.db.Create(&playlist).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "创建合集失败"})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"data": playlist,
	})
}

// Update 更新合集
func (h *PlaylistHandler) Update(c *gin.Context) {
	userID, ok := h.getUserID(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "请先登录"})
		return
	}

	id := c.Param("id")
	uid, err := uuid.Parse(id)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的合集ID"})
		return
	}

	var playlist models.Playlist
	if err := h.db.First(&playlist, "id = ?", uid).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "合集不存在"})
		return
	}

	// 检查权限
	if playlist.UserID != userID {
		c.JSON(http.StatusForbidden, gin.H{"error": "无权修改此合集"})
		return
	}

	var req struct {
		Title       string `json:"title"`
		Description string `json:"description"`
		IsPublic    *bool  `json:"is_public"`
		CoverURL    string `json:"cover_url"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请求格式错误"})
		return
	}

	updates := make(map[string]interface{})
	if req.Title != "" {
		updates["title"] = req.Title
	}
	if req.Description != "" {
		updates["description"] = req.Description
	}
	if req.IsPublic != nil {
		updates["is_public"] = *req.IsPublic
	}
	if req.CoverURL != "" {
		updates["cover_url"] = req.CoverURL
	}

	if len(updates) > 0 {
		h.db.Model(&playlist).Updates(updates)
	}

	c.JSON(http.StatusOK, gin.H{"data": playlist})
}

// Delete 删除合集
func (h *PlaylistHandler) Delete(c *gin.Context) {
	userID, ok := h.getUserID(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "请先登录"})
		return
	}

	id := c.Param("id")
	uid, err := uuid.Parse(id)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的合集ID"})
		return
	}

	var playlist models.Playlist
	if err := h.db.First(&playlist, "id = ?", uid).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "合集不存在"})
		return
	}

	// 检查权限
	if playlist.UserID != userID {
		c.JSON(http.StatusForbidden, gin.H{"error": "无权删除此合集"})
		return
	}

	// 删除合集中的视频关联
	h.db.Where("playlist_id = ?", uid).Delete(&models.PlaylistVideo{})
	// 删除合集
	h.db.Delete(&playlist)

	c.JSON(http.StatusOK, gin.H{"message": "删除成功"})
}

// AddVideo 添加视频到合集
func (h *PlaylistHandler) AddVideo(c *gin.Context) {
	userID, ok := h.getUserID(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "请先登录"})
		return
	}

	playlistID := c.Param("id")
	pid, err := uuid.Parse(playlistID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的合集ID"})
		return
	}

	var playlist models.Playlist
	if err := h.db.First(&playlist, "id = ?", pid).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "合集不存在"})
		return
	}

	// 检查权限
	if playlist.UserID != userID {
		c.JSON(http.StatusForbidden, gin.H{"error": "无权修改此合集"})
		return
	}

	var req struct {
		VideoID string `json:"video_id" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请提供视频ID"})
		return
	}

	vid, err := uuid.Parse(req.VideoID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的视频ID"})
		return
	}

	// 检查视频是否存在且属于当前用户
	var video models.Video
	if err := h.db.First(&video, "id = ?", vid).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "视频不存在"})
		return
	}

	// 检查是否已在合集中
	var existing models.PlaylistVideo
	if h.db.Where("playlist_id = ? AND video_id = ?", pid, vid).First(&existing).Error == nil {
		c.JSON(http.StatusConflict, gin.H{"error": "视频已在合集中"})
		return
	}

	// 获取最大位置
	var maxPos int
	h.db.Model(&models.PlaylistVideo{}).Where("playlist_id = ?", pid).
		Select("COALESCE(MAX(position), 0)").Scan(&maxPos)

	pv := models.PlaylistVideo{
		PlaylistID: pid,
		VideoID:    vid,
		Position:   maxPos + 1,
	}

	if err := h.db.Create(&pv).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "添加视频失败"})
		return
	}

	// 更新合集视频数
	var count int64
	h.db.Model(&models.PlaylistVideo{}).Where("playlist_id = ?", pid).Count(&count)
	h.db.Model(&playlist).Update("video_count", count)

	// 如果合集没有封面，使用视频的封面作为合集封面
	if playlist.CoverURL == "" && video.CoverURL != "" {
		h.db.Model(&playlist).Update("cover_url", video.CoverURL)
	}

	c.JSON(http.StatusCreated, gin.H{"data": pv})
}

// RemoveVideo 从合集移除视频
func (h *PlaylistHandler) RemoveVideo(c *gin.Context) {
	userID, ok := h.getUserID(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "请先登录"})
		return
	}

	playlistID := c.Param("id")
	pid, err := uuid.Parse(playlistID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的合集ID"})
		return
	}

	var playlist models.Playlist
	if err := h.db.First(&playlist, "id = ?", pid).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "合集不存在"})
		return
	}

	// 检查权限
	if playlist.UserID != userID {
		c.JSON(http.StatusForbidden, gin.H{"error": "无权修改此合集"})
		return
	}

	videoID := c.Query("video_id")
	vid, err := uuid.Parse(videoID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的视频ID"})
		return
	}

	// 删除关联
	if err := h.db.Where("playlist_id = ? AND video_id = ?", pid, vid).Delete(&models.PlaylistVideo{}).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "移除视频失败"})
		return
	}

	// 更新合集视频数
	var count int64
	h.db.Model(&models.PlaylistVideo{}).Where("playlist_id = ?", pid).Count(&count)
	h.db.Model(&playlist).Update("video_count", count)

	c.JSON(http.StatusOK, gin.H{"message": "移除成功"})
}

// UpdateVideoPosition 更新视频在合集中的位置
func (h *PlaylistHandler) UpdateVideoPosition(c *gin.Context) {
	userID, ok := h.getUserID(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "请先登录"})
		return
	}

	playlistID := c.Param("id")
	pid, err := uuid.Parse(playlistID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的合集ID"})
		return
	}

	var playlist models.Playlist
	if err := h.db.First(&playlist, "id = ?", pid).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "合集不存在"})
		return
	}

	// 检查权限
	if playlist.UserID != userID {
		c.JSON(http.StatusForbidden, gin.H{"error": "无权修改此合集"})
		return
	}

	var req struct {
		VideoID  string `json:"video_id" binding:"required"`
		Position int    `json:"position" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请提供视频ID和位置"})
		return
	}

	vid, err := uuid.Parse(req.VideoID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的视频ID"})
		return
	}

	// 更新位置
	if err := h.db.Model(&models.PlaylistVideo{}).
		Where("playlist_id = ? AND video_id = ?", pid, vid).
		Update("position", req.Position).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "更新位置失败"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "更新成功"})
}

// VideoPlaylists 获取包含指定视频的合集列表
func (h *PlaylistHandler) VideoPlaylists(c *gin.Context) {
	videoID := c.Param("id")
	vid, err := uuid.Parse(videoID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的视频ID"})
		return
	}

	// 查找包含该视频的所有 PlaylistVideo 记录
	var playlistVideos []models.PlaylistVideo
	if err := h.db.Where("video_id = ?", vid).Find(&playlistVideos).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "查询失败"})
		return
	}

	if len(playlistVideos) == 0 {
		c.JSON(http.StatusOK, gin.H{"data": []interface{}{}})
		return
	}

	// 提取 playlist IDs
	playlistIDs := make([]uuid.UUID, 0, len(playlistVideos))
	for _, pv := range playlistVideos {
		playlistIDs = append(playlistIDs, pv.PlaylistID)
	}

	// 获取这些合集
	var playlists []models.Playlist
	currentUserID, _ := h.getUserID(c)
	query := h.db.Model(&models.Playlist{}).Where("id IN ?", playlistIDs)
	// 非所有者只能看到公开合集
	if currentUserID != uuid.Nil {
		query = query.Where("is_public = ? OR user_id = ?", true, currentUserID)
	} else {
		query = query.Where("is_public = ?", true)
	}
	if err := query.Preload("User").Find(&playlists).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "获取合集失败"})
		return
	}

	// 为每个合集获取其视频列表
	type PlaylistWithVideos struct {
		Playlist models.Playlist `json:"playlist"`
		Videos   []models.Video  `json:"videos"`
	}

	result := make([]PlaylistWithVideos, 0, len(playlists))
	for _, pl := range playlists {
		var pvs []models.PlaylistVideo
		h.db.Where("playlist_id = ?", pl.ID).
			Preload("Video").
			Order("position ASC").
			Find(&pvs)

		videos := make([]models.Video, 0, len(pvs))
		for _, pv := range pvs {
			if pv.Video != nil {
				pv.Video.VideoURL = transformFileURL(pv.Video.VideoURL, h.minioService)
				pv.Video.CoverURL = transformFileURL(pv.Video.CoverURL, h.minioService)
				videos = append(videos, *pv.Video)
			}
		}

		pl.CoverURL = transformFileURL(pl.CoverURL, h.minioService)
		result = append(result, PlaylistWithVideos{
			Playlist: pl,
			Videos:   videos,
		})
	}

	c.JSON(http.StatusOK, gin.H{"data": result})
}

// UserPlaylists 获取用户的合集列表
func (h *PlaylistHandler) UserPlaylists(c *gin.Context) {
	userID := c.Param("id")
	uid, err := uuid.Parse(userID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的用户ID"})
		return
	}

	currentUserID, _ := h.getUserID(c)
	isOwner := currentUserID == uid

	var playlists []models.Playlist
	query := h.db.Model(&models.Playlist{}).Where("user_id = ?", uid)

	// 非所有者只能看公开合集
	if !isOwner {
		query = query.Where("is_public = ?", true)
	}

	if err := query.Preload("User").
		Order("created_at DESC").
		Find(&playlists).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "获取合集列表失败"})
		return
	}

	// 转换封面URL
	for i := range playlists {
		playlists[i].CoverURL = transformFileURL(playlists[i].CoverURL, h.minioService)
	}

	c.JSON(http.StatusOK, gin.H{"data": playlists})
}