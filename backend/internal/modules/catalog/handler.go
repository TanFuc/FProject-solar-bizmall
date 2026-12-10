package catalog

import (
	"bmsolar-backend/internal/common/keywords"
	"bmsolar-backend/internal/common/seoauto"
	"encoding/json"
	"fmt"
	"math"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	"bmsolar-backend/internal/common/errors"
	"bmsolar-backend/internal/common/id"
	"bmsolar-backend/internal/common/pagination"
	"bmsolar-backend/internal/common/richcontent"
	"bmsolar-backend/internal/common/slug"
	"bmsolar-backend/internal/config"
	"bmsolar-backend/internal/database/models"
	"bmsolar-backend/internal/modules/identity"
	"bmsolar-backend/internal/modules/media"

	"github.com/go-chi/chi/v5"
	"gorm.io/gorm"
)

type Handler struct {
	db  *gorm.DB
	cfg *config.Config
}

func NewHandler(db *gorm.DB, cfg *config.Config) *Handler {
	return &Handler{db: db, cfg: cfg}
}

func (h *Handler) RegisterRoutes(r chi.Router) {
	// Public catalog routes
	r.Get("/public/brands", h.GetPublicBrands)
	r.Get("/public/product-categories", h.GetPublicCategories)
	r.Get("/public/audiences", h.GetPublicAudiences)
	r.Get("/public/products", h.ListPublicProducts)
	r.Get("/public/products/{slug}", h.GetPublicProductDetail)
	r.Get("/public/turnkey-packages", h.GetPublicTurnkeyPackages)

	// Admin catalog routes
	r.Group(func(pr chi.Router) {
		pr.Use(identity.RequireAuth(h.cfg))

		// Categories
		pr.Get("/admin/product-categories", h.AdminListCategories)
		pr.Post("/admin/product-categories", h.AdminCreateCategory)
		pr.Put("/admin/product-categories/{id}", h.AdminUpdateCategory)
		pr.Delete("/admin/product-categories/{id}", h.AdminDeleteCategory)

		// Brands
		pr.Get("/admin/brands", h.AdminListBrands)
		pr.Post("/admin/brands", h.AdminCreateBrand)
		pr.Put("/admin/brands/{id}", h.AdminUpdateBrand)
		pr.Post("/admin/brands/{id}/publish-products", h.AdminPublishBrandProducts)
		pr.Delete("/admin/brands/{id}", h.AdminDeleteBrand)

		// Turnkey Packages
		pr.Get("/admin/turnkey-packages", h.AdminListTurnkeyPackages)
		pr.Post("/admin/turnkey-packages", h.AdminCreateTurnkeyPackage)
		pr.Put("/admin/turnkey-packages/{id}", h.AdminUpdateTurnkeyPackage)
		pr.Delete("/admin/turnkey-packages/{id}", h.AdminDeleteTurnkeyPackage)

		// Products
		pr.Get("/admin/products", h.AdminListProducts)
		pr.Post("/admin/products", h.AdminCreateProduct)
		pr.Get("/admin/products/{id}", h.AdminGetProduct)
		pr.Put("/admin/products/{id}", h.AdminUpdateProduct)
		pr.Delete("/admin/products/{id}", h.AdminDeleteProduct)
		pr.Post("/admin/products/{id}/publish", h.AdminPublishProduct)
		pr.Post("/admin/products/{id}/unpublish", h.AdminUnpublishProduct)
	})
}

// ---------------- Public Endpoints ----------------

type CategoryPublicDTO struct {
	models.ProductCategory
	ImageURL string `json:"imageUrl,omitempty"`
}
type AudiencePublicDTO struct {
	models.Audience
	ImageURL string `json:"imageUrl,omitempty"`
}

func (h *Handler) GetPublicCategories(w http.ResponseWriter, r *http.Request) {
	locale := r.URL.Query().Get("locale")
	var rows []models.ProductCategory
	if err := h.db.Where("status = 'published'").Order("sort_order asc").Find(&rows).Error; err != nil {
		errors.WriteJSON(w, r, errors.Internal("Failed to list categories"))
		return
	}
	mediaIDs := make([]string, 0, len(rows))
	for _, row := range rows {
		if row.MediaID != nil && *row.MediaID != "" {
			mediaIDs = append(mediaIDs, *row.MediaID)
		}
	}
	mediaURLMap, err := media.ResolvePublicURLsBatch(h.db, h.cfg, mediaIDs)
	if err != nil {
		errors.WriteJSON(w, r, errors.Internal("Failed to resolve category media"))
		return
	}
	out := make([]CategoryPublicDTO, 0, len(rows))
	for _, row := range rows {
		if row.English != nil {
			row.Name = models.ResolveLocalized(locale, row.Name, row.English.Title)
			desc := ""
			if row.Description != nil {
				desc = *row.Description
			}
			resolvedDesc := models.ResolveLocalized(locale, desc, row.English.Summary)
			if resolvedDesc != "" {
				row.Description = &resolvedDesc
			}
		}
		url := ""
		if row.MediaID != nil {
			url = mediaURLMap[*row.MediaID]
		}
		out = append(out, CategoryPublicDTO{ProductCategory: row, ImageURL: url})
	}
	w.Header().Set("Content-Type", "application/json")
	if err := json.NewEncoder(w).Encode(struct {
		Data []CategoryPublicDTO `json:"data"`
	}{out}); err != nil {
		return
	}
}
func (h *Handler) GetPublicAudiences(w http.ResponseWriter, r *http.Request) {
	var rows []models.Audience
	if err := h.db.Where("enabled = true").Order("sort_order asc").Find(&rows).Error; err != nil {
		errors.WriteJSON(w, r, errors.Internal("Failed to list audiences"))
		return
	}
	mediaIDs := make([]string, 0, len(rows))
	for _, row := range rows {
		if row.HeroMediaID != nil && *row.HeroMediaID != "" {
			mediaIDs = append(mediaIDs, *row.HeroMediaID)
		}
	}
	mediaURLMap, err := media.ResolvePublicURLsBatch(h.db, h.cfg, mediaIDs)
	if err != nil {
		errors.WriteJSON(w, r, errors.Internal("Failed to resolve audience media"))
		return
	}
	out := make([]AudiencePublicDTO, 0, len(rows))
	for _, row := range rows {
		url := ""
		if row.HeroMediaID != nil {
			url = mediaURLMap[*row.HeroMediaID]
		}
		out = append(out, AudiencePublicDTO{Audience: row, ImageURL: url})
	}
	w.Header().Set("Content-Type", "application/json")
	if err := json.NewEncoder(w).Encode(struct {
		Data []AudiencePublicDTO `json:"data"`
	}{out}); err != nil {
		return
	}
}

func collectProductBrandIDs(prod *models.Product) []string {
	seen := make(map[string]bool)
	out := make([]string, 0, 1+len(prod.Brands))
	if prod.BrandID != nil && strings.TrimSpace(*prod.BrandID) != "" {
		id := strings.TrimSpace(*prod.BrandID)
		seen[id] = true
		out = append(out, id)
	}
	for _, pb := range prod.Brands {
		id := strings.TrimSpace(pb.BrandID)
		if id != "" && !seen[id] {
			seen[id] = true
			out = append(out, id)
		}
	}
	return out
}

func resolveAndValidateProductBrands(db *gorm.DB, primary *string, extra []string) ([]string, string) {
	seen := make(map[string]bool)
	ordered := make([]string, 0, 1+len(extra))
	if primary != nil && strings.TrimSpace(*primary) != "" {
		id := strings.TrimSpace(*primary)
		seen[id] = true
		ordered = append(ordered, id)
	}
	for _, raw := range extra {
		id := strings.TrimSpace(raw)
		if id != "" && !seen[id] {
			seen[id] = true
			ordered = append(ordered, id)
		}
	}
	if len(ordered) == 0 {
		return nil, "Sản phẩm phải thuộc ít nhất 1 thương hiệu — vui lòng tạo hoặc chọn thương hiệu trước khi lưu sản phẩm"
	}
	var existingCount int64
	if err := db.Model(&models.Brand{}).Where("id IN ?", ordered).Count(&existingCount).Error; err != nil || int(existingCount) != len(ordered) {
		return nil, "Có thương hiệu không tồn tại — vui lòng tạo thương hiệu trước khi gắn cho sản phẩm"
	}
	return ordered, ""
}

