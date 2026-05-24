package handlers

import (
	"net/http"

	"oh-my-video/backend/models"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"gorm.io/gorm"
)

type DanmakuHandler struct {
	db *gorm.DB
}

func NewDanmakuHandler(db *gorm.DB) *DanmakuHandler {
	return &DanmakuHandler{db: db}
}

// List 获取视频弹幕列表
func (h *DanmakuHandler) List(c *gin.Context) {
	videoID := c.Param("id")

	var danmakus []models.Danmaku
	if err := h.db.Where("video_id = ?", videoID).Order("time_point ASC").Find(&danmakus).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "获取弹幕失败"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"code":    0,
		"message": "success",
		"data":    danmakus,
	})
}

// Create 发送弹幕
func (h *DanmakuHandler) Create(c *gin.Context) {
	videoID := c.Param("id")

	var req struct {
		Content   string  `json:"content" binding:"required"`
		TimePoint float64 `json:"time_point"`
		Color     string  `json:"color"`
		Mode      int     `json:"mode"`
		FontSize  int     `json:"font_size"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请求参数错误"})
		return
	}

	if len(req.Content) > 500 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "弹幕内容过长"})
		return
	}

	danmaku := models.Danmaku{
		ID:        uuid.New(),
		VideoID:   uuid.MustParse(videoID),
		Content:   req.Content,
		TimePoint: req.TimePoint,
		Color:     req.Color,
		Mode:      req.Mode,
		FontSize:  req.FontSize,
	}

	if danmaku.Color == "" {
		danmaku.Color = "#FFFFFF"
	}
	if danmaku.Mode == 0 {
		danmaku.Mode = 1
	}
	if danmaku.FontSize == 0 {
		danmaku.FontSize = 25
	}

	// 如果用户已登录，关联用户
	userID := c.GetString("user_id")
	if userID != "" {
		uid := uuid.MustParse(userID)
		danmaku.UserID = &uid
	}

	if err := h.db.Create(&danmaku).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "发送弹幕失败"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"code":    0,
		"message": "发送成功",
		"data":    danmaku,
	})
}
