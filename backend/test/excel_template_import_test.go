package test

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"bmsolar-backend/internal/database/models"

	"github.com/xuri/excelize/v2"
)

func TestExcelTemplatesStylingWidthDropdownsAndRoundtripImport(t *testing.T) {
	handler, db, _ := setupTestApp(t)
	token := getAdminToken(t, handler)

	// 1. Download styled XLSX templates for EVERY Admin entity and verify structure, width=20, annotations & dropdowns
	for _, entity := range allAdminEntities {
		req := httptest.NewRequest(http.MethodGet, "/api/v1/admin/data/"+entity+"/template?format=xlsx", nil)
		req.Header.Set("Authorization", "Bearer "+token)
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)
		if rec.Code != http.StatusOK {
			t.Fatalf("template xlsx for %s: expected 200, got %d: %s", entity, rec.Code, rec.Body.String())
		}
		if ct := rec.Header().Get("Content-Type"); !strings.Contains(ct, "spreadsheetml.sheet") {
			t.Fatalf("template xlsx for %s: unexpected content-type %q", entity, ct)
		}

		f, err := excelize.OpenReader(bytes.NewReader(rec.Body.Bytes()))
		if err != nil {
			t.Fatalf("open xlsx template for %s: %v", entity, err)
		}

		rows, err := f.GetRows("DuLieuNhap")
		if err != nil || len(rows) < 5 {
			t.Fatalf("entity %s: expected >= 5 rows in DuLieuNhap, got %d (err=%v)", entity, len(rows), err)
		}
		// Verify every header column has width = 20
		for colIdx := range rows[2] {
			colName, _ := excelize.ColumnNumberToName(colIdx + 1)
			w, wErr := f.GetColWidth("DuLieuNhap", colName)
			if wErr != nil || w < 19.5 || w > 20.5 {
				t.Fatalf("entity %s col %s: expected width 20, got %v (err=%v)", entity, colName, w, wErr)
			}
		}
		// Verify annotation row 4 marks required/optional clearly
		if !strings.HasPrefix(rows[3][0], "[BẮT BUỘC]") && !strings.HasPrefix(rows[3][0], "[TÙY CHỌN]") {
			t.Fatalf("entity %s: expected row 4 annotation starting with [BẮT BUỘC]/[TÙY CHỌN], got %q", entity, rows[3][0])
		}
		// Verify Reference Sheet exists
		refRows, err := f.GetRows("DanhMucThamChieu")
		if err != nil || len(refRows) < 2 {
			t.Fatalf("entity %s: expected DanhMucThamChieu lookup rows, got %d (err=%v)", entity, len(refRows), err)
		}
		// Verify Data Validations (dropdown lists) exist
		dvs, err := f.GetDataValidations("DuLieuNhap")
		if err != nil || len(dvs) == 0 {
			t.Fatalf("entity %s: expected Excel dropdown data validations, got %d (err=%v)", entity, len(dvs), err)
		}
		_ = f.Close()
	}

	// 2. Round-trip Products Excel: take downloaded template, fill a row with blank SKU, no slug, key dropdowns ("slug | Name")
	var cat models.ProductCategory
	if err := db.First(&cat).Error; err != nil {
		t.Fatalf("load seeded category: %v", err)
	}
	var brand models.Brand
	if err := db.First(&brand).Error; err != nil {
		t.Fatalf("load seeded brand: %v", err)
	}

	reqTpl := httptest.NewRequest(http.MethodGet, "/api/v1/admin/data/products/template?format=xlsx", nil)
	reqTpl.Header.Set("Authorization", "Bearer "+token)
	recTpl := httptest.NewRecorder()
	handler.ServeHTTP(recTpl, reqTpl)

	xl, err := excelize.OpenReader(bytes.NewReader(recTpl.Body.Bytes()))
	if err != nil {
		t.Fatalf("open products template: %v", err)
	}
	// Replace Row 5 with a brand new product using dropdown keys ("slug | Name") and blank SKU
	_ = xl.SetCellValue("DuLieuNhap", "A5", "Biến Tần Hybrid Excel Auto Key 12kW")
	_ = xl.SetCellValue("DuLieuNhap", "B5", cat.Slug+" | "+cat.Name)
	_ = xl.SetCellValue("DuLieuNhap", "C5", brand.Slug+" | "+brand.Name)
	_ = xl.SetCellValue("DuLieuNhap", "D5", "published")
	_ = xl.SetCellValue("DuLieuNhap", "E5", 22000000)
	_ = xl.SetCellValue("DuLieuNhap", "F5", 26000000)
	_ = xl.SetCellValue("DuLieuNhap", "G5", 28000000)
	_ = xl.SetCellValue("DuLieuNhap", "H5", 23500000)
	_ = xl.SetCellValue("DuLieuNhap", "I5", "https://zalo.me/0901234567")
	_ = xl.SetCellValue("DuLieuNhap", "J5", "Tóm tắt biến tần nhập từ file Excel mẫu.")
	_ = xl.SetCellValue("DuLieuNhap", "M5", "") // Blank SKU -> auto-generated!

	var outBuf bytes.Buffer
	if err := xl.Write(&outBuf); err != nil {
		t.Fatalf("write modified xlsx: %v", err)
	}
	_ = xl.Close()

	// 2a. Preview endpoint parses Excel cleanly without writing DB
	recPrev := uploadMultipartFile(t, handler, token, "/api/v1/admin/data/products/preview", "products-upload.xlsx", outBuf.Bytes())
	if recPrev.Code != http.StatusOK {
		t.Fatalf("preview xlsx expected 200, got %d: %s", recPrev.Code, recPrev.Body.String())
	}
	var prevResp struct {
		Data struct {
			Format  string              `json:"format"`
			Headers []string            `json:"headers"`
			Rows    []map[string]string `json:"rows"`
		} `json:"data"`
	}
	if err := json.Unmarshal(recPrev.Body.Bytes(), &prevResp); err != nil {
		t.Fatalf("decode preview: %v", err)
	}
	if prevResp.Data.Format != "xlsx" || len(prevResp.Data.Rows) != 1 {
		t.Fatalf("unexpected preview payload: %+v", prevResp.Data)
	}

	// 2b. Import endpoint creates product with auto-slug, auto-SKU, resolved category & brand!
	recImp := uploadMultipartFile(t, handler, token, "/api/v1/admin/data/products/import", "products-upload.xlsx", outBuf.Bytes())
	if recImp.Code != http.StatusOK {
		t.Fatalf("import xlsx expected 200, got %d: %s", recImp.Code, recImp.Body.String())
	}

	var imported models.Product
	if err := db.Where("name = ?", "Biến Tần Hybrid Excel Auto Key 12kW").First(&imported).Error; err != nil {
		t.Fatalf("expected imported product in DB: %v", err)
	}
	if imported.SKU == "" || imported.Slug == "" {
		t.Fatalf("expected auto-generated SKU and slug, got sku=%q slug=%q", imported.SKU, imported.Slug)
	}
	if imported.CategoryID != cat.ID {
		t.Fatalf("expected category ID %s, got %s", cat.ID, imported.CategoryID)
	}
	if imported.BrandID == nil || *imported.BrandID != brand.ID {
		t.Fatalf("expected brand ID %s, got %v", brand.ID, imported.BrandID)
	}
	if imported.PriceMin == nil || *imported.PriceMin != 22000000 || imported.ConsultURL == nil || *imported.ConsultURL != "https://zalo.me/0901234567" {
		t.Fatalf("expected pricing & consultUrl preserved from xlsx: %+v", imported)
	}

	// 3. Direct AdminCreateProduct without brandId must be rejected (brand required before product)
	noBrandBody := []byte(`{
		"name":"Tấm Pin Thiếu Hãng",
		"categoryId":"` + cat.ID + `",
		"summary":"Phải có thương hiệu trước khi tạo sản phẩm",
		"status":"published"
	}`)
	reqNoBrand := httptest.NewRequest(http.MethodPost, "/api/v1/admin/products", bytes.NewReader(noBrandBody))
	reqNoBrand.Header.Set("Authorization", "Bearer "+token)
	reqNoBrand.Header.Set("Content-Type", "application/json")
	recNoBrand := httptest.NewRecorder()
	handler.ServeHTTP(recNoBrand, reqNoBrand)
	if recNoBrand.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 when brandId is missing, got %d: %s", recNoBrand.Code, recNoBrand.Body.String())
	}

	// 4. Direct AdminCreateProduct with valid brandId and empty SKU & empty Slug auto-generates both
	createBody := []byte(`{
		"name":"Tấm Pin Tự Sinh SKU Và Slug 700W",
		"categoryId":"` + cat.ID + `",
		"brandId":"` + brand.ID + `",
		"summary":"Tóm tắt sản phẩm tự sinh SKU/Slug",
		"status":"published"
	}`)
	reqCreate := httptest.NewRequest(http.MethodPost, "/api/v1/admin/products", bytes.NewReader(createBody))
	reqCreate.Header.Set("Authorization", "Bearer "+token)
	reqCreate.Header.Set("Content-Type", "application/json")
	recCreate := httptest.NewRecorder()
	handler.ServeHTTP(recCreate, reqCreate)
	if recCreate.Code != http.StatusCreated {
		t.Fatalf("expected 201 for product with auto SKU & slug, got %d: %s", recCreate.Code, recCreate.Body.String())
	}
	var createdResp struct {
		Data models.Product `json:"data"`
	}
	if err := json.Unmarshal(recCreate.Body.Bytes(), &createdResp); err != nil {
		t.Fatalf("decode created product: %v", err)
	}
	if createdResp.Data.SKU == "" || createdResp.Data.Slug == "" || createdResp.Data.Status != "published" {
		t.Fatalf("expected auto SKU/slug and published status, got %+v", createdResp.Data)
	}
}