func normalizePositiveInt64(v *int64) *int64 {
	if v == nil || *v <= 0 {
		return nil
	}
	val := *v
	return &val
}

func validateAndNormalizeProductPrices(priceMin, priceMax, originalPrice, salePrice **int64) string {
	*priceMin = normalizePositiveInt64(*priceMin)
	*priceMax = normalizePositiveInt64(*priceMax)
	*originalPrice = normalizePositiveInt64(*originalPrice)
	*salePrice = normalizePositiveInt64(*salePrice)

	if *priceMin != nil && *priceMax != nil && **priceMin > **priceMax {
		return "Giá thấp nhất không được lớn hơn giá cao nhất"
	}
	if *originalPrice != nil && *salePrice != nil && **salePrice > **originalPrice {
		return "Giá giảm phải nhỏ hơn hoặc bằng giá gốc"
	}
	return ""
}

func computeProductDiscountPercent(priceMin, priceMax, originalPrice, salePrice *int64) int {
	if originalPrice == nil || *originalPrice <= 0 {
		return 0
	}
	orig := *originalPrice
	var ref int64
	if salePrice != nil && *salePrice > 0 && *salePrice < orig {
		ref = *salePrice
	} else if priceMin != nil && *priceMin > 0 && *priceMin < orig {
		ref = *priceMin
	} else if priceMax != nil && *priceMax > 0 && *priceMax < orig {
		ref = *priceMax
	} else {
		return 0
	}
	pct := int(math.Round(float64(orig-ref) / float64(orig) * 100))
	if pct < 1 {
		pct = 1
	}
	if pct > 99 {
		pct = 99
	}
	return pct
}

func validateAndNormalizeConsultURL(raw **string) string {
	if raw == nil || *raw == nil {
		return ""
	}
	trimmed := strings.TrimSpace(**raw)
	if trimmed == "" {
		*raw = nil
		return ""
	}
	parsed, err := url.Parse(trimmed)
	if err != nil || (parsed.Scheme != "http" && parsed.Scheme != "https") || parsed.Host == "" {
		return "Đường link tư vấn phải bắt đầu bằng https:// hoặc http://"
	}
	*raw = &trimmed
	return ""
}

type ProductBrandRefDTO struct {
	ID   string `json:"id"`
	Slug string `json:"slug"`
	Name string `json:"name"`
}

type ProductCardDTO struct {
	HasEnglish      bool                 `json:"hasEnglish"`
	ID              string               `json:"id"`
	SKU             string               `json:"sku"`
	Slug            string               `json:"slug"`
	Name            string               `json:"name"`
	Summary         string               `json:"summary"`
	CategorySlug    string               `json:"categorySlug"`
	CategoryName    string               `json:"categoryName"`
	BrandID         *string              `json:"brandId,omitempty"`
	BrandSlug       *string              `json:"brandSlug,omitempty"`
	BrandName       *string              `json:"brandName,omitempty"`
	BrandIDs        []string             `json:"brandIds,omitempty"`
	Brands          []ProductBrandRefDTO `json:"brands,omitempty"`
	CoverURL        *string  `json:"coverUrl,omitempty"`
	PriceMin        *int64   `json:"priceMin,omitempty"`
	PriceMax        *int64   `json:"priceMax,omitempty"`
	OriginalPrice   *int64   `json:"originalPrice,omitempty"`
	SalePrice       *int64   `json:"salePrice,omitempty"`
	DiscountPercent   int      `json:"discountPercent,omitempty"`
	ConsultURL        *string  `json:"consultUrl,omitempty"`
	SpecificationJSON *string  `json:"specificationJson,omitempty"`
	Audiences         []string `json:"audiences"`
}

