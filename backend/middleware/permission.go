package middleware

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"gorm.io/gorm"
)

// RequirePermission 权限检查中间件
func RequirePermission(db *gorm.DB, permissions ...string) gin.HandlerFunc {
	return func(c *gin.Context) {
		userID, exists := c.Get("user_id")
		if !exists {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "未认证"})
			c.Abort()
			return
		}

		// 检查用户权限
		uid, _ := uuid.Parse(userID.(string))
		var count int64
		db.Table("permissions").
			Joins("JOIN role_permissions ON permissions.id = role_permissions.permission_id").
			Joins("JOIN user_roles ON role_permissions.role_id = user_roles.role_id").
			Where("user_roles.user_id = ? AND permissions.name IN ?", uid, permissions).
			Count(&count)

		if count == 0 {
			c.JSON(http.StatusForbidden, gin.H{"error": "权限不足"})
			c.Abort()
			return
		}

		c.Next()
	}
}

// AdminRequire 返回需要数据库实例的权限检查中间件
func AdminRequire(db *gorm.DB, permissions ...string) gin.HandlerFunc {
	return RequirePermission(db, permissions...)
}
