package adminops

import (
	"bytes"
	"encoding/csv"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strconv"
	"strings"
	"time"

	"bmsolar-backend/internal/common/errors"
	"bmsolar-backend/internal/common/id"
	"bmsolar-backend/internal/common/seoauto"
	"bmsolar-backend/internal/common/slug"
	"bmsolar-backend/internal/config"
	"bmsolar-backend/internal/database/models"
	"bmsolar-backend/internal/modules/identity"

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
	r.Group(func(admin chi.Router) {
		admin.Use(identity.RequireAuth(h.cfg))
		admin.Get("/admin/data/{entity}/template", h.DownloadTemplate)
		admin.Get("/admin/data/{entity}/export", h.ExportData)
		admin.Post("/admin/data/{entity}/preview", h.PreviewImport)
		admin.Post("/admin/data/{entity}/import", h.ImportData)
		admin.Post("/admin/data/{entity}/bulk", h.BulkAction)
	})
}

type entitySpec struct {
	Headers []string
	Sample  []map[string]any
}

var entitySpecs = map[string]entitySpec{
	"products": {
		Headers: []string{"sku", "slug", "name", "categorySlug", "brandSlug", "brandName", "priceMin", "priceMax", "originalPrice", "salePrice", "consultUrl", "summary", "description", "status", "coverUrl", "specificationJson"},
		Sample: []map[string]any{
			{
				"sku":               "BM-AIKO-650W-SAMPLE",
				"slug":              "tam-pin-aiko-650w-mau",
				"name":              "Tấm Pin AIKO N-Type ABC 650Wp (Mẫu)",
				"categorySlug":      "tam-pin-nang-luong-mat-troi",
				"brandSlug":         "aiko",
				"brandName":         "AIKO Solar",
				"priceMin":          2850000,
				"priceMax":          3450000,
				"originalPrice":     3800000,
				"salePrice":         2950000,
				"consultUrl":        "",
				"summary":           "Tấm pin hiệu suất cao 24.2%, bảo hành 15 năm vật lý và 30 năm hiệu suất.",
				"description":       "Mô tả chi tiết tấm pin AIKO N-Type ABC công suất 650Wp.",
				"status":            "published",
				"coverUrl":          "/images/designs/cat-panel.png",
				"specificationJson": `{"power":"650Wp","efficiency":"24.2%","warranty":"15 năm vật lý / 30 năm hiệu suất"}`,
			},
		},
	},
	"product_categories": {
		Headers: []string{"slug", "name", "description", "sortOrder", "status"},
		Sample: []map[string]any{
			{
				"slug":        "bo-toi-uu-cong-suat-optimizer",
				"name":        "Bộ Tối Ưu Công Suất (Optimizer)",
				"description": "Thiết bị tối ưu sản lượng từng tấm pin khi mái bị che bóng và ngắt nhanh an toàn cháy nổ.",
				"sortOrder":   25,
				"status":      "published",
			},
		},
	},
	"brands": {
		Headers: []string{"slug", "name", "logoUrl", "origin", "foundedYear", "revenue", "markets", "isEuropean", "description"},
		Sample: []map[string]any{
			{
				"slug":        "sma-solar",
				"name":        "SMA Solar",
				"logoUrl":     "/images/brands/fimer.webp",
				"origin":      "Đức",
				"foundedYear": "1981",
				"revenue":     "~1,9 tỷ EUR",
				"markets":     "190+ quốc gia",
				"isEuropean":  "true",
				"description": "Biến tần hòa lưới và hybrid chuẩn kỹ thuật Đức cho dân dụng & công nghiệp.",
			},
		},
	},
	"turnkey_packages": {
		Headers: []string{"slug", "billTier", "billLabel", "systemType", "badgeLabel", "title", "priceVnd", "capacityLabel", "dailyYield", "monthlySavings", "paybackYears", "lifespan", "legalNote", "configDetails", "sortOrder", "status"},
		Sample: []map[string]any{
			{
				"slug":           "goi-mau-5kw-hoa-luoi",
				"billTier":       "2-3-trieu",
				"billLabel":      "2 - 3 triệu",
				"systemType":     "on_grid",
				"badgeLabel":     "HỆ HÒA LƯỚI",
				"title":          "Hệ thống Điện Mặt Trời 5 kWp Hòa lưới (Mẫu)",
				"priceVnd":       62000000,
				"capacityLabel":  "5 kWp",
				"dailyYield":     "20 - 24 kWh/ngày",
				"monthlySavings": "2,1 triệu/tháng",
				"paybackYears":   "3.0 - 3.5 năm",
				"lifespan":       "25+ năm",
				"legalNote":      "Thực hiện thông báo theo Nghị định 58/2025",
				"configDetails":  "8 tấm pin AIKO 620Wp;Biến tần Hybrid 5kW;Tủ điện AC/DC chống sét lan truyền;Thi công trọn gói chuẩn EPC",
				"sortOrder":      10,
				"status":         "published",
			},
		},
	},
	"projects": {
		Headers: []string{"slug", "title", "projectTypeSlug", "provinceCode", "summary", "status"},
		Sample: []map[string]any{
			{
				"slug":            "du-an-nha-xuong-100kwp-mau",
				"title":           "Hệ Thống Điện Mặt Trời 100kWp Nhà Xưởng Bình Định (Mẫu)",
				"projectTypeSlug": "industrial",
				"provinceCode":    "binh-dinh",
				"summary":         "Lắp đặt trọn gói 100kWp giúp tiết kiệm 35% chi phí điện giờ cao điểm cho nhà xưởng.",
				"status":          "published",
			},
		},
	},
	"articles": {
		Headers: []string{"slug", "title", "excerpt", "body", "status"},
		Sample: []map[string]any{
			{
				"slug":    "huong-dan-chon-bien-tan-hybrid-2026",
				"title":   "Hướng dẫn chọn biến tần Hybrid phù hợp cho gia đình năm 2026",
				"excerpt": "So sánh công suất, hiệu suất chuyển đổi, thời gian chuyển mạch UPS và pin lưu trữ đi kèm.",
				"body":    "Nội dung hướng dẫn lựa chọn biến tần Hybrid cho gia đình theo mức hóa đơn điện hàng tháng.",
				"status":  "published",
			},
		},
	},
	"solutions": {
		Headers: []string{"slug", "title", "subtitle", "audienceCode", "capacityRange", "heroImage", "monthlySavings", "roiYears", "warrantyPeriod", "overview", "benefits", "status", "sortOrder"},
		Sample: []map[string]any{
			{
				"slug":           "giai-phap-biet-thu-cao-cap",
				"title":          "Giải Pháp Điện Mặt Trời Biệt Thự Cao Cấp",
				"subtitle":       "Thẩm mỹ đen tuyền Full Black kết hợp pin lưu trữ dự phòng 24/7.",
				"audienceCode":   "household",
				"capacityRange":  "10kWp - 20kWp",
				"heroImage":      "/images/designs/hero-giai-phap.png",
				"monthlySavings": "5 - 10 triệu / tháng",
				"roiYears":       "3.5 - 4.5 năm",
				"warrantyPeriod": "25 năm hiệu suất tấm pin",
				"overview":       "Thiết kế riêng cho biệt thự cần tính thẩm mỹ cao và điện dự phòng liên tục.",
				"benefits":       "Giảm 80% hóa đơn điện;Tự động chuyển nguồn < 10ms khi mất điện;Giám sát trên điện thoại 24/7",
				"status":         "published",
				"sortOrder":      10,
			},
		},
	},
	"branches": {
		Headers: []string{"code", "slug", "name", "provinceName", "streetAddress", "phone", "email", "zalo", "isHeadquarters", "isActive", "sortOrder"},
		Sample: []map[string]any{
			{
				"code":           "BM-DN",
				"slug":           "chi-nhanh-da-nang",
				"name":           "Chi Nhánh BM SOLAR Đà Nẵng",
				"provinceName":   "Đà Nẵng",
				"streetAddress":  "128 Nguyễn Văn Linh, Hải Châu, Đà Nẵng",
				"phone":          "0905 123 456",
				"email":          "danang@bmsolar.vn",
				"zalo":           "0905123456",
				"isHeadquarters": "false",
				"isActive":       "true",
				"sortOrder":      5,
			},
		},
	},
	"contact_channels": {
		Headers: []string{"branchCode", "type", "label", "target", "icon", "accentColor", "sortOrder", "enabled"},
		Sample: []map[string]any{
			{
				"branchCode":  "",
				"type":        "zalo",
				"label":       "Zalo Kỹ Thuật 24/7",
				"target":      "0901234567",
				"icon":        "zalo",
				"accentColor": "#0068FF",
				"sortOrder":   10,
				"enabled":     "true",
			},
		},
	},
	"leads": {
		Headers: []string{"refCode", "name", "phone", "email", "message", "sourcePage", "status"},
		Sample: []map[string]any{
			{
				"refCode":    "BM-LEAD-SAMPLE-01",
				"name":       "Nguyễn Văn A",
				"phone":      "0909123456",
				"email":      "khachhang@example.com",
				"message":    "Cần tư vấn lắp đặt hệ thống 8kWp có lưu trữ tại Quy Nhơn.",
				"sourcePage": "/gia-lap-tron-goi",
				"status":     "new",
			},
		},
	},
	"assistant_configs": {
		Headers: []string{"locale", "targetKind", "targetKey", "enabled", "title", "intro", "question", "answer", "publish"},
		Sample: []map[string]any{
			{
				"locale":     "vi-VN",
				"targetKind": "path",
				"targetKey":  "/du-an",
				"enabled":    "true",
				"title":      "Trợ lý BM SOLAR",
				"intro":      "Bạn đang xem các dự án điện mặt trời thực tế do BM SOLAR triển khai.",
				"question":   "BM SOLAR thi công dự án ở những tỉnh thành nào?",
				"answer":     "BM SOLAR triển khai khảo sát và thi công trọn gói trên toàn quốc với hệ thống chi nhánh Bắc - Trung - Nam.",
				"publish":    "true",
			},
		},
	},
}