func (h *Handler) ListPublicProducts(w http.ResponseWriter, r *http.Request) {
	p := pagination.FromRequest(r)
	query := r.URL.Query()

	categorySlug := query.Get("category")
	audienceCode := query.Get("audience")
	brandSlug := query.Get("brand")
	search := query.Get("search")
	sortOption := query.Get("sort")

	dbQuery := h.db.Model(&models.Product{}).
		Preload("Category").
		Preload("Brand").
		Preload("Brands", func(tx *gorm.DB) *gorm.DB { return tx.Order("sort_order asc, brand_id asc") }).
		Preload("Brands.Brand").
		Preload("Audiences.Audience").
		Where("status = 'published' AND brand_id IS NOT NULL AND brand_id != '' AND brand_id IN (SELECT id FROM brands WHERE is_active = ?)", true)

	if categorySlug != "" {
		catSlugs := []string{categorySlug}
		switch categorySlug {
		case "pin-luu-tru-lithium":
			catSlugs = append(catSlugs, "all-in-one-dong-bo", "bess-luu-tru-lon")
		case "phu-kien-he-thong-khung":
			catSlugs = append(catSlugs, "phu-kien-solar")
		}
		dbQuery = dbQuery.Where("category_id IN (SELECT id FROM product_categories WHERE slug IN ?)", catSlugs)
	}

	if brandSlug != "" {
		dbQuery = dbQuery.Where(
			"(brand_id IN (SELECT id FROM brands WHERE slug = ? AND is_active = ?) OR id IN (SELECT pb.product_id FROM product_brands pb JOIN brands b ON pb.brand_id = b.id WHERE b.slug = ? AND b.is_active = ?))",
			brandSlug, true, brandSlug, true,
		)
	}

	if pMinStr := strings.TrimSpace(query.Get("priceMin")); pMinStr != "" {
		if pMin, err := strconv.ParseInt(pMinStr, 10, 64); err == nil && pMin >= 0 {
			dbQuery = dbQuery.Where("COALESCE(sale_price, price_max, price_min, original_price) >= ?", pMin)
		}
	}
	if pMaxStr := strings.TrimSpace(query.Get("priceMax")); pMaxStr != "" {
		if pMax, err := strconv.ParseInt(pMaxStr, 10, 64); err == nil && pMax > 0 {
			dbQuery = dbQuery.Where("COALESCE(sale_price, price_min, original_price, price_max) > 0 AND COALESCE(sale_price, price_min, original_price, price_max) <= ?", pMax)
		}
	}

	if audienceCode != "" {
		dbQuery = dbQuery.Where("id IN (SELECT product_id FROM product_audiences pa JOIN audiences a ON pa.audience_id = a.id WHERE a.code = ?)", audienceCode)
	}

	if search = strings.TrimSpace(search); search != "" {
		literal := strings.NewReplacer("!", "!!", "%", "!%", "_", "!_").Replace(strings.ToLower(search))
		searchTerm := "%" + literal + "%"
		dbQuery = dbQuery.Where("(LOWER(name) LIKE ? ESCAPE '!' OR LOWER(summary) LIKE ? ESCAPE '!' OR LOWER(sku) LIKE ? ESCAPE '!' OR brand_id IN (SELECT id FROM brands WHERE LOWER(name) LIKE ? ESCAPE '!'))", searchTerm, searchTerm, searchTerm, searchTerm)
	}

	switch sortOption {
	case "name_asc":
		dbQuery = dbQuery.Order("name asc")
	case "name_desc":
		dbQuery = dbQuery.Order("name desc")
	case "price_asc":
		dbQuery = dbQuery.Order("CASE WHEN COALESCE(sale_price, price_min, original_price, price_max) IS NULL THEN 1 ELSE 0 END asc, COALESCE(sale_price, price_min, original_price, price_max) asc, published_at desc")
	case "price_desc":
		dbQuery = dbQuery.Order("CASE WHEN COALESCE(sale_price, price_max, price_min, original_price) IS NULL THEN 1 ELSE 0 END asc, COALESCE(sale_price, price_max, price_min, original_price) desc, published_at desc")
	default:
		dbQuery = dbQuery.Order("published_at desc")
	}

	var total int64
	dbQuery.Count(&total)

	var products []models.Product
	if err := dbQuery.Offset(p.Offset).Limit(p.PageSize).Find(&products).Error; err != nil {
		errors.WriteJSON(w, r, errors.Internal("Failed to fetch products"))
		return
	}

	coverIDs := make([]string, 0, len(products))
	for _, prod := range products {
		if prod.CoverMediaID != nil && *prod.CoverMediaID != "" {
			coverIDs = append(coverIDs, *prod.CoverMediaID)
		}
	}
	coverMap, mediaErr := media.ResolvePublicURLsBatch(h.db, h.cfg, coverIDs)
	if mediaErr != nil {
		errors.WriteJSON(w, r, errors.Internal("Failed to resolve media"))
		return
	}

	cards := make([]ProductCardDTO, 0, len(products))
	for _, prod := range products {
		catSlug, catName := "", ""
		if prod.Category != nil {
			catSlug = prod.Category.Slug
			catName = prod.Category.Name
		}
		var brandID, brandSlug, brandName *string
		if prod.Brand != nil {
			bID := prod.Brand.ID
			bSlug := prod.Brand.Slug
			bName := prod.Brand.Name
			brandID = &bID
			brandSlug = &bSlug
			brandName = &bName
		}
		var coverURL *string
		if prod.CoverMediaID != nil {
			if url, ok := coverMap[*prod.CoverMediaID]; ok && url != "" {
				u := url
				coverURL = &u
			}
		}
		audCodes := make([]string, 0, len(prod.Audiences))
		for _, pa := range prod.Audiences {
			if pa.Audience != nil {
				audCodes = append(audCodes, pa.Audience.Code)
			}
		}

		locale := r.URL.Query().Get("locale")
		if prod.English != nil {
			prod.Name = models.ResolveLocalized(locale, prod.Name, prod.English.Title)
			prod.Summary = models.ResolveLocalized(locale, prod.Summary, prod.English.Summary)
		}
		if prod.Category != nil && prod.Category.English != nil {
			catName = models.ResolveLocalized(locale, catName, prod.Category.English.Title)
		}
		if prod.Brand != nil && prod.Brand.English != nil && brandName != nil {
			bn := models.ResolveLocalized(locale, *brandName, prod.Brand.English.Title)
			brandName = &bn
		}
		brandRefs := make([]ProductBrandRefDTO, 0, 1+len(prod.Brands))
		brandIDList := make([]string, 0, 1+len(prod.Brands))
		seenBrand := make(map[string]bool)
		if prod.Brand != nil && prod.Brand.IsActive {
			bLabel := prod.Brand.Name
			if prod.Brand.English != nil {
				bLabel = models.ResolveLocalized(locale, bLabel, prod.Brand.English.Title)
			}
			brandRefs = append(brandRefs, ProductBrandRefDTO{ID: prod.Brand.ID, Slug: prod.Brand.Slug, Name: bLabel})
			brandIDList = append(brandIDList, prod.Brand.ID)
			seenBrand[prod.Brand.ID] = true
		}
		for _, pb := range prod.Brands {
			if pb.Brand == nil || !pb.Brand.IsActive || seenBrand[pb.Brand.ID] {
				continue
			}
			bLabel := pb.Brand.Name
			if pb.Brand.English != nil {
				bLabel = models.ResolveLocalized(locale, bLabel, pb.Brand.English.Title)
			}
			brandRefs = append(brandRefs, ProductBrandRefDTO{ID: pb.Brand.ID, Slug: pb.Brand.Slug, Name: bLabel})
			brandIDList = append(brandIDList, pb.Brand.ID)
			seenBrand[pb.Brand.ID] = true
		}
		cards = append(cards, ProductCardDTO{
			HasEnglish:      prod.English.Available(),
			ID:              prod.ID,
			SKU:             prod.SKU,
			Slug:            prod.Slug,
			Name:            prod.Name,
			Summary:         prod.Summary,
			CategorySlug:    catSlug,
			CategoryName:    catName,
			BrandID:         brandID,
			BrandSlug:       brandSlug,
			BrandName:       brandName,
			BrandIDs:        brandIDList,
			Brands:          brandRefs,
			CoverURL:        coverURL,
			PriceMin:        prod.PriceMin,
			PriceMax:        prod.PriceMax,
			OriginalPrice:   prod.OriginalPrice,
			SalePrice:       prod.SalePrice,
			DiscountPercent:   computeProductDiscountPercent(prod.PriceMin, prod.PriceMax, prod.OriginalPrice, prod.SalePrice),
			ConsultURL:        prod.ConsultURL,
			SpecificationJSON: prod.SpecificationJSON,
			Audiences:         audCodes,
		})
	}

	// Fetch available filter options
	var activeCats []models.ProductCategory
	h.db.Where("status = 'published'").Find(&activeCats)
	var activeBrands []models.Brand
	h.db.Where("is_active = ?", true).Order("show_on_home desc, home_priority asc, name asc").Find(&activeBrands)
	var activeAudiences []models.Audience
	h.db.Where("enabled = true").Find(&activeAudiences)

	filters := map[string]any{
		"categories": activeCats,
		"brands":     activeBrands,
		"audiences":  activeAudiences,
	}

	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(pagination.PaginatedResponse[ProductCardDTO]{
		Data:    cards,
		Meta:    pagination.BuildMeta(int(total), p.Page, p.PageSize),
		Filters: filters,
	})
}

