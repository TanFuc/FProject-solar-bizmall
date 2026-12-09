package media

import (
	"bmsolar-backend/internal/common/richcontent"
	"bmsolar-backend/internal/config"

	"gorm.io/gorm"
)

func ResolveRichContent(db *gorm.DB, cfg *config.Config, stored string) (string, error) {
	resolved := make(map[string]richcontent.ResolvedMedia)
	return richcontent.ProcessWithMedia(stored, func(id string) (richcontent.ResolvedMedia, error) {
		if item, ok := resolved[id]; ok {
			return item, nil
		}
		url, width, height, err := ResolvePublicAsset(db, cfg, id)
		if err != nil {
			return richcontent.ResolvedMedia{}, err
		}
		item := richcontent.ResolvedMedia{URL: url, Width: width, Height: height}
		resolved[id] = item
		return item, nil
	})
}
