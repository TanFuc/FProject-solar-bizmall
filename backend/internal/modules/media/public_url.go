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

// ResolvePublicURLsBatch resolves many media IDs in batched SQL queries (eliminating N+1 loops).
func ResolvePublicURLsBatch(db *gorm.DB, cfg *config.Config, mediaIDs []string) (map[string]string, error) {
	result := make(map[string]string, len(mediaIDs))
	if len(mediaIDs) == 0 {
		return result, nil
	}

	// Track which original IDs currently point to which target ID
	pending := make(map[string][]string, len(mediaIDs))
	seen := make(map[string]bool, len(mediaIDs))
	for _, id := range mediaIDs {
		if id == "" || seen[id] {
			continue
		}
		seen[id] = true
		pending[id] = append(pending[id], id)
	}

	for depth := 0; depth < 8 && len(pending) > 0; depth++ {
		batch := make([]string, 0, len(pending))
		for targetID := range pending {
			batch = append(batch, targetID)
		}
		var assets []models.MediaAsset
		if err := db.Select("id", "storage_key", "replacement_id").
			Where("id IN ? AND status = ?", batch, "ready").
			Find(&assets).Error; err != nil {
			return nil, err
		}
		nextPending := make(map[string][]string)
		for _, asset := range assets {
			origins := pending[asset.ID]
			if asset.ReplacementID == nil || *asset.ReplacementID == "" {
				resolvedURL := cfg.ResolveMediaURL(asset.StorageKey)
				for _, origID := range origins {
					result[origID] = resolvedURL
				}
			} else {
				nextID := *asset.ReplacementID
				if nextID != asset.ID {
					nextPending[nextID] = append(nextPending[nextID], origins...)
				}
			}
		}
		pending = nextPending
	}
	return result, nil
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