func (h *Handler) GetPublicProductDetail(w http.ResponseWriter, r *http.Request) {
	productSlug := chi.URLParam(r, "slug")

	var prod models.Product
	if err := h.db.
		Preload("Category").
		Preload("Brand").
		Preload("Brands", func(tx *gorm.DB) *gorm.DB { return tx.Order("sort_order asc, brand_id asc") }).
		Preload("Brands.Brand").
		Preload("Media", func(tx *gorm.DB) *gorm.DB { return tx.Order("sort_order, id") }).
		Preload("Audiences.Audience").
		Where("slug = ? AND status = 'published'", productSlug).
		First(&prod).Error; err != nil {
		errors.WriteJSON(w, r, errors.NotFound("Product not found or unpublished"))
		return
	}
	if prod.Brand == nil || !prod.Brand.IsActive {
		errors.WriteJSON(w, r, errors.NotFound("Product not found or brand is hidden"))
		return
	}

	var specs any
	if prod.SpecificationJSON != nil && *prod.SpecificationJSON != "" {
		_ = json.Unmarshal([]byte(*prod.SpecificationJSON), &specs)
	}

	var coverURL *string
	if prod.CoverMediaID != nil {
		url, mediaErr := media.ResolvePublicURL(h.db, h.cfg, *prod.CoverMediaID)
		if mediaErr != nil {
			errors.WriteJSON(w, r, errors.Internal("Failed to resolve media"))
			return
		}
		coverURL = &url
	}

	type ProductDetailResponse struct {
		DocumentJSON    string     `json:"documentJson,omitempty"`
		HasEnglish      bool       `json:"hasEnglish"`
		ID              string     `json:"id"`
		SKU             string     `json:"sku"`
		Slug            string     `json:"slug"`
		Name            string     `json:"name"`
		Summary         string     `json:"summary"`
		Description     string     `json:"description"`
		CoverURL        *string    `json:"coverUrl,omitempty"`
		PriceMin        *int64     `json:"priceMin,omitempty"`
		PriceMax        *int64     `json:"priceMax,omitempty"`
		OriginalPrice   *int64     `json:"originalPrice,omitempty"`
		SalePrice       *int64     `json:"salePrice,omitempty"`
		DiscountPercent int        `json:"discountPercent,omitempty"`
		ConsultURL      *string    `json:"consultUrl,omitempty"`
		Category        any        `json:"category,omitempty"`
		Brand           any        `json:"brand,omitempty"`
		Specifications  any        `json:"specifications,omitempty"`
		TabsJSON        *string    `json:"tabsJson,omitempty"`
		Audiences       []string   `json:"audiences"`
		Gallery         []string   `json:"gallery"`
		PublishedAt     *time.Time `json:"publishedAt,omitempty"`
	}

	audCodes := make([]string, 0, len(prod.Audiences))
	for _, pa := range prod.Audiences {
		if pa.Audience != nil {
			audCodes = append(audCodes, pa.Audience.Code)
		}
	}

	gallery := make([]string, 0, len(prod.Media))
	for _, m := range prod.Media {
		url, err := media.ResolvePublicURL(h.db, h.cfg, m.MediaID)
		if err != nil {
			errors.WriteJSON(w, r, errors.Internal("Failed to resolve media"))
			return
		}
		if url != "" {
			gallery = append(gallery, url)
		}
	}

	locale := r.URL.Query().Get("locale")
	if prod.English != nil {
		prod.Name = models.ResolveLocalized(locale, prod.Name, prod.English.Title)
		prod.Summary = models.ResolveLocalized(locale, prod.Summary, prod.English.Summary)
		prod.Description = models.ResolveLocalized(locale, prod.Description, prod.English.Body)
	}
	if prod.Category != nil && prod.Category.English != nil {
		prod.Category.Name = models.ResolveLocalized(locale, prod.Category.Name, prod.Category.English.Title)
	}
	if prod.Brand != nil && prod.Brand.English != nil {
		prod.Brand.Name = models.ResolveLocalized(locale, prod.Brand.Name, prod.Brand.English.Title)
	}
	resolvedContent, resolveErr := media.ResolveRichContent(h.db, h.cfg, prod.Description)
	if resolveErr != nil {
		errors.WriteJSON(w, r, errors.Internal("Failed to resolve document"))
		return
	}
	plainDescription, hasDocument := richcontent.PlainText(resolvedContent)
	var documentJSON string
	if hasDocument {
		documentJSON = resolvedContent
	}
	resp := ProductDetailResponse{
		HasEnglish:      prod.English.Available(),
		ID:              prod.ID,
		SKU:             prod.SKU,
		Slug:            prod.Slug,
		Name:            prod.Name,
		Summary:         prod.Summary,
		Description:     plainDescription,
		DocumentJSON:    documentJSON,
		CoverURL:        coverURL,
		PriceMin:        prod.PriceMin,
		PriceMax:        prod.PriceMax,
		OriginalPrice:   prod.OriginalPrice,
		SalePrice:       prod.SalePrice,
		DiscountPercent: computeProductDiscountPercent(prod.PriceMin, prod.PriceMax, prod.OriginalPrice, prod.SalePrice),
		ConsultURL:      prod.ConsultURL,
		Category:        prod.Category,
		Brand:           prod.Brand,
		Specifications:  specs,
		TabsJSON:        prod.TabsJSON,
		Audiences:       audCodes,
		Gallery:         gallery,
		PublishedAt:     prod.PublishedAt,
	}

	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{
		"data": resp,
	})
}

// ---------------- Admin Endpoints ----------------

type CategoryAdminDTO struct {
	models.ProductCategory
	ImageURL              string `json:"imageUrl,omitempty"`
	ProductCount          int64  `json:"productCount"`
	PublishedProductCount int64  `json:"publishedProductCount"`
	DraftProductCount     int64  `json:"draftProductCount"`
}

func (h *Handler) AdminListCategories(w http.ResponseWriter, r *http.Request) {
	var cats []models.ProductCategory
	h.db.Order("sort_order asc, name asc").Find(&cats)

	type catCountRow struct {
		CategoryID     string
		TotalCount     int64
		PublishedCount int64
	}
	var countRows []catCountRow
	h.db.Model(&models.Product{}).
		Select("category_id, COUNT(*) AS total_count, SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) AS published_count").
		Group("category_id").
		Scan(&countRows)
	countsByCat := make(map[string]catCountRow, len(countRows))
	for _, row := range countRows {
		countsByCat[row.CategoryID] = row
	}

	mediaIDs := make([]string, 0, len(cats))
	for _, c := range cats {
		if c.MediaID != nil && *c.MediaID != "" {
			mediaIDs = append(mediaIDs, *c.MediaID)
		}
	}
	mediaURLMap, _ := media.ResolvePublicURLsBatch(h.db, h.cfg, mediaIDs)

	out := make([]CategoryAdminDTO, 0, len(cats))
	for _, c := range cats {
		counts := countsByCat[c.ID]
		imgURL := ""
		if c.MediaID != nil && *c.MediaID != "" {
			imgURL = mediaURLMap[*c.MediaID]
		}
		out = append(out, CategoryAdminDTO{
			ProductCategory:       c,
			ImageURL:              imgURL,
			ProductCount:          counts.TotalCount,
			PublishedProductCount: counts.PublishedCount,
			DraftProductCount:     counts.TotalCount - counts.PublishedCount,
		})
	}

	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{"data": out})
}

func (h *Handler) AdminCreateCategory(w http.ResponseWriter, r *http.Request) {
	var c models.ProductCategory
	if err := json.NewDecoder(r.Body).Decode(&c); err != nil {
		errors.WriteJSON(w, r, errors.BadRequest("INVALID_JSON", "Malformed body"))
		return
	}
	enTitle := ""
	if c.English != nil {
		enTitle = strings.TrimSpace(c.English.Title)
	}
	if strings.TrimSpace(c.Name) == "" && enTitle == "" {
		errors.WriteJSON(w, r, errors.BadRequest("VALIDATION_ERROR", "Cần nhập tên danh mục (Tiếng Việt hoặc English)"))
		return
	}

	c.ID = id.New()
	if c.Slug == "" {
		c.Slug = slug.Make(models.ResolveLocalized("vi-VN", c.Name, enTitle))
	}
	if c.Locale == "" {
		c.Locale = "vi-VN"
	}
	if c.Status == "" {
		c.Status = "published"
	}

	if err := h.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(&c).Error; err != nil {
			return err
		}
		return keywords.Save(tx, "category", c.ID, c.Name, keywords.Optional(c.Description))
	}); err != nil {
		errors.WriteJSON(w, r, errors.Conflict("CATEGORY_EXISTS", "Category slug already exists"))
		return
	}

	seoauto.NotifyRevalidateAsync(h.cfg, seoauto.OutboxEvent{
		EventType:        "ContentPublished",
		ResourceType:     "product",
		ResourceID:       c.ID,
		CanonicalPath:    "/san-pham",
		PublicationState: c.Status,
	})

	w.WriteHeader(http.StatusCreated)
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{"data": c})
}

func (h *Handler) AdminUpdateCategory(w http.ResponseWriter, r *http.Request) {
	catID := chi.URLParam(r, "id")
	var existing models.ProductCategory
	if err := h.db.Where("id = ?", catID).First(&existing).Error; err != nil {
		errors.WriteJSON(w, r, errors.NotFound("Category not found"))
		return
	}

	if err := json.NewDecoder(r.Body).Decode(&existing); err != nil {
		errors.WriteJSON(w, r, errors.BadRequest("INVALID_JSON", "Malformed body"))
		return
	}
	existing.ID = catID
	existing.Name = strings.TrimSpace(existing.Name)
	enCatTitle := ""
	if existing.English != nil {
		enCatTitle = strings.TrimSpace(existing.English.Title)
	}
	if existing.Name == "" && enCatTitle == "" {
		errors.WriteJSON(w, r, errors.BadRequest("VALIDATION_ERROR", "Tên danh mục không được để trống (Tiếng Việt hoặc English)"))
		return
	}
	if strings.TrimSpace(existing.Slug) == "" {
		existing.Slug = slug.Make(models.ResolveLocalized("vi-VN", existing.Name, enCatTitle))
	}
	if existing.Locale == "" {
		existing.Locale = "vi-VN"
	}
	if existing.Status == "" {
		existing.Status = "published"
	}
	if err := h.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Save(&existing).Error; err != nil {
			return err
		}
		return keywords.Save(tx, "category", existing.ID, existing.Name, keywords.Optional(existing.Description))
	}); err != nil {
		errors.WriteJSON(w, r, errors.Conflict("CATEGORY_EXISTS", "Slug danh mục đã tồn tại hoặc không thể lưu"))
		return
	}

	seoauto.NotifyRevalidateAsync(h.cfg, seoauto.OutboxEvent{
		EventType:        "ContentUpdated",
		ResourceType:     "product",
		ResourceID:       existing.ID,
		CanonicalPath:    "/san-pham",
		PublicationState: existing.Status,
	})

	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{"data": existing})
}

