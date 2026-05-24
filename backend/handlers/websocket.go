package handlers

import (
	"net/http"

	"oh-my-video/backend/middleware"
	"oh-my-video/backend/services"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
)

type WSHandler struct {
	hub    *services.Hub
	secret string
}

func NewWSHandler(hub *services.Hub, jwtSecret string) *WSHandler {
	return &WSHandler{hub: hub, secret: jwtSecret}
}

// HandleWS WebSocket 连接升级
func (h *WSHandler) HandleWS(c *gin.Context) {
	// 从 URL 查询参数获取 token（WebSocket 无法在升级时设置 Authorization header）
	tokenStr := c.Query("token")
	if tokenStr == "" {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "未提供认证信息"})
		return
	}

	claims := &middleware.Claims{}
	token, err := jwt.ParseWithClaims(tokenStr, claims, func(token *jwt.Token) (interface{}, error) {
		return []byte(h.secret), nil
	})
	if err != nil || !token.Valid {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "认证无效"})
		return
	}

	h.hub.HandleConnection(c.Writer, c.Request, claims.UserID)
}