func normalizeEntity(raw string) string {
	s := strings.ToLower(strings.TrimSpace(raw))
	s = strings.ReplaceAll(s, "-", "_")
	switch s {
	case "product", "products":
		return "products"
	case "product_category", "product_categories", "category", "categories":
		return "product_categories"
	case "brand", "brands":
		return "brands"
	case "turnkey_package", "turnkey_packages", "packages":
		return "turnkey_packages"
	case "project", "projects":
		return "projects"
	case "article", "articles":
		return "articles"
	case "solution", "solutions":
		return "solutions"
	case "branch", "branches":
		return "branches"
	case "contact_channel", "contact_channels", "channels":
		return "contact_channels"
	case "lead", "leads":
		return "leads"
	case "assistant", "assistant_config", "assistant_configs":
		return "assistant_configs"
	default:
		return ""
	}
}

func writeCSVResponse(w http.ResponseWriter, filename string, headers []string, rows []map[string]any) {
	var buf bytes.Buffer
	// UTF-8 BOM for Microsoft Excel Vietnamese compatibility
	buf.Write([]byte{0xEF, 0xBB, 0xBF})
	cw := csv.NewWriter(&buf)
	_ = cw.Write(headers)
	for _, row := range rows {
		rec := make([]string, len(headers))
		for i, col := range headers {
			if val, ok := row[col]; ok && val != nil {
				rec[i] = fmt.Sprintf("%v", val)
			}
		}
		_ = cw.Write(rec)
	}
	cw.Flush()

	w.Header().Set("Content-Type", "text/csv; charset=utf-8")
	w.Header().Set("Content-Disposition", fmt.Sprintf(`attachment; filename="%s"`, filename))
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(buf.Bytes())
}

func writeJSONDownload(w http.ResponseWriter, filename string, rows []map[string]any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Content-Disposition", fmt.Sprintf(`attachment; filename="%s"`, filename))
	w.WriteHeader(http.StatusOK)
	enc := json.NewEncoder(w)
	enc.SetIndent("", "  ")
	_ = enc.Encode(map[string]any{"items": rows})
}

func (h *Handler) DownloadTemplate(w http.ResponseWriter, r *http.Request) {
	entity := normalizeEntity(chi.URLParam(r, "entity"))
	spec, ok := entitySpecs[entity]
	if !ok {
		errors.WriteJSON(w, r, errors.BadRequest("INVALID_ENTITY", "Unsupported admin data entity"))
		return
	}
	format := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("format")))
	if format == "xlsx" || format == "excel" {
		if err := h.writeExcelWorkbook(w, fmt.Sprintf("bmsolar-%s-template.xlsx", entity), entity, nil, true); err != nil {
			errors.WriteJSON(w, r, errors.Internal("Failed to build Excel template: "+err.Error()))
		}
		return
	}
	if format == "json" {
		writeJSONDownload(w, fmt.Sprintf("bmsolar-%s-template.json", entity), spec.Sample)
		return
	}
	writeCSVResponse(w, fmt.Sprintf("bmsolar-%s-template.csv", entity), spec.Headers, spec.Sample)
}

func (h *Handler) ExportData(w http.ResponseWriter, r *http.Request) {
	entity := normalizeEntity(chi.URLParam(r, "entity"))
	spec, ok := entitySpecs[entity]
	if !ok {
		errors.WriteJSON(w, r, errors.BadRequest("INVALID_ENTITY", "Unsupported admin data entity"))
		return
	}

	rows, err := h.queryExportRows(entity)
	if err != nil {
		errors.WriteJSON(w, r, errors.Internal("Failed to export data: "+err.Error()))
		return
	}

	format := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("format")))
	if format == "xlsx" || format == "excel" {
		if err := h.writeExcelWorkbook(w, fmt.Sprintf("bmsolar-%s-export.xlsx", entity), entity, rows, false); err != nil {
			errors.WriteJSON(w, r, errors.Internal("Failed to build Excel export: "+err.Error()))
		}
		return
	}
	if format == "json" {
		writeJSONDownload(w, fmt.Sprintf("bmsolar-%s-export.json", entity), rows)
		return
	}
	writeCSVResponse(w, fmt.Sprintf("bmsolar-%s-export.csv", entity), spec.Headers, rows)
}