func (h *Handler) AdminDeleteCategory(w http.ResponseWriter, r *http.Request) {
	catID := chi.URLParam(r, "id")
	var count int64
	h.db.Model(&models.Product{}).Where("category_id = ?", catID).Count(&count)
	if count > 0 {
		errors.WriteJSON(w, r, errors.Conflict("CATEGORY_IN_USE", "Không thể xóa danh mục đang có sản phẩm (hãy chuyển sản phẩm sang danh mục khác trước)"))
		return
	}

	h.db.Delete(&models.ProductCategory{}, "id = ?", catID)
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{"data": map[string]bool{"success": true}})
}

func (h *Handler) AdminListBrands(w http.ResponseWriter, r *http.Request) {
	var brands []models.Brand
	h.db.Order("is_active desc, show_on_home desc, home_priority asc, name asc").Find(&brands)

	type brandCountRow struct {
		BrandID string
		Status  string
		Count   int64
	}
	var countRows []brandCountRow
	h.db.Model(&models.Product{}).
		Select("brand_id, status, COUNT(*) as count").
		Where("brand_id IS NOT NULL AND brand_id != ''").
		Group("brand_id, status").
		Scan(&countRows)
	totalMap := make(map[string]int64)
	pubMap := make(map[string]int64)
	draftMap := make(map[string]int64)
	for _, row := range countRows {
		totalMap[row.BrandID] += row.Count
		if strings.EqualFold(strings.TrimSpace(row.Status), "published") {
			pubMap[row.BrandID] += row.Count
		} else {
			draftMap[row.BrandID] += row.Count
		}
	}

	logoIDs := make([]string, 0, len(brands))
	for i := range brands {
		if (brands[i].LogoURL == nil || strings.TrimSpace(*brands[i].LogoURL) == "") && brands[i].LogoMediaID != nil && *brands[i].LogoMediaID != "" {
			logoIDs = append(logoIDs, *brands[i].LogoMediaID)
		}
	}
	logoMap, _ := media.ResolvePublicURLsBatch(h.db, h.cfg, logoIDs)

	for i := range brands {
		brands[i].ProductCount = totalMap[brands[i].ID]
		brands[i].PublishedProductCount = pubMap[brands[i].ID]
		brands[i].DraftProductCount = draftMap[brands[i].ID]
		if (brands[i].LogoURL == nil || strings.TrimSpace(*brands[i].LogoURL) == "") && brands[i].LogoMediaID != nil {
			if resolved := logoMap[*brands[i].LogoMediaID]; resolved != "" {
				rURL := resolved
				brands[i].LogoURL = &rURL
			}
		}
	}

	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{"data": brands})
}

func (h *Handler) AdminCreateBrand(w http.ResponseWriter, r *http.Request) {
	var payload struct {
		models.Brand
		IsActive *bool `json:"isActive"`
	}
	if err := json.NewDecoder(r.Body).Decode(&payload); err != nil {
		errors.WriteJSON(w, r, errors.BadRequest("INVALID_JSON", "Malformed body"))
		return
	}
	b := payload.Brand
	if payload.IsActive == nil {
		b.IsActive = true
	} else {
		b.IsActive = *payload.IsActive
	}
	enBrandTitle := ""
	if b.English != nil {
		enBrandTitle = strings.TrimSpace(b.English.Title)
	}
	if strings.TrimSpace(b.Name) == "" && enBrandTitle == "" {
		errors.WriteJSON(w, r, errors.BadRequest("VALIDATION_ERROR", "Cần nhập tên thương hiệu (Tiếng Việt hoặc English)"))
		return
	}

	b.ID = id.New()
	if b.Slug == "" {
		b.Slug = slug.Make(models.ResolveLocalized("vi-VN", b.Name, enBrandTitle))
	}

	if err := h.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(&b).Error; err != nil {
			return err
		}
		return keywords.Save(tx, "brand", b.ID, b.Name, keywords.Optional(b.Description))
	}); err != nil {
		errors.WriteJSON(w, r, errors.Conflict("BRAND_EXISTS", "Brand slug already exists"))
		return
	}

	seoauto.NotifyRevalidateAsync(h.cfg, seoauto.OutboxEvent{
		EventType:        "ContentPublished",
		ResourceType:     "page",
		ResourceID:       b.ID,
		CanonicalPath:    "/",
		PublicationState: "published",
	})
	seoauto.NotifyRevalidateAsync(h.cfg, seoauto.OutboxEvent{
		EventType:        "ContentPublished",
		ResourceType:     "product",
		ResourceID:       b.ID,
		CanonicalPath:    "/san-pham",
		PublicationState: "published",
	})

	w.WriteHeader(http.StatusCreated)
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{"data": b})
}

func (h *Handler) AdminUpdateBrand(w http.ResponseWriter, r *http.Request) {
	brandID := chi.URLParam(r, "id")
	var existing models.Brand
	if err := h.db.Where("id = ?", brandID).First(&existing).Error; err != nil {
		errors.WriteJSON(w, r, errors.NotFound("Brand not found"))
		return
	}

	_ = json.NewDecoder(r.Body).Decode(&existing)
	existing.ID = brandID
	if existing.ShowOnHome && existing.HomePriority <= 0 {
		existing.HomePriority = 1
	}
	if err := h.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Save(&existing).Error; err != nil {
			return err
		}
		return keywords.Save(tx, "brand", existing.ID, existing.Name, keywords.Optional(existing.Description))
	}); err != nil {
		errors.WriteJSON(w, r, errors.Internal("Failed to save content"))
		return
	}

	seoauto.NotifyRevalidateAsync(h.cfg, seoauto.OutboxEvent{
		EventType:        "ContentUpdated",
		ResourceType:     "page",
		ResourceID:       existing.ID,
		CanonicalPath:    "/",
		PublicationState: "published",
	})
	seoauto.NotifyRevalidateAsync(h.cfg, seoauto.OutboxEvent{
		EventType:        "ContentUpdated",
		ResourceType:     "product",
		ResourceID:       existing.ID,
		CanonicalPath:    "/san-pham",
		PublicationState: "published",
	})

	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{"data": existing})
}

func (h *Handler) AdminPublishBrandProducts(w http.ResponseWriter, r *http.Request) {
	brandID := chi.URLParam(r, "id")
	var brand models.Brand
	if err := h.db.Where("id = ?", brandID).First(&brand).Error; err != nil {
		errors.WriteJSON(w, r, errors.NotFound("Brand not found"))
		return
	}
	now := time.Now().UTC()
	res := h.db.Model(&models.Product{}).
		Where("brand_id = ? AND status != ?", brandID, "published").
		Updates(map[string]any{"status": "published", "published_at": now})
	if res.Error != nil {
		errors.WriteJSON(w, r, errors.Internal("Failed to publish brand products"))
		return
	}
	seoauto.NotifyRevalidateAsync(h.cfg, seoauto.OutboxEvent{
		EventType:        "ContentPublished",
		ResourceType:     "page",
		ResourceID:       brand.ID,
		CanonicalPath:    "/",
		PublicationState: "published",
	})
	seoauto.NotifyRevalidateAsync(h.cfg, seoauto.OutboxEvent{
		EventType:        "ContentPublished",
		ResourceType:     "product",
		ResourceID:       brand.ID,
		CanonicalPath:    "/san-pham",
		PublicationState: "published",
	})
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{
		"data": map[string]any{
			"brandId":  brandID,
			"affected": res.RowsAffected,
		},
	})
}

