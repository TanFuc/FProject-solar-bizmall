package test

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"bmsolar-backend/internal/database/models"
)

func TestResolveLocalizedBidirectional(t *testing.T) {
	cases := []struct {
		name   string
		locale string
		vi     string
		en     string
		want   string
	}{
		{"VI-only on vi-VN", "vi-VN", "Tấm Pin Mặt Trời", "", "Tấm Pin Mặt Trời"},
		{"VI-only on en-US falls back to VI", "en-US", "Tấm Pin Mặt Trời", "", "Tấm Pin Mặt Trời"},
		{"EN-only on en-US", "en-US", "", "Solar Panels", "Solar Panels"},
		{"EN-only on vi-VN falls back to EN", "vi-VN", "", "Solar Panels", "Solar Panels"},
		{"EN-only on empty locale falls back to EN", "", "", "Solar Panels", "Solar Panels"},
		{"Bilingual on vi-VN returns VI", "vi-VN", "Tấm Pin Mặt Trời", "Solar Panels", "Tấm Pin Mặt Trời"},
		{"Bilingual on en-US returns EN", "en-US", "Tấm Pin Mặt Trời", "Solar Panels", "Solar Panels"},
		{"Both empty returns empty", "en-US", "   ", "  ", ""},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			got := models.ResolveLocalized(tc.locale, tc.vi, tc.en)
			if got != tc.want {
				t.Fatalf("ResolveLocalized(%q, %q, %q) = %q, want %q", tc.locale, tc.vi, tc.en, got, tc.want)
			}
		})
	}
}

