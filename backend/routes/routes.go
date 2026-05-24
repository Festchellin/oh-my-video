package routes

import (
	"oh-my-video/backend/config"
	"oh-my-video/backend/handlers"
	"oh-my-video/backend/middleware"
	"oh-my-video/backend/services"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

func Setup(db *gorm.DB, cfg *config.Config) *gin.Engine {
	r := gin.Default()

	// 禁用尾斜杠重定向和路径修正，防止代理场景下的301重定向循环
	r.RedirectTrailingSlash = false
	r.RedirectFixedPath = false
	r.HandleMethodNotAllowed = true

	// CORS
	r.Use(func(c *gin.Context) {
		c.Header("Access-Control-Allow-Origin", "*")
		c.Header("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
		c.Header("Access-Control-Allow-Headers", "Content-Type, Authorization")
		if c.Request.Method == "OPTIONS" {
			c.AbortWithStatus(204)
			return
		}
		c.Next()
	})

	// 初始化服务
	minioService, _ := services.NewMinIOService(cfg.MinIO)
	transcoderService := services.NewTranscoderService(cfg.FFmpeg)
	wsHub := services.NewHub()

	// 初始化处理器
	authHandler := handlers.NewAuthHandler(db, cfg)
	videoHandler := handlers.NewVideoHandler(db, minioService, transcoderService, cfg)
	configHandler := handlers.NewConfigHandler(db)
	fileHandler := handlers.NewFileHandler(minioService)
	danmakuHandler := handlers.NewDanmakuHandler(db)
	commentHandler := handlers.NewCommentHandler(db, wsHub)
	notificationHandler := handlers.NewNotificationHandler(db)
	playlistHandler := handlers.NewPlaylistHandler(db, minioService)
	wsHandler := handlers.NewWSHandler(wsHub, cfg.Auth.JWTSecret)

	// 管理员处理器
	adminDashboardHandler := handlers.NewAdminDashboardHandler(db)
	adminUserHandler := handlers.NewAdminUserHandler(db)
	adminVideoHandler := handlers.NewAdminVideoHandler(db)
	adminCommentHandler := handlers.NewAdminCommentHandler(db)
	adminCategoryHandler := handlers.NewAdminCategoryHandler(db)
	ae := func(perms ...string) gin.HandlerFunc {
		return middleware.AdminRequire(db, perms...)
	}

	// API路由组
	api := r.Group("/api")
	{
		// API根路径 - 返回状态（处理 /api 和 /api/）
		api.GET("/", func(c *gin.Context) {
			c.JSON(200, gin.H{"status": "ok"})
		})
		api.GET("", func(c *gin.Context) {
			c.JSON(200, gin.H{"status": "ok"})
		})

		// 公开路由
		auth := api.Group("/auth")
		{
			auth.POST("/login", authHandler.Login)
			auth.POST("/register", authHandler.Register)
		}

		api.GET("/videos", videoHandler.List)
		api.GET("/videos/:id", videoHandler.Get)
		api.GET("/videos/:id/danmaku", danmakuHandler.List)
		api.GET("/videos/:id/playlists", playlistHandler.VideoPlaylists)
		api.POST("/videos/:id/danmaku", danmakuHandler.Create)
		api.GET("/videos/:id/comments", commentHandler.List)
		api.POST("/videos/:id/view", videoHandler.IncrementView)
		api.GET("/config/site", configHandler.GetSiteConfig)
		api.GET("/files/*object", fileHandler.Serve)
		api.GET("/ws", wsHandler.HandleWS)

		// 合集路由
		api.GET("/playlists", playlistHandler.List)
		api.GET("/playlists/:id", playlistHandler.Get)
		api.GET("/users/:id/playlists", playlistHandler.UserPlaylists)

		// 需要认证的路由
		authorized := api.Group("")
		authorized.Use(middleware.JWTAuth(cfg.Auth.JWTSecret))
		{
			authorized.GET("/auth/me", authHandler.GetMe)
			authorized.PUT("/auth/me", authHandler.UpdateMe)
			authorized.POST("/videos", videoHandler.Create)
			authorized.PATCH("/videos/:id", videoHandler.Update)
			authorized.DELETE("/videos/:id", videoHandler.Delete)
			authorized.GET("/users/:id/videos", videoHandler.UserVideos)
			authorized.POST("/videos/:id/comments", commentHandler.Create)
			authorized.GET("/notifications", notificationHandler.List)
			authorized.POST("/notifications/read", notificationHandler.MarkRead)
			authorized.POST("/playlists", playlistHandler.Create)
			authorized.PATCH("/playlists/:id", playlistHandler.Update)
			authorized.DELETE("/playlists/:id", playlistHandler.Delete)
			authorized.POST("/playlists/:id/videos", playlistHandler.AddVideo)
			authorized.DELETE("/playlists/:id/videos", playlistHandler.RemoveVideo)
			authorized.PUT("/playlists/:id/videos/position", playlistHandler.UpdateVideoPosition)
		}

		// 管理路由
		admin := api.Group("/admin")
		admin.Use(middleware.JWTAuth(cfg.Auth.JWTSecret))
		{
			admin.GET("/stats", ae("system:config"), adminDashboardHandler.GetStats)

			admin.GET("/users", ae("user:manage"), adminUserHandler.ListUsers)
			admin.GET("/users/:id", ae("user:manage"), adminUserHandler.GetUser)
			admin.PATCH("/users/:id", ae("user:role"), adminUserHandler.UpdateUser)
			admin.DELETE("/users/:id", ae("user:manage"), adminUserHandler.DeleteUser)

			admin.GET("/videos", ae("video:review"), adminVideoHandler.ListVideos)
			admin.PATCH("/videos/:id/status", ae("video:review"), adminVideoHandler.UpdateStatus)
			admin.DELETE("/videos/:id", ae("video:delete"), adminVideoHandler.DeleteVideo)

			admin.GET("/comments", ae("comment:manage"), adminCommentHandler.ListComments)
			admin.DELETE("/comments/:id", ae("comment:manage"), adminCommentHandler.DeleteComment)

			admin.GET("/categories", ae("category:manage"), adminCategoryHandler.ListCategories)
			admin.POST("/categories", ae("category:manage"), adminCategoryHandler.CreateCategory)
			admin.PATCH("/categories/:id", ae("category:manage"), adminCategoryHandler.UpdateCategory)
			admin.DELETE("/categories/:id", ae("category:manage"), adminCategoryHandler.DeleteCategory)

			admin.PUT("/config/site", ae("system:config"), configHandler.UpdateSiteConfig)
		}
	}

	return r
}
