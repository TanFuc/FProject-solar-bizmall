package test

import (
	"bytes"
	"encoding/csv"
	"encoding/json"
	"io"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"bmsolar-backend/internal/database/models"
)

var allAdminEntities = []string{
	"product_categories",
	"products",
	"brands",
	"turnkey_packages",
	"projects",
	"articles",
	"solutions",
	"branches",
	"contact_channels",
	"leads",
	"assistant_configs",
}

func uploadMultipartFile(t *testing.T, handler http.Handler, token, path, filename string, content []byte) *httptest.ResponseRecorder {
	t.Helper()
	var body bytes.Buffer
	writer := multipart.NewWriter(&body)
	part, err := writer.CreateFormFile("file", filename)
	if err != nil {
		t.Fatalf("create form file: %v", err)
	}
	if _, err := io.Copy(part, bytes.NewReader(content)); err != nil {
		t.Fatalf("write form file: %v", err)
	}
	if err := writer.Close(); err != nil {
		t.Fatalf("close multipart writer: %v", err)
	}
	req := httptest.NewRequest(http.MethodPost, path, &body)
	req.Header.Set("Content-Type", writer.FormDataContentType())
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	return rec
}

func TestAdminDataTemplatesAndExportsAllEntities(t *testing.T) {
	handler, _, _ := setupTestApp(t)
	token := getAdminToken(t, handler)

	// Guard: unauthorized request must return 401
	unauthReq := httptest.NewRequest(http.MethodGet, "/api/v1/admin/data/products/template?format=csv", nil)
	unauthRec := httptest.NewRecorder()
	handler.ServeHTTP(unauthRec, unauthReq)
	if unauthRec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 without token, got %d", unauthRec.Code)
	}

	// Guard: invalid entity returns 400
	badReq := httptest.NewRequest(http.MethodGet, "/api/v1/admin/data/unknown_entity/template", nil)
	badReq.Header.Set("Authorization", "Bearer "+token)
	badRec := httptest.NewRecorder()
	handler.ServeHTTP(badRec, badReq)
	if badRec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for invalid entity, got %d", badRec.Code)
	}

	for _, entity := range allAdminEntities {
		// 1. CSV Template
		reqCSV := httptest.NewRequest(http.MethodGet, "/api/v1/admin/data/"+entity+"/template?format=csv", nil)
		reqCSV.Header.Set("Authorization", "Bearer "+token)
		recCSV := httptest.NewRecorder()
		handler.ServeHTTP(recCSV, reqCSV)
		if recCSV.Code != http.StatusOK {
			t.Fatalf("%s CSV template returned %d: %s", entity, recCSV.Code, recCSV.Body.String())
		}
		raw := recCSV.Body.Bytes()
		if !bytes.HasPrefix(raw, []byte{0xEF, 0xBB, 0xBF}) {
			t.Fatalf("%s CSV template missing UTF-8 BOM for Excel", entity)
		}
		rows, err := csv.NewReader(bytes.NewReader(bytes.TrimPrefix(raw, []byte{0xEF, 0xBB, 0xBF}))).ReadAll()
		if err != nil || len(rows) < 2 {
			t.Fatalf("%s CSV template invalid or missing sample row: err=%v rows=%d", entity, err, len(rows))
		}

		// 2. JSON Template
		reqJSON := httptest.NewRequest(http.MethodGet, "/api/v1/admin/data/"+entity+"/template?format=json", nil)
		reqJSON.Header.Set("Authorization", "Bearer "+token)
		recJSON := httptest.NewRecorder()
		handler.ServeHTTP(recJSON, reqJSON)
		if recJSON.Code != http.StatusOK {
			t.Fatalf("%s JSON template returned %d", entity, recJSON.Code)
		}
		var env struct {
			Items []map[string]any `json:"items"`
		}
		if err := json.Unmarshal(recJSON.Body.Bytes(), &env); err != nil || len(env.Items) == 0 {
			t.Fatalf("%s JSON template invalid: err=%v len=%d", entity, err, len(env.Items))
		}

		// 3. Live CSV & JSON Export
		for _, format := range []string{"csv", "json"} {
			reqExp := httptest.NewRequest(http.MethodGet, "/api/v1/admin/data/"+entity+"/export?format="+format, nil)
			reqExp.Header.Set("Authorization", "Bearer "+token)
			recExp := httptest.NewRecorder()
			handler.ServeHTTP(recExp, reqExp)
			if recExp.Code != http.StatusOK {
				t.Fatalf("%s %s export returned %d: %s", entity, format, recExp.Code, recExp.Body.String())
			}
		}
	}
}

