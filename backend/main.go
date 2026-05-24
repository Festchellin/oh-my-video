package main

import (
	"embed"
	"io/fs"
	"log"
	"net/http"

	"oh-my-video/backend/config"
	"oh-my-video/backend/database"
	"oh-my-video/backend/routes"

	"github.com/gin-gonic/gin"
)

//go:embed all:embed/dist
var staticFiles embed.FS

func main() {
	// 加载配置
	cfg, err := config.Load()
	if err != nil {
		log.Fatalf("Failed to load config: %v", err)
	}

	// 初始化数据库
	db, err := database.Init(cfg.Database)
	if err != nil {
		log.Fatalf("Failed to init database: %v", err)
	}

	// 设置Gin模式
	gin.SetMode(cfg.Server.Mode)

	// 初始化路由
	r := routes.Setup(db, cfg)

	// 静态文件服务 (前端构建产物)
	staticFS, _ := fs.Sub(staticFiles, "embed/dist")
	r.GET("/", func(c *gin.Context) {
		http.FileServer(http.FS(staticFS)).ServeHTTP(c.Writer, c.Request)
	})
	r.NoRoute(func(c *gin.Context) {
		// API路径未匹配到路由时返回404，不要返回HTML或重定向
		if len(c.Request.URL.Path) >= 5 && c.Request.URL.Path[:5] == "/api/" {
			c.JSON(404, gin.H{"error": "接口不存在"})
			return
		}
		c.Request.URL.Path = "/index.html"
		http.FileServer(http.FS(staticFS)).ServeHTTP(c.Writer, c.Request)
	})

	// 启动服务
	addr := ":" + cfg.Server.Port
	log.Printf("Starting server on %s", addr)
	if err := r.Run(addr); err != nil {
		log.Fatalf("Failed to start server: %v", err)
	}
}
