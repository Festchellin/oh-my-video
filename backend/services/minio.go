package services

import (
	"context"
	"fmt"
	"io"
	"path/filepath"

	"oh-my-video/backend/config"

	"github.com/google/uuid"
	"github.com/minio/minio-go/v7"
	"github.com/minio/minio-go/v7/pkg/credentials"
)

type MinIOService struct {
	client *minio.Client
	bucket string
}

func NewMinIOService(cfg config.MinIOConfig) (*MinIOService, error) {
	client, err := minio.New(cfg.Endpoint, &minio.Options{
		Creds:  credentials.NewStaticV4(cfg.AccessKey, cfg.SecretKey, ""),
		Secure: cfg.UseSSL,
	})
	if err != nil {
		return nil, fmt.Errorf("failed to create minio client: %w", err)
	}

	// 确保bucket存在
	ctx := context.Background()
	exists, err := client.BucketExists(ctx, cfg.Bucket)
	if err != nil {
		return nil, fmt.Errorf("failed to check bucket: %w", err)
	}

	if !exists {
		err = client.MakeBucket(ctx, cfg.Bucket, minio.MakeBucketOptions{})
		if err != nil {
			return nil, fmt.Errorf("failed to create bucket: %w", err)
		}
	}

	return &MinIOService{
		client: client,
		bucket: cfg.Bucket,
	}, nil
}

// UploadFile 上传文件到MinIO
func (s *MinIOService) UploadFile(ctx context.Context, objectName string, reader io.Reader, objectSize int64, contentType string) (string, error) {
	_, err := s.client.PutObject(ctx, s.bucket, objectName, reader, objectSize, minio.PutObjectOptions{
		ContentType: contentType,
	})
	if err != nil {
		return "", fmt.Errorf("failed to upload file: %w", err)
	}

	return objectName, nil
}

// GetFileURL 获取代理URL
func (s *MinIOService) GetFileURL(objectName string) string {
	return fmt.Sprintf("/api/files/%s", objectName)
}

// GetObject 获取MinIO对象
func (s *MinIOService) GetObject(ctx context.Context, objectName string) (io.ReadCloser, error) {
	obj, err := s.client.GetObject(ctx, s.bucket, objectName, minio.GetObjectOptions{})
	if err != nil {
		return nil, fmt.Errorf("failed to get object: %w", err)
	}
	return obj, nil
}

// DeleteFile 删除文件
func (s *MinIOService) DeleteFile(ctx context.Context, objectName string) error {
	return s.client.RemoveObject(ctx, s.bucket, objectName, minio.RemoveObjectOptions{})
}

// GenerateVideoPath 生成视频存储路径
func GenerateVideoPath(userID, fileName string) string {
	ext := filepath.Ext(fileName)
	return fmt.Sprintf("videos/%s/%s%s", userID, generateUUID(), ext)
}

// GenerateCoverPath 生成封面存储路径
func GenerateCoverPath(videoID string) string {
	return fmt.Sprintf("covers/%s.jpg", videoID)
}

// GenerateThumbnailPath 生成缩略图存储路径
func GenerateThumbnailPath(videoID string) string {
	return fmt.Sprintf("thumbnails/%s.jpg", videoID)
}

func generateUUID() string {
	return uuid.New().String()
}