func TestAdminDataImportCSVAndJSONAllEntities(t *testing.T) {
	handler, db, _ := setupTestApp(t)
	token := getAdminToken(t, handler)

	for _, entity := range allAdminEntities {
		// Download template CSV
		tplReq := httptest.NewRequest(http.MethodGet, "/api/v1/admin/data/"+entity+"/template?format=csv", nil)
		tplReq.Header.Set("Authorization", "Bearer "+token)
		tplRec := httptest.NewRecorder()
		handler.ServeHTTP(tplRec, tplReq)
		if tplRec.Code != http.StatusOK {
			t.Fatalf("download template %s failed: %d", entity, tplRec.Code)
		}

		// First upload -> should create or update with 0 failures
		rec1 := uploadMultipartFile(t, handler, token, "/api/v1/admin/data/"+entity+"/import", entity+".csv", tplRec.Body.Bytes())
		if rec1.Code != http.StatusOK {
			t.Fatalf("import %s first pass failed (%d): %s", entity, rec1.Code, rec1.Body.String())
		}
		var resp1 struct {
			Data struct {
				Total   int      `json:"total"`
				Created int      `json:"created"`
				Updated int      `json:"updated"`
				Failed  int      `json:"failed"`
				Errors  []string `json:"errors"`
			} `json:"data"`
		}
		if err := json.Unmarshal(rec1.Body.Bytes(), &resp1); err != nil {
			t.Fatalf("decode import %s resp: %v", entity, err)
		}
		if resp1.Data.Failed != 0 || (resp1.Data.Created+resp1.Data.Updated) < 1 {
			t.Fatalf("import %s unexpected result: %+v", entity, resp1.Data)
		}

		// Second upload (idempotent upsert) -> created == 0, updated >= 1, failed == 0
		rec2 := uploadMultipartFile(t, handler, token, "/api/v1/admin/data/"+entity+"/import", entity+".csv", tplRec.Body.Bytes())
		if rec2.Code != http.StatusOK {
			t.Fatalf("import %s second pass failed (%d): %s", entity, rec2.Code, rec2.Body.String())
		}
		var resp2 struct {
			Data struct {
				Created int `json:"created"`
				Updated int `json:"updated"`
				Failed  int `json:"failed"`
			} `json:"data"`
		}
		_ = json.Unmarshal(rec2.Body.Bytes(), &resp2)
		if resp2.Data.Failed != 0 || resp2.Data.Created != 0 || resp2.Data.Updated < 1 {
			t.Fatalf("re-import %s must be idempotent update, got %+v", entity, resp2.Data)
		}
	}

	// Brand-before-product enforcement: importing a product for a brand that does NOT exist yet must fail cleanly
	unknownBrandPayload := `{"items":[
		{"sku":"FRONIUS-PRIMO-8KW","slug":"bien-tan-fronius-primo-8kw","name":"Biến Tần Fronius Primo GEN24 8.0 Plus","categorySlug":"bien-tan-inverter","brandName":"Fronius Austria","summary":"Biến tần chuẩn Áo cao cấp","status":"published"},
		{"sku":"BROKEN-ROW","slug":"broken-row","name":""}
	]}`
	recUnknown := uploadMultipartFile(t, handler, token, "/api/v1/admin/data/products/import", "products.json", []byte(unknownBrandPayload))
	if recUnknown.Code != http.StatusOK {
		t.Fatalf("json products import failed: %d %s", recUnknown.Code, recUnknown.Body.String())
	}
	var uResp struct {
		Data struct {
			Created int      `json:"created"`
			Failed  int      `json:"failed"`
			Errors  []string `json:"errors"`
		} `json:"data"`
	}
	_ = json.Unmarshal(recUnknown.Body.Bytes(), &uResp)
	if uResp.Data.Created != 0 || uResp.Data.Failed != 2 {
		t.Fatalf("expected both rows rejected (missing brand + missing name), got %+v", uResp.Data)
	}

	// Create the brand first, then re-import the product -> succeeds cleanly and links to that brand
	brandCreatePayload := `{"items":[{"name":"Fronius Austria","origin":"Áo"}]}`
	recBrand := uploadMultipartFile(t, handler, token, "/api/v1/admin/data/brands/import", "brands.json", []byte(brandCreatePayload))
	if recBrand.Code != http.StatusOK {
		t.Fatalf("brand import failed: %d %s", recBrand.Code, recBrand.Body.String())
	}

	recJSON := uploadMultipartFile(t, handler, token, "/api/v1/admin/data/products/import", "products.json", []byte(unknownBrandPayload))
	if recJSON.Code != http.StatusOK {
		t.Fatalf("json products import after brand create failed: %d %s", recJSON.Code, recJSON.Body.String())
	}
	var pResp struct {
		Data struct {
			Created int      `json:"created"`
			Failed  int      `json:"failed"`
			Errors  []string `json:"errors"`
		} `json:"data"`
	}
	_ = json.Unmarshal(recJSON.Body.Bytes(), &pResp)
	if pResp.Data.Created != 1 || pResp.Data.Failed != 1 || len(pResp.Data.Errors) != 1 {
		t.Fatalf("expected 1 created and 1 validation error, got %+v", pResp.Data)
	}

	// Confirm product linked to the pre-created brand and deleting an in-use brand returns 409 Conflict
	var autoBrand models.Brand
	if err := db.Where("LOWER(name) = LOWER(?)", "Fronius Austria").First(&autoBrand).Error; err != nil {
		t.Fatalf("expected Fronius Austria brand to exist: %v", err)
	}
	var importedProd models.Product
	if err := db.Where("sku = ?", "FRONIUS-PRIMO-8KW").First(&importedProd).Error; err != nil {
		t.Fatalf("expected imported product to exist: %v", err)
	}
	if importedProd.BrandID == nil || *importedProd.BrandID != autoBrand.ID {
		t.Fatalf("expected imported product brandId=%s, got %v", autoBrand.ID, importedProd.BrandID)
	}
	reqDelInUse := httptest.NewRequest(http.MethodDelete, "/api/v1/admin/brands/"+autoBrand.ID, nil)
	reqDelInUse.Header.Set("Authorization", "Bearer "+token)
	recDelInUse := httptest.NewRecorder()
	handler.ServeHTTP(recDelInUse, reqDelInUse)
	if recDelInUse.Code != http.StatusConflict {
		t.Fatalf("expected 409 Conflict deleting brand with linked products, got %d: %s", recDelInUse.Code, recDelInUse.Body.String())
	}
}

