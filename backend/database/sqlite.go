package database

import (
	"os"
	"path/filepath"

	"oh-my-video/backend/config"

	"gorm.io/driver/sqlite"
	"gorm.io/gorm"
)

func initSQLite(cfg config.DatabaseConfig) (*gorm.DB, error) {
	// 确保数据库目录存在
	dbPath := cfg.SQLitePath
	if dbPath == "" {
		dbPath = "./data/oh-my-video.db"
	}

	dir := filepath.Dir(dbPath)
	if err := os.MkdirAll(dir, 0755); err != nil {
		return nil, err
	}

	db, err := gorm.Open(sqlite.Open(dbPath), &gorm.Config{})
	if err != nil {
		return nil, err
	}

	return db, nil
}
