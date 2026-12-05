package seoauto

import (
	"bytes"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"log/slog"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"time"

	"bmsolar-backend/internal/common/id"
	"bmsolar-backend/internal/common/keywords"
	"bmsolar-backend/internal/config"
	"bmsolar-backend/internal/database/models"

	"gorm.io/gorm"
)

var (
	htmlTagsRegex   = regexp.MustCompile(`<[^>]+>`)
	brandTailRegex  = regexp.MustCompile(`(?i)\s*\|\s*BM\s+SOLAR(?:\s+Việt\s+Nam)?\s*$`)
	httpClient      = &http.Client{Timeout: 4 * time.Second}
)

// SyncInput holds canonical fields of any Admin-authored entity to synthesize SEO metadata silently.
type SyncInput struct {
	EntityKind    string // product, article, project, page, solution, category, brand
	EntityID      string
	Title         string
	Description   string
	BodyText      string
	CanonicalPath string // e.g. /san-pham/my-slug
	Published     bool
	OgMediaID     *string
}

// OutboxEvent matches frontend/src/lib/seo/indexingEvents.ts ContentOutboxEvent.
type OutboxEvent struct {
	EventID          string `json:"eventId"`
	EventType        string `json:"eventType"` // ContentPublished, ContentUpdated, ContentUnpublished, ContentMoved
	ResourceType     string `json:"resourceType"` // product, post, page, project, solution
	ResourceID       string `json:"resourceId"`
	CanonicalPath    string `json:"canonicalPath"`
	PreviousPath     string `json:"previousPath,omitempty"`
	Revision         int    `json:"revision"`
	Timestamp        string `json:"timestamp"`
	PublicationState string `json:"publicationState"` // published, draft, unpublished
}

// CleanText strips HTML tags and collapses repeated whitespace.
func CleanText(raw string) string {
	stripped := htmlTagsRegex.ReplaceAllString(raw, " ")
	return strings.Join(strings.Fields(stripped), " ")
}

// OptimizeTitle strips duplicate BM SOLAR suffix and clamps cleanly to maxRunes.
func OptimizeTitle(raw string, maxRunes int) string {
	t := strings.TrimSpace(brandTailRegex.ReplaceAllString(CleanText(raw), ""))
	if maxRunes <= 0 {
		maxRunes = 65
	}
	return clampRunes(t, maxRunes)
}

// OptimizeDescription synthesizes a crisp meta description <= 158 runes.
func OptimizeDescription(primary, fallbackBody, fallbackTitle string) string {
	text := CleanText(primary)
	if text == "" {
		text = CleanText(keywords.Document(fallbackBody))
	}
	if text == "" {
		text = CleanText(fallbackTitle)
	}
	return clampRunes(text, 158)
}

func clampRunes(s string, max int) string {
	runes := []rune(strings.TrimSpace(s))
	if len(runes) <= max {
		return string(runes)
	}
	cut := string(runes[:max-1])
	if idx := strings.LastIndex(cut, " "); idx > max/2 {
		cut = cut[:idx]
	}
	return strings.TrimSpace(cut) + "…"
}

// NormalizeCanonicalPath guarantees a leading slash and no trailing slash (except "/").
func NormalizeCanonicalPath(p string) string {
	p = strings.TrimSpace(p)
	if p == "" || p == "/" {
		return "/"
	}
	if !strings.HasPrefix(p, "/") {
		p = "/" + p
	}
	return strings.TrimRight(p, "/")
}