func (h *Handler) AdminDeleteBrand(w http.ResponseWriter, r *http.Request) {
	brandID := chi.URLParam(r, "id")
	var prodCount int64
	if err := h.db.Model(&models.Product{}).Where("brand_id = ?", brandID).Count(&prodCount).Error; err == nil && prodCount > 0 {
		errors.WriteJSON(w, r, errors.Conflict("BRAND_IN_USE", fmt.Sprintf("Không thể xóa thương hiệu vì còn %d sản phẩm thuộc hãng này. Vui lòng chuyển hãng hoặc xóa sản phẩm trước.", prodCount)))
		return
	}
	h.db.Delete(&models.Brand{}, "id = ?", brandID)

	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{"data": map[string]bool{"success": true}})
}

func (h *Handler) AdminListProducts(w http.ResponseWriter, r *http.Request) {
	p := pagination.FromRequest(r)

	var total int64
	h.db.Model(&models.Product{}).Count(&total)

	var products []models.Product
	h.db.Preload("Category").Preload("Brand").Preload("Brands", func(tx *gorm.DB) *gorm.DB { return tx.Order("sort_order asc, brand_id asc") }).Preload("Brands.Brand").Preload("Media", func(tx *gorm.DB) *gorm.DB { return tx.Order("sort_order, id") }).
		Order("CASE WHEN status = 'published' THEN 0 ELSE 1 END asc, created_at desc").Offset(p.Offset).Limit(p.PageSize).Find(&products)

	adminCoverIDs := make([]string, 0, len(products))
	for index := range products {
		if products[index].CoverMediaID != nil && *products[index].CoverMediaID != "" {
			adminCoverIDs = append(adminCoverIDs, *products[index].CoverMediaID)
		}
	}
	adminCoverMap, coverErr := media.ResolvePublicURLsBatch(h.db, h.cfg, adminCoverIDs)
	if coverErr != nil {
		errors.WriteJSON(w, r, errors.Internal("Failed to resolve cover media"))
		return
	}

	for index := range products {
		row := &products[index]
		row.BrandIDs = collectProductBrandIDs(row)
		if row.CoverMediaID != nil {
			row.CoverMediaURL = adminCoverMap[*row.CoverMediaID]
		}
	}

	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(pagination.PaginatedResponse[models.Product]{
		Data: products,
		Meta: pagination.BuildMeta(int(total), p.Page, p.PageSize),
	})
}

type AdminCreateProductRequest struct {
	English           *models.EnglishContent `json:"english"`
	SKU               string                 `json:"sku"`
	Name              string                 `json:"name"`
	Slug              string                 `json:"slug"`
	CategoryID        string                 `json:"categoryId"`
	BrandID           *string                `json:"brandId"`
	BrandIDs          []string               `json:"brandIds"`
	Summary           string                 `json:"summary"`
	Description       string                 `json:"description"`
	CoverMediaID      *string                `json:"coverMediaId"`
	PriceMin          *int64                 `json:"priceMin"`
	PriceMax          *int64                 `json:"priceMax"`
	OriginalPrice     *int64                 `json:"originalPrice"`
	SalePrice         *int64                 `json:"salePrice"`
	ConsultURL        *string                `json:"consultUrl"`
	SpecificationJSON *string                `json:"specificationJson"`
	TabsJSON          *string                `json:"tabsJson"`
	Status            string                 `json:"status"`
	AudienceCodes     []string               `json:"audienceCodes"`
	MediaIDs          []string               `json:"mediaIds"`
}

func (h *Handler) AdminCreateProduct(w http.ResponseWriter, r *http.Request) {
	var req AdminCreateProductRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		errors.WriteJSON(w, r, errors.BadRequest("INVALID_JSON", "Malformed body"))
		return
	}

	if err := richcontent.Validate(req.Description, req.English.ContentBody()); err != nil {
		errors.WriteJSON(w, r, errors.Unprocessable("INVALID_DOCUMENT", err.Error()))
		return
	}

	req.SKU = strings.TrimSpace(req.SKU)
	req.Name = strings.TrimSpace(req.Name)
	enProdTitle, enProdSummary := "", ""
	if req.English != nil {
		enProdTitle = strings.TrimSpace(req.English.Title)
		enProdSummary = strings.TrimSpace(req.English.Summary)
	}
	effectiveName := models.ResolveLocalized("vi-VN", req.Name, enProdTitle)
	effectiveSummary := models.ResolveLocalized("vi-VN", req.Summary, enProdSummary)
	if effectiveName == "" || req.CategoryID == "" || effectiveSummary == "" {
		errors.WriteJSON(w, r, errors.BadRequest("VALIDATION_ERROR", "name, categoryId, and summary are required (VI or EN)"))
		return
	}
	validBrandIDs, brandErr := resolveAndValidateProductBrands(h.db, req.BrandID, req.BrandIDs)
	if brandErr != "" {
		errors.WriteJSON(w, r, errors.BadRequest("BRAND_REQUIRED", brandErr))
		return
	}
	primaryBrandID := validBrandIDs[0]
	req.BrandID = &primaryBrandID
	req.BrandIDs = validBrandIDs
	if priceErr := validateAndNormalizeProductPrices(&req.PriceMin, &req.PriceMax, &req.OriginalPrice, &req.SalePrice); priceErr != "" {
		errors.WriteJSON(w, r, errors.BadRequest("INVALID_PRICE", priceErr))
		return
	}
	if urlErr := validateAndNormalizeConsultURL(&req.ConsultURL); urlErr != "" {
		errors.WriteJSON(w, r, errors.BadRequest("INVALID_CONSULT_URL", urlErr))
		return
	}

	prodID := id.New()
	// Slug always auto-generated from product name when omitted
	pSlug := strings.TrimSpace(req.Slug)
	if pSlug == "" {
		pSlug = slug.Make(effectiveName)
	}
	// SKU can be manual or auto-generated when omitted
	if req.SKU == "" {
		base := strings.ToUpper(strings.ReplaceAll(pSlug, "-", ""))
		if len(base) > 12 {
			base = base[:12]
		}
		if base == "" {
			base = "PROD"
		}
		req.SKU = "BM-" + base + "-" + strings.ToUpper(prodID[len(prodID)-4:])
	}

	status := "draft"
	var pubAt *time.Time
	if strings.EqualFold(strings.TrimSpace(req.Status), "published") {
		status = "published"
		now := time.Now().UTC()
		pubAt = &now
	}

	prod := models.Product{
		English:           req.English,
		ID:                prodID,
		SKU:               req.SKU,
		Slug:              pSlug,
		Name:              req.Name,
		CategoryID:        req.CategoryID,
		BrandID:           req.BrandID,
		Summary:           req.Summary,
		Description:       req.Description,
		CoverMediaID:      req.CoverMediaID,
		PriceMin:          req.PriceMin,
		PriceMax:          req.PriceMax,
		OriginalPrice:     req.OriginalPrice,
		SalePrice:         req.SalePrice,
		ConsultURL:        req.ConsultURL,
		SpecificationJSON: req.SpecificationJSON,
		TabsJSON:          req.TabsJSON,
		Status:            status,
		PublishedAt:       pubAt,
	}

	err := h.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(&prod).Error; err != nil {
			return err
		}

		for _, code := range req.AudienceCodes {
			var aud models.Audience
			if tx.Where("code = ?", code).First(&aud).Error == nil {
				tx.Create(&models.ProductAudience{ProductID: prodID, AudienceID: aud.ID})
			}
		}

		for idx, bID := range req.BrandIDs {
			pb := models.ProductBrand{ProductID: prodID, BrandID: bID, SortOrder: idx}
			if err := tx.Create(&pb).Error; err != nil {
				return err
			}
			prod.Brands = append(prod.Brands, pb)
		}
		prod.BrandIDs = req.BrandIDs

		for idx, mID := range req.MediaIDs {
			row := models.ProductMedia{
				ID:        id.New(),
				ProductID: prodID,
				MediaID:   mID,
				SortOrder: idx,
			}
			if err := tx.Create(&row).Error; err != nil {
				return err
			}
			prod.Media = append(prod.Media, row)
		}
		if err := keywords.Save(tx, "product", prod.ID, prod.Name, prod.SKU, prod.Summary, keywords.Document(prod.Description)); err != nil {
			return err
		}
		if err := seoauto.SyncMetadata(tx, h.cfg, seoauto.SyncInput{
			EntityKind:    "product",
			EntityID:      prod.ID,
			Title:         prod.Name,
			Description:   prod.Summary,
			BodyText:      prod.Description,
			CanonicalPath: "/san-pham/" + prod.Slug,
			Published:     prod.Status == "published",
			OgMediaID:     prod.CoverMediaID,
		}); err != nil {
			return err
		}
		return identity.AuditContentWrite(tx, r.Context(), "create", "product", prod.ID)
	})

	if err != nil {
		errors.WriteJSON(w, r, errors.Conflict("PRODUCT_EXISTS", "SKU or Slug already exists"))
		return
	}

	if prod.Status == "published" {
		seoauto.NotifyRevalidateAsync(h.cfg, seoauto.OutboxEvent{
			EventType:        "ContentPublished",
			ResourceType:     "product",
			ResourceID:       prod.ID,
			CanonicalPath:    "/san-pham/" + prod.Slug,
			PublicationState: "published",
		})
	}

	w.WriteHeader(http.StatusCreated)
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{"data": prod})
}

