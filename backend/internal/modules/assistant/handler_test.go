package assistant_test

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"bmsolar-backend/internal/config"
	"bmsolar-backend/internal/database"
	"bmsolar-backend/internal/database/models"
	"bmsolar-backend/internal/modules/assistant"
	"bmsolar-backend/internal/modules/identity"

	"github.com/go-chi/chi/v5"
	"gorm.io/gorm"
)

func setupAssistantRouter(t *testing.T) (*gorm.DB, *chi.Mux, string, string) {
	t.Helper()
	db, err := database.ConnectTestMemory()
	if err != nil {
		t.Fatalf("failed to open in-memory db: %v", err)
	}
	cfg := &config.Config{
		WebPublicURL:         "https://bmsolar.vn",
		JWTAccessSecret:      "test_access_secret_32_characters_long!!",
		JWTRefreshSecret:     "test_refresh_secret_32_characters_long!",
		JWTAccessTTLSeconds:  3600,
		JWTRefreshTTLSeconds: 7200,
	}

	r := chi.NewRouter()
	r.Route("/api/v1", func(api chi.Router) {
		assistant.NewHandler(db, cfg).RegisterRoutes(api)
	})

	// Create admin token (super_admin) and sales token (no CMS perms)
	adminToken, _, err := identity.GenerateTokens(cfg, &identity.AuthUser{
		ID:          "user-admin",
		Email:       "admin@bmsolar.vn",
		Roles:       []string{"super_admin"},
		Permissions: []string{"cms.page.read", "cms.page.update", "cms.page.publish"},
	})
	if err != nil {
		t.Fatalf("failed to generate admin token: %v", err)
	}
	salesToken, _, err := identity.GenerateTokens(cfg, &identity.AuthUser{
		ID:          "user-sales",
		Email:       "sales@bmsolar.vn",
		Roles:       []string{"sales_agent"},
		Permissions: []string{"crm.lead.read"},
	})
	if err != nil {
		t.Fatalf("failed to generate sales token: %v", err)
	}
	return db, r, adminToken, salesToken
}

func doReq(r http.Handler, method, path, token string, body any) *httptest.ResponseRecorder {
	var buf bytes.Buffer
	if body != nil {
		_ = json.NewEncoder(&buf).Encode(body)
	}
	req := httptest.NewRequest(method, path, &buf)
	req.Header.Set("Content-Type", "application/json")
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	rec := httptest.NewRecorder()
	r.ServeHTTP(rec, req)
	return rec
}

func TestAssistantPermissionsAndValidation(t *testing.T) {
	_, r, adminToken, salesToken := setupAssistantRouter(t)

	// Unauthenticated admin list -> 401
	if rec := doReq(r, http.MethodGet, "/api/v1/admin/assistant-configs", "", nil); rec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 for unauthenticated request, got %d", rec.Code)
	}

	// Sales agent without CMS perms -> 403
	if rec := doReq(r, http.MethodGet, "/api/v1/admin/assistant-configs", salesToken, nil); rec.Code != http.StatusForbidden {
		t.Fatalf("expected 403 for sales agent, got %d", rec.Code)
	}

	// Reject external URL in internal_link action
	rec := doReq(r, http.MethodPost, "/api/v1/admin/assistant-configs", adminToken, map[string]any{
		"locale":     "vi-VN",
		"targetKind": "site",
		"targetKey":  "",
		"draft": map[string]any{
			"enabled":            true,
			"intro":              "Chào bạn",
			"typingEnabled":      true,
			"autoDismissSeconds": 8,
			"faqs": []map[string]any{
				{
					"id":       "f1",
					"question": "Câu hỏi 1",
					"answer":   "Trả lời 1",
					"action": map[string]any{
						"type":  "internal_link",
						"label": "Đi ra ngoài",
						"url":   "https://evil.example.com/phish",
					},
				},
			},
		},
	})
	if rec.Code != http.StatusUnprocessableEntity {
		t.Fatalf("expected 422 for external URL action, got %d: %s", rec.Code, rec.Body.String())
	}

	// Reject //host protocol-relative path target
	rec = doReq(r, http.MethodPost, "/api/v1/admin/assistant-configs", adminToken, map[string]any{
		"locale":     "vi-VN",
		"targetKind": "path",
		"targetKey":  "//evil.com/test",
		"draft": map[string]any{
			"enabled": true,
			"intro":   "Chào",
			"faqs":    []any{},
		},
	})
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for //host target, got %d", rec.Code)
	}
}