func (h *Handler) queryExportRows(entity string) ([]map[string]any, error) {
	rows := []map[string]any{}
	switch entity {
	case "products":
		var list []models.Product
		if err := h.db.Preload("Category").Preload("Brand").Order("created_at DESC").Find(&list).Error; err != nil {
			return nil, err
		}
		for _, p := range list {
			catSlug, catKey, brandSlug, brandName, brandKey, specs := "", "", "", "", "", ""
			if p.Category != nil {
				catSlug = p.Category.Slug
				catKey = fmt.Sprintf("%s | %s", p.Category.Slug, p.Category.Name)
			}
			if p.Brand != nil {
				brandSlug = p.Brand.Slug
				brandName = p.Brand.Name
				brandKey = fmt.Sprintf("%s | %s", p.Brand.Slug, p.Brand.Name)
			}
			if p.SpecificationJSON != nil {
				specs = *p.SpecificationJSON
			}
			var priceMinVal, priceMaxVal, origPriceVal, salePriceVal any = "", "", "", ""
			if p.PriceMin != nil && *p.PriceMin > 0 {
				priceMinVal = *p.PriceMin
			}
			if p.PriceMax != nil && *p.PriceMax > 0 {
				priceMaxVal = *p.PriceMax
			}
			if p.OriginalPrice != nil && *p.OriginalPrice > 0 {
				origPriceVal = *p.OriginalPrice
			}
			if p.SalePrice != nil && *p.SalePrice > 0 {
				salePriceVal = *p.SalePrice
			}
			consultURL := ""
			if p.ConsultURL != nil {
				consultURL = *p.ConsultURL
			}
			rows = append(rows, map[string]any{
				"sku": p.SKU, "slug": p.Slug, "name": p.Name,
				"categorySlug": catSlug, "categoryKey": catKey,
				"brandSlug": brandSlug, "brandName": brandName, "brandKey": brandKey,
				"priceMin": priceMinVal, "priceMax": priceMaxVal,
				"originalPrice": origPriceVal, "salePrice": salePriceVal,
				"consultUrl": consultURL,
				"summary": p.Summary, "description": p.Description, "status": p.Status,
				"coverUrl": p.CoverMediaURL, "specificationJson": specs,
			})
		}
	case "product_categories":
		var list []models.ProductCategory
		if err := h.db.Order("sort_order ASC, name ASC").Find(&list).Error; err != nil {
			return nil, err
		}
		for _, c := range list {
			desc := ""
			if c.Description != nil {
				desc = *c.Description
			}
			rows = append(rows, map[string]any{
				"slug": c.Slug, "name": c.Name, "description": desc,
				"sortOrder": c.SortOrder, "status": c.Status,
			})
		}
	case "brands":
		var list []models.Brand
		if err := h.db.Order("name ASC").Find(&list).Error; err != nil {
			return nil, err
		}
		for _, b := range list {
			logo, desc := "", ""
			if b.LogoURL != nil {
				logo = *b.LogoURL
			}
			if b.Description != nil {
				desc = *b.Description
			}
			rows = append(rows, map[string]any{
				"slug": b.Slug, "name": b.Name, "logoUrl": logo,
				"origin": b.Origin, "foundedYear": b.FoundedYear, "revenue": b.Revenue,
				"markets": b.Markets, "isEuropean": strconv.FormatBool(b.IsEuropean), "description": desc,
			})
		}
	case "turnkey_packages":
		var list []models.TurnkeyPackage
		if err := h.db.Order("sort_order ASC").Find(&list).Error; err != nil {
			return nil, err
		}
		for _, p := range list {
			rows = append(rows, map[string]any{
				"slug": p.Slug, "billTier": p.BillTier, "billLabel": p.BillLabel,
				"systemType": p.SystemType, "badgeLabel": p.BadgeLabel, "title": p.Title,
				"priceVnd": p.PriceVND, "capacityLabel": p.CapacityLabel, "dailyYield": p.DailyYield,
				"monthlySavings": p.MonthlySavings, "paybackYears": p.PaybackYears, "lifespan": p.Lifespan,
				"legalNote": p.LegalNote, "configDetails": p.ConfigDetailsJSON,
				"sortOrder": p.SortOrder, "status": p.Status,
			})
		}
	case "projects":
		var list []models.Project
		if err := h.db.Preload("ProjectType").Preload("Province").Order("created_at DESC").Find(&list).Error; err != nil {
			return nil, err
		}
		for _, p := range list {
			ptSlug, ptKey, provCode, provKey := "", "", "", ""
			if p.ProjectType != nil {
				ptSlug = p.ProjectType.Slug
				ptKey = fmt.Sprintf("%s | %s", p.ProjectType.Slug, p.ProjectType.Name)
			}
			if p.Province != nil {
				provCode = p.Province.Code
				provKey = fmt.Sprintf("%s | %s", p.Province.Code, p.Province.Name)
			}
			rows = append(rows, map[string]any{
				"slug": p.Slug, "title": p.Title,
				"projectTypeSlug": ptSlug, "projectTypeKey": ptKey,
				"provinceCode": provCode, "provinceKey": provKey,
				"summary": p.Summary, "status": p.Status,
			})
		}
	case "articles":
		var list []models.Article
		if err := h.db.Order("created_at DESC").Find(&list).Error; err != nil {
			return nil, err
		}
		for _, a := range list {
			rows = append(rows, map[string]any{
				"slug": a.Slug, "title": a.Title, "excerpt": a.Excerpt,
				"body": a.BodyJSON, "status": a.Status,
			})
		}
	case "solutions":
		var list []models.Solution
		if err := h.db.Order("sort_order ASC").Find(&list).Error; err != nil {
			return nil, err
		}
		for _, s := range list {
			rows = append(rows, map[string]any{
				"slug": s.Slug, "title": s.Title, "subtitle": s.Subtitle,
				"audienceCode": s.AudienceCode, "capacityRange": s.CapacityRange,
				"heroImage": s.HeroImage, "monthlySavings": s.MonthlySavings,
				"roiYears": s.RoiYears, "warrantyPeriod": s.WarrantyPeriod,
				"overview": s.Overview, "benefits": s.BenefitsJSON,
				"status": s.Status, "sortOrder": s.SortOrder,
			})
		}
	case "branches":
		var list []models.Branch
		if err := h.db.Order("sort_order ASC").Find(&list).Error; err != nil {
			return nil, err
		}
		for _, b := range list {
			rows = append(rows, map[string]any{
				"code": b.Code, "slug": b.Slug, "name": b.Name, "provinceName": b.ProvinceName,
				"streetAddress": b.StreetAddress, "phone": b.Phone, "email": b.Email, "zalo": b.Zalo,
				"isHeadquarters": strconv.FormatBool(b.IsHeadquarters),
				"isActive":       strconv.FormatBool(b.IsActive),
				"sortOrder":      b.SortOrder,
			})
		}
	case "contact_channels":
		var list []models.ContactChannel
		if err := h.db.Order("sort_order ASC").Find(&list).Error; err != nil {
			return nil, err
		}
		branchCodeByID := map[string]string{}
		branchKeyByID := map[string]string{}
		var branches []models.Branch
		_ = h.db.Select("id, code, name").Find(&branches).Error
		for _, b := range branches {
			branchCodeByID[b.ID] = b.Code
			branchKeyByID[b.ID] = fmt.Sprintf("%s | %s", b.Code, b.Name)
		}
		for _, c := range list {
			bCode, bKey := "", ""
			if c.BranchID != nil {
				bCode = branchCodeByID[*c.BranchID]
				bKey = branchKeyByID[*c.BranchID]
			}
			rows = append(rows, map[string]any{
				"branchCode": bCode, "branchKey": bKey, "type": c.Type, "label": c.Label, "target": c.Target,
				"icon": c.Icon, "accentColor": c.AccentColor, "sortOrder": c.SortOrder,
				"enabled": strconv.FormatBool(c.Enabled),
			})
		}
	case "leads":
		var list []models.Lead
		if err := h.db.Order("created_at DESC").Find(&list).Error; err != nil {
			return nil, err
		}
		for _, l := range list {
			phone, email := "", ""
			if l.Phone != nil {
				phone = *l.Phone
			}
			if l.Email != nil {
				email = *l.Email
			}
			rows = append(rows, map[string]any{
				"refCode": l.RefCode, "name": l.Name, "phone": phone, "email": email,
				"message": l.Message, "sourcePage": l.SourcePage, "status": l.Status,
			})
		}
	case "assistant_configs":
		var list []models.AssistantConfig
		if err := h.db.Order("locale ASC, target_kind ASC").Find(&list).Error; err != nil {
			return nil, err
		}
		for _, c := range list {
			var parsed struct {
				Enabled bool   `json:"enabled"`
				Title   string `json:"title"`
				Intro   string `json:"intro"`
				FAQs    []struct {
					Question string `json:"question"`
					Answer   string `json:"answer"`
				} `json:"faqs"`
			}
			_ = json.Unmarshal([]byte(c.DraftJSON), &parsed)
			q, a := "", ""
			if len(parsed.FAQs) > 0 {
				q, a = parsed.FAQs[0].Question, parsed.FAQs[0].Answer
			}
			rows = append(rows, map[string]any{
				"locale": c.Locale, "targetKind": c.TargetKind, "targetKey": c.TargetKey,
				"enabled": strconv.FormatBool(parsed.Enabled), "title": parsed.Title,
				"intro": parsed.Intro, "question": q, "answer": a,
				"publish": strconv.FormatBool(c.PublishedJSON != nil),
			})
		}
	}
	return rows, nil
}

type importResult struct {
	Entity  string   `json:"entity"`
	Total   int      `json:"total"`
	Created int      `json:"created"`
	Updated int      `json:"updated"`
	Failed  int      `json:"failed"`
	Errors  []string `json:"errors,omitempty"`
}

func (h *Handler) PreviewImport(w http.ResponseWriter, r *http.Request) {
	entity := normalizeEntity(chi.URLParam(r, "entity"))
	if _, ok := entitySpecs[entity]; !ok {
		errors.WriteJSON(w, r, errors.BadRequest("INVALID_ENTITY", "Unsupported admin data entity"))
		return
	}
	records, headers, format, err := parseIncomingRecordsWithMeta(r)
	if err != nil {
		errors.WriteJSON(w, r, errors.BadRequest("INVALID_IMPORT_FILE", err.Error()))
		return
	}
	if len(records) == 0 {
		errors.WriteJSON(w, r, errors.BadRequest("EMPTY_IMPORT", "File chưa có dòng dữ liệu nào"))
		return
	}
	if len(records) > 2000 {
		errors.WriteJSON(w, r, errors.BadRequest("TOO_MANY_ROWS", "Tối đa 2000 dòng mỗi lần tải lên"))
		return
	}
	if len(headers) == 0 {
		seen := map[string]bool{}
		for _, rec := range records {
			for k := range rec {
				if !seen[k] {
					seen[k] = true
					headers = append(headers, k)
				}
			}
		}
	}
	strRows := make([]map[string]string, 0, len(records))
	for _, rec := range records {
		m := make(map[string]string, len(rec))
		for k, v := range rec {
			if v == nil {
				m[k] = ""
			} else {
				m[k] = fmt.Sprintf("%v", v)
			}
		}
		strRows = append(strRows, m)
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{
		"data": map[string]any{
			"format":  format,
			"headers": headers,
			"rows":    strRows,
		},
	})
}

