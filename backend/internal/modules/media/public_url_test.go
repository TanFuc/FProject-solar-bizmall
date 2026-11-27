package media

import (
	"testing"

	"bmsolar-backend/internal/config"
	"bmsolar-backend/internal/database/models"
	"github.com/glebarez/sqlite"
	"gorm.io/gorm"
)

func TestResolveVariantURL(t *testing.T) {
	db, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{})
	if err != nil {
		t.Fatal(err)
	}
	if err := db.AutoMigrate(&models.MediaAsset{}, &models.MediaVariant{}); err != nil {
		t.Fatal(err)
	}
	replacement := "new"
	assets := []models.MediaAsset{
		{ID: "old", StorageKey: "old.jpg", Status: "ready", ReplacementID: &replacement},
		{ID: replacement, StorageKey: "new.jpg", Status: "ready"},
	}
	if err := db.Create(&assets).Error; err != nil {
		t.Fatal(err)
	}
	variant := models.MediaVariant{ID: "medium", AssetID: replacement, VariantKey: "medium", StorageKey: "new-medium.jpg"}
	if err := db.Create(&variant).Error; err != nil {
		t.Fatal(err)
	}
	cfg := &config.Config{ImageBaseURL: "https://images.example.test"}
	for key, file := range map[string]string{"medium": "new-medium.jpg", "large": "new.jpg"} {
		got, err := ResolveVariantURL(db, cfg, "old", key)
		if err != nil || got != cfg.ImageBaseURL+"/"+file {
			t.Fatalf("variant %s: got %q, error %v", key, got, err)
		}
	}
}
