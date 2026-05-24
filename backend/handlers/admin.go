package handlers

import (
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strings"

	"oh-my-video/backend/models"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"gorm.io/gorm"
)

// ========== Admin Dashboard ==========

type AdminDashboardHandler struct {
	db *gorm.DB
}

func NewAdminDashboardHandler(db *gorm.DB) *AdminDashboardHandler {
	return &AdminDashboardHandler{db: db}
}

func (h *AdminDashboardHandler) GetStats(c *gin.Context) {
	var userCount, videoCount, commentCount, danmakuCount, pendingCount, categoryCount int64
	var totalViews int64

	h.db.Model(&models.User{}).Count(&userCount)
	h.db.Model(&models.Video{}).Count(&videoCount)
	h.db.Model(&models.Comment{}).Count(&commentCount)
	h.db.Model(&models.Danmaku{}).Count(&danmakuCount)
	h.db.Model(&models.Video{}).Where("status = ?", models.VideoStatusPending).Count(&pendingCount)
	h.db.Model(&models.Category{}).Count(&categoryCount)
	h.db.Model(&models.Video{}).Select("COALESCE(SUM(view_count), 0)").Scan(&totalViews)

	// 视频状态分布
	var statusDist []struct {
		Status string `json:"status"`
		Count  int64  `json:"count"`
	}
	h.db.Model(&models.Video{}).Select("status, COUNT(*) as count").Group("status").Find(&statusDist)

	// 播放量 Top 10 视频
	var topVideos []struct {
		ID        string `json:"id"`
		Title     string `json:"title"`
		ViewCount int64  `json:"view_count"`
		Username  string `json:"username"`
	}
	h.db.Table("videos").
		Select("videos.id, videos.title, videos.view_count, users.username").
		Joins("LEFT JOIN users ON videos.user_id = users.id").
		Order("videos.view_count DESC").Limit(10).Find(&topVideos)

	// 分类视频数量分布
	var catDist []struct {
		Name  string `json:"name"`
		Count int64  `json:"count"`
	}
	h.db.Table("categories").
		Select("categories.name, COUNT(videos.id) as count").
		Joins("LEFT JOIN videos ON categories.id = videos.category_id").
		Group("categories.name").Find(&catDist)

	c.JSON(http.StatusOK, gin.H{
		"code":    0,
		"message": "success",
		"data": gin.H{
			"user_count":      userCount,
			"video_count":     videoCount,
			"comment_count":   commentCount,
			"danmaku_count":   danmakuCount,
			"total_views":     totalViews,
			"pending_videos":  pendingCount,
			"category_count":  categoryCount,
			"status_dist":     statusDist,
			"top_videos":      topVideos,
			"category_dist":   catDist,
		},
	})
}

// ========== Admin User Management ==========

type AdminUserHandler struct {
	db *gorm.DB
}

func NewAdminUserHandler(db *gorm.DB) *AdminUserHandler {
	return &AdminUserHandler{db: db}
}

func (h *AdminUserHandler) ListUsers(c *gin.Context) {
	page := 1
	pageSize := 20
	if p := c.Query("page"); p != "" {
		fmt.Sscanf(p, "%d", &page)
	}
	if ps := c.Query("page_size"); ps != "" {
		fmt.Sscanf(ps, "%d", &pageSize)
	}

	query := h.db.Preload("Roles")

	if search := c.Query("search"); search != "" {
		query = query.Where("username LIKE ? OR email LIKE ?", "%"+search+"%", "%"+search+"%")
	}
	if banned := c.Query("banned"); banned != "" {
		if banned == "true" {
			query = query.Where("banned = true")
		} else {
			query = query.Where("banned = false")
		}
	}

	var total int64
	query.Model(&models.User{}).Count(&total)

	var users []models.User
	query.Offset((page - 1) * pageSize).Limit(pageSize).Order("created_at DESC").Find(&users)

	c.JSON(http.StatusOK, gin.H{
		"code":    0,
		"message": "success",
		"data": gin.H{
			"items":    users,
			"total":    total,
			"page":     page,
			"page_size": pageSize,
		},
	})
}

func (h *AdminUserHandler) GetUser(c *gin.Context) {
	id := c.Param("id")
	var user models.User
	if err := h.db.Preload("Roles").First(&user, "id = ?", id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "用户不存在"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"code": 0, "message": "success", "data": user})
}