func TestAdminBulkActionsAllEntities(t *testing.T) {
	handler, db, _ := setupTestApp(t)
	token := getAdminToken(t, handler)

	postBulk := func(entity, action string, ids []string, status string) int64 {
		t.Helper()
		payload := map[string]any{"action": action, "ids": ids}
		if status != "" {
			payload["status"] = status
		}
		b, _ := json.Marshal(payload)
		req := httptest.NewRequest(http.MethodPost, "/api/v1/admin/data/"+entity+"/bulk", bytes.NewReader(b))
		req.Header.Set("Authorization", "Bearer "+token)
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)
		if rec.Code != http.StatusOK {
			t.Fatalf("bulk %s %s failed (%d): %s", entity, action, rec.Code, rec.Body.String())
		}
		var out struct {
			Data struct {
				Affected int64 `json:"affected"`
			} `json:"data"`
		}
		_ = json.Unmarshal(rec.Body.Bytes(), &out)
		return out.Data.Affected
	}

	// 1. Products bulk draft -> publish -> delete
	var cat models.ProductCategory
	_ = db.First(&cat).Error
	p1 := models.Product{ID: "BULKPROD000000000000000001", SKU: "BP-01", Slug: "bulk-prod-1", Name: "Bulk Prod 1", CategoryID: cat.ID, Summary: "S1", Description: "D1", Status: "published"}
	p2 := models.Product{ID: "BULKPROD000000000000000002", SKU: "BP-02", Slug: "bulk-prod-2", Name: "Bulk Prod 2", CategoryID: cat.ID, Summary: "S2", Description: "D2", Status: "published"}
	_ = db.Create(&p1).Error
	_ = db.Create(&p2).Error
	if aff := postBulk("products", "draft", []string{p1.ID, p2.ID}, ""); aff != 2 {
		t.Fatalf("expected 2 drafted products, got %d", aff)
	}
	if aff := postBulk("products", "delete", []string{p1.ID, p2.ID}, ""); aff != 2 {
		t.Fatalf("expected 2 deleted products, got %d", aff)
	}

	// 2. Brands bulk set_european -> delete
	b1 := models.Brand{ID: "BULKBRND000000000000000001", Slug: "bulk-brand-1", Name: "Bulk Brand 1"}
	b2 := models.Brand{ID: "BULKBRND000000000000000002", Slug: "bulk-brand-2", Name: "Bulk Brand 2"}
	_ = db.Create(&b1).Error
	_ = db.Create(&b2).Error
	if aff := postBulk("brands", "set_european", []string{b1.ID, b2.ID}, ""); aff != 2 {
		t.Fatalf("expected 2 european brands updated, got %d", aff)
	}
	if aff := postBulk("brands", "delete", []string{b1.ID, b2.ID}, ""); aff != 2 {
		t.Fatalf("expected 2 brands deleted, got %d", aff)
	}

	// 3. Turnkey packages bulk draft -> delete
	tp1 := models.TurnkeyPackage{ID: "BULKPKG0000000000000000001", Slug: "bulk-pkg-1", BillTier: "3-5-trieu", BillLabel: "3-5", SystemType: "on_grid", BadgeLabel: "HỆ HÒA LƯỚI", Title: "Bulk Pkg 1", ConfigDetailsJSON: "[]", MonthlyYieldJSON: "[]", PaybackCurveJSON: "[]", Status: "published"}
	_ = db.Create(&tp1).Error
	if aff := postBulk("turnkey_packages", "draft", []string{tp1.ID}, ""); aff != 1 {
		t.Fatalf("expected 1 package drafted, got %d", aff)
	}
	if aff := postBulk("turnkey_packages", "delete", []string{tp1.ID}, ""); aff != 1 {
		t.Fatalf("expected 1 package deleted, got %d", aff)
	}

	// 4. Leads bulk set_status -> delete
	l1 := models.Lead{ID: "BULKLEAD000000000000000001", RefCode: "REF-BULK-1", Name: "Lead Bulk", Message: "Hi", SourcePage: "/", Status: "new", PrivacyPolicyVersion: "v1"}
	_ = db.Create(&l1).Error
	if aff := postBulk("leads", "set_status", []string{l1.ID}, "won"); aff != 1 {
		t.Fatalf("expected 1 lead updated to won, got %d", aff)
	}
	if aff := postBulk("leads", "delete", []string{l1.ID}, ""); aff != 1 {
		t.Fatalf("expected 1 lead deleted, got %d", aff)
	}

	// 5. Branches bulk deactivate -> delete
	br1 := models.Branch{ID: "BULKBRCH000000000000000001", Code: "BULK-BR1", Slug: "bulk-br-1", Name: "Bulk Branch 1", StreetAddress: "123 Test", IsActive: true}
	_ = db.Create(&br1).Error
	if aff := postBulk("branches", "deactivate", []string{br1.ID}, ""); aff != 1 {
		t.Fatalf("expected 1 branch deactivated, got %d", aff)
	}
	if aff := postBulk("branches", "delete", []string{br1.ID}, ""); aff != 1 {
		t.Fatalf("expected 1 branch deleted, got %d", aff)
	}

	// 6. Contact channels bulk deactivate -> delete
	ch1 := models.ContactChannel{ID: "BULKCHAN000000000000000001", Type: "phone", Label: "Bulk Phone", Target: "0900000000", Enabled: true}
	_ = db.Create(&ch1).Error
	if aff := postBulk("contact_channels", "deactivate", []string{ch1.ID}, ""); aff != 1 {
		t.Fatalf("expected 1 channel deactivated, got %d", aff)
	}
	if aff := postBulk("contact_channels", "delete", []string{ch1.ID}, ""); aff != 1 {
		t.Fatalf("expected 1 channel deleted, got %d", aff)
	}

	// 7. Assistant configs bulk unpublish -> publish -> delete
	ac1 := models.AssistantConfig{ID: "BULKAST0000000000000000001", Locale: "vi-VN", TargetKind: "path", TargetKey: "/bulk-test-route", DraftJSON: `{"enabled":true,"intro":"hi","faqs":[]}`}
	_ = db.Create(&ac1).Error
	if aff := postBulk("assistant_configs", "publish", []string{ac1.ID}, ""); aff != 1 {
		t.Fatalf("expected 1 assistant config published, got %d", aff)
	}
	if aff := postBulk("assistant_configs", "unpublish", []string{ac1.ID}, ""); aff != 1 {
		t.Fatalf("expected 1 assistant config unpublished, got %d", aff)
	}
	if aff := postBulk("assistant_configs", "delete", []string{ac1.ID}, ""); aff != 1 {
		t.Fatalf("expected 1 assistant config deleted, got %d", aff)
	}
}

