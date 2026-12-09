package media

import (
	"bmsolar-backend/internal/config"
	"bmsolar-backend/internal/database/models"
	"errors"
	"fmt"
	"gorm.io/gorm"
)

// ResolvePublicURL follows reversible replacements and resolves the real storage key.
func ResolvePublicURL(db *gorm.DB, cfg *config.Config, mediaID string) (string, error) {
	return ResolveVariantURL(db, cfg, mediaID, "")
}

// ResolvePublicAsset resolves both the public URL and natural dimensions (width, height) of a media asset.
func ResolvePublicAsset(db *gorm.DB, cfg *config.Config, mediaID string) (string, int, int, error) {
	visited := make(map[string]bool)
	for depth := 0; mediaID != ""; depth++ {
		if depth >= 8 || visited[mediaID] {
			return "", 0, 0, fmt.Errorf("invalid media replacement chain")
		}
		visited[mediaID] = true
		var asset models.MediaAsset
		err := db.Select("storage_key", "replacement_id", "width", "height").Where("id = ? AND status = ?", mediaID, "ready").First(&asset).Error
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return "", 0, 0, nil
		}
		if err != nil {
			return "", 0, 0, err
		}
		if asset.ReplacementID == nil || *asset.ReplacementID == "" {
			w, h := 0, 0
			if asset.Width != nil {
				w = *asset.Width
			}
			if asset.Height != nil {
				h = *asset.Height
			}
			return cfg.ResolveMediaURL(asset.StorageKey), w, h, nil
		}
		mediaID = *asset.ReplacementID
	}
	return "", 0, 0, nil
}

// ResolveVariantURL prefers an optimized rendition and falls back to the original.
func ResolveVariantURL(db *gorm.DB, cfg *config.Config, mediaID, variantKey string) (string, error) {
	visited := make(map[string]bool)
	for depth := 0; mediaID != ""; depth++ {
		if depth >= 8 || visited[mediaID] {
			return "", fmt.Errorf("invalid media replacement chain")
		}
		visited[mediaID] = true
		var asset models.MediaAsset
		err := db.Select("storage_key", "replacement_id").Where("id = ? AND status = ?", mediaID, "ready").First(&asset).Error
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return "", nil
		}
		if err != nil {
			return "", err
		}
		if asset.ReplacementID == nil || *asset.ReplacementID == "" {
			if variantKey != "" {
				var variant models.MediaVariant
				err := db.Select("storage_key").Where("asset_id = ? AND variant_key = ?", mediaID, variantKey).First(&variant).Error
				if err == nil {
					return cfg.ResolveMediaURL(variant.StorageKey), nil
				}
				if !errors.Is(err, gorm.ErrRecordNotFound) {
					return "", err
				}
			}
			return cfg.ResolveMediaURL(asset.StorageKey), nil
		}
		mediaID = *asset.ReplacementID
	}
	return "", nil
}
