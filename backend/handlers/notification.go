package handlers

import (
	"net/http"

	"oh-my-video/backend/models"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"gorm.io/gorm"
)

type NotificationHandler struct {
	db *gorm.DB
}

func NewNotificationHandler(db *gorm.DB) *NotificationHandler {
	return &NotificationHandler{db: db}
}

type Notification struct {
	ID        string `json:"id"`
	Type      string `json:"type"` // "comment" | "reply"
	VideoID   string `json:"video_id"`
	VideoTitle string `json:"video_title"`
	CommentID string `json:"comment_id"`
	Content   string `json:"content"`
	UserID    string `json:"user_id"`
	Username  string `json:"username"`
	CreatedAt string `json:"created_at"`
}

// List 获取通知列表（只返回未读通知）和未读计数
func (h *NotificationHandler) List(c *gin.Context) {
	userID := c.GetString("user_id")
	userUUID := uuid.MustParse(userID)

	// 获取已读的通知ID集合
	var readMap map[string]bool
	{
		var readNotifications []models.CommentNotification
		h.db.Where("user_id = ? AND is_read = true", userUUID).Find(&readNotifications)
		readMap = make(map[string]bool, len(readNotifications))
		for _, rn := range readNotifications {
			readMap[rn.CommentID.String()] = true
		}
	}

	var notifications []Notification
	unreadCount := 0

	// 查询：有人评论了用户的视频
	var videoComments []models.Video
	h.db.Select("id, title").Where("user_id = ?", userID).Find(&videoComments)
	videoMap := make(map[string]string)
	for _, v := range videoComments {
		videoMap[v.ID.String()] = v.Title
	}

	var ids []string
	for id := range videoMap {
		ids = append(ids, id)
	}

	if len(ids) > 0 {
		var comments []models.Comment
		h.db.Preload("User").
			Where("video_id IN ?", ids).
			Order("created_at DESC").Limit(50).Find(&comments)

		for _, c := range comments {
			if c.UserID.String() == userID {
				continue
			}
			if readMap[c.ID.String()] {
				continue
			}
			unreadCount++
			username := ""
			if c.User != nil {
				username = c.User.Username
			}
			notifications = append(notifications, Notification{
				ID:         "comment_" + c.ID.String(),
				Type:       "comment",
				VideoID:    c.VideoID.String(),
				VideoTitle: videoMap[c.VideoID.String()],
				CommentID:  c.ID.String(),
				Content:    c.Content,
				UserID:     c.UserID.String(),
				Username:   username,
				CreatedAt:  c.CreatedAt.Format("2006-01-02 15:04"),
			})
		}
	}

	// 查询：有人回复了用户的评论
	var myComments []models.Comment
	h.db.Where("user_id = ?", userID).Find(&myComments)
	var myCommentIDs []string
	for _, mc := range myComments {
		myCommentIDs = append(myCommentIDs, mc.ID.String())
	}

	if len(myCommentIDs) > 0 {
		var replies []models.Comment
		h.db.Preload("User").
			Where("parent_id IN ?", myCommentIDs).
			Where("user_id != ?", userID).
			Order("created_at DESC").Limit(50).Find(&replies)

		for _, r := range replies {
			if r.ParentID == nil {
				continue
			}
			if readMap[r.ID.String()] {
				continue
			}
			unreadCount++
			var parentComment models.Comment
			h.db.First(&parentComment, "id = ?", r.ParentID)
			var videoTitle string
			if parentComment.VideoID != uuid.Nil {
				var video models.Video
				h.db.Select("title").First(&video, "id = ?", parentComment.VideoID)
				videoTitle = video.Title
			}

			username := ""
			if r.User != nil {
				username = r.User.Username
			}
			notifications = append(notifications, Notification{
				ID:         "reply_" + r.ID.String(),
				Type:       "reply",
				VideoID:    r.VideoID.String(),
				VideoTitle: videoTitle,
				CommentID:  r.ID.String(),
				Content:    r.Content,
				UserID:     r.UserID.String(),
				Username:   username,
				CreatedAt:  r.CreatedAt.Format("2006-01-02 15:04"),
			})
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"code":    0,
		"message": "success",
		"data": gin.H{
			"items":        notifications,
			"unread_count": unreadCount,
		},
	})
}

// MarkRead 标记所有通知为已读
func (h *NotificationHandler) MarkRead(c *gin.Context) {
	userID := c.GetString("user_id")
	userUUID := uuid.MustParse(userID)

	// 将所有未标记为已读的通知标记为已读
	// 使用 upsert 策略避免重复插入

	// 1. 先标记已有记录为已读
	h.db.Model(&models.CommentNotification{}).
		Where("user_id = ? AND is_read = false", userUUID).
		Update("is_read", true)

	// 2. 为所有未读通知创建已读记录
	// 2a. 视频评论通知
	var videoComments []models.Video
	h.db.Select("id").Where("user_id = ?", userID).Find(&videoComments)
	var videoIDs []string
	for _, v := range videoComments {
		videoIDs = append(videoIDs, v.ID.String())
	}

	if len(videoIDs) > 0 {
		var comments []models.Comment
		h.db.Where("video_id IN ? AND user_id != ?", videoIDs, userID).Find(&comments)
		for _, c := range comments {
			h.db.FirstOrCreate(&models.CommentNotification{},
				models.CommentNotification{UserID: userUUID, CommentID: c.ID},
			).Updates(map[string]interface{}{"is_read": true, "type": "comment"})
		}
	}

	// 2b. 回复通知
	var myComments []models.Comment
	h.db.Where("user_id = ?", userID).Find(&myComments)
	var myCommentIDs []string
	for _, mc := range myComments {
		myCommentIDs = append(myCommentIDs, mc.ID.String())
	}

	if len(myCommentIDs) > 0 {
		var replies []models.Comment
		h.db.Where("parent_id IN ? AND user_id != ?", myCommentIDs, userID).Find(&replies)
		for _, r := range replies {
			h.db.FirstOrCreate(&models.CommentNotification{},
				models.CommentNotification{UserID: userUUID, CommentID: r.ID},
			).Updates(map[string]interface{}{"is_read": true, "type": "reply"})
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"code":    0,
		"message": "success",
	})
}
