package config

import (
	"fmt"
	"os"
	"path/filepath"
	"runtime"

	"github.com/spf13/viper"
)

type Config struct {
	Server   ServerConfig   `mapstructure:"server"`
	Database DatabaseConfig `mapstructure:"database"`
	MinIO    MinIOConfig    `mapstructure:"minio"`
	FFmpeg   FFmpegConfig   `mapstructure:"ffmpeg"`
	Auth     AuthConfig     `mapstructure:"auth"`
	Upload   UploadConfig   `mapstructure:"upload"`
}

type ServerConfig struct {
	Port string `mapstructure:"port"`
	Mode string `mapstructure:"mode"` // debug, release, test
}

type DatabaseConfig struct {
	Driver   string `mapstructure:"driver"` // mysql, postgres, sqlite
	Host     string `mapstructure:"host"`
	Port     int    `mapstructure:"port"`
	Username string `mapstructure:"username"`
	Password string `mapstructure:"password"`
	DBName   string `mapstructure:"dbname"`
	SSLMode  string `mapstructure:"sslmode"`
	// SQLite专用
	SQLitePath string `mapstructure:"sqlite_path"`
}

type MinIOConfig struct {
	Endpoint  string `mapstructure:"endpoint"`
	AccessKey string `mapstructure:"access_key"`
	SecretKey string `mapstructure:"secret_key"`
	Bucket    string `mapstructure:"bucket"`
	UseSSL    bool   `mapstructure:"use_ssl"`
}

type FFmpegConfig struct {
	Path    string `mapstructure:"path"`
	TempDir string `mapstructure:"temp_dir"`
}

type AuthConfig struct {
	JWTSecret string `mapstructure:"jwt_secret"`
	JWTExpire int    `mapstructure:"jwt_expire"` // hours
}

type UploadConfig struct {
	MaxSize      int64    `mapstructure:"max_size"`
	AllowedTypes []string `mapstructure:"allowed_types"`
}

func Load() (*Config, error) {
	v := viper.New()

	// 配置文件路径 - 当前目录优先
	v.SetConfigName("config")
	v.SetConfigType("yaml")
	v.AddConfigPath(".")
	v.AddConfigPath("./config")
	
	// 如果配置文件不存在，使用默认值
	if err := v.ReadInConfig(); err != nil {
		// 配置文件不存在也没关系，使用默认值
	}

	// 设置默认值
	setDefaults(v)

	// 环境变量覆盖
	v.AutomaticEnv()

	var cfg Config
	if err := v.Unmarshal(&cfg); err != nil {
		return nil, fmt.Errorf("failed to unmarshal config: %w", err)
	}

	// 确保临时目录存在
	if cfg.FFmpeg.TempDir != "" {
		os.MkdirAll(cfg.FFmpeg.TempDir, 0755)
	}

	return &cfg, nil
}

func getConfigPaths() []string {
	// 优先级: 命令行 > 环境变量 > 当前目录 > 用户目录 > 系统目录
	paths := []string{}

	// 当前目录
	if exe, err := os.Executable(); err == nil {
		paths = append(paths, filepath.Join(filepath.Dir(exe), "config.yaml"))
	}

	// 当前工作目录
	paths = append(paths, "./config.yaml")

	// 用户目录
	if home, err := os.UserHomeDir(); err == nil {
		paths = append(paths, filepath.Join(home, ".oh-my-video", "config.yaml"))
	}

	// Windows特殊路径
	if runtime.GOOS == "windows" {
		if appdata := os.Getenv("APPDATA"); appdata != "" {
			paths = append(paths, filepath.Join(appdata, "oh-my-video", "config.yaml"))
		}
	}

	// Linux系统路径
	if runtime.GOOS == "linux" {
		paths = append(paths, "/etc/oh-my-video/config.yaml")
	}

	return paths
}

func setDefaults(v *viper.Viper) {
	v.SetDefault("server.port", "8080")
	v.SetDefault("server.mode", "release")

	v.SetDefault("database.driver", "sqlite")
	v.SetDefault("database.host", "localhost")
	v.SetDefault("database.port", 3306)
	v.SetDefault("database.dbname", "oh_my_video")
	v.SetDefault("database.sslmode", "disable")
	v.SetDefault("database.sqlite_path", "./data/oh-my-video.db")

	v.SetDefault("minio.endpoint", "localhost:9000")
	v.SetDefault("minio.access_key", "minioadmin")
	v.SetDefault("minio.secret_key", "minioadmin")
	v.SetDefault("minio.bucket", "oh-my-video")
	v.SetDefault("minio.use_ssl", false)

	v.SetDefault("ffmpeg.path", "ffmpeg")
	v.SetDefault("ffmpeg.temp_dir", "./temp")

	v.SetDefault("auth.jwt_secret", "change-me-in-production")
	v.SetDefault("auth.jwt_expire", 24)

	v.SetDefault("upload.max_size", 5*1024*1024*1024) // 5GB
	v.SetDefault("upload.allowed_types", []string{
		"video/mp4", "video/avi", "video/mkv", "video/webm",
		"video/quicktime", "video/x-msvideo",
	})
}
