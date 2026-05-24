package models

import (
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// Danmaku 弹幕模型
type Danmaku struct {
	ID        uuid.UUID `json:"id" gorm:"type:uuid;primaryKey;default:gen_random_uuid()"`
	VideoID   uuid.UUID `json:"video_id" gorm:"type:uuid;index;not null"`
	UserID    *uuid.UUID `json:"user_id" gorm:"type:uuid"`
	User      *User     `json:"user" gorm:"foreignKey:UserID"`
	Content   string    `json:"content" gorm:"size:500;not null"`
	TimePoint float64   `json:"time_point" gorm:"not null"` // 视频时间点(秒)
	Color     string    `json:"color" gorm:"size:7;default:#FFFFFF"`
	Mode      int       `json:"mode" gorm:"default:1"` // 1滚动 2顶部 3底部
	FontSize  int       `json:"font_size" gorm:"default:25"`
	CreatedAt time.Time `json:"created_at"`
}

func (d *Danmaku) BeforeCreate(tx *gorm.DB) error {
	if d.ID == uuid.Nil {
		d.ID = uuid.New()
	}
	return nil
}

// Comment 评论模型
type Comment struct {
	ID        uuid.UUID  `json:"id" gorm:"type:uuid;primaryKey;default:gen_random_uuid()"`
	VideoID   uuid.UUID  `json:"video_id" gorm:"type:uuid;index;not null"`
	UserID    uuid.UUID  `json:"user_id" gorm:"type:uuid;not null"`
	User      *User      `json:"user" gorm:"foreignKey:UserID"`
	Content   string     `json:"content" gorm:"type:text;not null"`
	ParentID  *uuid.UUID `json:"parent_id" gorm:"type:uuid;index"`
	Parent    *Comment   `json:"parent" gorm:"foreignKey:ParentID"`
	Replies   []Comment  `json:"replies" gorm:"foreignKey:ParentID"`
	LikeCount int        `json:"like_count" gorm:"default:0"`
	CreatedAt time.Time  `json:"created_at"`
	UpdatedAt time.Time  `json:"updated_at"`
}

func (c *Comment) BeforeCreate(tx *gorm.DB) error {
	if c.ID == uuid.Nil {
		c.ID = uuid.New()
	}
	return nil
}

// CommentNotification 评论通知已读状态模型
type CommentNotification struct {
	ID        uuid.UUID `json:"id" gorm:"type:uuid;primaryKey;default:gen_random_uuid()"`
	UserID    uuid.UUID `json:"user_id" gorm:"type:uuid;index:idx_user_comment,unique;not null"` // 接收通知的用户
	CommentID uuid.UUID `json:"comment_id" gorm:"type:uuid;index:idx_user_comment,unique;not null"`
	Type      string    `json:"type" gorm:"size:20;not null"` // "comment" (评论视频) 或 "reply" (回复评论)
	IsRead    bool      `json:"is_read" gorm:"default:false"`
	CreatedAt time.Time `json:"created_at"`
}

func (cn *CommentNotification) BeforeCreate(tx *gorm.DB) error {
	if cn.ID == uuid.Nil {
		cn.ID = uuid.New()
	}
	return nil
}

// Favorite 收藏模型
type Favorite struct {
	ID        uuid.UUID `json:"id" gorm:"type:uuid;primaryKey;default:gen_random_uuid()"`
	UserID    uuid.UUID `json:"user_id" gorm:"type:uuid;uniqueIndex:idx_user_video;not null"`
	VideoID   uuid.UUID `json:"video_id" gorm:"type:uuid;uniqueIndex:idx_user_video;not null"`
	CreatedAt time.Time `json:"created_at"`
}

func (f *Favorite) BeforeCreate(tx *gorm.DB) error {
	if f.ID == uuid.Nil {
		f.ID = uuid.New()
	}
	return nil
}

// WatchHistory 观看历史模型
type WatchHistory struct {
	ID        uuid.UUID `json:"id" gorm:"type:uuid;primaryKey;default:gen_random_uuid()"`
	UserID    uuid.UUID `json:"user_id" gorm:"type:uuid;uniqueIndex:idx_user_video_history;not null"`
	VideoID   uuid.UUID `json:"video_id" gorm:"type:uuid;uniqueIndex:idx_user_video_history;not null"`
	Progress  float64   `json:"progress" gorm:"default:0"` // 播放进度(秒)
	UpdatedAt time.Time `json:"updated_at"`
}

func (wh *WatchHistory) BeforeCreate(tx *gorm.DB) error {
	if wh.ID == uuid.Nil {
		wh.ID = uuid.New()
	}
	return nil
}

// VideoGrant 视频授权模型 (私有视频授权)
type VideoGrant struct {
	ID         uuid.UUID `json:"id" gorm:"type:uuid;primaryKey;default:gen_random_uuid()"`
	VideoID    uuid.UUID `json:"video_id" gorm:"type:uuid;uniqueIndex:idx_video_user;not null"`
	UserID     uuid.UUID `json:"user_id" gorm:"type:uuid;uniqueIndex:idx_video_user;not null"`
	Permission string    `json:"permission" gorm:"size:20;default:view"` // view/edit
	CreatedAt  time.Time `json:"created_at"`
}

func (vg *VideoGrant) BeforeCreate(tx *gorm.DB) error {
	if vg.ID == uuid.Nil {
		vg.ID = uuid.New()
	}
	return nil
}
