package test

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"bmsolar-backend/internal/database/models"
)

func TestProductPricingRangeAndDiscountLifecycle(t *testing.T) {
	handler, db, _ := setupTestApp(t)
	token := getAdminToken(t, handler)

	var cat models.ProductCategory
	if err := db.First(&cat).Error; err != nil {
		t.Fatalf("failed to find seeded category: %v", err)
	}
	var brand models.Brand
	if err := db.First(&brand).Error; err != nil {
		t.Fatalf("failed to find seeded brand: %v", err)
	}

	// 1. Guard: priceMin > priceMax rejected with 400
	badRangeBody := []byte(`{
		"sku":"TEST-PRICE-BAD-RANGE",
		"slug":"test-price-bad-range",
		"name":"Inverter Test Bad Range",
		"categoryId":"` + cat.ID + `",
		"summary":"Summary",
		"priceMin":20000000,
		"priceMax":15000000
	}`)
	reqBadRange := httptest.NewRequest(http.MethodPost, "/api/v1/admin/products", bytes.NewReader(badRangeBody))
	reqBadRange.Header.Set("Authorization", "Bearer "+token)
	reqBadRange.Header.Set("Content-Type", "application/json")
	recBadRange := httptest.NewRecorder()
	handler.ServeHTTP(recBadRange, reqBadRange)
	if recBadRange.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for priceMin > priceMax, got %d: %s", recBadRange.Code, recBadRange.Body.String())
	}

	// 2. Guard: salePrice > originalPrice rejected with 400
	badSaleBody := []byte(`{
		"sku":"TEST-PRICE-BAD-SALE",
		"slug":"test-price-bad-sale",
		"name":"Inverter Test Bad Sale",
		"categoryId":"` + cat.ID + `",
		"summary":"Summary",
		"originalPrice":15000000,
		"salePrice":18000000
	}`)
	reqBadSale := httptest.NewRequest(http.MethodPost, "/api/v1/admin/products", bytes.NewReader(badSaleBody))
	reqBadSale.Header.Set("Authorization", "Bearer "+token)
	reqBadSale.Header.Set("Content-Type", "application/json")
	recBadSale := httptest.NewRecorder()
	handler.ServeHTTP(recBadSale, reqBadSale)
	if recBadSale.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for salePrice > originalPrice, got %d: %s", recBadSale.Code, recBadSale.Body.String())
	}

	// 2b. Guard: invalid consultUrl scheme rejected with 400
	badConsultBody := []byte(`{
		"sku":"TEST-PRICE-BAD-URL",
		"slug":"test-price-bad-url",
		"name":"Inverter Test Bad URL",
		"categoryId":"` + cat.ID + `",
		"summary":"Summary",
		"consultUrl":"javascript:alert(1)"
	}`)
	reqBadURL := httptest.NewRequest(http.MethodPost, "/api/v1/admin/products", bytes.NewReader(badConsultBody))
	reqBadURL.Header.Set("Authorization", "Bearer "+token)
	reqBadURL.Header.Set("Content-Type", "application/json")
	recBadURL := httptest.NewRecorder()
	handler.ServeHTTP(recBadURL, reqBadURL)
	if recBadURL.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for invalid consultUrl, got %d: %s", recBadURL.Code, recBadURL.Body.String())
	}

	// 3. Create product with full range + originalPrice + salePrice + consultUrl
	createBody := []byte(`{
		"sku":"TEST-PRICE-OK-01",
		"slug":"test-price-ok-01",
		"name":"Inverter Hybrid Test Pricing",
		"categoryId":"` + cat.ID + `",
		"brandId":"` + brand.ID + `",
		"summary":"Inverter test pricing summary",
		"priceMin":12000000,
		"priceMax":18000000,
		"originalPrice":20000000,
		"salePrice":15000000,
		"consultUrl":"https://zalo.me/0901234567"
	}`)
	reqCreate := httptest.NewRequest(http.MethodPost, "/api/v1/admin/products", bytes.NewReader(createBody))
	reqCreate.Header.Set("Authorization", "Bearer "+token)
	reqCreate.Header.Set("Content-Type", "application/json")
	recCreate := httptest.NewRecorder()
	handler.ServeHTTP(recCreate, reqCreate)
	if recCreate.Code != http.StatusCreated {
		t.Fatalf("expected 201 creating product, got %d: %s", recCreate.Code, recCreate.Body.String())
	}

	var createResp struct {
		Data models.Product `json:"data"`
	}
	if err := json.Unmarshal(recCreate.Body.Bytes(), &createResp); err != nil {
		t.Fatalf("decode create response: %v", err)
	}
	prodID := createResp.Data.ID
	if createResp.Data.PriceMin == nil || *createResp.Data.PriceMin != 12000000 ||
		createResp.Data.PriceMax == nil || *createResp.Data.PriceMax != 18000000 ||
		createResp.Data.OriginalPrice == nil || *createResp.Data.OriginalPrice != 20000000 ||
		createResp.Data.SalePrice == nil || *createResp.Data.SalePrice != 15000000 {
		t.Fatalf("unexpected created prices: %+v", createResp.Data)
	}

	// 4. Publish product so it appears on public endpoints
	reqPub := httptest.NewRequest(http.MethodPost, "/api/v1/admin/products/"+prodID+"/publish", nil)
	reqPub.Header.Set("Authorization", "Bearer "+token)
	recPub := httptest.NewRecorder()
	handler.ServeHTTP(recPub, reqPub)
	if recPub.Code != http.StatusOK {
		t.Fatalf("expected 200 publishing product, got %d", recPub.Code)
	}

	// 5. Public detail returns exact prices & auto-calculated 25% discount ((20M - 15M)/20M)
	reqDetail := httptest.NewRequest(http.MethodGet, "/api/v1/public/products/test-price-ok-01", nil)
	recDetail := httptest.NewRecorder()
	handler.ServeHTTP(recDetail, reqDetail)
	if recDetail.Code != http.StatusOK {
		t.Fatalf("expected 200 getting public detail, got %d", recDetail.Code)
	}
	var detailResp struct {
		Data struct {
			PriceMin        *int64  `json:"priceMin"`
			PriceMax        *int64  `json:"priceMax"`
			OriginalPrice   *int64  `json:"originalPrice"`
			SalePrice       *int64  `json:"salePrice"`
			DiscountPercent int     `json:"discountPercent"`
			ConsultURL      *string `json:"consultUrl"`
		} `json:"data"`
	}
	if err := json.Unmarshal(recDetail.Body.Bytes(), &detailResp); err != nil {
		t.Fatalf("decode detail response: %v", err)
	}
	if detailResp.Data.PriceMin == nil || *detailResp.Data.PriceMin != 12000000 ||
		detailResp.Data.PriceMax == nil || *detailResp.Data.PriceMax != 18000000 ||
		detailResp.Data.DiscountPercent != 25 ||
		detailResp.Data.ConsultURL == nil || *detailResp.Data.ConsultURL != "https://zalo.me/0901234567" {
		t.Fatalf("unexpected public detail pricing/consultUrl: %+v", detailResp.Data)
	}

	// 6. Public list also includes prices & discountPercent
	reqList := httptest.NewRequest(http.MethodGet, "/api/v1/public/products?search=TEST-PRICE-OK-01", nil)
	recList := httptest.NewRecorder()
	handler.ServeHTTP(recList, reqList)
	if recList.Code != http.StatusOK {
		t.Fatalf("expected 200 getting public list, got %d", recList.Code)
	}
	var listResp struct {
		Data []struct {
			SKU             string `json:"sku"`
			PriceMin        *int64 `json:"priceMin"`
			PriceMax        *int64 `json:"priceMax"`
			DiscountPercent int    `json:"discountPercent"`
		} `json:"data"`
	}
	if err := json.Unmarshal(recList.Body.Bytes(), &listResp); err != nil {
		t.Fatalf("decode list response: %v", err)
	}
	if len(listResp.Data) != 1 || listResp.Data[0].DiscountPercent != 25 || listResp.Data[0].PriceMax == nil || *listResp.Data[0].PriceMax != 18000000 {
		t.Fatalf("unexpected public list pricing: %+v", listResp.Data)
	}

	// 7. Update product: clear salePrice, originalPrice & consultUrl to null, keep new range 10M - 14M
	updateBody := []byte(`{
		"priceMin":10000000,
		"priceMax":14000000,
		"originalPrice":null,
		"salePrice":null,
		"consultUrl":null
	}`)
	reqUpd := httptest.NewRequest(http.MethodPut, "/api/v1/admin/products/"+prodID, bytes.NewReader(updateBody))
	reqUpd.Header.Set("Authorization", "Bearer "+token)
	reqUpd.Header.Set("Content-Type", "application/json")
	recUpd := httptest.NewRecorder()
	handler.ServeHTTP(recUpd, reqUpd)
	if recUpd.Code != http.StatusOK {
		t.Fatalf("expected 200 updating product prices, got %d: %s", recUpd.Code, recUpd.Body.String())
	}

	var refreshed models.Product
	if err := db.Where("id = ?", prodID).First(&refreshed).Error; err != nil {
		t.Fatalf("reload product: %v", err)
	}
	if refreshed.PriceMin == nil || *refreshed.PriceMin != 10000000 ||
		refreshed.PriceMax == nil || *refreshed.PriceMax != 14000000 ||
		refreshed.OriginalPrice != nil || refreshed.SalePrice != nil || refreshed.ConsultURL != nil {
		t.Fatalf("expected updated range 10M-14M and cleared original/sale/consultUrl, got: min=%v max=%v orig=%v sale=%v url=%v",
			refreshed.PriceMin, refreshed.PriceMax, refreshed.OriginalPrice, refreshed.SalePrice, refreshed.ConsultURL)
	}
}