// SyncMetadata silently creates or updates SeoMetadata for an entity inside the active DB transaction.
// Editor-customized titles/descriptions are preserved; blank fields, canonical URL, robots, keywords and hashtags are auto-populated.
func SyncMetadata(tx *gorm.DB, cfg *config.Config, in SyncInput) error {
	if tx == nil || in.EntityKind == "" || in.EntityID == "" {
		return nil
	}

	autoTitle := OptimizeTitle(in.Title, 65)
	autoDesc := OptimizeDescription(in.Description, in.BodyText, in.Title)

	var canonicalPtr *string
	if in.CanonicalPath != "" {
		base := "https://bmsolar.vn"
		if cfg != nil && strings.TrimSpace(cfg.WebPublicURL) != "" {
			base = strings.TrimRight(cfg.WebPublicURL, "/")
		}
		path := NormalizeCanonicalPath(in.CanonicalPath)
		full := base
		if path != "/" {
			full += path
		}
		canonicalPtr = &full
	}

	robots := "noindex,nofollow"
	if in.Published {
		robots = "index,follow"
	}

	// Pull freshly extracted keywords/hashtags from KeywordSuggestion if available
	var keywordsJSONPtr, hashtagsJSONPtr *string
	var ks models.KeywordSuggestion
	if err := tx.Where("entity_kind = ? AND entity_id = ?", in.EntityKind, in.EntityID).First(&ks).Error; err == nil {
		if len(ks.Keywords) > 0 {
			if b, err := json.Marshal(ks.Keywords); err == nil {
				s := string(b)
				keywordsJSONPtr = &s
			}
		}
		if len(ks.Hashtags) > 0 {
			if b, err := json.Marshal(ks.Hashtags); err == nil {
				s := string(b)
				hashtagsJSONPtr = &s
			}
		}
	}

	var existing models.SeoMetadata
	err := tx.Where("entity_kind = ? AND entity_id = ?", in.EntityKind, in.EntityID).First(&existing).Error
	if err != nil {
		meta := models.SeoMetadata{
			ID:           id.New(),
			EntityKind:   in.EntityKind,
			EntityID:     in.EntityID,
			Title:        autoTitle,
			Description:  autoDesc,
			CanonicalURL: canonicalPtr,
			Robots:       robots,
			OgMediaID:    in.OgMediaID,
			KeywordsJSON: keywordsJSONPtr,
			HashtagsJSON: hashtagsJSONPtr,
			Status:       "active",
		}
		return tx.Create(&meta).Error
	}

	// Preserve manually customized Title / Description while keeping technical SEO fields fresh
	if strings.TrimSpace(existing.Title) == "" && autoTitle != "" {
		existing.Title = autoTitle
	}
	if strings.TrimSpace(existing.Description) == "" && autoDesc != "" {
		existing.Description = autoDesc
	}
	if canonicalPtr != nil {
		existing.CanonicalURL = canonicalPtr
	}
	existing.Robots = robots
	if existing.OgMediaID == nil && in.OgMediaID != nil {
		existing.OgMediaID = in.OgMediaID
	}
	if keywordsJSONPtr != nil && (existing.KeywordsJSON == nil || strings.TrimSpace(*existing.KeywordsJSON) == "" || *existing.KeywordsJSON == "[]") {
		existing.KeywordsJSON = keywordsJSONPtr
	}
	if hashtagsJSONPtr != nil && (existing.HashtagsJSON == nil || strings.TrimSpace(*existing.HashtagsJSON) == "" || *existing.HashtagsJSON == "[]") {
		existing.HashtagsJSON = hashtagsJSONPtr
	}
	existing.Status = "active"
	return tx.Save(&existing).Error
}

// SignPayload returns the hex HMAC-SHA256 signature matching verifyWebhookSignature on Next.js.
func SignPayload(body []byte, secret string) string {
	mac := hmac.New(sha256.New, []byte(secret))
	_, _ = mac.Write(body)
	return hex.EncodeToString(mac.Sum(nil))
}

