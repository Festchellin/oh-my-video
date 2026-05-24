package services

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"

	"oh-my-video/backend/config"
)

type TranscoderService struct {
	ffmpegPath string
	tempDir    string
}

func NewTranscoderService(cfg config.FFmpegConfig) *TranscoderService {
	return &TranscoderService{
		ffmpegPath: cfg.Path,
		tempDir:    cfg.TempDir,
	}
}

// TranscodeVideo 转码视频
func (s *TranscoderService) TranscodeVideo(ctx context.Context, inputPath string, outputPath string) error {
	cmd := exec.CommandContext(ctx, s.ffmpegPath,
		"-i", inputPath,
		"-c:v", "libx264",
		"-preset", "medium",
		"-crf", "23",
		"-c:a", "aac",
		"-b:a", "128k",
		"-movflags", "+faststart",
		"-y",
		outputPath,
	)

	output, err := cmd.CombinedOutput()
	if err != nil {
		return fmt.Errorf("transcode failed: %w, output: %s", err, string(output))
	}

	return nil
}

// GenerateCover 生成视频封面
func (s *TranscoderService) GenerateCover(ctx context.Context, videoPath string, coverPath string) error {
	cmd := exec.CommandContext(ctx, s.ffmpegPath,
		"-i", videoPath,
		"-ss", "00:00:01",
		"-vframes", "1",
		"-update", "1",
		"-vf", "scale=640:-1",
		"-y",
		coverPath,
	)

	output, err := cmd.CombinedOutput()
	if err != nil {
		return fmt.Errorf("generate cover failed: %w, output: %s", err, string(output))
	}

	return nil
}

type ffprobeOutput struct {
	Streams []struct {
		Width  int `json:"width"`
		Height int `json:"height"`
	} `json:"streams"`
	Format struct {
		Duration string `json:"duration"`
	} `json:"format"`
}

// GetVideoInfo 获取视频信息
func (s *TranscoderService) GetVideoInfo(ctx context.Context, videoPath string) (duration int, width int, height int, err error) {
	cmd := exec.CommandContext(ctx, s.ffprobePath(),
		"-v", "error",
		"-show_entries", "format=duration:stream=width,height",
		"-of", "json",
		videoPath,
	)

	output, err := cmd.Output()
	if err != nil {
		return 0, 0, 0, fmt.Errorf("get video info failed: %w", err)
	}

	var info ffprobeOutput
	if err := json.Unmarshal(output, &info); err != nil {
		return 0, 0, 0, fmt.Errorf("parse ffprobe output failed: %w", err)
	}

	durationSec, _ := strconv.ParseFloat(info.Format.Duration, 64)
	duration = int(durationSec)

	for _, stream := range info.Streams {
		if stream.Width > 0 && stream.Height > 0 {
			width = stream.Width
			height = stream.Height
			break
		}
	}

	return duration, width, height, nil
}

func (s *TranscoderService) ffprobePath() string {
	dir := filepath.Dir(s.ffmpegPath)
	return filepath.Join(dir, "ffprobe")
}

// CleanupTemp 清理临时文件
func (s *TranscoderService) CleanupTemp(paths ...string) {
	for _, p := range paths {
		os.Remove(p)
	}
}