func (h *Handler) AdminGetProduct(w http.ResponseWriter, r *http.Request) {
	prodID := chi.URLParam(r, "id")
	var prod models.Product
	if err := h.db.Preload("Category").Preload("Brand").Preload("Brands", func(tx *gorm.DB) *gorm.DB { return tx.Order("sort_order asc, brand_id asc") }).Preload("Brands.Brand").Preload("Media").Preload("Audiences.Audience").
		Where("id = ?", prodID).First(&prod).Error; err != nil {
		errors.WriteJSON(w, r, errors.NotFound("Product not found"))
		return
	}
	prod.BrandIDs = collectProductBrandIDs(&prod)

	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{"data": prod})
}

func (h *Handler) AdminUpdateProduct(w http.ResponseWriter, r *http.Request) {
	prodID := chi.URLParam(r, "id")
	var prod models.Product
	if err := h.db.Where("id = ?", prodID).First(&prod).Error; err != nil {
		errors.WriteJSON(w, r, errors.NotFound("Product not found"))
		return
	}

	update := struct {
		*models.Product
		MediaIDs *[]string `json:"mediaIds"`
		BrandIDs *[]string `json:"brandIds"`
	}{Product: &prod}
	if err := json.NewDecoder(r.Body).Decode(&update); err != nil {
		errors.WriteJSON(w, r, errors.BadRequest("INVALID_JSON", "Malformed body"))
		return
	}
	if err := richcontent.Validate(prod.Description, prod.English.ContentBody()); err != nil {
		errors.WriteJSON(w, r, errors.Unprocessable("INVALID_DOCUMENT", err.Error()))
		return
	}
	var extraBrandIDs []string
	if update.BrandIDs != nil {
		extraBrandIDs = *update.BrandIDs
	}
	validBrandIDs, brandErr := resolveAndValidateProductBrands(h.db, prod.BrandID, extraBrandIDs)
	if brandErr != "" {
		errors.WriteJSON(w, r, errors.BadRequest("BRAND_REQUIRED", brandErr))
		return
	}
	primaryBrandID := validBrandIDs[0]
	prod.BrandID = &primaryBrandID
	prod.BrandIDs = validBrandIDs
	if priceErr := validateAndNormalizeProductPrices(&prod.PriceMin, &prod.PriceMax, &prod.OriginalPrice, &prod.SalePrice); priceErr != "" {
		errors.WriteJSON(w, r, errors.BadRequest("INVALID_PRICE", priceErr))
		return
	}
	if urlErr := validateAndNormalizeConsultURL(&prod.ConsultURL); urlErr != "" {
		errors.WriteJSON(w, r, errors.BadRequest("INVALID_CONSULT_URL", urlErr))
		return
	}
	prod.ID = prodID
	if update.MediaIDs != nil {
		seen := make(map[string]bool)
		for _, mediaID := range *update.MediaIDs {
			if mediaID == "" || seen[mediaID] {
				errors.WriteJSON(w, r, errors.BadRequest("INVALID_GALLERY", "Gallery images must be distinct media IDs"))
				return
			}
			seen[mediaID] = true
		}
		if len(seen) > 12 {
			errors.WriteJSON(w, r, errors.BadRequest("INVALID_GALLERY", "Select at most 12 images"))
			return
		}
		if len(seen) > 0 {
			var total int64
			if err := h.db.Model(&models.MediaAsset{}).Where("id IN ? AND status = ?", *update.MediaIDs, "ready").Count(&total).Error; err != nil {
				errors.WriteJSON(w, r, errors.Internal("Failed to check gallery images"))
				return
			}
			if int64(len(seen)) != total {
				errors.WriteJSON(w, r, errors.BadRequest("INVALID_GALLERY", "A gallery image does not exist"))
				return
			}
		}
	}
	if err := h.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Omit("Media", "Brands").Save(&prod).Error; err != nil {
			return err
		}
		if err := tx.Where("product_id = ?", prodID).Delete(&models.ProductBrand{}).Error; err != nil {
			return err
		}
		prod.Brands = nil
		for idx, bID := range validBrandIDs {
			pb := models.ProductBrand{ProductID: prodID, BrandID: bID, SortOrder: idx}
			if err := tx.Create(&pb).Error; err != nil {
				return err
			}
			prod.Brands = append(prod.Brands, pb)
		}
		if update.MediaIDs != nil {
			var previous []models.ProductMedia
			if err := tx.Where("product_id = ?", prodID).Find(&previous).Error; err != nil {
				return err
			}
			byMediaID := make(map[string]models.ProductMedia, len(previous))
			for _, row := range previous {
				byMediaID[row.MediaID] = row
			}
			prod.Media = nil
			for index, mediaID := range *update.MediaIDs {
				row, exists := byMediaID[mediaID]
				if !exists {
					row = models.ProductMedia{ID: id.New(), ProductID: prodID, MediaID: mediaID}
				}
				row.SortOrder = index
				if err := tx.Save(&row).Error; err != nil {
					return err
				}
				prod.Media = append(prod.Media, row)
				delete(byMediaID, mediaID)
			}
			for _, row := range byMediaID {
				if err := tx.Delete(&row).Error; err != nil {
					return err
				}
			}
		}
		if err := keywords.Save(tx, "product", prod.ID, prod.Name, prod.SKU, prod.Summary, keywords.Document(prod.Description)); err != nil {
			return err
		}
		if err := seoauto.SyncMetadata(tx, h.cfg, seoauto.SyncInput{
			EntityKind:    "product",
			EntityID:      prod.ID,
			Title:         prod.Name,
			Description:   prod.Summary,
			BodyText:      prod.Description,
			CanonicalPath: "/san-pham/" + prod.Slug,
			Published:     prod.Status == "published",
			OgMediaID:     prod.CoverMediaID,
		}); err != nil {
			return err
		}
		return identity.AuditContentWrite(tx, r.Context(), "update", "product", prod.ID)
	}); err != nil {
		errors.WriteJSON(w, r, errors.Internal("Failed to save content"))
		return
	}

	seoauto.NotifyRevalidateAsync(h.cfg, seoauto.OutboxEvent{
		EventType:        "ContentUpdated",
		ResourceType:     "product",
		ResourceID:       prod.ID,
		CanonicalPath:    "/san-pham/" + prod.Slug,
		PublicationState: prod.Status,
	})

	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{"data": prod})
}