func (h *Handler) ImportData(w http.ResponseWriter, r *http.Request) {
	entity := normalizeEntity(chi.URLParam(r, "entity"))
	if _, ok := entitySpecs[entity]; !ok {
		errors.WriteJSON(w, r, errors.BadRequest("INVALID_ENTITY", "Unsupported admin data entity"))
		return
	}

	records, _, _, err := parseIncomingRecordsWithMeta(r)
	if err != nil {
		errors.WriteJSON(w, r, errors.BadRequest("INVALID_IMPORT_FILE", err.Error()))
		return
	}
	if len(records) == 0 {
		errors.WriteJSON(w, r, errors.BadRequest("EMPTY_IMPORT", "File does not contain any data rows"))
		return
	}
	if len(records) > 2000 {
		errors.WriteJSON(w, r, errors.BadRequest("TOO_MANY_ROWS", "Maximum 2000 rows per import"))
		return
	}

	res := importResult{Entity: entity, Total: len(records)}
	for i, raw := range records {
		row := normalizeRowKeys(raw)
		created, rowErr := h.upsertRecord(entity, row)
		if rowErr != nil {
			res.Failed++
			res.Errors = append(res.Errors, fmt.Sprintf("Dòng %d: %s", i+1, rowErr.Error()))
			continue
		}
		if created {
			res.Created++
		} else {
			res.Updated++
		}
	}

	if res.Created > 0 || res.Updated > 0 {
		h.notifyPublicEntityChange(entity, "ContentPublished")
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	_ = json.NewEncoder(w).Encode(map[string]any{"data": res})
}

func (h *Handler) notifyPublicEntityChange(entity, eventType string) {
	pathByEntity := map[string]struct {
		resourceType string
		path         string
	}{
		"products":           {resourceType: "product", path: "/san-pham"},
		"product_categories": {resourceType: "product", path: "/san-pham"},
		"brands":             {resourceType: "product", path: "/san-pham"},
		"articles":           {resourceType: "post", path: "/tin-tuc"},
		"projects":           {resourceType: "project", path: "/du-an"},
		"solutions":          {resourceType: "solution", path: "/giai-phap"},
		"turnkey_packages":   {resourceType: "solution", path: "/gia-lap-tron-goi"},
	}
	target, ok := pathByEntity[entity]
	if !ok {
		return
	}
	seoauto.NotifyRevalidateAsync(h.cfg, seoauto.OutboxEvent{
		EventType:        eventType,
		ResourceType:     target.resourceType,
		ResourceID:       entity,
		CanonicalPath:    target.path,
		PublicationState: "published",
	})
}

func parseIncomingRecordsWithMeta(r *http.Request) ([]map[string]any, []string, string, error) {
	ct := strings.ToLower(r.Header.Get("Content-Type"))
	var data []byte
	var filename string

	if strings.HasPrefix(ct, "multipart/form-data") {
		if err := r.ParseMultipartForm(15 << 20); err != nil {
			return nil, nil, "", fmt.Errorf("không thể đọc form upload: %w", err)
		}
		file, header, err := r.FormFile("file")
		if err != nil {
			return nil, nil, "", fmt.Errorf("thiếu trường file tải lên")
		}
		defer file.Close()
		filename = strings.ToLower(header.Filename)
		data, err = io.ReadAll(io.LimitReader(file, 15<<20))
		if err != nil {
			return nil, nil, "", fmt.Errorf("không thể đọc nội dung file: %w", err)
		}
	} else {
		var err error
		data, err = io.ReadAll(io.LimitReader(r.Body, 15<<20))
		if err != nil {
			return nil, nil, "", fmt.Errorf("không thể đọc dữ liệu yêu cầu: %w", err)
		}
	}

	if len(data) == 0 {
		return nil, nil, "", fmt.Errorf("file trống")
	}

	isXLSX := strings.HasSuffix(filename, ".xlsx") || (len(data) >= 4 && data[0] == 'P' && data[1] == 'K' && data[2] == 3 && data[3] == 4)
	if isXLSX {
		recs, headers, err := parseExcelRecords(data)
		return recs, headers, "xlsx", err
	}

	data = bytes.TrimPrefix(data, []byte{0xEF, 0xBB, 0xBF})
	trimmed := bytes.TrimSpace(data)
	if len(trimmed) == 0 {
		return nil, nil, "", fmt.Errorf("file trống")
	}

	isJSON := strings.HasSuffix(filename, ".json") || trimmed[0] == '[' || trimmed[0] == '{'
	if isJSON {
		if trimmed[0] == '[' {
			var arr []map[string]any
			if err := json.Unmarshal(trimmed, &arr); err != nil {
				return nil, nil, "", fmt.Errorf("JSON mảng không hợp lệ: %w", err)
			}
			return arr, nil, "json", nil
		}
		var env struct {
			Items []map[string]any `json:"items"`
			Data  []map[string]any `json:"data"`
		}
		if err := json.Unmarshal(trimmed, &env); err != nil {
			return nil, nil, "", fmt.Errorf("JSON đối tượng không hợp lệ: %w", err)
		}
		if len(env.Items) > 0 {
			return env.Items, nil, "json", nil
		}
		return env.Data, nil, "json", nil
	}

	cr := csv.NewReader(bytes.NewReader(trimmed))
	cr.FieldsPerRecord = -1
	cr.LazyQuotes = true
	allRows, err := cr.ReadAll()
	if err != nil {
		return nil, nil, "", fmt.Errorf("file CSV không hợp lệ: %w", err)
	}
	if len(allRows) < 2 {
		return nil, nil, "", fmt.Errorf("file CSV cần có dòng tiêu đề và ít nhất 1 dòng dữ liệu")
	}
	headers := make([]string, len(allRows[0]))
	for i, h := range allRows[0] {
		headers[i] = cleanExcelHeaderKey(h)
	}
	out := make([]map[string]any, 0, len(allRows)-1)
	for _, line := range allRows[1:] {
		if isAnnotationRow(line) {
			continue
		}
		m := map[string]any{}
		nonEmpty := false
		for i, h := range headers {
			if h == "" {
				continue
			}
			val := ""
			if i < len(line) {
				val = strings.TrimSpace(line[i])
			}
			if val != "" {
				nonEmpty = true
			}
			m[h] = val
		}
		if nonEmpty {
			out = append(out, m)
		}
	}
	return out, headers, "csv", nil
}

func normalizeRowKeys(in map[string]any) map[string]string {
	out := make(map[string]string, len(in))
	for k, v := range in {
		if v == nil {
			continue
		}
		key := strings.ToLower(cleanExcelHeaderKey(k))
		key = strings.ReplaceAll(key, "_", "")
		key = strings.ReplaceAll(key, "-", "")
		key = strings.ReplaceAll(key, " ", "")
		switch tv := v.(type) {
		case string:
			out[key] = strings.TrimSpace(tv)
		case float64:
			if tv == float64(int64(tv)) {
				out[key] = strconv.FormatInt(int64(tv), 10)
			} else {
				out[key] = strconv.FormatFloat(tv, 'f', -1, 64)
			}
		case bool:
			out[key] = strconv.FormatBool(tv)
		default:
			b, _ := json.Marshal(tv)
			out[key] = string(b)
		}
	}
	return out
}

func getStr(row map[string]string, keys ...string) string {
	for _, k := range keys {
		if v := strings.TrimSpace(row[k]); v != "" {
			return v
		}
	}
	return ""
}

func parseBoolStr(s string, fallback bool) bool {
	switch strings.ToLower(strings.TrimSpace(s)) {
	case "1", "true", "yes", "y", "co", "có", "active", "enabled":
		return true
	case "0", "false", "no", "n", "khong", "không", "inactive", "disabled":
		return false
	default:
		return fallback
	}
}

func parseInt64Str(s string, fallback int64) int64 {
	cleaned := strings.NewReplacer(",", "", ".", "", " ", "", "đ", "", "VND", "", "vnd", "").Replace(strings.TrimSpace(s))
	if v, err := strconv.ParseInt(cleaned, 10, 64); err == nil {
		return v
	}
	return fallback
}

func strPtr(s string) *string { return &s }

func toJSONArrayStr(raw string, fallback string) string {
	t := strings.TrimSpace(raw)
	if t == "" {
		return fallback
	}
	if strings.HasPrefix(t, "[") && json.Valid([]byte(t)) {
		return t
	}
	parts := strings.Split(t, ";")
	items := make([]string, 0, len(parts))
	for _, p := range parts {
		if v := strings.TrimSpace(p); v != "" {
			items = append(items, v)
		}
	}
	if len(items) == 0 {
		return fallback
	}
	b, _ := json.Marshal(items)
	return string(b)
}

func (h *Handler) upsertRecord(entity string, row map[string]string) (bool, error) {
	now := time.Now().UTC()
	switch entity {
	case "products":
		name := getStr(row, "name", "tensanpham", "title")
		if name == "" {
			return false, fmt.Errorf("thiếu tên sản phẩm (name)")
		}
		prodSlug := getStr(row, "slug")
		if prodSlug == "" {
			prodSlug = slug.Make(name)
		}
		sku := getStr(row, "sku")
		if sku == "" {
			sku = strings.ToUpper(strings.ReplaceAll(prodSlug, "-", ""))
			if len(sku) > 24 {
				sku = sku[:24]
			}
			sku = "BM-" + sku
		}

		// Resolve category by key (supports "slug | Name", "slug", aliases like "bess", "Name", or ID)
		var cat models.ProductCategory
		catKey := extractRefKey(getStr(row, "categorykey", "categoryslug", "category"))
		if catKey != "" {
			candidates := []string{catKey}
			switch strings.ToLower(catKey) {
			case "bess":
				candidates = append(candidates, "bess-luu-tru-lon", "pin-luu-tru-lithium")
			case "bess-luu-tru-lon":
				candidates = append(candidates, "bess", "pin-luu-tru-lithium")
			case "phu-kien-he-thong-khung":
				candidates = append(candidates, "phu-kien-solar")
			case "phu-kien-solar":
				candidates = append(candidates, "phu-kien-he-thong-khung")
			}
			for _, cand := range candidates {
				if err := h.db.Where("slug = ? OR id = ? OR LOWER(name) = LOWER(?)", cand, cand, cand).First(&cat).Error; err == nil && cat.ID != "" {
					break
				}
			}
			// Auto-create standard category if absent on production DB so products never land in the wrong category
			if cat.ID == "" {
				defaultCatNames := map[string]struct {
					Slug      string
					Name      string
					SortOrder int
				}{
					"tam-pin-nang-luong-mat-troi": {"tam-pin-nang-luong-mat-troi", "Tấm pin năng lượng mặt trời", 10},
					"bien-tan-inverter":           {"bien-tan-inverter", "Biến tần Inverter", 20},
					"pin-luu-tru-lithium":         {"pin-luu-tru-lithium", "Pin lưu trữ Lithium (ESS)", 30},
					"bess":                        {"bess-luu-tru-lon", "BESS - Lưu Trữ Lớn", 40},
					"bess-luu-tru-lon":            {"bess-luu-tru-lon", "BESS - Lưu Trữ Lớn", 40},
					"phu-kien-he-thong-khung":     {"phu-kien-he-thong-khung", "Phụ kiện & Khung giá đỡ", 50},
					"phu-kien-solar":              {"phu-kien-he-thong-khung", "Phụ kiện & Khung giá đỡ", 50},
				}
				if def, ok := defaultCatNames[strings.ToLower(catKey)]; ok {
					cat = models.ProductCategory{
						ID: id.New(), Slug: def.Slug, Name: def.Name,
						Locale: "vi-VN", Status: "published", SortOrder: def.SortOrder,
					}
					_ = h.db.Create(&cat).Error
				}
			}
		}
		if cat.ID == "" {
			if err := h.db.Order("sort_order ASC").First(&cat).Error; err != nil {
				cat = models.ProductCategory{ID: id.New(), Slug: "tam-pin-nang-luong-mat-troi", Name: "Tấm pin năng lượng mặt trời", Locale: "vi-VN", Status: "published"}
				_ = h.db.Create(&cat).Error
			}
		}

		// Enforce brand-before-product: brand must already exist in DB before importing products
		brandSlug := extractRefKey(getStr(row, "brandkey", "branchkey", "brandslug"))
		brandName := getStr(row, "brandname", "brand")
		if brandSlug == "" && brandName == "" {
			return false, fmt.Errorf("thiếu thương hiệu (brandKey) — vui lòng tạo và chọn thương hiệu trước khi nhập sản phẩm")
		}
		var br models.Brand
		if brandSlug != "" {
			_ = h.db.Where("slug = ? OR id = ? OR LOWER(name) = LOWER(?)", brandSlug, brandSlug, brandSlug).First(&br).Error
		}
		if br.ID == "" && brandName != "" {
			_ = h.db.Where("LOWER(name) = LOWER(?) OR slug = ?", brandName, slug.Make(brandName)).First(&br).Error
		}
		if br.ID == "" {
			refLabel := brandName
			if refLabel == "" {
				refLabel = brandSlug
			}
			return false, fmt.Errorf("chưa có thương hiệu %q — vui lòng tạo thương hiệu trước khi nhập sản phẩm", refLabel)
		}
		brandID := &br.ID

		status := getStr(row, "status")
		if status == "" {
			status = "published"
		}
		summary := getStr(row, "summary")
		if summary == "" {
			summary = name
		}
		desc := getStr(row, "description")
		if desc == "" {
			desc = summary
		}
		specs := getStr(row, "specificationjson", "specs")
		var specPtr *string
		if specs != "" {
			specPtr = &specs
		}

		parseOptionalPrice := func(keys ...string) *int64 {
			raw := getStr(row, keys...)
			if raw == "" {
				return nil
			}
			v := parseInt64Str(raw, 0)
			if v <= 0 {
				return nil
			}
			return &v
		}
		priceMin := parseOptionalPrice("pricemin", "giathap", "minprice")
		priceMax := parseOptionalPrice("pricemax", "giacao", "maxprice")
		originalPrice := parseOptionalPrice("originalprice", "giagoc")
		salePrice := parseOptionalPrice("saleprice", "giagiam", "discountprice")
		if priceMin != nil && priceMax != nil && *priceMin > *priceMax {
			priceMin, priceMax = priceMax, priceMin
		}
		var consultURLPtr *string
		if rawConsult := getStr(row, "consulturl", "linktuvan", "orderurl", "externalurl"); rawConsult != "" && (strings.HasPrefix(rawConsult, "http://") || strings.HasPrefix(rawConsult, "https://")) {
			consultURLPtr = &rawConsult
		}

		var coverMediaID *string
		if coverURL := getStr(row, "coverurl", "covermediaurl", "imageurl"); coverURL != "" {
			var asset models.MediaAsset
			if err := h.db.Where("storage_key = ?", coverURL).First(&asset).Error; err != nil {
				asset = models.MediaAsset{ID: id.New(), StorageKey: coverURL, OriginalName: prodSlug, MimeType: "image/png", Status: "ready"}
				_ = h.db.Create(&asset).Error
			}
			coverMediaID = &asset.ID
		}

		var existing models.Product
		err := h.db.Where("sku = ? OR slug = ?", sku, prodSlug).First(&existing).Error
		if err == nil {
			existing.Name = name
			existing.CategoryID = cat.ID
			if brandID != nil {
				existing.BrandID = brandID
			}
			existing.Summary = summary
			existing.Description = desc
			existing.Status = status
			if priceMin != nil {
				existing.PriceMin = priceMin
			}
			if priceMax != nil {
				existing.PriceMax = priceMax
			}
			if originalPrice != nil {
				existing.OriginalPrice = originalPrice
			}
			if salePrice != nil {
				existing.SalePrice = salePrice
			}
			if consultURLPtr != nil {
				existing.ConsultURL = consultURLPtr
			}
			if specPtr != nil {
				existing.SpecificationJSON = specPtr
			}
			if coverMediaID != nil {
				existing.CoverMediaID = coverMediaID
			}
			if status == "published" && existing.PublishedAt == nil {
				existing.PublishedAt = &now
			}
			if saveErr := h.db.Save(&existing).Error; saveErr != nil {
				return false, saveErr
			}
			if brandID != nil && *brandID != "" {
				var existingLink models.ProductBrand
				if linkErr := h.db.Where("product_id = ? AND brand_id = ?", existing.ID, *brandID).First(&existingLink).Error; linkErr != nil {
					_ = h.db.Create(&models.ProductBrand{ProductID: existing.ID, BrandID: *brandID, SortOrder: 0}).Error
				}
			}
			return false, nil
		}
		var pubAt *time.Time
		if status == "published" {
			pubAt = &now
		}
		item := models.Product{
			ID: id.New(), SKU: sku, Slug: prodSlug, Name: name,
			CategoryID: cat.ID, BrandID: brandID, Summary: summary, Description: desc,
			PriceMin: priceMin, PriceMax: priceMax, OriginalPrice: originalPrice, SalePrice: salePrice, ConsultURL: consultURLPtr,
			Status: status, CoverMediaID: coverMediaID, SpecificationJSON: specPtr, PublishedAt: pubAt,
		}
		if createErr := h.db.Create(&item).Error; createErr != nil {
			return true, createErr
		}
		if brandID != nil && *brandID != "" {
			_ = h.db.Create(&models.ProductBrand{ProductID: item.ID, BrandID: *brandID, SortOrder: 0}).Error
		}
		return true, nil

	case "product_categories":
		name := getStr(row, "name", "tendanhmuc", "title")
		if name == "" {
			return false, fmt.Errorf("thiếu tên danh mục (name)")
		}
		cSlug := getStr(row, "slug")
		if cSlug == "" {
			cSlug = slug.Make(name)
		}
		desc := getStr(row, "description", "mota")
		var descPtr *string
		if desc != "" {
			descPtr = &desc
		}
		sortOrder := int(parseInt64Str(getStr(row, "sortorder", "order"), 50))
		status := getStr(row, "status")
		if status == "" {
			status = "published"
		}
		var existing models.ProductCategory
		if err := h.db.Where("slug = ?", cSlug).First(&existing).Error; err == nil {
			existing.Name = name
			if descPtr != nil {
				existing.Description = descPtr
			}
			existing.SortOrder = sortOrder
			existing.Status = status
			return false, h.db.Save(&existing).Error
		}
		item := models.ProductCategory{
			ID: id.New(), Slug: cSlug, Name: name, Description: descPtr,
			SortOrder: sortOrder, Locale: "vi-VN", Status: status,
		}
		return true, h.db.Create(&item).Error

	case "brands":
		name := getStr(row, "name", "tenhang")
		if name == "" {
			return false, fmt.Errorf("thiếu tên thương hiệu (name)")
		}
		bSlug := getStr(row, "slug")
		if bSlug == "" {
			bSlug = slug.Make(name)
		}
		logoURL := getStr(row, "logourl", "logo")
		origin := getStr(row, "origin", "xuatxu")
		founded := getStr(row, "foundedyear", "founded")
		revenue := getStr(row, "revenue", "doanhthu")
		markets := getStr(row, "markets", "thitruong")
		isEuro := parseBoolStr(getStr(row, "iseuropean", "european"), false)
		isActive := parseBoolStr(getStr(row, "isactive", "active", "hienthi"), true)
		desc := getStr(row, "description", "mota")

		var existing models.Brand
		if err := h.db.Where("slug = ?", bSlug).First(&existing).Error; err == nil {
			existing.Name = name
			if logoURL != "" {
				existing.LogoURL = &logoURL
			}
			if origin != "" {
				existing.Origin = origin
			}
			if founded != "" {
				existing.FoundedYear = founded
			}
			if revenue != "" {
				existing.Revenue = revenue
			}
			if markets != "" {
				existing.Markets = markets
			}
			existing.IsEuropean = isEuro
			if getStr(row, "isactive", "active", "hienthi") != "" {
				existing.IsActive = isActive
			}
			if desc != "" {
				existing.Description = &desc
			}
			return false, h.db.Save(&existing).Error
		}
		item := models.Brand{
			ID: id.New(), Slug: bSlug, Name: name, Origin: origin,
			FoundedYear: founded, Revenue: revenue, Markets: markets, IsEuropean: isEuro, IsActive: isActive,
		}
		if logoURL != "" {
			item.LogoURL = &logoURL
		}
		if desc != "" {
			item.Description = &desc
		}
		return true, h.db.Create(&item).Error

	case "turnkey_packages":
		title := getStr(row, "title", "name")
		if title == "" {
			return false, fmt.Errorf("thiếu tên gói trọn gói (title)")
		}
		pSlug := getStr(row, "slug")
		if pSlug == "" {
			pSlug = slug.Make(title)
		}
		billTier := getStr(row, "billtier")
		if billTier == "" {
			billTier = "3-5-trieu"
		}
		billLabel := getStr(row, "billlabel")
		if billLabel == "" {
			billLabel = billTier
		}
		sysType := getStr(row, "systemtype")
		if sysType != "hybrid" {
			sysType = "on_grid"
		}
		badge := getStr(row, "badgelabel")
		if badge == "" {
			if sysType == "hybrid" {
				badge = "HỆ CÓ LƯU TRỮ"
			} else {
				badge = "HỆ HÒA LƯỚI"
			}
		}
		price := parseInt64Str(getStr(row, "pricevnd", "price"), 0)
		sortOrder := int(parseInt64Str(getStr(row, "sortorder"), 10))
		status := getStr(row, "status")
		if status == "" {
			status = "published"
		}
		details := toJSONArrayStr(getStr(row, "configdetails", "configdetailsjson"), `[]`)
		monthly := getStr(row, "monthlyyieldjson")
		if monthly == "" || !json.Valid([]byte(monthly)) {
			monthly = `[500,560,640,680,700,630,610,630,580,540,510,490]`
		}
		payback := getStr(row, "paybackcurvejson")
		if payback == "" || !json.Valid([]byte(payback)) {
			payback = `[{"year":"Năm 1","value":25},{"year":"Năm 5","value":125},{"year":"Năm 10","value":250},{"year":"Năm 20","value":500},{"year":"Năm 25","value":625}]`
		}
		lifespan := getStr(row, "lifespan")
		if lifespan == "" {
			lifespan = "25+ năm"
		}
		cert := getStr(row, "certnote")
		if cert == "" {
			cert = "Chứng chỉ hành nghề EPC, bảo hành chính hãng BM SOLAR."
		}

		var existing models.TurnkeyPackage
		if err := h.db.Where("slug = ?", pSlug).First(&existing).Error; err == nil {
			existing.BillTier = billTier
			existing.BillLabel = billLabel
			existing.SystemType = sysType
			existing.BadgeLabel = badge
			existing.Title = title
			existing.PriceVND = price
			existing.CapacityLabel = getStr(row, "capacitylabel")
			existing.DailyYield = getStr(row, "dailyyield")
			existing.MonthlySavings = getStr(row, "monthlysavings")
			existing.PaybackYears = getStr(row, "paybackyears")
			existing.Lifespan = lifespan
			existing.LegalNote = getStr(row, "legalnote")
			existing.ConfigDetailsJSON = details
			existing.SortOrder = sortOrder
			existing.Status = status
			return false, h.db.Save(&existing).Error
		}
		item := models.TurnkeyPackage{
			ID: id.New(), Slug: pSlug, BillTier: billTier, BillLabel: billLabel,
			SystemType: sysType, BadgeLabel: badge, Title: title, PriceVND: price,
			CapacityLabel: getStr(row, "capacitylabel"), DailyYield: getStr(row, "dailyyield"),
			MonthlySavings: getStr(row, "monthlysavings"), PaybackYears: getStr(row, "paybackyears"),
			Lifespan: lifespan, LegalNote: getStr(row, "legalnote"),
			ConfigDetailsJSON: details, MonthlyYieldJSON: monthly, PaybackCurveJSON: payback,
			CertNote: cert, SortOrder: sortOrder, Status: status,
		}
		return true, h.db.Create(&item).Error

	case "projects":
		title := getStr(row, "title", "name")
		if title == "" {
			return false, fmt.Errorf("thiếu tên dự án (title)")
		}
		pSlug := getStr(row, "slug")
		if pSlug == "" {
			pSlug = slug.Make(title)
		}
		var pt models.ProjectType
		if ptKey := extractRefKey(getStr(row, "projecttypekey", "projecttypeslug", "type")); ptKey != "" {
			_ = h.db.Where("slug = ? OR id = ? OR LOWER(name) = LOWER(?)", ptKey, ptKey, ptKey).First(&pt).Error
		}
		if pt.ID == "" {
			if err := h.db.First(&pt).Error; err != nil {
				pt = models.ProjectType{ID: id.New(), Slug: "industrial", Name: "Công nghiệp"}
				_ = h.db.Create(&pt).Error
			}
		}
		var prov models.Province
		if provKey := extractRefKey(getStr(row, "provincekey", "provincecode", "province")); provKey != "" {
			_ = h.db.Where("code = ? OR id = ? OR LOWER(name) = LOWER(?)", provKey, provKey, provKey).First(&prov).Error
		}
		if prov.ID == "" {
			if err := h.db.First(&prov).Error; err != nil {
				prov = models.Province{ID: id.New(), Code: "binh-dinh", Name: "Bình Định"}
				_ = h.db.Create(&prov).Error
			}
		}
		status := getStr(row, "status")
		if status == "" {
			status = "published"
		}
		summary := getStr(row, "summary")
		if summary == "" {
			summary = title
		}
		var existing models.Project
		if err := h.db.Where("slug = ?", pSlug).First(&existing).Error; err == nil {
			existing.Title = title
			existing.ProjectTypeID = pt.ID
			existing.ProvinceID = prov.ID
			existing.Summary = summary
			existing.Status = status
			return false, h.db.Save(&existing).Error
		}
		var pubAt *time.Time
		if status == "published" {
			pubAt = &now
		}
		item := models.Project{
			ID: id.New(), Slug: pSlug, Title: title, ProjectTypeID: pt.ID,
			ProvinceID: prov.ID, Summary: summary, Status: status, PublishedAt: pubAt,
		}
		return true, h.db.Create(&item).Error

	case "articles":
		title := getStr(row, "title", "name")
		if title == "" {
			return false, fmt.Errorf("thiếu tiêu đề bài viết (title)")
		}
		aSlug := getStr(row, "slug")
		if aSlug == "" {
			aSlug = slug.Make(title)
		}
		excerpt := getStr(row, "excerpt", "summary")
		if excerpt == "" {
			excerpt = title
		}
		body := getStr(row, "body", "bodyjson", "content")
		if body == "" {
			body = excerpt
		}
		if !json.Valid([]byte(body)) {
			b, _ := json.Marshal(map[string]any{"blocks": []map[string]any{{"type": "paragraph", "text": body}}})
			body = string(b)
		}
		status := getStr(row, "status")
		if status == "" {
			status = "published"
		}
		var existing models.Article
		if err := h.db.Where("slug = ?", aSlug).First(&existing).Error; err == nil {
			existing.Title = title
			existing.Excerpt = excerpt
			existing.BodyJSON = body
			existing.Status = status
			return false, h.db.Save(&existing).Error
		}
		var pubAt *time.Time
		if status == "published" {
			pubAt = &now
		}
		item := models.Article{
			ID: id.New(), Slug: aSlug, Title: title, Excerpt: excerpt,
			BodyJSON: body, Status: status, PublishedAt: pubAt,
		}
		return true, h.db.Create(&item).Error

	case "solutions":
		title := getStr(row, "title", "name")
		if title == "" {
			return false, fmt.Errorf("thiếu tên giải pháp (title)")
		}
		sSlug := getStr(row, "slug")
		if sSlug == "" {
			sSlug = slug.Make(title)
		}
		audience := getStr(row, "audiencecode", "audience")
		if audience == "" {
			audience = "household"
		}
		benefits := toJSONArrayStr(getStr(row, "benefits", "benefitsjson"), `[]`)
		status := getStr(row, "status")
		if status == "" {
			status = "published"
		}
		sortOrder := int(parseInt64Str(getStr(row, "sortorder"), 10))
		heroImg := getStr(row, "heroimage")
		if heroImg == "" {
			heroImg = "/images/designs/hero-giai-phap.png"
		}
		var existing models.Solution
		if err := h.db.Where("slug = ?", sSlug).First(&existing).Error; err == nil {
			existing.Title = title
			existing.Subtitle = getStr(row, "subtitle")
			existing.AudienceCode = audience
			existing.CapacityRange = getStr(row, "capacityrange")
			existing.HeroImage = heroImg
			existing.MonthlySavings = getStr(row, "monthlysavings")
			existing.RoiYears = getStr(row, "roiyears")
			existing.WarrantyPeriod = getStr(row, "warrantyperiod")
			existing.Overview = getStr(row, "overview")
			existing.BenefitsJSON = benefits
			existing.Status = status
			existing.SortOrder = sortOrder
			return false, h.db.Save(&existing).Error
		}
		item := models.Solution{
			ID: id.New(), Slug: sSlug, Title: title, Subtitle: getStr(row, "subtitle"),
			AudienceCode: audience, CapacityRange: getStr(row, "capacityrange"),
			HeroImage: heroImg, MonthlySavings: getStr(row, "monthlysavings"),
			RoiYears: getStr(row, "roiyears"), WarrantyPeriod: getStr(row, "warrantyperiod"),
			Overview: getStr(row, "overview"), BenefitsJSON: benefits,
			EquipmentJSON: `[]`, ProcessJSON: `[]`, Status: status, SortOrder: sortOrder,
		}
		return true, h.db.Create(&item).Error

	case "branches":
		name := getStr(row, "name")
		if name == "" {
			return false, fmt.Errorf("thiếu tên chi nhánh (name)")
		}
		bSlug := getStr(row, "slug")
		if bSlug == "" {
			bSlug = slug.Make(name)
		}
		code := getStr(row, "code")
		if code == "" {
			code = strings.ToUpper(strings.ReplaceAll(bSlug, "-", "_"))
			if len(code) > 20 {
				code = code[:20]
			}
		}
		isHQ := parseBoolStr(getStr(row, "isheadquarters"), false)
		isActive := parseBoolStr(getStr(row, "isactive"), true)
		sortOrder := int(parseInt64Str(getStr(row, "sortorder"), 10))
		var existing models.Branch
		if err := h.db.Where("code = ? OR slug = ?", code, bSlug).First(&existing).Error; err == nil {
			existing.Name = name
			existing.ProvinceName = getStr(row, "provincename")
			existing.StreetAddress = getStr(row, "streetaddress", "address")
			existing.Phone = getStr(row, "phone")
			existing.Email = getStr(row, "email")
			existing.Zalo = getStr(row, "zalo")
			existing.IsHeadquarters = isHQ
			existing.IsActive = isActive
			existing.SortOrder = sortOrder
			return false, h.db.Save(&existing).Error
		}
		item := models.Branch{
			ID: id.New(), Code: code, Slug: bSlug, Name: name,
			ProvinceName: getStr(row, "provincename"), StreetAddress: getStr(row, "streetaddress", "address"),
			Phone: getStr(row, "phone"), Email: getStr(row, "email"), Zalo: getStr(row, "zalo"),
			IsHeadquarters: isHQ, IsActive: isActive, SortOrder: sortOrder,
		}
		return true, h.db.Create(&item).Error

	case "contact_channels":
		label := getStr(row, "label", "name")
		target := getStr(row, "target", "value")
		if label == "" || target == "" {
			return false, fmt.Errorf("thiếu label hoặc target")
		}
		chType := getStr(row, "type")
		if chType == "" {
			chType = "phone"
		}
		var branchID *string
		if bKey := extractRefKey(getStr(row, "branchkey", "branchcode")); bKey != "" {
			var b models.Branch
			if err := h.db.Where("code = ? OR slug = ? OR id = ? OR LOWER(name) = LOWER(?)", bKey, bKey, bKey, bKey).First(&b).Error; err == nil {
				branchID = &b.ID
			}
		}
		enabled := parseBoolStr(getStr(row, "enabled"), true)
		sortOrder := int(parseInt64Str(getStr(row, "sortorder"), 10))
		var existing models.ContactChannel
		q := h.db.Where("type = ? AND label = ?", chType, label)
		if branchID != nil {
			q = q.Where("branch_id = ?", *branchID)
		} else {
			q = q.Where("branch_id IS NULL")
		}
		if err := q.First(&existing).Error; err == nil {
			existing.Target = target
			existing.Icon = getStr(row, "icon")
			existing.AccentColor = getStr(row, "accentcolor")
			existing.SortOrder = sortOrder
			existing.Enabled = enabled
			return false, h.db.Save(&existing).Error
		}
		item := models.ContactChannel{
			ID: id.New(), BranchID: branchID, Type: chType, Label: label, Target: target,
			Icon: getStr(row, "icon"), AccentColor: getStr(row, "accentcolor"),
			SortOrder: sortOrder, Enabled: enabled,
		}
		return true, h.db.Create(&item).Error

	case "leads":
		name := getStr(row, "name", "fullname")
		if name == "" {
			return false, fmt.Errorf("thiếu tên khách hàng (name)")
		}
		refCode := getStr(row, "refcode")
		if refCode == "" {
			refCode = "BM-" + strings.ToUpper(id.New()[:10])
		}
		phone := getStr(row, "phone")
		email := getStr(row, "email")
		msg := getStr(row, "message", "notes")
		if msg == "" {
			msg = "Nhập từ file quản trị"
		}
		src := getStr(row, "sourcepage")
		if src == "" {
			src = "/admin-import"
		}
		status := getStr(row, "status")
		if status == "" {
			status = "new"
		}
		var existing models.Lead
		if err := h.db.Where("ref_code = ?", refCode).First(&existing).Error; err == nil {
			existing.Name = name
			if phone != "" {
				existing.Phone = &phone
			}
			if email != "" {
				existing.Email = &email
			}
			existing.Message = msg
			existing.Status = status
			return false, h.db.Save(&existing).Error
		}
		item := models.Lead{
			ID: id.New(), RefCode: refCode, Name: name, Message: msg,
			SourcePage: src, Status: status, ConsentAt: now, PrivacyPolicyVersion: "v1",
		}
		if phone != "" {
			item.Phone = &phone
		}
		if email != "" {
			item.Email = &email
		}
		return true, h.db.Create(&item).Error

	case "assistant_configs":
		locale := getStr(row, "locale")
		if locale == "" {
			locale = "vi-VN"
		}
		targetKind := getStr(row, "targetkind")
		if targetKind == "" {
			targetKind = "path"
		}
		targetKey := getStr(row, "targetkey")
		draftJSON := getStr(row, "draftjson")
		if draftJSON == "" || !json.Valid([]byte(draftJSON)) {
			title := getStr(row, "title")
			if title == "" {
				title = "Trợ lý BM SOLAR"
			}
			faqs := []map[string]any{}
			if q, a := getStr(row, "question"), getStr(row, "answer"); q != "" && a != "" {
				faqs = append(faqs, map[string]any{"id": "faq-" + id.New()[:8], "question": q, "answer": a})
			}
			b, _ := json.Marshal(map[string]any{
				"enabled": parseBoolStr(getStr(row, "enabled"), true),
				"title":   title,
				"intro":   getStr(row, "intro"),
				"faqs":    faqs,
			})
			draftJSON = string(b)
		}
		shouldPublish := parseBoolStr(getStr(row, "publish"), true)
		var pubJSON *string
		var pubAt *time.Time
		if shouldPublish {
			pubJSON = strPtr(draftJSON)
			pubAt = &now
		}

		var existing models.AssistantConfig
		if err := h.db.Where("locale = ? AND target_kind = ? AND target_key = ?", locale, targetKind, targetKey).First(&existing).Error; err == nil {
			existing.DraftJSON = draftJSON
			existing.Revision++
			if shouldPublish {
				existing.PublishedJSON = pubJSON
				existing.PublishedAt = pubAt
			}
			return false, h.db.Save(&existing).Error
		}
		item := models.AssistantConfig{
			ID: id.New(), Locale: locale, TargetKind: targetKind, TargetKey: targetKey,
			DraftJSON: draftJSON, PublishedJSON: pubJSON, Revision: 1, PublishedAt: pubAt,
		}
		return true, h.db.Create(&item).Error
	}
	return false, fmt.Errorf("không hỗ trợ entity %s", entity)
}

type bulkRequest struct {
	Action string   `json:"action"`
	IDs    []string `json:"ids"`
	Status string   `json:"status,omitempty"`
}

func (h *Handler) BulkAction(w http.ResponseWriter, r *http.Request) {
	entity := normalizeEntity(chi.URLParam(r, "entity"))
	if _, ok := entitySpecs[entity]; !ok {
		errors.WriteJSON(w, r, errors.BadRequest("INVALID_ENTITY", "Unsupported admin data entity"))
		return
	}

	var req bulkRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		errors.WriteJSON(w, r, errors.BadRequest("INVALID_PAYLOAD", "Invalid JSON payload"))
		return
	}
	if len(req.IDs) == 0 {
		errors.WriteJSON(w, r, errors.BadRequest("EMPTY_IDS", "At least one ID is required"))
		return
	}

	action := strings.ToLower(strings.TrimSpace(req.Action))
	var affected int64
	var err error

	switch entity {
	case "product_categories":
		switch action {
		case "delete":
			var deletable []string
			for _, catID := range req.IDs {
				var cnt int64
				h.db.Model(&models.Product{}).Where("category_id = ?", catID).Count(&cnt)
				if cnt == 0 {
					deletable = append(deletable, catID)
				}
			}
			if len(deletable) > 0 {
				res := h.db.Where("id IN ?", deletable).Delete(&models.ProductCategory{})
				affected, err = res.RowsAffected, res.Error
			}
		default:
			affected, err = h.applyStatusOrDelete(&models.ProductCategory{}, req.IDs, action, req.Status)
		}
	case "products":
		affected, err = h.applyStatusOrDelete(&models.Product{}, req.IDs, action, req.Status)
	case "turnkey_packages":
		affected, err = h.applyStatusOrDelete(&models.TurnkeyPackage{}, req.IDs, action, req.Status)
	case "projects":
		affected, err = h.applyStatusOrDelete(&models.Project{}, req.IDs, action, req.Status)
	case "articles":
		affected, err = h.applyStatusOrDelete(&models.Article{}, req.IDs, action, req.Status)
	case "solutions":
		affected, err = h.applyStatusOrDelete(&models.Solution{}, req.IDs, action, req.Status)
	case "leads":
		affected, err = h.applyStatusOrDelete(&models.Lead{}, req.IDs, action, req.Status)
	case "brands":
		switch action {
		case "delete":
			var deletable []string
			for _, brandID := range req.IDs {
				var cnt int64
				h.db.Model(&models.Product{}).Where("brand_id = ?", brandID).Count(&cnt)
				if cnt == 0 {
					deletable = append(deletable, brandID)
				}
			}
			if len(deletable) > 0 {
				res := h.db.Where("id IN ?", deletable).Delete(&models.Brand{})
				affected, err = res.RowsAffected, res.Error
			}
		case "activate", "publish", "show":
			res := h.db.Model(&models.Brand{}).Where("id IN ?", req.IDs).Update("is_active", true)
			affected, err = res.RowsAffected, res.Error
		case "deactivate", "hide", "draft":
			res := h.db.Model(&models.Brand{}).Where("id IN ?", req.IDs).Update("is_active", false)
			affected, err = res.RowsAffected, res.Error
		case "set_home_priority":
			var maxPriority int
			_ = h.db.Model(&models.Brand{}).Where("show_on_home = ?", true).Select("COALESCE(MAX(home_priority), 0)").Scan(&maxPriority).Error
			var targets []models.Brand
			if qErr := h.db.Where("id IN ?", req.IDs).Order("home_priority asc, name asc").Find(&targets).Error; qErr != nil {
				err = qErr
			} else {
				for i := range targets {
					nextPriority := targets[i].HomePriority
					if !targets[i].ShowOnHome || nextPriority <= 0 || nextPriority >= 100 {
						maxPriority++
						nextPriority = maxPriority
					}
					limit := targets[i].HomeProductLimit
					if limit <= 0 {
						limit = 4
					}
					res := h.db.Model(&models.Brand{}).Where("id = ?", targets[i].ID).Updates(map[string]any{
						"show_on_home":       true,
						"home_priority":      nextPriority,
						"home_product_limit": limit,
					})
					if res.Error != nil {
						err = res.Error
						break
					}
					affected += res.RowsAffected
				}
			}
		case "unset_home_priority":
			res := h.db.Model(&models.Brand{}).Where("id IN ?", req.IDs).Update("show_on_home", false)
			affected, err = res.RowsAffected, res.Error
		case "set_european":
			res := h.db.Model(&models.Brand{}).Where("id IN ?", req.IDs).Update("is_european", true)
			affected, err = res.RowsAffected, res.Error
		case "unset_european":
			res := h.db.Model(&models.Brand{}).Where("id IN ?", req.IDs).Update("is_european", false)
			affected, err = res.RowsAffected, res.Error
		default:
			errors.WriteJSON(w, r, errors.BadRequest("INVALID_ACTION", "Unsupported bulk action for brands"))
			return
		}
	case "branches":
		switch action {
		case "delete":
			res := h.db.Where("id IN ?", req.IDs).Delete(&models.Branch{})
			affected, err = res.RowsAffected, res.Error
		case "activate", "publish":
			res := h.db.Model(&models.Branch{}).Where("id IN ?", req.IDs).Update("is_active", true)
			affected, err = res.RowsAffected, res.Error
		case "deactivate", "draft":
			res := h.db.Model(&models.Branch{}).Where("id IN ?", req.IDs).Update("is_active", false)
			affected, err = res.RowsAffected, res.Error
		default:
			errors.WriteJSON(w, r, errors.BadRequest("INVALID_ACTION", "Unsupported bulk action for branches"))
			return
		}
	case "contact_channels":
		switch action {
		case "delete":
			res := h.db.Where("id IN ?", req.IDs).Delete(&models.ContactChannel{})
			affected, err = res.RowsAffected, res.Error
		case "activate", "enable", "publish":
			res := h.db.Model(&models.ContactChannel{}).Where("id IN ?", req.IDs).Update("enabled", true)
			affected, err = res.RowsAffected, res.Error
		case "deactivate", "disable", "draft":
			res := h.db.Model(&models.ContactChannel{}).Where("id IN ?", req.IDs).Update("enabled", false)
			affected, err = res.RowsAffected, res.Error
		default:
			errors.WriteJSON(w, r, errors.BadRequest("INVALID_ACTION", "Unsupported bulk action for contact_channels"))
			return
		}
	case "assistant_configs":
		switch action {
		case "delete":
			res := h.db.Where("id IN ?", req.IDs).Delete(&models.AssistantConfig{})
			affected, err = res.RowsAffected, res.Error
		case "publish", "activate":
			var cfgs []models.AssistantConfig
			if err = h.db.Where("id IN ?", req.IDs).Find(&cfgs).Error; err == nil {
				now := time.Now().UTC()
				for i := range cfgs {
					cfgs[i].PublishedJSON = strPtr(cfgs[i].DraftJSON)
					cfgs[i].PublishedAt = &now
					if saveErr := h.db.Save(&cfgs[i]).Error; saveErr == nil {
						affected++
					}
				}
			}
		case "unpublish", "deactivate", "draft":
			res := h.db.Model(&models.AssistantConfig{}).Where("id IN ?", req.IDs).Updates(map[string]any{"published_json": nil, "published_at": nil})
			affected, err = res.RowsAffected, res.Error
		default:
			errors.WriteJSON(w, r, errors.BadRequest("INVALID_ACTION", "Unsupported bulk action for assistant_configs"))
			return
		}
	}

	if err != nil {
		errors.WriteJSON(w, r, errors.Internal("Bulk action failed: "+err.Error()))
		return
	}

	if affected > 0 {
		evType := "ContentUpdated"
		if action == "publish" {
			evType = "ContentPublished"
		} else if action == "draft" || action == "unpublish" || action == "delete" {
			evType = "ContentUnpublished"
		}
		h.notifyPublicEntityChange(entity, evType)
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	_ = json.NewEncoder(w).Encode(map[string]any{
		"data": map[string]any{
			"entity":   entity,
			"action":   action,
			"affected": affected,
		},
	})
}

func (h *Handler) applyStatusOrDelete(model any, ids []string, action, customStatus string) (int64, error) {
	switch action {
	case "delete":
		res := h.db.Where("id IN ?", ids).Delete(model)
		return res.RowsAffected, res.Error
	case "publish", "activate":
		res := h.db.Model(model).Where("id IN ?", ids).Update("status", "published")
		return res.RowsAffected, res.Error
	case "draft", "deactivate":
		res := h.db.Model(model).Where("id IN ?", ids).Update("status", "draft")
		return res.RowsAffected, res.Error
	case "archive":
		res := h.db.Model(model).Where("id IN ?", ids).Update("status", "archived")
		return res.RowsAffected, res.Error
	case "set_status":
		st := strings.TrimSpace(customStatus)
		if st == "" {
			return 0, fmt.Errorf("missing status")
		}
		res := h.db.Model(model).Where("id IN ?", ids).Update("status", st)
		return res.RowsAffected, res.Error
	default:
		return 0, fmt.Errorf("unsupported action: %s", action)
	}
}
