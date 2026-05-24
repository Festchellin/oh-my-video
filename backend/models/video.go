package models

import (
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// Visibility 视频可见性
type Visibility string

const (
	VisibilityPublic   Visibility = "public"
	VisibilityUnlisted Visibility = "unlisted"
	VisibilityPrivate  Visibility = "private"
)

// VideoStatus 视频状态
type VideoStatus string

const (
	VideoStatusPending   VideoStatus = "pending"
	VideoStatusProcessing VideoStatus = "processing"
	VideoStatusReady     VideoStatus = "ready"
	VideoStatusError     VideoStatus = "error"
)

// Video 视频模型
type Video struct {
	ID          uuid.UUID   `json:"id" gorm:"type:uuid;primaryKey;default:gen_random_uuid()"`
	Title       string      `json:"title" gorm:"size:200;not null"`
	Description string      `json:"description"`
	CoverURL    string      `json:"cover_url" gorm:"size:500"`
	VideoURL    string      `json:"video_url" gorm:"size:500;not null"`
	Duration    int         `json:"duration"`         // 秒
	FileSize    int64       `json:"file_size"`        // 字节
	Width       int         `json:"width"`
	Height      int         `json:"height"`
	CategoryID  *uuid.UUID  `json:"category_id" gorm:"type:uuid;index"`
	Category    *Category   `json:"category" gorm:"foreignKey:CategoryID"`
	UserID      uuid.UUID   `json:"user_id" gorm:"type:uuid;index;not null"`
	User        *User       `json:"user" gorm:"foreignKey:UserID"`
	Visibility  Visibility  `json:"visibility" gorm:"size:20;default:public;index"`
	Status      VideoStatus `json:"status" gorm:"size:20;default:pending;index"`
	ViewCount   int         `json:"view_count" gorm:"default:0"`
	LikeCount   int         `json:"like_count" gorm:"default:0"`
	Tags        JSON        `json:"tags" gorm:"type:json"`
	Quality     JSON        `json:"quality" gorm:"type:json"`
	ShareCode   string      `json:"share_code" gorm:"size:50;uniqueIndex"`
	CreatedAt   time.Time   `json:"created_at"`
	UpdatedAt   time.Time   `json:"updated_at"`
}

func (v *Video) BeforeCreate(tx *gorm.DB) error {
	if v.ID == uuid.Nil {
		v.ID = uuid.New()
	}
	return nil
}

// Category 分类模型
type Category struct {
	ID          uuid.UUID  `json:"id" gorm:"type:uuid;primaryKey;default:gen_random_uuid()"`
	Name        string     `json:"name" gorm:"size:50;not null"`
	Slug        string     `json:"slug" gorm:"size:50;uniqueIndex;not null"`
	Description string     `json:"description"`
	SortOrder   int        `json:"sort_order" gorm:"default:0"`
	ParentID    *uuid.UUID `json:"parent_id" gorm:"type:uuid"`
	CreatedAt   time.Time  `json:"created_at"`
}

func (c *Category) BeforeCreate(tx *gorm.DB) error {
	if c.ID == uuid.Nil {
		c.ID = uuid.New()
	}
	return nil
}
