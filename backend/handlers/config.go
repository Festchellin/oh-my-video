package handlers

import (
	"net/http"

	"oh-my-video/backend/models"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type ConfigHandler struct {
	db *gorm.DB
}

func NewConfigHandler(db *gorm.DB) *ConfigHandler {
	return &ConfigHandler{db: db}
}

// GetSiteConfig 获取网站配置
func (h *ConfigHandler) GetSiteConfig(c *gin.Context) {
	var config models.SiteConfig
	if err := h.db.First(&config).Error; err != nil {
		// 如果没有配置，创建默认配置
		config = models.SiteConfig{ID: 1}
		h.db.Create(&config)
	}

	c.JSON(http.StatusOK, gin.H{
		"code":    0,
		"message": "success",
		"data":    config,
	})
}

// UpdateSiteConfig 更新网站配置
func (h *ConfigHandler) UpdateSiteConfig(c *gin.Context) {
	var config models.SiteConfig
	if err := h.db.First(&config).Error; err != nil {
		config = models.SiteConfig{ID: 1}
		h.db.Create(&config)
	}

	var req struct {
		SiteName        *string `json:"site_name"`
		SiteLogo        *string `json:"site_logo"`
		SiteFavicon     *string `json:"site_favicon"`
		SiteDescription *string `json:"site_description"`
		SiteKeywords    *string `json:"site_keywords"`
		WelcomeText     *string `json:"welcome_text"`
		FooterText      *string `json:"footer_text"`
		DefaultAvatar   *string `json:"default_avatar"`
		MaxUploadSize   *int64  `json:"max_upload_size"`
		AllowRegister   *bool   `json:"allow_register"`
		AllowDanmaku    *bool   `json:"allow_danmaku"`
		VideoAutoPlay   *bool   `json:"video_autoplay"`
		Theme           *string `json:"theme"`
		ICP             *string `json:"icp"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请求参数错误"})
		return
	}

	updates := map[string]interface{}{}
	if req.SiteName != nil {
		updates["site_name"] = *req.SiteName
	}
	if req.SiteLogo != nil {
		updates["site_logo"] = *req.SiteLogo
	}
	if req.SiteFavicon != nil {
		updates["site_favicon"] = *req.SiteFavicon
	}
	if req.SiteDescription != nil {
		updates["site_description"] = *req.SiteDescription
	}
	if req.SiteKeywords != nil {
		updates["site_keywords"] = *req.SiteKeywords
	}
	if req.WelcomeText != nil {
		updates["welcome_text"] = *req.WelcomeText
	}
	if req.FooterText != nil {
		updates["footer_text"] = *req.FooterText
	}
	if req.DefaultAvatar != nil {
		updates["default_avatar"] = *req.DefaultAvatar
	}
	if req.MaxUploadSize != nil {
		updates["max_upload_size"] = *req.MaxUploadSize
	}
	if req.AllowRegister != nil {
		updates["allow_register"] = *req.AllowRegister
	}
	if req.AllowDanmaku != nil {
		updates["allow_danmaku"] = *req.AllowDanmaku
	}
	if req.VideoAutoPlay != nil {
		updates["video_autoplay"] = *req.VideoAutoPlay
	}
	if req.Theme != nil {
		updates["theme"] = *req.Theme
	}
	if req.ICP != nil {
		updates["icp"] = *req.ICP
	}

	if len(updates) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无有效更新字段"})
		return
	}

	if err := h.db.Model(&models.SiteConfig{}).Where("id = 1").Updates(updates).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "更新失败"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"code":    0,
		"message": "更新成功",
	})
}
