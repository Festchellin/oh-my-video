package models

import (
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// Playlist 合集模型
type Playlist struct {
	ID          uuid.UUID       `json:"id" gorm:"type:uuid;primaryKey;default:gen_random_uuid()"`
	Title       string          `json:"title" gorm:"size:200;not null"`
	Description string          `json:"description"`
	CoverURL    string          `json:"cover_url" gorm:"size:500"`
	UserID      uuid.UUID       `json:"user_id" gorm:"type:uuid;index;not null"`
	User        *User           `json:"user" gorm:"foreignKey:UserID"`
	Visibility  Visibility      `json:"visibility" gorm:"size:20;default:public;index"`
	IsPublic    bool            `json:"is_public" gorm:"default:true"` // 是否公开可见
	VideoCount  int             `json:"video_count" gorm:"default:0"`
	TotalViews  int             `json:"total_views" gorm:"default:0"`
	CreatedAt   time.Time       `json:"created_at"`
	UpdatedAt   time.Time       `json:"updated_at"`
}

func (p *Playlist) BeforeCreate(tx *gorm.DB) error {
	if p.ID == uuid.Nil {
		p.ID = uuid.New()
	}
	return nil
}

// PlaylistVideo 合集视频关联模型
type PlaylistVideo struct {
	ID          uuid.UUID `json:"id" gorm:"type:uuid;primaryKey;default:gen_random_uuid()"`
	PlaylistID  uuid.UUID `json:"playlist_id" gorm:"type:uuid;index;not null"`
	Playlist    *Playlist `json:"playlist" gorm:"foreignKey:PlaylistID"`
	VideoID     uuid.UUID `json:"video_id" gorm:"type:uuid;index;not null"`
	Video       *Video   `json:"video" gorm:"foreignKey:VideoID"`
	Position    int       `json:"position" gorm:"index"` // 排序位置
	AddedAt     time.Time `json:"added_at"`
	CreatedAt   time.Time `json:"created_at"`
}

func (pv *PlaylistVideo) BeforeCreate(tx *gorm.DB) error {
	if pv.ID == uuid.Nil {
		pv.ID = uuid.New()
	}
	return nil
}