func dispatchRevalidate(cfg *config.Config, ev OutboxEvent) IndexingLogEntry {
	baseURL := strings.TrimRight(cfg.WebPublicURL, "/")
	revalidateBase := baseURL
	if strings.TrimSpace(cfg.WebInternalURL) != "" {
		revalidateBase = strings.TrimRight(cfg.WebInternalURL, "/")
	}
	secret := strings.TrimSpace(cfg.CMSRevalidateSecret)
	targetURL := baseURL
	if ev.CanonicalPath != "/" {
		targetURL += ev.CanonicalPath
	}
	if secret == "" {
		return IndexingLogEntry{
			Channel:   "revalidate",
			EventType: ev.EventType,
			URL:       targetURL,
			Success:   false,
			Message:   "Chưa cấu hình CMS_REVALIDATE_SECRET",
		}
	}

	payload, err := json.Marshal(ev)
	if err != nil {
		return IndexingLogEntry{
			Channel:   "revalidate",
			EventType: ev.EventType,
			URL:       targetURL,
			Success:   false,
			Message:   err.Error(),
		}
	}
	endpoint := revalidateBase + "/api/cms/revalidate"
	req, err := http.NewRequest(http.MethodPost, endpoint, bytes.NewReader(payload))
	if err != nil {
		return IndexingLogEntry{
			Channel:   "revalidate",
			EventType: ev.EventType,
			URL:       targetURL,
			Success:   false,
			Message:   err.Error(),
		}
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-BMSolar-Signature", SignPayload(payload, secret))
	resp, err := httpClient.Do(req)
	if err != nil {
		slog.Debug("seo_revalidate_skipped", "path", ev.CanonicalPath, "error", err.Error())
		entry := IndexingLogEntry{
			Channel:   "revalidate",
			EventType: ev.EventType,
			URL:       targetURL,
			Success:   false,
			Message:   err.Error(),
		}
		recordIndexingLog(entry)
		return entry
	}
	_ = resp.Body.Close()
	ok := resp.StatusCode >= 200 && resp.StatusCode < 300
	msg := "Đã làm mới cache & sitemap.xml trên Next.js"
	if !ok {
		msg = fmt.Sprintf("Next.js revalidate HTTP %d", resp.StatusCode)
	}
	entry := IndexingLogEntry{
		Channel:    "revalidate",
		EventType:  ev.EventType,
		URL:        targetURL,
		Success:    ok,
		HTTPStatus: resp.StatusCode,
		Message:    msg,
	}
	recordIndexingLog(entry)
	slog.Info("seo_revalidate_dispatched", "event", ev.EventType, "path", ev.CanonicalPath, "status", resp.StatusCode)
	return entry
}

// NotifyRevalidateAsync silently dispatches an HMAC-signed revalidation event to the Next.js frontend
// and automatically submits newly published/updated URLs to Google Search Console Sitemaps API,
// Google Indexing API (if explicitly enabled), and IndexNow (Bing/Yandex/Naver/Seznam).
// It runs in a background goroutine and never blocks or fails the admin API request.
func NotifyRevalidateAsync(cfg *config.Config, ev OutboxEvent) {
	if cfg == nil || strings.TrimSpace(cfg.WebPublicURL) == "" {
		return
	}
	if ev.EventID == "" {
		ev.EventID = id.New()
	}
	if ev.Timestamp == "" {
		ev.Timestamp = time.Now().UTC().Format(time.RFC3339)
	}
	if ev.Revision <= 0 {
		ev.Revision = 1
	}
	ev.CanonicalPath = NormalizeCanonicalPath(ev.CanonicalPath)

	baseURL := strings.TrimRight(cfg.WebPublicURL, "/")
	fullURL := baseURL
	if ev.CanonicalPath != "/" {
		fullURL += ev.CanonicalPath
	}
	indexNowKey := strings.TrimSpace(cfg.IndexNowKey)

	go func() {
		// 1. Trigger Next.js on-demand ISR + Sitemap cache revalidation if secret is configured
		if strings.TrimSpace(cfg.CMSRevalidateSecret) != "" {
			_ = dispatchRevalidate(cfg, ev)
		}

		if isLocalURL(baseURL) {
			return
		}

		isIndexableEvent := ev.PublicationState == "published" || ev.EventType == "ContentUnpublished"
		if !isIndexableEvent {
			return
		}

		// 2. Automatically resubmit sitemap.xml to Google Search Console Webmasters API (debounced 30s)
		if sa, _ := loadGoogleServiceAccount(cfg); sa != nil {
			_ = SubmitGoogleSearchConsoleSitemap(cfg, baseURL, ev.EventType, false)
			// 3. Optional Google Indexing API notification when explicitly enabled via env
			if cfg.GoogleIndexingAPIEnabled {
				_ = SubmitGoogleIndexingAPI(cfg, fullURL, ev.EventType)
			}
		}

		// 4. Submit published public URLs to IndexNow (Bing/Yandex/DuckDuckGo/Naver/Seznam)
		if indexNowKey != "" && ev.PublicationState == "published" {
			_ = submitIndexNow(baseURL, ev.CanonicalPath, indexNowKey)
		}
	}()
}

func isLocalURL(raw string) bool {
	parsed, err := url.Parse(raw)
	if err != nil {
		return true
	}
	host := strings.ToLower(parsed.Hostname())
	return host == "" || host == "localhost" || host == "127.0.0.1" || strings.HasSuffix(host, ".local")
}

func submitIndexNow(baseURL, canonicalPath, key string) IndexingLogEntry {
	parsed, err := url.Parse(baseURL)
	if err != nil {
		return IndexingLogEntry{Channel: "indexnow", URL: baseURL, Success: false, Message: err.Error()}
	}
	fullURL := baseURL
	if canonicalPath != "/" {
		fullURL += canonicalPath
	}
	body, err := json.Marshal(map[string]any{
		"host":        parsed.Host,
		"key":         key,
		"keyLocation": fmt.Sprintf("%s/%s.txt", baseURL, key),
		"urlList":     []string{fullURL, baseURL + "/sitemap.xml"},
	})
	if err != nil {
		return IndexingLogEntry{Channel: "indexnow", URL: fullURL, Success: false, Message: err.Error()}
	}
	req, err := http.NewRequest(http.MethodPost, "https://api.indexnow.org/indexnow", bytes.NewReader(body))
	if err != nil {
		return IndexingLogEntry{Channel: "indexnow", URL: fullURL, Success: false, Message: err.Error()}
	}
	req.Header.Set("Content-Type", "application/json; charset=utf-8")
	resp, err := httpClient.Do(req)
	if err != nil {
		slog.Debug("seo_indexnow_skipped", "url", fullURL, "error", err.Error())
		entry := IndexingLogEntry{Channel: "indexnow", EventType: "IndexNow", URL: fullURL, Success: false, Message: err.Error()}
		recordIndexingLog(entry)
		return entry
	}
	_ = resp.Body.Close()
	ok := resp.StatusCode >= 200 && resp.StatusCode < 300
	msg := "Đã gửi URL & sitemap lên IndexNow (Bing/Yandex/DuckDuckGo)"
	if !ok {
		msg = fmt.Sprintf("IndexNow HTTP %d", resp.StatusCode)
	}
	entry := IndexingLogEntry{
		Channel:    "indexnow",
		EventType:  "IndexNow",
		URL:        fullURL,
		Success:    ok,
		HTTPStatus: resp.StatusCode,
		Message:    msg,
	}
	recordIndexingLog(entry)
	slog.Info("seo_indexnow_submitted", "url", fullURL, "status", resp.StatusCode)
	return entry
}