func TestBilingualFallbackCatalogAndPackages(t *testing.T) {
	handler, db, _ := setupTestApp(t)
	token := getAdminToken(t, handler)

	// 1. Create EN-only category (no VI name) -> must succeed and fall back to EN on VI public route
	catPayload := []byte(`{
		"name": "",
		"status": "published",
		"sortOrder": 99,
		"english": {
			"title": "Microinverters",
			"summary": "Module-level power electronics"
		}
	}`)
	reqCat := httptest.NewRequest(http.MethodPost, "/api/v1/admin/product-categories", bytes.NewReader(catPayload))
	reqCat.Header.Set("Authorization", "Bearer "+token)
	reqCat.Header.Set("Content-Type", "application/json")
	recCat := httptest.NewRecorder()
	handler.ServeHTTP(recCat, reqCat)
	if recCat.Code != http.StatusCreated {
		t.Fatalf("expected 201 for EN-only category, got %d: %s", recCat.Code, recCat.Body.String())
	}
	var catResp struct {
		Data struct {
			ID   string `json:"id"`
			Slug string `json:"slug"`
		} `json:"data"`
	}
	if err := json.Unmarshal(recCat.Body.Bytes(), &catResp); err != nil {
		t.Fatalf("decode category response: %v", err)
	}
	if catResp.Data.Slug == "" {
		t.Fatalf("expected auto-generated slug for EN-only category")
	}

	// Verify public categories on BOTH vi-VN and en-US return "Microinverters"
	for _, loc := range []string{"vi-VN", "en-US"} {
		req := httptest.NewRequest(http.MethodGet, "/api/v1/public/product-categories?locale="+loc, nil)
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)
		if rec.Code != http.StatusOK {
			t.Fatalf("public categories %s status=%d", loc, rec.Code)
		}
		var list struct {
			Data []struct {
				Slug string `json:"slug"`
				Name string `json:"name"`
			} `json:"data"`
		}
		_ = json.Unmarshal(rec.Body.Bytes(), &list)
		found := false
		for _, item := range list.Data {
			if item.Slug == catResp.Data.Slug {
				found = true
				if item.Name != "Microinverters" {
					t.Fatalf("category locale=%s name=%q, want Microinverters", loc, item.Name)
				}
			}
		}
		if !found {
			t.Fatalf("created EN-only category %q not found on locale=%s", catResp.Data.Slug, loc)
		}
	}

	// 2. Create bilingual brand -> VI returns VI origin, EN returns EN origin
	brandPayload := []byte(`{
		"name": "Enphase VN",
		"origin": "Hoa Kỳ",
		"markets": "Toàn cầu",
		"english": {
			"title": "Enphase Energy",
			"origin": "United States",
			"markets": "Global"
		}
	}`)
	reqBrand := httptest.NewRequest(http.MethodPost, "/api/v1/admin/brands", bytes.NewReader(brandPayload))
	reqBrand.Header.Set("Authorization", "Bearer "+token)
	reqBrand.Header.Set("Content-Type", "application/json")
	recBrand := httptest.NewRecorder()
	handler.ServeHTTP(recBrand, reqBrand)
	if recBrand.Code != http.StatusCreated {
		t.Fatalf("expected 201 for bilingual brand, got %d: %s", recBrand.Code, recBrand.Body.String())
	}
	var brandResp struct {
		Data struct {
			ID   string `json:"id"`
			Slug string `json:"slug"`
		} `json:"data"`
	}
	_ = json.Unmarshal(recBrand.Body.Bytes(), &brandResp)

	for _, check := range []struct {
		loc        string
		wantName   string
		wantOrigin string
	}{
		{"vi-VN", "Enphase VN", "Hoa Kỳ"},
		{"en-US", "Enphase Energy", "United States"},
	} {
		req := httptest.NewRequest(http.MethodGet, "/api/v1/public/brands?locale="+check.loc, nil)
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)
		var list struct {
			Data []struct {
				Slug   string `json:"slug"`
				Name   string `json:"name"`
				Origin string `json:"origin"`
			} `json:"data"`
		}
		_ = json.Unmarshal(rec.Body.Bytes(), &list)
		matched := false
		for _, item := range list.Data {
			if item.Slug == brandResp.Data.Slug {
				matched = true
				if item.Name != check.wantName || item.Origin != check.wantOrigin {
					t.Fatalf("brand locale=%s got (%q,%q), want (%q,%q)", check.loc, item.Name, item.Origin, check.wantName, check.wantOrigin)
				}
			}
		}
		if !matched {
			t.Fatalf("brand %q missing on locale=%s", brandResp.Data.Slug, check.loc)
		}
	}

	// 3. Create EN-only product (blank VI name & summary) -> publishes and shows EN on both VI and EN
	prodPayload := []byte(`{
		"name": "",
		"summary": "",
		"categoryId": "` + catResp.Data.ID + `",
		"brandId": "` + brandResp.Data.ID + `",
		"english": {
			"title": "IQ8 Plus Microinverter",
			"summary": "Smart grid-forming microinverter"
		}
	}`)
	reqProd := httptest.NewRequest(http.MethodPost, "/api/v1/admin/products", bytes.NewReader(prodPayload))
	reqProd.Header.Set("Authorization", "Bearer "+token)
	reqProd.Header.Set("Content-Type", "application/json")
	recProd := httptest.NewRecorder()
	handler.ServeHTTP(recProd, reqProd)
	if recProd.Code != http.StatusCreated {
		t.Fatalf("expected 201 for EN-only product, got %d: %s", recProd.Code, recProd.Body.String())
	}
	var prodResp struct {
		Data struct {
			ID   string `json:"id"`
			Slug string `json:"slug"`
		} `json:"data"`
	}
	_ = json.Unmarshal(recProd.Body.Bytes(), &prodResp)
	if err := db.Model(&models.Product{}).Where("id = ?", prodResp.Data.ID).Update("status", "published").Error; err != nil {
		t.Fatalf("publish product: %v", err)
	}

	for _, loc := range []string{"vi-VN", "en-US"} {
		req := httptest.NewRequest(http.MethodGet, "/api/v1/public/products/"+prodResp.Data.Slug+"?locale="+loc, nil)
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)
		if rec.Code != http.StatusOK {
			t.Fatalf("public product detail %s status=%d: %s", loc, rec.Code, rec.Body.String())
		}
		var detail struct {
			Data struct {
				Name    string `json:"name"`
				Summary string `json:"summary"`
			} `json:"data"`
		}
		_ = json.Unmarshal(rec.Body.Bytes(), &detail)
		if detail.Data.Name != "IQ8 Plus Microinverter" || detail.Data.Summary != "Smart grid-forming microinverter" {
			t.Fatalf("product locale=%s got (%q, %q), want EN fallback", loc, detail.Data.Name, detail.Data.Summary)
		}
	}

	// 4. Turnkey package bilingual switching
	pkgPayload := []byte(`{
		"billTier": "3-5-trieu",
		"billLabel": "3 - 5 triệu",
		"systemType": "hybrid",
		"badgeLabel": "HỆ CÓ LƯU TRỮ",
		"title": "Gói Hybrid 10kWp Gia Đình",
		"priceVnd": 165000000,
		"capacityLabel": "10 kWp",
		"dailyYield": "42 kWh",
		"monthlySavings": "~4 triệu/tháng",
		"paybackYears": "3.5 năm",
		"status": "published",
		"configDetailsJson": "[\"16 tấm pin 620Wp\"]",
		"english": {
			"title": "10kWp Residential Hybrid System",
			"badgeLabel": "HYBRID STORAGE",
			"savings": "~4M VND/month",
			"roi": "3.5 years",
			"configDetails": "16x 620Wp Solar Panels\n1x 10kW Hybrid Inverter"
		}
	}`)
	reqPkg := httptest.NewRequest(http.MethodPost, "/api/v1/admin/turnkey-packages", bytes.NewReader(pkgPayload))
	reqPkg.Header.Set("Authorization", "Bearer "+token)
	reqPkg.Header.Set("Content-Type", "application/json")
	recPkg := httptest.NewRecorder()
	handler.ServeHTTP(recPkg, reqPkg)
	if recPkg.Code != http.StatusCreated {
		t.Fatalf("expected 201 for turnkey package, got %d: %s", recPkg.Code, recPkg.Body.String())
	}
	var pkgCreated struct {
		Data struct {
			ID string `json:"id"`
		} `json:"data"`
	}
	_ = json.Unmarshal(recPkg.Body.Bytes(), &pkgCreated)

	for _, check := range []struct {
		loc       string
		wantTitle string
		wantBadge string
	}{
		{"vi-VN", "Gói Hybrid 10kWp Gia Đình", "HỆ CÓ LƯU TRỮ"},
		{"en-US", "10kWp Residential Hybrid System", "HYBRID STORAGE"},
	} {
		req := httptest.NewRequest(http.MethodGet, "/api/v1/public/turnkey-packages?locale="+check.loc, nil)
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)
		var list struct {
			Data []struct {
				ID         string `json:"id"`
				Title      string `json:"title"`
				BadgeLabel string `json:"badgeLabel"`
			} `json:"data"`
		}
		_ = json.Unmarshal(rec.Body.Bytes(), &list)
		found := false
		for _, item := range list.Data {
			if item.ID == pkgCreated.Data.ID {
				found = true
				if item.Title != check.wantTitle || item.BadgeLabel != check.wantBadge {
					t.Fatalf("pkg locale=%s got (%q,%q), want (%q,%q)", check.loc, item.Title, item.BadgeLabel, check.wantTitle, check.wantBadge)
				}
			}
		}
		if !found {
			t.Fatalf("pkg %q missing on locale=%s", pkgCreated.Data.ID, check.loc)
		}
	}
}
