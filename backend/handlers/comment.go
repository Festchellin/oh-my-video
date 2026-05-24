package handlers

import (
	"net/http"

	"oh-my-video/backend/models"
	"oh-my-video/backend/services"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"gorm.io/gorm"
)

type CommentHandler struct {
	db  *gorm.DB
	hub *services.Hub
}

func NewCommentHandler(db *gorm.DB, hub *services.Hub) *CommentHandler {
	return &CommentHandler{db: db, hub: hub}
}

// List 获取视频评论
func (h *CommentHandler) List(c *gin.Context) {
	videoID := c.Param("id")

	var comments []models.Comment
	if err := h.db.Where("video_id = ? AND parent_id IS NULL", videoID).
		Preload("User").
		Preload("Replies.User").
		Preload("Replies.Replies.User").
		Preload("Replies.Replies.Replies.User").
		Order("created_at DESC").Find(&comments).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "获取评论失败"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"code":    0,
		"message": "success",
		"data":    comments,
	})
}

// Create 发送评论
func (h *CommentHandler) Create(c *gin.Context) {
	videoID := c.Param("id")
	userID := c.GetString("user_id")

	var req struct {
		Content  string     `json:"content" binding:"required"`
		ParentID *uuid.UUID `json:"parent_id"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "评论内容不能为空"})
		return
	}

	if len(req.Content) > 2000 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "评论内容过长"})
		return
	}

	uid := uuid.MustParse(userID)
	comment := models.Comment{
		ID:       uuid.New(),
		VideoID:  uuid.MustParse(videoID),
		UserID:   uid,
		Content:  req.Content,
		ParentID: req.ParentID,
	}

	if err := h.db.Create(&comment).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "发送评论失败"})
		return
	}

	h.db.Preload("User").First(&comment, "id = ?", comment.ID)

	// 通过 WebSocket 推送通知
	go h.pushCommentNotification(comment)

	c.JSON(http.StatusOK, gin.H{
		"code":    0,
		"message": "发送成功",
		"data":    comment,
	})
}

// pushCommentNotification 推送评论通知给相关用户
func (h *CommentHandler) pushCommentNotification(comment models.Comment) {
	if h.hub == nil {
		return
	}

	// 获取视频标题
	var video models.Video
	if err := h.db.Select("id, title, user_id").First(&video, "id = ?", comment.VideoID).Error; err != nil {
		return
	}

	// 获取评论者用户名
	commentUser := comment.User
	if commentUser == nil {
		var u models.User
		if err := h.db.Select("username").First(&u, "id = ?", comment.UserID).Error; err == nil {
			commentUser = &u
		}
	}

	username := ""
	if commentUser != nil {
		username = commentUser.Username
	}

	if comment.ParentID == nil {
		// 顶级评论：通知视频作者（除非是自己评论自己的视频）
		if video.UserID.String() != comment.UserID.String() {
			h.hub.PushToUser(video.UserID.String(), services.WSMessage{
				Type: "notification",
				Data: map[string]interface{}{
					"type":        "comment",
					"video_id":    comment.VideoID.String(),
					"video_title": video.Title,
					"content":     comment.Content,
					"username":    username,
				},
			})
		}
	} else {
		// 回复评论：通知被回复者（除非回复自己）
		var parentComment models.Comment
		if err := h.db.Select("user_id").First(&parentComment, "id = ?", comment.ParentID).Error; err != nil {
			return
		}
		if parentComment.UserID.String() != comment.UserID.String() {
			h.hub.PushToUser(parentComment.UserID.String(), services.WSMessage{
				Type: "notification",
				Data: map[string]interface{}{
					"type":        "reply",
					"video_id":    comment.VideoID.String(),
					"video_title": video.Title,
					"content":     comment.Content,
					"username":    username,
				},
			})
		}
	}
}