func TestInlineBrandQuickCreateAndAssignToProduct(t *testing.T) {
	handler, db, _ := setupTestApp(t)
	token := getAdminToken(t, handler)

	// Step 1: Inline create Brand from Product modal with Homepage priority settings
	brandBody := `{"name":"GoodWe Solar","origin":"Trung Quốc","logoUrl":"/images/brands/solis.webp","showOnHome":true,"homePriority":2,"homeProductLimit":6}`
	reqBrand := httptest.NewRequest(http.MethodPost, "/api/v1/admin/brands", strings.NewReader(brandBody))
	reqBrand.Header.Set("Authorization", "Bearer "+token)
	reqBrand.Header.Set("Content-Type", "application/json")
	recBrand := httptest.NewRecorder()
	handler.ServeHTTP(recBrand, reqBrand)
	if recBrand.Code != http.StatusCreated {
		t.Fatalf("inline create brand failed (%d): %s", recBrand.Code, recBrand.Body.String())
	}
	var brandResp struct {
		Data struct {
			ID               string `json:"id"`
			Slug             string `json:"slug"`
			Name             string `json:"name"`
			ShowOnHome       bool   `json:"showOnHome"`
			HomePriority     int    `json:"homePriority"`
			HomeProductLimit int    `json:"homeProductLimit"`
		} `json:"data"`
	}
	_ = json.Unmarshal(recBrand.Body.Bytes(), &brandResp)
	if brandResp.Data.ID == "" || brandResp.Data.Name != "GoodWe Solar" || !brandResp.Data.ShowOnHome || brandResp.Data.HomePriority != 2 || brandResp.Data.HomeProductLimit != 6 {
		t.Fatalf("unexpected brand response: %+v", brandResp.Data)
	}

	// Step 2: Create Product referencing the newly created Brand + 4 Admin CRUD Tabs
	var cat models.ProductCategory
	_ = db.First(&cat).Error
	tabsJSON := `{"overview":"Tổng quan GoodWe ET 10kW","certificates":"IEC 62109 · TUV · CO/CQ","policy":"Bảo hành 10 năm chính hãng","documents":"Datasheet & Hướng dẫn lắp đặt"}`
	prodPayload, _ := json.Marshal(map[string]any{
		"sku":         "GOODWE-ET-10KW",
		"slug":        "bien-tan-goodwe-et-10kw",
		"name":        "Biến Tần Hybrid GoodWe ET 10kW 3 Pha",
		"categoryId":  cat.ID,
		"brandId":     brandResp.Data.ID,
		"summary":     "Biến tần Hybrid 3 pha GoodWe chuyển mạch UPS < 10ms.",
		"description": "Biến tần Hybrid 3 pha GoodWe ET 10kW chính hãng.",
		"tabsJson":    tabsJSON,
		"status":      "published",
	})
	reqProd := httptest.NewRequest(http.MethodPost, "/api/v1/admin/products", bytes.NewReader(prodPayload))
	reqProd.Header.Set("Authorization", "Bearer "+token)
	reqProd.Header.Set("Content-Type", "application/json")
	recProd := httptest.NewRecorder()
	handler.ServeHTTP(recProd, reqProd)
	if recProd.Code != http.StatusCreated {
		t.Fatalf("create product with inline brand failed (%d): %s", recProd.Code, recProd.Body.String())
	}

	var stored models.Product
	if err := db.Preload("Brand").Where("slug = ?", "bien-tan-goodwe-et-10kw").First(&stored).Error; err != nil {
		t.Fatalf("product not persisted: %v", err)
	}
	if stored.Brand == nil || stored.Brand.ID != brandResp.Data.ID {
		t.Fatalf("expected product brand=%s, got %+v", brandResp.Data.ID, stored.Brand)
	}
	if stored.TabsJSON == nil || *stored.TabsJSON != tabsJSON {
		t.Fatalf("expected tabsJson persisted, got %v", stored.TabsJSON)
	}
}
