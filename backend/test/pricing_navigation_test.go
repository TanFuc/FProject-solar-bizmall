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
	const directory = "/gia-thiet-bi/danh-muc/"
	var reference models.NavigationItem
	if err := db.First(&reference, "label = ? AND target_ref LIKE ?", "AIKO Solar", directory+"%").Error; err != nil {
		t.Fatal(err)
	}
	var stellar models.NavigationItem
	if err := db.First(&stellar, "parent_id = ? AND label = ?", reference.ID, "Stellar Series").Error; err != nil {
		t.Fatal(err)
	}
	request("PUT", "/admin/navigation/items/"+reference.ID,
		[]byte(`{"label":"AIKO reference","href":"https://vietnamsolar.vn/thuong-hieu/aiko/","imageUrl":"/images/custom-aiko.png","parentId":"`+*reference.ParentID+`"}`),
		http.StatusOK)
	request("PUT", "/admin/navigation/items/"+stellar.ID,
		[]byte(`{"label":"Stellar Series","href":"https://vietnamsolar.vn/stellar-series/","imageUrl":"https://vietnamsolar.vn/stellar.png","parentId":"`+reference.ID+`"}`),
		http.StatusOK)
	if err := seed.PricingCatalog(db, cfg); err != nil {
		t.Fatal(err)
	}
	shell := request("GET", "/public/site-shell", nil, http.StatusOK)
	if !bytes.Contains(shell, []byte(`"targetRef":"`+directory+reference.ID+`"`)) ||
		!bytes.Contains(shell, []byte(`"targetRef":"`+directory+stellar.ID+`"`)) ||
		!bytes.Contains(shell, []byte(`"label":"AIKO reference"`)) ||
		!bytes.Contains(shell, []byte(`"imageUrl":"/images/custom-aiko.png"`)) ||
		bytes.Contains(shell, []byte("vietnamsolar.vn")) {
		t.Fatal("reseeding must migrate old external entries and preserve local admin edits")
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
	request("PUT", path, []byte(`{"label":"Updated","href":"/updated","priceText":"Liên hệ","quoteVnd":12000000}`), http.StatusOK)
	shell = request("GET", "/public/site-shell", nil, http.StatusOK)
	if !bytes.Contains(shell, []byte(`"priceText":"Liên hệ"`)) || !bytes.Contains(shell, []byte(`"quoteVnd":12000000`)) {
		t.Fatal("updated price is missing from the public navigation")
	}
	// Verify Admin can configure a header item's external redirect URL and visibility dynamically
	request("PUT", path, []byte(`{"label":"Dự án","href":"https://bizmallgroup.com/","visibility":"all"}`), http.StatusOK)
	shell = request("GET", "/public/site-shell", nil, http.StatusOK)
	if !bytes.Contains(shell, []byte(`"targetKind":"externalUrl"`)) || !bytes.Contains(shell, []byte(`"externalUrl":"https://bizmallgroup.com/"`)) {
		t.Fatal("external navigation URL is missing from public site-shell")
	}
	request("PUT", path, []byte(`{"label":"Dự án","href":"/du-an","visibility":"hidden"}`), http.StatusOK)
	shell = request("GET", "/public/site-shell", nil, http.StatusOK)
	if !bytes.Contains(shell, []byte(`"visibility":"hidden"`)) || !bytes.Contains(shell, []byte(`"targetRef":"/du-an"`)) {
		t.Fatal("updated visibility or internal route is missing from public site-shell")
	}
	request("DELETE", path, nil, http.StatusNoContent)
	tree = request("GET", "/admin/navigation", nil, http.StatusOK)
	if bytes.Contains(tree, []byte("/test/three")) || bytes.Contains(tree, []byte("/test/four")) {
		t.Fatal("deleting the parent left a visible descendant")
	}
}

func TestPricingExamplesSeedSearchableProductDetails(t *testing.T) {
	app, db, _ := setupTestApp(t)
	if err := seed.Pricing(db); err != nil {
		t.Fatal(err)
	}
	for range 2 {
		if err := seed.CatalogPreview(db); err != nil {
			t.Fatal(err)
		}
	}
	get := func(path string) []byte {
		t.Helper()
		response := httptest.NewRecorder()
		app.ServeHTTP(response, httptest.NewRequest(http.MethodGet, "/api/v1/public"+path, nil))
		if response.Code != http.StatusOK {
			t.Fatalf("GET %s returned %d: %s", path, response.Code, response.Body.String())
		}
		return response.Body.Bytes()
	}
	catalog := get("/products?category=goi-lap-dat&pageSize=12")
	if count := bytes.Count(catalog, []byte(`"slug":"preview-goi-`)); count != 7 {
		t.Fatalf("expected seven seeded packages after reseeding, got %d", count)
	}
	for _, fixture := range []struct{ slug, spec string }{
		{"preview-goi-ho-gia-dinh-5kwp", `"capacityKwp":"5"`},
		{"preview-aiko-stellar", `"wattage":"650"`},
		{"preview-bess", `"capacityKWh":"120"`},
	} {
		detail := get("/products/" + fixture.slug)
		if !bytes.Contains(detail, []byte(fixture.spec)) ||
			!bytes.Contains(detail, []byte(`"documentJson":`)) ||
			!bytes.Contains(detail, []byte(`"coverUrl":`)) {
			t.Fatalf("seeded detail lacks specs, rich content, or cover: %s", fixture.slug)
		}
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