func (h *Handler) AdminDeleteProduct(w http.ResponseWriter, r *http.Request) {
	prodID := chi.URLParam(r, "id")
	var prod models.Product
	_ = h.db.Select("id", "slug").Where("id = ?", prodID).First(&prod).Error
	h.db.Where("product_id = ?", prodID).Delete(&models.ProductMedia{})
	h.db.Where("product_id = ?", prodID).Delete(&models.ProductAudience{})
	h.db.Delete(&models.Product{}, "id = ?", prodID)

	if prod.Slug != "" {
		seoauto.NotifyRevalidateAsync(h.cfg, seoauto.OutboxEvent{
			EventType:        "ContentUnpublished",
			ResourceType:     "product",
			ResourceID:       prodID,
			CanonicalPath:    "/san-pham/" + prod.Slug,
			PublicationState: "unpublished",
		})
	}

	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{"data": map[string]bool{"success": true}})
}

func (h *Handler) AdminPublishProduct(w http.ResponseWriter, r *http.Request) {
	prodID := chi.URLParam(r, "id")
	now := time.Now().UTC()

	if err := h.db.Model(&models.Product{}).Where("id = ?", prodID).Updates(map[string]any{
		"status":       "published",
		"published_at": &now,
	}).Error; err != nil {
		errors.WriteJSON(w, r, errors.Internal("Failed to publish product"))
		return
	}

	var prod models.Product
	if err := h.db.Where("id = ?", prodID).First(&prod).Error; err == nil {
		_ = seoauto.SyncMetadata(h.db, h.cfg, seoauto.SyncInput{
			EntityKind:    "product",
			EntityID:      prod.ID,
			Title:         prod.Name,
			Description:   prod.Summary,
			BodyText:      prod.Description,
			CanonicalPath: "/san-pham/" + prod.Slug,
			Published:     true,
			OgMediaID:     prod.CoverMediaID,
		})
		seoauto.NotifyRevalidateAsync(h.cfg, seoauto.OutboxEvent{
			EventType:        "ContentPublished",
			ResourceType:     "product",
			ResourceID:       prod.ID,
			CanonicalPath:    "/san-pham/" + prod.Slug,
			PublicationState: "published",
		})
	}

	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{
		"data": map[string]string{
			"id":     prodID,
			"status": "published",
		},
	})
}

func (h *Handler) AdminUnpublishProduct(w http.ResponseWriter, r *http.Request) {
	prodID := chi.URLParam(r, "id")

	if err := h.db.Model(&models.Product{}).Where("id = ?", prodID).Update("status", "draft").Error; err != nil {
		errors.WriteJSON(w, r, errors.Internal("Failed to unpublish product"))
		return
	}

	var prod models.Product
	if err := h.db.Where("id = ?", prodID).First(&prod).Error; err == nil {
		_ = seoauto.SyncMetadata(h.db, h.cfg, seoauto.SyncInput{
			EntityKind:    "product",
			EntityID:      prod.ID,
			Title:         prod.Name,
			Description:   prod.Summary,
			BodyText:      prod.Description,
			CanonicalPath: "/san-pham/" + prod.Slug,
			Published:     false,
			OgMediaID:     prod.CoverMediaID,
		})
		seoauto.NotifyRevalidateAsync(h.cfg, seoauto.OutboxEvent{
			EventType:        "ContentUnpublished",
			ResourceType:     "product",
			ResourceID:       prod.ID,
			CanonicalPath:    "/san-pham/" + prod.Slug,
			PublicationState: "unpublished",
		})
	}

	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{
		"data": map[string]string{
			"id":     prodID,
			"status": "draft",
		},
	})
}

type BrandPublicDTO struct {
	ID               string `json:"id"`
	Slug             string `json:"slug"`
	Name             string `json:"name"`
	LogoURL          string `json:"logoUrl,omitempty"`
	Origin           string `json:"origin,omitempty"`
	FoundedYear      string `json:"foundedYear,omitempty"`
	Revenue          string `json:"revenue,omitempty"`
	Markets          string `json:"markets,omitempty"`
	IsEuropean       bool   `json:"isEuropean,omitempty"`
	ShowOnHome       bool   `json:"showOnHome,omitempty"`
	HomePriority     int    `json:"homePriority,omitempty"`
	HomeProductLimit int    `json:"homeProductLimit,omitempty"`
	Description      string `json:"description,omitempty"`
	ProductCount     int64  `json:"productCount,omitempty"`
}

func (h *Handler) GetPublicBrands(w http.ResponseWriter, r *http.Request) {
	locale := r.URL.Query().Get("locale")
	categorySlug := strings.TrimSpace(r.URL.Query().Get("category"))
	query := h.db.Model(&models.Brand{}).Where("brands.is_active = ?", true)
	if categorySlug != "" {
		published := h.db.Model(&models.Product{}).Select("brand_id").
			Joins("JOIN product_categories ON product_categories.id = products.category_id").
			Where("products.status = ? AND product_categories.status = ? AND product_categories.slug = ?", "published", "published", categorySlug)
		query = query.Where("brands.id IN (?)", published)
	}
	var rows []models.Brand
	if err := query.Order("show_on_home desc, home_priority asc, name asc").Find(&rows).Error; err != nil {
		errors.WriteJSON(w, r, errors.Internal("Failed to list brands"))
		return
	}
	brandLogoIDs := make([]string, 0, len(rows))
	for _, row := range rows {
		if (row.LogoURL == nil || strings.TrimSpace(*row.LogoURL) == "") && row.LogoMediaID != nil && *row.LogoMediaID != "" {
			brandLogoIDs = append(brandLogoIDs, *row.LogoMediaID)
		}
	}
	brandLogoMap, logoErr := media.ResolvePublicURLsBatch(h.db, h.cfg, brandLogoIDs)
	if logoErr != nil {
		errors.WriteJSON(w, r, errors.Internal("Failed to resolve brand logo"))
		return
	}

	result := make([]BrandPublicDTO, 0, len(rows))
	for _, row := range rows {
		logoURL := ""
		if row.LogoURL != nil && strings.TrimSpace(*row.LogoURL) != "" {
			logoURL = strings.TrimSpace(*row.LogoURL)
		}
		if logoURL == "" && row.LogoMediaID != nil {
			logoURL = brandLogoMap[*row.LogoMediaID]
		}
		var count int64
		cntQ := h.db.Model(&models.Product{}).
			Where("status = ? AND (brand_id = ? OR id IN (SELECT product_id FROM product_brands WHERE brand_id = ?))", "published", row.ID, row.ID)
		if categorySlug != "" {
			cntQ = cntQ.Joins("JOIN product_categories ON product_categories.id = products.category_id").
				Where("product_categories.slug = ?", categorySlug)
		}
		cntQ.Count(&count)

		desc := ""
		if row.Description != nil {
			desc = *row.Description
		}
		nameVal, originVal, revVal, mktVal := row.Name, row.Origin, row.Revenue, row.Markets
		if row.English != nil {
			nameVal = models.ResolveLocalized(locale, row.Name, row.English.Title)
			originVal = models.ResolveLocalized(locale, row.Origin, row.English.Origin)
			revVal = models.ResolveLocalized(locale, row.Revenue, row.English.Revenue)
			mktVal = models.ResolveLocalized(locale, row.Markets, row.English.Markets)
			desc = models.ResolveLocalized(locale, desc, row.English.Summary)
		}
		homeLimit := row.HomeProductLimit
		if homeLimit <= 0 {
			homeLimit = 4
		}
		result = append(result, BrandPublicDTO{
			ID:               row.ID,
			Slug:             row.Slug,
			Name:             nameVal,
			LogoURL:          logoURL,
			Origin:           originVal,
			FoundedYear:      row.FoundedYear,
			Revenue:          revVal,
			Markets:          mktVal,
			IsEuropean:       row.IsEuropean,
			ShowOnHome:       row.ShowOnHome,
			HomePriority:     row.HomePriority,
			HomeProductLimit: homeLimit,
			Description:      desc,
			ProductCount:     count,
		})
	}
	w.Header().Set("Content-Type", "application/json")
	if err := json.NewEncoder(w).Encode(struct {
		Data []BrandPublicDTO `json:"data"`
	}{result}); err != nil {
		return
	}
}
