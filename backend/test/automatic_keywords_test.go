package test

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"bmsolar-backend/internal/database/models"
)

func TestAutomaticKeywordsFollowProductWrites(t *testing.T) {
	app, db, _ := setupTestApp(t)
	token := getAdminToken(t, app)
	var category models.ProductCategory
	if err := db.First(&category).Error; err != nil {
		t.Fatal(err)
	}
	var brand models.Brand
	if err := db.First(&brand).Error; err != nil {
		t.Fatal(err)
	}
	write := func(method, path, body string) *httptest.ResponseRecorder {
		req := httptest.NewRequest(method, path, bytes.NewBufferString(body))
		req.Header.Set("Authorization", "Bearer "+token)
		req.Header.Set("Content-Type", "application/json")
		response := httptest.NewRecorder()
		app.ServeHTTP(response, req)
		return response
	}
	input, err := json.Marshal(map[string]string{
		"name": "Inverter thử nghiệm", "sku": "AUTO-KEY-1", "slug": "automatic-keyword-test",
		"categoryId": category.ID, "brandId": brand.ID, "summary": "Điện mặt trời gia đình", "description": "",
	})
	if err != nil {
		t.Fatal(err)
	}
	created := write("POST", "/api/v1/admin/products", string(input))
	if created.Code != http.StatusCreated {
		t.Fatalf("create: %d %s", created.Code, created.Body.String())
	}
	var product models.Product
	if err := db.First(&product, "sku = ?", "AUTO-KEY-1").Error; err != nil {
		t.Fatal(err)
	}
	var suggestion models.KeywordSuggestion
	if err := db.First(&suggestion, "entity_kind = ? AND entity_id = ?", "product", product.ID).Error; err != nil {
		t.Fatal(err)
	}
	if len(suggestion.Keywords) == 0 || len(suggestion.Hashtags) == 0 || suggestion.Title != product.Name {
		t.Fatal("create did not persist automatic suggestions")
	}
	product.Name = "Inverter đã cập nhật"
	body, err := json.Marshal(product)
	if err != nil {
		t.Fatal(err)
	}
	updated := write("PUT", "/api/v1/admin/products/"+product.ID, string(body))
	if updated.Code != http.StatusOK {
		t.Fatalf("update: %d %s", updated.Code, updated.Body.String())
	}
	if err := db.First(&suggestion, "entity_kind = ? AND entity_id = ?", "product", product.ID).Error; err != nil {
		t.Fatal(err)
	}
	if suggestion.Title != product.Name || suggestion.Keywords[0] != product.Name {
		t.Fatal("suggestions were not refreshed")
	}
	list := write("GET", "/api/v1/admin/seo/automatic-keywords", "")
	if list.Code != http.StatusOK || !bytes.Contains(list.Body.Bytes(), []byte(product.Name)) {
		t.Fatalf("list: %d", list.Code)
	}
	if err := db.Exec("CREATE TRIGGER reject_keyword_write BEFORE INSERT ON keyword_suggestions BEGIN SELECT RAISE(ABORT, 'test keyword write failure'); END").Error; err != nil {
		t.Fatal(err)
	}
	product.Name = "Must roll back"
	body, err = json.Marshal(product)
	if err != nil {
		t.Fatal(err)
	}
	failed := write("PUT", "/api/v1/admin/products/"+product.ID, string(body))
	if failed.Code != http.StatusInternalServerError {
		t.Fatalf("failed suggestion write: %d", failed.Code)
	}
	var persisted models.Product
	if err := db.First(&persisted, "id = ?", product.ID).Error; err != nil {
		t.Fatal(err)
	}
	if persisted.Name == product.Name {
		t.Fatal("content write escaped the failed transaction")
	}
}
