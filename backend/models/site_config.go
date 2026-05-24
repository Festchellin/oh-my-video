package models

import (
	"time"
)

// JSON 自定义JSON类型
type JSON map[string]interface{}

// SiteConfig 网站配置模型
type SiteConfig struct {
	ID              uint      `json:"id" gorm:"primaryKey;autoIncrement:false"`
	SiteName        string    `json:"site_name" gorm:"size:100;default:Oh My Video"`
	SiteLogo        string    `json:"site_logo" gorm:"size:500"`
	SiteFavicon     string    `json:"site_favicon" gorm:"size:500"`
	SiteDescription string    `json:"site_description" gorm:"default:我的学习视频平台"`
	SiteKeywords    string    `json:"site_keywords" gorm:"size:500"`
	WelcomeText     string    `json:"welcome_text" gorm:"size:500;default:欢迎使用 Oh My Video"`
	FooterText      string    `json:"footer_text" gorm:"size:500"`
	DefaultAvatar   string    `json:"default_avatar" gorm:"size:500"`
	MaxUploadSize   int64     `json:"max_upload_size" gorm:"default:5242880000"`
	AllowRegister   bool      `json:"allow_register" gorm:"default:true"`
	AllowDanmaku    bool      `json:"allow_danmaku" gorm:"default:true"`
	VideoAutoPlay   bool      `json:"video_autoplay" gorm:"default:false"`
	Theme           string    `json:"theme" gorm:"size:20;default:dark"`
	ICP             string    `json:"icp" gorm:"size:100"`
	UpdatedAt       time.Time `json:"updated_at"`
}