func (h *AdminUserHandler) UpdateUser(c *gin.Context) {
	id := c.Param("id")
	var user models.User
	if err := h.db.First(&user, "id = ?", id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "用户不存在"})
		return
	}

	var req struct {
		RoleIDs []string `json:"role_ids"`
		Banned  *bool    `json:"banned"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请求参数错误"})
		return
	}

	if req.Banned != nil {
		h.db.Model(&user).Update("banned", *req.Banned)
	}

	if len(req.RoleIDs) > 0 {
		// 删除旧角色关联
		h.db.Where("user_id = ?", user.ID).Delete(&models.UserRole{})
		// 添加新角色
		for _, rid := range req.RoleIDs {
			if _, err := uuid.Parse(rid); err != nil {
				continue
			}
			ur := models.UserRole{ID: uuid.New(), UserID: user.ID, RoleID: uuid.MustParse(rid)}
			h.db.Create(&ur)
		}
		h.db.Preload("Roles").First(&user, "id = ?", user.ID)
	}

	c.JSON(http.StatusOK, gin.H{"code": 0, "message": "success", "data": user})
}

func (h *AdminUserHandler) DeleteUser(c *gin.Context) {
	id := c.Param("id")
	var user models.User
	if err := h.db.First(&user, "id = ?", id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "用户不存在"})
		return
	}

	// 删除角色关联
	h.db.Where("user_id = ?", id).Delete(&models.UserRole{})
	// 删除用户
	h.db.Delete(&user)

	c.JSON(http.StatusOK, gin.H{"code": 0, "message": "success"})
}

// ========== Admin Video Management ==========

type AdminVideoHandler struct {
	db *gorm.DB
}

func NewAdminVideoHandler(db *gorm.DB) *AdminVideoHandler {
	return &AdminVideoHandler{db: db}
}

func (h *AdminVideoHandler) ListVideos(c *gin.Context) {
	page := 1
	pageSize := 20
	if p := c.Query("page"); p != "" {
		fmt.Sscanf(p, "%d", &page)
	}
	if ps := c.Query("page_size"); ps != "" {
		fmt.Sscanf(ps, "%d", &pageSize)
	}

	query := h.db.Preload("User").Preload("Category")

	if status := c.Query("status"); status != "" {
		query = query.Where("status = ?", status)
	}
	if visibility := c.Query("visibility"); visibility != "" {
		query = query.Where("visibility = ?", visibility)
	}
	if userID := c.Query("user_id"); userID != "" {
		query = query.Where("user_id = ?", userID)
	}
	if search := c.Query("search"); search != "" {
		query = query.Where("title LIKE ?", "%"+search+"%")
	}

	var total int64
	query.Model(&models.Video{}).Count(&total)

	var videos []models.Video
	query.Offset((page - 1) * pageSize).Limit(pageSize).Order("created_at DESC").Find(&videos)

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

func (h *AdminVideoHandler) UpdateStatus(c *gin.Context) {
	id := c.Param("id")
	var video models.Video
	if err := h.db.First(&video, "id = ?", id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "视频不存在"})
		return
	}

	var req struct {
		Status     string `json:"status"`
		Visibility string `json:"visibility"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请求参数错误"})
		return
	}

	updates := map[string]interface{}{}
	if req.Status != "" {
		validStatuses := map[string]bool{
			string(models.VideoStatusPending):    true,
			string(models.VideoStatusProcessing): true,
			string(models.VideoStatusReady):      true,
			string(models.VideoStatusError):      true,
		}
		if validStatuses[req.Status] {
			updates["status"] = req.Status
		}
	}
	if req.Visibility != "" {
		validVisibilities := map[string]bool{
			string(models.VisibilityPublic):   true,
			string(models.VisibilityUnlisted): true,
			string(models.VisibilityPrivate):  true,
		}
		if validVisibilities[req.Visibility] {
			updates["visibility"] = req.Visibility
		}
	}

	if len(updates) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无有效更新字段"})
		return
	}

	h.db.Model(&video).Updates(updates)
	c.JSON(http.StatusOK, gin.H{"code": 0, "message": "success", "data": video})
}

func (h *AdminVideoHandler) DeleteVideo(c *gin.Context) {
	id := c.Param("id")
	var video models.Video
	if err := h.db.First(&video, "id = ?", id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "视频不存在"})
		return
	}

	// 删除文件
	h.deleteFile(video.VideoURL)
	if video.CoverURL != "" {
		h.deleteFile(video.CoverURL)
	}

	// 删除数据库记录
	h.db.Delete(&video)

	c.JSON(http.StatusOK, gin.H{"code": 0, "message": "success"})
}

func (h *AdminVideoHandler) deleteFile(url string) {
	if url == "" || strings.HasPrefix(url, "http") {
		return
	}
	// Try to delete from filesystem if stored locally
	path := filepath.Clean(url)
	if _, err := os.Stat(path); err == nil {
		os.Remove(path)
	}
}

// ========== Admin Comment Management ==========