func TestAssistantPriorityDisableSlugRenameAndRevisionConflict(t *testing.T) {
	db, r, adminToken, _ := setupAssistantRouter(t)

	// Seed a published product
	now := time.Now().UTC()
	prod := models.Product{
		ID:          "prod-deye-5kw",
		Slug:        "deye-5kw-old",
		Name:        "Inverter Hybrid Deye 5kW",
		SKU:         "SUN-5K-SG04LP1",
		Summary:     "Biến tần 5kW",
		Description: "Mô tả",
		Status:      "published",
		PublishedAt: &now,
	}
	if err := db.Create(&prod).Error; err != nil {
		t.Fatalf("create product: %v", err)
	}

	createAndPublish := func(kind, key string, enabled bool, intro string) (string, int) {
		rec := doReq(r, http.MethodPost, "/api/v1/admin/assistant-configs", adminToken, map[string]any{
			"locale":     "vi-VN",
			"targetKind": kind,
			"targetKey":  key,
			"draft": map[string]any{
				"enabled":            enabled,
				"intro":              intro,
				"typingEnabled":      true,
				"autoDismissSeconds": 8,
				"faqs": []map[string]any{
					{"id": "q1", "question": "Hỏi " + kind, "answer": "Đáp " + kind},
				},
			},
		})
		if rec.Code != http.StatusCreated {
			t.Fatalf("create %s/%s failed (%d): %s", kind, key, rec.Code, rec.Body.String())
		}
		var created struct {
			Data struct {
				ID       string `json:"id"`
				Revision int    `json:"revision"`
			} `json:"data"`
		}
		_ = json.Unmarshal(rec.Body.Bytes(), &created)

		pub := doReq(r, http.MethodPost, "/api/v1/admin/assistant-configs/"+created.Data.ID+"/publish", adminToken, nil)
		if pub.Code != http.StatusOK {
			t.Fatalf("publish %s/%s failed (%d): %s", kind, key, pub.Code, pub.Body.String())
		}
		var published struct {
			Data struct {
				Revision int `json:"revision"`
			} `json:"data"`
		}
		_ = json.Unmarshal(pub.Body.Bytes(), &published)
		return created.Data.ID, published.Data.Revision
	}

	// 1. Create & publish site default
	siteID, siteRev := createAndPublish("site", "", true, "Intro site")

	// Duplicate target must return 409 with existingId
	dup := doReq(r, http.MethodPost, "/api/v1/admin/assistant-configs", adminToken, map[string]any{
		"locale":     "vi-VN",
		"targetKind": "site",
		"targetKey":  "",
		"draft":      map[string]any{"enabled": true, "intro": "Dup", "faqs": []any{}},
	})
	if dup.Code != http.StatusConflict {
		t.Fatalf("expected 409 for duplicate target, got %d", dup.Code)
	}

	// Revision conflict check (stale revision 1 when current is siteRev)
	stale := doReq(r, http.MethodPut, "/api/v1/admin/assistant-configs/"+siteID, adminToken, map[string]any{
		"revision": siteRev - 1,
		"draft":    map[string]any{"enabled": true, "intro": "Stale", "faqs": []any{}},
	})
	if stale.Code != http.StatusConflict {
		t.Fatalf("expected 409 for stale revision, got %d", stale.Code)
	}

	// 2. Create & publish product_detail generic
	createAndPublish("product_detail", "", true, "Intro product_detail")

	// 3. Create & publish specific path for product
	createAndPublish("path", "https://bmsolar.vn/san-pham/deye-5kw-old?ref=1#top", true, "Intro exact path")

	// 4. Create & publish specific product by ID
	prodCfgID, _ := createAndPublish("product", prod.ID, true, "Intro specific product")

	fetchPublic := func(path, locale string) assistant.PublicAssistantResponse {
		rec := doReq(r, http.MethodGet, "/api/v1/public/assistant?path="+path+"&locale="+locale, "", nil)
		if rec.Code != http.StatusOK {
			t.Fatalf("public assistant failed (%d): %s", rec.Code, rec.Body.String())
		}
		var body struct {
			Data assistant.PublicAssistantResponse `json:"data"`
		}
		_ = json.Unmarshal(rec.Body.Bytes(), &body)
		return body.Data
	}

	// Highest priority: specific product wins over exact path & product_detail & site
	res := fetchPublic("/san-pham/deye-5kw-old?tab=specs", "vi-VN")
	if !res.Enabled || res.Scope != "product" || res.Intro != "Intro specific product" {
		t.Fatalf("expected specific product scope, got %+v", res)
	}

	// Rename product slug -> specific product config MUST still follow by stable ID!
	db.Model(&prod).Update("slug", "deye-5kw-renamed")
	resRenamed := fetchPublic("/san-pham/deye-5kw-renamed", "vi-VN")
	if !resRenamed.Enabled || resRenamed.Scope != "product" || resRenamed.Intro != "Intro specific product" {
		t.Fatalf("expected product config to follow slug rename, got %+v", resRenamed)
	}

	// Unpublish specific product -> must fall back to product_detail
	unpub := doReq(r, http.MethodPost, "/api/v1/admin/assistant-configs/"+prodCfgID+"/unpublish", adminToken, nil)
	if unpub.Code != http.StatusOK {
		t.Fatalf("unpublish failed: %d", unpub.Code)
	}
	resFallback := fetchPublic("/san-pham/deye-5kw-renamed", "vi-VN")
	if !resFallback.Enabled || resFallback.Scope != "product_detail" {
		t.Fatalf("expected fallback to product_detail after unpublish, got %+v", resFallback)
	}

	// Disable assistant on /lien-he -> MUST stop fallback to site!
	createAndPublish("path", "/lien-he", false, "Tắt tại liên hệ")
	resDisabled := fetchPublic("/lien-he?nhuCau=test", "vi-VN")
	if resDisabled.Enabled || resDisabled.Scope != "path" {
		t.Fatalf("expected disabled at /lien-he stopping site fallback, got %+v", resDisabled)
	}

	// Missing locale (en-US) -> MUST NOT randomly fall back to vi-VN!
	resEn := fetchPublic("/gia-lap-tron-goi", "en-US")
	if resEn.Enabled {
		t.Fatalf("expected enabled=false when en-US has no published config, got %+v", resEn)
	}
}
