package test

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"bmsolar-backend/internal/database/models"
	"bmsolar-backend/internal/database/seed"
)

func TestPricingSeedAndHeaderEditing(t *testing.T) {
	app, db, cfg := setupTestApp(t)
	token := getAdminToken(t, app)
	for range 2 {
		if err := seed.Pricing(db); err != nil {
			t.Fatal(err)
		}
		if err := seed.PricingCatalog(db, cfg); err != nil {
			t.Fatal(err)
		}
	}
	request := func(method, path string, body []byte, status int) []byte {
		t.Helper()
		req := httptest.NewRequest(method, "/api/v1"+path, bytes.NewReader(body))
		req.Header.Set("Authorization", "Bearer "+token)
		rec := httptest.NewRecorder()
		app.ServeHTTP(rec, req)
		if rec.Code != status {
			t.Fatalf("%s %s returned %d: %s", method, path, rec.Code, rec.Body.String())
		}
		return rec.Body.Bytes()
	}
	request("GET", "/public/pages/gia-lap-tron-goi", nil, http.StatusOK)
	request("GET", "/public/pages/gia-thiet-bi", nil, http.StatusOK)
	tree := request("GET", "/admin/navigation", nil, http.StatusOK)
	if bytes.Count(tree, []byte(`"targetRef":"/gia-thiet-bi"`)) != 1 {
		t.Fatal("pricing seed should create exactly one equipment menu")
	}
	if bytes.Count(tree, []byte(`"priceText":"3–4 kWp"`)) != 2 {
		t.Fatal("expect one reference capacity in each household profile after reseeding")
	}
	created := request("POST", "/admin/navigation/items", []byte(`{"label":"Test","href":"/test"}`), http.StatusCreated)
	var response struct{ Data struct{ ID string } }
	if err := json.Unmarshal(created, &response); err != nil || response.Data.ID == "" {
		t.Fatalf("invalid create response: %s", created)
	}
	path := "/admin/navigation/items/" + response.Data.ID
	parentID := response.Data.ID
	child := request("POST", "/admin/navigation/items", []byte(`{"label":"Level two","href":"/test/two","parentId":"`+parentID+`"}`), http.StatusCreated)
	if err := json.Unmarshal(child, &response); err != nil || response.Data.ID == "" || response.Data.ID == parentID {
		t.Fatalf("invalid submenu response: %s", child)
	}
	levelTwo := response.Data.ID
	third := request("POST", "/admin/navigation/items", []byte(`{"label":"Level three","href":"/test/three","parentId":"`+levelTwo+`"}`), http.StatusCreated)
	if err := json.Unmarshal(third, &response); err != nil || response.Data.ID == "" || response.Data.ID == levelTwo {
		t.Fatalf("invalid group response: %s", third)
	}
	levelThree := response.Data.ID
	fourth := request("POST", "/admin/navigation/items", []byte(`{"label":"Level four","href":"/test/four","parentId":"`+levelThree+`"}`), http.StatusCreated)
	if err := json.Unmarshal(fourth, &response); err != nil || response.Data.ID == "" || response.Data.ID == levelThree {
		t.Fatalf("invalid fourth-level response: %s", fourth)
	}
	request("POST", "/admin/navigation/items", []byte(`{"label":"Level five","href":"/test/five","parentId":"`+response.Data.ID+`"}`), http.StatusBadRequest)
	request("PUT", "/admin/navigation/items/"+levelThree, []byte(`{"label":"Renamed group","href":"/test/three","parentId":"`+levelTwo+`"}`), http.StatusOK)
	request("PUT", path, []byte(`{"label":"Updated","href":"/updated","priceText":"Liên hệ"}`), http.StatusOK)
	shell := request("GET", "/public/site-shell", nil, http.StatusOK)
	if !bytes.Contains(shell, []byte(`"priceText":"Liên hệ"`)) {
		t.Fatal("updated price is missing from the public navigation")
	}
	request("DELETE", path, nil, http.StatusNoContent)
	tree = request("GET", "/admin/navigation", nil, http.StatusOK)
	if bytes.Contains(tree, []byte("/test/three")) || bytes.Contains(tree, []byte("/test/four")) {
		t.Fatal("deleting the parent left a visible descendant")
	}
}

func TestAboutDetailsAddsOnePublishedRevision(t *testing.T) {
	_, db, _ := setupTestApp(t)
	page := models.Page{ID: "about-seed-test", PageKey: "about", RouteSlug: "/gioi-thieu", Locale: "vi-VN", Title: "Giới thiệu", PublicationState: "published"}
	if err := db.Create(&page).Error; err != nil {
		t.Fatal(err)
	}
	revision := models.PageRevision{ID: "about-original-revision", PageID: page.ID, RevisionNo: 1, BlocksJSON: `[{"id":"original"}]`}
	if err := db.Create(&revision).Error; err != nil {
		t.Fatal(err)
	}
	if err := db.Model(&page).Updates(models.Page{PublishedRevisionID: &revision.ID, CurrentDraftRevisionID: &revision.ID}).Error; err != nil {
		t.Fatal(err)
	}
	for range 2 {
		if err := seed.AboutDetails(db); err != nil {
			t.Fatal(err)
		}
	}
	var updated models.PageRevision
	if err := db.Where("page_id = ?", page.ID).Order("revision_no DESC").First(&updated).Error; err != nil {
		t.Fatal(err)
	}
	if updated.RevisionNo != 2 || !bytes.Contains([]byte(updated.BlocksJSON), []byte("original")) ||
		!bytes.Contains([]byte(updated.BlocksJSON), []byte("about_service_details")) {
		t.Fatalf("expected a single new revision containing both sections")
	}
}
