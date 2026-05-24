package database

import (
	"math/rand"
	"oh-my-video/backend/models"

	"github.com/google/uuid"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

func autoMigrate(db *gorm.DB) error {
	if err := db.AutoMigrate(
		&models.User{},
		&models.Role{},
		&models.Permission{},
		&models.RolePermission{},
		&models.UserRole{},
		&models.Category{},
		&models.Video{},
		&models.Danmaku{},
		&models.Comment{},
		&models.Favorite{},
		&models.WatchHistory{},
		&models.VideoGrant{},
		&models.SiteConfig{},
		&models.Playlist{},
		&models.PlaylistVideo{},
		&models.CommentNotification{},
	); err != nil {
		return err
	}

	// 初始化默认角色
	if err := seedRoles(db); err != nil {
		return err
	}
	// 初始化权限和角色权限映射
	if err := seedPermissions(db); err != nil {
		return err
	}
	// 初始化默认管理员
	return seedAdmin(db)
}

func seedRoles(db *gorm.DB) error {
	roles := []struct {
		Name        string
		DisplayName string
		Description string
	}{
		{"super_admin", "超级管理员", "系统最高权限"},
		{"admin", "管理员", "管理视频和用户"},
		{"user", "普通用户", "上传和管理自己的视频"},
		{"guest", "访客", "浏览公开内容"},
	}

	for _, r := range roles {
		var count int64
		db.Model(&models.Role{}).Where("name = ?", r.Name).Count(&count)
		if count == 0 {
			role := models.Role{
				ID:          uuid.New(),
				Name:        r.Name,
				DisplayName: r.DisplayName,
				Description: r.Description,
				IsSystem:    true,
			}
			if err := db.Create(&role).Error; err != nil {
				return err
			}
		}
	}

	return nil
}

func seedPermissions(db *gorm.DB) error {
	perms := []struct {
		Name        string
		DisplayName string
		Module      string
	}{
		{"user:manage", "管理用户", "user"},
		{"user:view", "查看用户", "user"},
		{"user:role", "分配角色", "user"},
		{"video:manage", "管理视频", "video"},
		{"video:review", "审核视频", "video"},
		{"video:delete", "删除视频", "video"},
		{"comment:manage", "管理评论", "comment"},
		{"category:manage", "管理分类", "category"},
		{"system:config", "系统配置", "system"},
	}

	for _, p := range perms {
		var count int64
		db.Model(&models.Permission{}).Where("name = ?", p.Name).Count(&count)
		if count == 0 {
			perm := models.Permission{
				ID:          uuid.New(),
				Name:        p.Name,
				DisplayName: p.DisplayName,
				Module:      p.Module,
			}
			if err := db.Create(&perm).Error; err != nil {
				return err
			}
		}
	}

	return seedRolePermissions(db)
}

func seedRolePermissions(db *gorm.DB) error {
	rolePerms := map[string][]string{
		"super_admin": {
			"user:manage", "user:view", "user:role",
			"video:manage", "video:review", "video:delete",
			"comment:manage", "category:manage", "system:config",
		},
		"admin": {
			"user:view", "user:role",
			"video:manage", "video:review",
			"comment:manage", "category:manage",
		},
	}

	for roleName, permNames := range rolePerms {
		var role models.Role
		if err := db.Where("name = ?", roleName).First(&role).Error; err != nil {
			continue
		}

		var perms []models.Permission
		db.Where("name IN ?", permNames).Find(&perms)

		for _, p := range perms {
			var count int64
			db.Model(&models.RolePermission{}).
				Where("role_id = ? AND permission_id = ?", role.ID, p.ID).Count(&count)
			if count == 0 {
				rp := models.RolePermission{
					ID:           uuid.New(),
					RoleID:       role.ID,
					PermissionID: p.ID,
				}
				if err := db.Create(&rp).Error; err != nil {
					return err
				}
			}
		}
	}

	return nil
}

func seedAdmin(db *gorm.DB) error {
	var count int64
	db.Model(&models.User{}).Where("username = ?", "admin").Count(&count)
	if count > 0 {
		return nil
	}

	hashed, err := bcrypt.GenerateFromPassword([]byte("admin123"), bcrypt.DefaultCost)
	if err != nil {
		return err
	}

	_ = rand.Int() // ensure math/rand is used

	admin := models.User{
		ID:       uuid.New(),
		Username: "admin",
		Password: string(hashed),
		Email:    "admin@localhost",
	}
	if err := db.Create(&admin).Error; err != nil {
		return err
	}

	var role models.Role
	if err := db.Where("name = ?", "super_admin").First(&role).Error; err != nil {
		return err
	}

	ur := models.UserRole{
		ID:     uuid.New(),
		UserID: admin.ID,
		RoleID: role.ID,
	}
	return db.Create(&ur).Error
}