type AdminCommentHandler struct {
	db *gorm.DB
}

func NewAdminCommentHandler(db *gorm.DB) *AdminCommentHandler {
	return &AdminCommentHandler{db: db}
}

func (h *AdminCommentHandler) ListComments(c *gin.Context) {
	page := 1
	pageSize := 20
	if p := c.Query("page"); p != "" {
		fmt.Sscanf(p, "%d", &page)
	}
	if ps := c.Query("page_size"); ps != "" {
		fmt.Sscanf(ps, "%d", &pageSize)
	}

	query := h.db.Preload("User").Preload("Video")

	if videoID := c.Query("video_id"); videoID != "" {
		query = query.Where("video_id = ?", videoID)
	}
	if userID := c.Query("user_id"); userID != "" {
		query = query.Where("user_id = ?", userID)
	}
	if search := c.Query("search"); search != "" {
		query = query.Where("content LIKE ?", "%"+search+"%")
	}

	var total int64
	query.Model(&models.Comment{}).Count(&total)

	var comments []models.Comment
	query.Offset((page - 1) * pageSize).Limit(pageSize).Order("created_at DESC").Find(&comments)

	c.JSON(http.StatusOK, gin.H{
		"code":    0,
		"message": "success",
		"data": gin.H{
			"items":     comments,
			"total":     total,
			"page":      page,
			"page_size": pageSize,
		},
	})
}

func (h *AdminCommentHandler) DeleteComment(c *gin.Context) {
	id := c.Param("id")
	var comment models.Comment
	if err := h.db.First(&comment, "id = ?", id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "评论不存在"})
		return
	}

	// 删除子评论
	h.db.Where("parent_id = ?", id).Delete(&models.Comment{})
	// 删除评论
	h.db.Delete(&comment)

	c.JSON(http.StatusOK, gin.H{"code": 0, "message": "success"})
}

// ========== Admin Category Management ==========

type AdminCategoryHandler struct {
	db *gorm.DB
}

func NewAdminCategoryHandler(db *gorm.DB) *AdminCategoryHandler {
	return &AdminCategoryHandler{db: db}
}

func (h *AdminCategoryHandler) ListCategories(c *gin.Context) {
	var categories []models.Category
	h.db.Order("sort_order ASC").Find(&categories)
	c.JSON(http.StatusOK, gin.H{"code": 0, "message": "success", "data": categories})
}

func (h *AdminCategoryHandler) CreateCategory(c *gin.Context) {
	var req struct {
		Name        string `json:"name" binding:"required"`
		Slug        string `json:"slug" binding:"required"`
		Description string `json:"description"`
		SortOrder   int    `json:"sort_order"`
		ParentID    *string `json:"parent_id"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请求参数错误"})
		return
	}

	var parentID *uuid.UUID
	if req.ParentID != nil {
		parsed, err := uuid.Parse(*req.ParentID)
		if err == nil {
			parentID = &parsed
		}
	}

	cat := models.Category{
		ID:          uuid.New(),
		Name:        req.Name,
		Slug:        req.Slug,
		Description: req.Description,
		SortOrder:   req.SortOrder,
		ParentID:    parentID,
	}
	if err := h.db.Create(&cat).Error; err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "创建分类失败"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"code": 0, "message": "success", "data": cat})
}

func (h *AdminCategoryHandler) UpdateCategory(c *gin.Context) {
	id := c.Param("id")
	var cat models.Category
	if err := h.db.First(&cat, "id = ?", id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "分类不存在"})
		return
	}

	var req struct {
		Name        string `json:"name"`
		Slug        string `json:"slug"`
		Description string `json:"description"`
		SortOrder   int    `json:"sort_order"`
		ParentID    *string `json:"parent_id"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请求参数错误"})
		return
	}

	updates := map[string]interface{}{}
	if req.Name != "" {
		updates["name"] = req.Name
	}
	if req.Slug != "" {
		updates["slug"] = req.Slug
	}
	updates["description"] = req.Description
	updates["sort_order"] = req.SortOrder
	if req.ParentID != nil {
		if parsed, err := uuid.Parse(*req.ParentID); err == nil {
			updates["parent_id"] = parsed
		}
	}

	h.db.Model(&cat).Updates(updates)
	c.JSON(http.StatusOK, gin.H{"code": 0, "message": "success", "data": cat})
}

func (h *AdminCategoryHandler) DeleteCategory(c *gin.Context) {
	id := c.Param("id")
	var cat models.Category
	if err := h.db.First(&cat, "id = ?", id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "分类不存在"})
		return
	}

	h.db.Delete(&cat)
	c.JSON(http.StatusOK, gin.H{"code": 0, "message": "success"})
}
