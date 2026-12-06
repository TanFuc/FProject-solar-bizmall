package seoauto

import (
	"strings"
	"testing"

	"bmsolar-backend/internal/common/keywords"
	"bmsolar-backend/internal/config"
	"bmsolar-backend/internal/database/models"

	"github.com/glebarez/sqlite"
	"gorm.io/gorm"
)

func openTestDB(t *testing.T) *gorm.DB {
	t.Helper()
	db, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{})
	if err != nil {
		t.Fatalf("failed to open sqlite: %v", err)
	}
	if err := db.AutoMigrate(&models.SeoMetadata{}, &models.KeywordSuggestion{}); err != nil {
		t.Fatalf("failed to migrate: %v", err)
	}
	return db
}

func TestOptimizeTitleAndDescription(t *testing.T) {
	got := OptimizeTitle("  Inverter Hybrid Deye 5kW | BM SOLAR Việt Nam  ", 65)
	if got != "Inverter Hybrid Deye 5kW" {
		t.Fatalf("expected stripped title, got %q", got)
	}

	desc := OptimizeDescription("<p>Biến tần <strong>Hybrid</strong> hiệu suất 97.6% bảo hành 5 năm.</p>", "", "Fallback")
	if strings.Contains(desc, "<") || !strings.Contains(desc, "Biến tần Hybrid") {
		t.Fatalf("expected clean description, got %q", desc)
	}
}

func TestSyncMetadataAutoCreatesAndPreservesManualEdits(t *testing.T) {
	db := openTestDB(t)
	cfg := &config.Config{WebPublicURL: "https://bmsolar.vn"}

	if err := keywords.Save(db, "product", "prod-1", "Biến tần Huawei 5kW", "Biến tần hòa lưới 1 pha"); err != nil {
		t.Fatalf("keywords.Save failed: %v", err)
	}

	// Initial auto-sync as draft
	if err := SyncMetadata(db, cfg, SyncInput{
		EntityKind:    "product",
		EntityID:      "prod-1",
		Title:         "Biến tần Huawei 5kW | BM SOLAR",
		Description:   "Biến tần hòa lưới 1 pha chính hãng.",
		CanonicalPath: "/san-pham/bien-tan-huawei-5kw",
		Published:     false,
	}); err != nil {
		t.Fatalf("SyncMetadata create failed: %v", err)
	}

	var meta models.SeoMetadata
	if err := db.First(&meta, "entity_kind = ? AND entity_id = ?", "product", "prod-1").Error; err != nil {
		t.Fatalf("expected SeoMetadata row: %v", err)
	}
	if meta.Title != "Biến tần Huawei 5kW" {
		t.Fatalf("unexpected title: %q", meta.Title)
	}
	if meta.Robots != "noindex,nofollow" {
		t.Fatalf("expected noindex for draft, got %q", meta.Robots)
	}
	if meta.CanonicalURL == nil || *meta.CanonicalURL != "https://bmsolar.vn/san-pham/bien-tan-huawei-5kw" {
		t.Fatalf("unexpected canonical: %v", meta.CanonicalURL)
	}
	if meta.KeywordsJSON == nil || !strings.Contains(*meta.KeywordsJSON, "Huawei") {
		t.Fatalf("expected auto keywords JSON, got %v", meta.KeywordsJSON)
	}

	// Simulate manual SEO customization by editor
	meta.Title = "Custom Editor SEO Title"
	db.Save(&meta)

	// Re-sync on publish: must preserve custom title while flipping robots to index,follow
	if err := SyncMetadata(db, cfg, SyncInput{
		EntityKind:    "product",
		EntityID:      "prod-1",
		Title:         "Biến tần Huawei 5kW (Updated)",
		Description:   "Mô tả mới",
		CanonicalPath: "/san-pham/bien-tan-huawei-5kw",
		Published:     true,
	}); err != nil {
		t.Fatalf("SyncMetadata publish failed: %v", err)
	}

	var updated models.SeoMetadata
	_ = db.First(&updated, "entity_kind = ? AND entity_id = ?", "product", "prod-1")
	if updated.Title != "Custom Editor SEO Title" {
		t.Fatalf("expected manual title preserved, got %q", updated.Title)
	}
	if updated.Robots != "index,follow" {
		t.Fatalf("expected index,follow after publish, got %q", updated.Robots)
	}
}

func TestSignPayloadDeterministic(t *testing.T) {
	sig1 := SignPayload([]byte(`{"eventType":"ContentPublished"}`), "secret123")
	sig2 := SignPayload([]byte(`{"eventType":"ContentPublished"}`), "secret123")
	if sig1 == "" || sig1 != sig2 || len(sig1) != 64 {
		t.Fatalf("expected deterministic 64-char hex HMAC, got %q", sig1)
	}
}

func TestSanitizePublicBaseURLBlocksTunnelHosts(t *testing.T) {
	if got := SanitizePublicBaseURL("https://cinnamoyl-propagational-cristobal.ngrok-free.dev/"); got != "https://solar.bizmallgroup.com" {
		t.Fatalf("expected ngrok host to fallback to production domain, got %q", got)
	}
	if got := SanitizePublicBaseURL("https://solar.bizmallgroup.com/"); got != "https://solar.bizmallgroup.com" {
		t.Fatalf("expected production domain preserved, got %q", got)
	}
}
