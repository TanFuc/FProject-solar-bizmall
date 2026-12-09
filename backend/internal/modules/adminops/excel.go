package adminops

import (
	"bytes"
	"fmt"
	"net/http"
	"strings"

	"bmsolar-backend/internal/database/models"

	"github.com/xuri/excelize/v2"
)

type excelColumnSpec struct {
	Key        string
	Required   bool
	Note       string
	DropdownOf string // reference list key in DanhMucThamChieu or inline enum key
}

type excelEntityLayout struct {
	Title   string
	Columns []excelColumnSpec
}

var excelLayouts = map[string]excelEntityLayout{
	"products": {
		Title: "BM SOLAR — FILE MẪU NHẬP SẢN PHẨM / THIẾT BỊ (Slug & SKU tự sinh thông minh)",
		Columns: []excelColumnSpec{
			{Key: "name", Required: true, Note: "[BẮT BUỘC] Tên thiết bị (Slug tự sinh tự động theo tên)"},
			{Key: "categoryKey", Required: true, Note: "[BẮT BUỘC] Chọn Key Danh mục từ danh sách website", DropdownOf: "categories"},
			{Key: "brandKey", Required: true, Note: "[BẮT BUỘC] Chọn Key Thương hiệu đã tạo trước trong mục Thương hiệu & Logo", DropdownOf: "brands"},
			{Key: "status", Required: true, Note: "[BẮT BUỘC] Chọn trạng thái: published hoặc draft", DropdownOf: "publish_status"},
			{Key: "priceMin", Required: false, Note: "[TÙY CHỌN] Giá thấp nhất (VNĐ, VD: 12000000)"},
			{Key: "priceMax", Required: false, Note: "[TÙY CHỌN] Giá cao nhất (VNĐ, VD: 18000000)"},
			{Key: "originalPrice", Required: false, Note: "[TÙY CHỌN] Giá gốc trước giảm (VNĐ)"},
			{Key: "salePrice", Required: false, Note: "[TÙY CHỌN] Giá giảm khuyến mãi (VNĐ, tự tính %)"},
			{Key: "consultUrl", Required: false, Note: "[TÙY CHỌN] Link tư vấn ngoài https://... (mở tab mới)"},
			{Key: "summary", Required: true, Note: "[BẮT BUỘC] Mô tả tóm tắt ngắn gọn hiển thị trên thẻ"},
			{Key: "description", Required: false, Note: "[TÙY CHỌN] Mô tả chi tiết thiết bị"},
			{Key: "coverUrl", Required: false, Note: "[TÙY CHỌN] Link ảnh (copy từ Kho Ảnh Admin)"},
			{Key: "sku", Required: false, Note: "[TÙY CHỌN] Mã SKU (để trống hệ thống tự sinh)"},
			{Key: "specificationJson", Required: false, Note: "[TÙY CHỌN] JSON thông số kỹ thuật VD: {\"power\":\"650Wp\"}"},
		},
	},
	"product_categories": {
		Title: "BM SOLAR — FILE MẪU NHẬP DANH MỤC SẢN PHẨM (Slug tự sinh theo tên)",
		Columns: []excelColumnSpec{
			{Key: "name", Required: true, Note: "[BẮT BUỘC] Tên danh mục sản phẩm (Slug tự sinh)"},
			{Key: "status", Required: true, Note: "[BẮT BUỘC] Chọn trạng thái hiển thị", DropdownOf: "publish_status"},
			{Key: "sortOrder", Required: false, Note: "[TÙY CHỌN] Thứ tự hiển thị (số nhỏ lên trước)"},
			{Key: "description", Required: false, Note: "[TÙY CHỌN] Mô tả ngắn về danh mục"},
		},
	},
	"brands": {
		Title: "BM SOLAR — FILE MẪU NHẬP THƯƠNG HIỆU / HÃNG SẢN XUẤT (Slug tự sinh)",
		Columns: []excelColumnSpec{
			{Key: "name", Required: true, Note: "[BẮT BUỘC] Tên thương hiệu (Slug tự sinh)"},
			{Key: "origin", Required: false, Note: "[TÙY CHỌN] Xuất xứ VD: Đức, Nhật Bản, Trung Quốc"},
			{Key: "foundedYear", Required: false, Note: "[TÙY CHỌN] Năm thành lập VD: 2009"},
			{Key: "revenue", Required: false, Note: "[TÙY CHỌN] Doanh thu tham khảo VD: ~2,2 tỷ USD"},
			{Key: "markets", Required: false, Note: "[TÙY CHỌN] Thị trường VD: 80+ quốc gia"},
			{Key: "isEuropean", Required: false, Note: "[TÙY CHỌN] Thương hiệu Châu Âu (true/false)", DropdownOf: "bool_status"},
			{Key: "logoUrl", Required: false, Note: "[TÙY CHỌN] Link logo (copy từ Kho Ảnh Admin)"},
			{Key: "description", Required: false, Note: "[TÙY CHỌN] Mô tả ngắn thương hiệu"},
		},
	},
	"turnkey_packages": {
		Title: "BM SOLAR — FILE MẪU NHẬP GÓI LẮP ĐẶT TRỌN GÓI (Slug tự sinh)",
		Columns: []excelColumnSpec{
			{Key: "title", Required: true, Note: "[BẮT BUỘC] Tên gói lắp đặt (Slug tự sinh)"},
			{Key: "billTier", Required: true, Note: "[BẮT BUỘC] Chọn mức hóa đơn điện/tháng", DropdownOf: "bill_tiers"},
			{Key: "systemType", Required: true, Note: "[BẮT BUỘC] Loại hệ thống: on_grid / hybrid", DropdownOf: "system_types"},
			{Key: "priceVnd", Required: true, Note: "[BẮT BUỘC] Giá trọn gói (VNĐ, VD: 62000000)"},
			{Key: "capacityLabel", Required: true, Note: "[BẮT BUỘC] Công suất VD: 5 kWp"},
			{Key: "dailyYield", Required: false, Note: "[TÙY CHỌN] Sản lượng ngày VD: 20 - 24 kWh/ngày"},
			{Key: "monthlySavings", Required: false, Note: "[TÙY CHỌN] Tiết kiệm tháng VD: 2,1 triệu/tháng"},
			{Key: "paybackYears", Required: false, Note: "[TÙY CHỌN] Thời gian hoàn vốn VD: 3.0 - 3.5 năm"},
			{Key: "lifespan", Required: false, Note: "[TÙY CHỌN] Tuổi thọ hệ thống VD: 25+ năm"},
			{Key: "status", Required: true, Note: "[BẮT BUỘC] Chọn trạng thái hiển thị", DropdownOf: "publish_status"},
			{Key: "sortOrder", Required: false, Note: "[TÙY CHỌN] Thứ tự hiển thị (số nhỏ lên trước)"},
			{Key: "configDetails", Required: false, Note: "[TÙY CHỌN] Các hạng mục cấu hình cách nhau bằng dấu ;"},
			{Key: "legalNote", Required: false, Note: "[TÙY CHỌN] Ghi chú pháp lý / Nghị định 58"},
		},
	},
	"projects": {
		Title: "BM SOLAR — FILE MẪU NHẬP DỰ ÁN CÔNG TRÌNH (Slug tự sinh theo tiêu đề)",
		Columns: []excelColumnSpec{
			{Key: "title", Required: true, Note: "[BẮT BUỘC] Tên dự án (Slug tự sinh)"},
			{Key: "projectTypeKey", Required: true, Note: "[BẮT BUỘC] Chọn Key Loại hình dự án từ danh sách", DropdownOf: "project_types"},
			{Key: "provinceKey", Required: true, Note: "[BẮT BUỘC] Chọn Key Tỉnh/Thành phố từ danh sách", DropdownOf: "provinces"},
			{Key: "summary", Required: true, Note: "[BẮT BUỘC] Mô tả tóm tắt dự án"},
			{Key: "status", Required: true, Note: "[BẮT BUỘC] Chọn trạng thái hiển thị", DropdownOf: "publish_status"},
		},
	},
	"articles": {
		Title: "BM SOLAR — FILE MẪU NHẬP TIN TỨC & CẨM NANG (Slug tự sinh)",
		Columns: []excelColumnSpec{
			{Key: "title", Required: true, Note: "[BẮT BUỘC] Tiêu đề bài viết (Slug tự sinh)"},
			{Key: "excerpt", Required: true, Note: "[BẮT BUỘC] Đoạn tóm tắt ngắn hiển thị danh sách"},
			{Key: "body", Required: true, Note: "[BẮT BUỘC] Nội dung chi tiết bài viết"},
			{Key: "status", Required: true, Note: "[BẮT BUỘC] Chọn trạng thái hiển thị", DropdownOf: "publish_status"},
		},
	},
	"solutions": {
		Title: "BM SOLAR — FILE MẪU NHẬP GIẢI PHÁP NĂNG LƯỢNG (Slug tự sinh)",
		Columns: []excelColumnSpec{
			{Key: "title", Required: true, Note: "[BẮT BUỘC] Tên giải pháp (Slug tự sinh)"},
			{Key: "subtitle", Required: false, Note: "[TÙY CHỌN] Dòng mô tả phụ nổi bật"},
			{Key: "audienceCode", Required: true, Note: "[BẮT BUỘC] Chọn nhóm khách hàng", DropdownOf: "audiences"},
			{Key: "capacityRange", Required: true, Note: "[BẮT BUỘC] Dải công suất VD: 10kWp - 20kWp"},
			{Key: "heroImage", Required: false, Note: "[TÙY CHỌN] Link ảnh banner (copy từ Kho Ảnh Admin)"},
			{Key: "monthlySavings", Required: false, Note: "[TÙY CHỌN] Tiết kiệm điện/tháng"},
			{Key: "roiYears", Required: false, Note: "[TÙY CHỌN] Thời gian hoàn vốn"},
			{Key: "warrantyPeriod", Required: false, Note: "[TÙY CHỌN] Chính sách bảo hành"},
			{Key: "overview", Required: false, Note: "[TÙY CHỌN] Tổng quan giải pháp"},
			{Key: "benefits", Required: false, Note: "[TÙY CHỌN] Các lợi ích cách nhau bằng dấu ;"},
			{Key: "status", Required: true, Note: "[BẮT BUỘC] Chọn trạng thái hiển thị", DropdownOf: "publish_status"},
			{Key: "sortOrder", Required: false, Note: "[TÙY CHỌN] Thứ tự hiển thị"},
		},
	},
	"branches": {
		Title: "BM SOLAR — FILE MẪU NHẬP CHI NHÁNH / HỆ THỐNG (Slug tự sinh)",
		Columns: []excelColumnSpec{
			{Key: "code", Required: true, Note: "[BẮT BUỘC] Mã chi nhánh duy nhất VD: BM-DN"},
			{Key: "name", Required: true, Note: "[BẮT BUỘC] Tên chi nhánh (Slug tự sinh)"},
			{Key: "provinceName", Required: true, Note: "[BẮT BUỘC] Tỉnh / Thành phố"},
			{Key: "streetAddress", Required: true, Note: "[BẮT BUỘC] Địa chỉ chi tiết"},
			{Key: "phone", Required: false, Note: "[TÙY CHỌN] Số điện thoại / Hotline"},
			{Key: "email", Required: false, Note: "[TÙY CHỌN] Email chi nhánh"},
			{Key: "zalo", Required: false, Note: "[TÙY CHỌN] Số Zalo tư vấn"},
			{Key: "isHeadquarters", Required: false, Note: "[TÙY CHỌN] Là trụ sở chính (true/false)", DropdownOf: "bool_status"},
			{Key: "isActive", Required: true, Note: "[BẮT BUỘC] Trạng thái hoạt động (true/false)", DropdownOf: "bool_status"},
			{Key: "sortOrder", Required: false, Note: "[TÙY CHỌN] Thứ tự sắp xếp"},
		},
	},
	"contact_channels": {
		Title: "BM SOLAR — FILE MẪU NHẬP KÊNH LIÊN HỆ / HOTLINE / SOCIAL",
		Columns: []excelColumnSpec{
			{Key: "branchKey", Required: false, Note: "[TÙY CHỌN] Chọn Key Chi nhánh (để trống = Toàn hệ thống)", DropdownOf: "branches"},
			{Key: "type", Required: true, Note: "[BẮT BUỘC] Chọn loại kênh liên hệ", DropdownOf: "channel_types"},
			{Key: "label", Required: true, Note: "[BẮT BUỘC] Tên hiển thị của nút liên hệ"},
			{Key: "target", Required: true, Note: "[BẮT BUỘC] SĐT, Email hoặc Link Facebook/Zalo"},
			{Key: "accentColor", Required: false, Note: "[TÙY CHỌN] Mã màu Hex VD: #0068FF"},
			{Key: "sortOrder", Required: false, Note: "[TÙY CHỌN] Thứ tự hiển thị"},
			{Key: "enabled", Required: true, Note: "[BẮT BUỘC] Bật hiển thị (true/false)", DropdownOf: "bool_status"},
		},
	},
	"leads": {
		Title: "BM SOLAR — FILE MẪU NHẬP KHÁCH HÀNG CẦN TƯ VẤN (LEADS)",
		Columns: []excelColumnSpec{
			{Key: "name", Required: true, Note: "[BẮT BUỘC] Họ tên khách hàng"},
			{Key: "phone", Required: true, Note: "[BẮT BUỘC] Số điện thoại liên hệ"},
			{Key: "email", Required: false, Note: "[TÙY CHỌN] Địa chỉ Email"},
			{Key: "message", Required: false, Note: "[TÙY CHỌN] Nội dung nhu cầu tư vấn"},
			{Key: "sourcePage", Required: false, Note: "[TÙY CHỌN] Nguồn trang VD: /gia-lap-tron-goi"},
			{Key: "status", Required: false, Note: "[TÙY CHỌN] Trạng thái xử lý Lead", DropdownOf: "lead_status"},
			{Key: "refCode", Required: false, Note: "[TÙY CHỌN] Mã tham chiếu (tự sinh nếu bỏ trống)"},
		},
	},
	"assistant_configs": {
		Title: "BM SOLAR — FILE MẪU NHẬP KỊCH BẢN TRỢ LÝ AI BM SOLAR",
		Columns: []excelColumnSpec{
			{Key: "locale", Required: true, Note: "[BẮT BUỘC] Ngôn ngữ: vi-VN hoặc en-US", DropdownOf: "locales"},
			{Key: "targetKind", Required: true, Note: "[BẮT BUỘC] Phạm vi áp dụng: global / path", DropdownOf: "assistant_targets"},
			{Key: "targetKey", Required: false, Note: "[TÙY CHỌN] Đường dẫn trang VD: /san-pham"},
			{Key: "enabled", Required: true, Note: "[BẮT BUỘC] Bật trợ lý (true/false)", DropdownOf: "bool_status"},
			{Key: "title", Required: true, Note: "[BẮT BUỘC] Tiêu đề trợ lý"},
			{Key: "intro", Required: false, Note: "[TÙY CHỌN] Lời chào mở đầu"},
			{Key: "question", Required: false, Note: "[TÙY CHỌN] Câu hỏi gợi ý mẫu"},
			{Key: "answer", Required: false, Note: "[TÙY CHỌN] Câu trả lời tương ứng"},
			{Key: "publish", Required: true, Note: "[BẮT BUỘC] Xuất bản ngay (true/false)", DropdownOf: "bool_status"},
		},
	},
}

func extractRefKey(raw string) string {
	s := strings.TrimSpace(raw)
	if idx := strings.Index(s, "|"); idx >= 0 {
		return strings.TrimSpace(s[:idx])
	}
	return s
}

func (h *Handler) collectReferenceLists() map[string][]string {
	refs := map[string][]string{
		"publish_status":    {"published", "draft"},
		"bool_status":       {"true", "false"},
		"system_types":      {"on_grid", "hybrid"},
		"audiences":         {"household", "business", "industrial"},
		"channel_types":     {"phone", "zalo", "email", "facebook", "youtube", "messenger", "hotline"},
		"lead_status":       {"new", "contacted", "qualified", "closed"},
		"locales":           {"vi-VN", "en-US"},
		"assistant_targets": {"global", "path"},
		"bill_tiers": {
			"duoi-1-trieu", "1-2-trieu", "2-3-trieu", "3-5-trieu",
			"5-8-trieu", "8-10-trieu", "10-20-trieu",
		},
	}

	var cats []models.ProductCategory
	h.db.Order("sort_order ASC, name ASC").Find(&cats)
	catOpts := make([]string, 0, len(cats))
	for _, c := range cats {
		catOpts = append(catOpts, fmt.Sprintf("%s | %s", c.Slug, c.Name))
	}
	if len(catOpts) == 0 {
		catOpts = append(catOpts, "tam-pin-nang-luong-mat-troi | Tấm pin năng lượng mặt trời")
	}
	refs["categories"] = catOpts

	var brands []models.Brand
	h.db.Order("name ASC").Find(&brands)
	brandOpts := make([]string, 0, len(brands))
	for _, b := range brands {
		brandOpts = append(brandOpts, fmt.Sprintf("%s | %s", b.Slug, b.Name))
	}
	if len(brandOpts) == 0 {
		brandOpts = append(brandOpts, "aiko | AIKO Solar")
	}
	refs["brands"] = brandOpts

	var branches []models.Branch
	h.db.Order("sort_order ASC, name ASC").Find(&branches)
	branchOpts := make([]string, 0, len(branches))
	for _, br := range branches {
		branchOpts = append(branchOpts, fmt.Sprintf("%s | %s", br.Code, br.Name))
	}
	if len(branchOpts) == 0 {
		branchOpts = append(branchOpts, "HCM-GV | Trụ Sở Chính — Gò Vấp, TP.HCM")
	}
	refs["branches"] = branchOpts

	var pTypes []models.ProjectType
	h.db.Order("name ASC").Find(&pTypes)
	ptOpts := make([]string, 0, len(pTypes))
	for _, pt := range pTypes {
		ptOpts = append(ptOpts, fmt.Sprintf("%s | %s", pt.Slug, pt.Name))
	}
	if len(ptOpts) == 0 {
		ptOpts = append(ptOpts, "industrial | Nhà xưởng công nghiệp")
	}
	refs["project_types"] = ptOpts

	var provs []models.Province
	h.db.Order("name ASC").Find(&provs)
	provOpts := make([]string, 0, len(provs))
	for _, pr := range provs {
		provOpts = append(provOpts, fmt.Sprintf("%s | %s", pr.Code, pr.Name))
	}
	if len(provOpts) == 0 {
		provOpts = append(provOpts, "binh-dinh | Bình Định")
	}
	refs["provinces"] = provOpts

	return refs
}

func (h *Handler) buildSampleRowsForExcel(entity string, refs map[string][]string) []map[string]any {
	first := func(listKey, fallback string) string {
		if vals := refs[listKey]; len(vals) > 0 {
			return vals[0]
		}
		return fallback
	}
	switch entity {
	case "products":
		return []map[string]any{
			{
				"name":              "Tấm Pin AIKO N-Type ABC 650Wp (Mẫu)",
				"categoryKey":       first("categories", "tam-pin-nang-luong-mat-troi | Tấm pin năng lượng mặt trời"),
				"brandKey":          first("brands", "aiko | AIKO Solar"),
				"status":            "published",
				"priceMin":          2850000,
				"priceMax":          3450000,
				"originalPrice":     3800000,
				"salePrice":         2950000,
				"consultUrl":        "",
				"summary":           "Tấm pin hiệu suất cao 24.2%, bảo hành 15 năm vật lý và 30 năm hiệu suất.",
				"description":       "Mô tả chi tiết tấm pin AIKO N-Type ABC công suất 650Wp.",
				"coverUrl":          "/images/designs/cat-panel.png",
				"sku":               "",
				"specificationJson": `{"power":"650Wp","efficiency":"24.2%","warranty":"15 năm vật lý / 30 năm hiệu suất"}`,
			},
		}
	case "projects":
		return []map[string]any{
			{
				"title":          "Hệ Thống Điện Mặt Trời 100kWp Nhà Xưởng (Mẫu)",
				"projectTypeKey": first("project_types", "industrial | Nhà xưởng công nghiệp"),
				"provinceKey":    first("provinces", "binh-dinh | Bình Định"),
				"summary":        "Lắp đặt trọn gói 100kWp giúp tiết kiệm 35% chi phí điện giờ cao điểm cho nhà xưởng.",
				"status":         "published",
			},
		}
	case "contact_channels":
		return []map[string]any{
			{
				"branchKey":   first("branches", "HCM-GV | Trụ Sở Chính — Gò Vấp, TP.HCM"),
				"type":        "zalo",
				"label":       "Zalo Kỹ Thuật 24/7",
				"target":      "0901234567",
				"accentColor": "#0068FF",
				"sortOrder":   10,
				"enabled":     "true",
			},
		}
	default:
		if spec, ok := entitySpecs[entity]; ok {
			return spec.Sample
		}
		return nil
	}
}

func (h *Handler) writeExcelWorkbook(w http.ResponseWriter, filename, entity string, rows []map[string]any, isTemplate bool) error {
	layout, ok := excelLayouts[entity]
	if !ok {
		return fmt.Errorf("unsupported entity %s", entity)
	}
	refs := h.collectReferenceLists()
	if isTemplate && len(rows) == 0 {
		rows = h.buildSampleRowsForExcel(entity, refs)
	}

	f := excelize.NewFile()
	defer func() { _ = f.Close() }()

	const mainSheet = "DuLieuNhap"
	const refSheet = "DanhMucThamChieu"
	_ = f.SetSheetName("Sheet1", mainSheet)
	_, _ = f.NewSheet(refSheet)

	// Populate Reference Lookup Sheet (DanhMucThamChieu) with width=20 on every populated column
	refOrder := []struct {
		Key   string
		Title string
	}{
		{"categories", "Danh mục (categoryKey)"},
		{"brands", "Thương hiệu (brandKey)"},
		{"branches", "Chi nhánh (branchKey)"},
		{"publish_status", "Trạng thái (status)"},
		{"bool_status", "Giá trị Đúng/Sai"},
		{"project_types", "Loại dự án (projectTypeKey)"},
		{"provinces", "Tỉnh/Thành (provinceKey)"},
		{"bill_tiers", "Mức hóa đơn (billTier)"},
		{"system_types", "Loại hệ thống (systemType)"},
		{"audiences", "Đối tượng (audienceCode)"},
		{"channel_types", "Loại kênh liên hệ"},
		{"lead_status", "Trạng thái Lead"},
		{"locales", "Ngôn ngữ (locale)"},
		{"assistant_targets", "Phạm vi Trợ lý"},
	}

	refHeaderStyle, _ := f.NewStyle(&excelize.Style{
		Font:      &excelize.Font{Bold: true, Color: "#FFFFFF", Size: 10, Family: "Calibri"},
		Fill:      excelize.Fill{Type: "pattern", Color: []string{"#0D2E63"}, Pattern: 1},
		Alignment: &excelize.Alignment{Horizontal: "center", Vertical: "center", WrapText: true},
		Border: []excelize.Border{
			{Type: "left", Color: "#CBD5E1", Style: 1},
			{Type: "right", Color: "#CBD5E1", Style: 1},
			{Type: "top", Color: "#CBD5E1", Style: 1},
			{Type: "bottom", Color: "#CBD5E1", Style: 1},
		},
	})
	refCellStyle, _ := f.NewStyle(&excelize.Style{
		Font:      &excelize.Font{Color: "#1E293B", Size: 10, Family: "Calibri"},
		Alignment: &excelize.Alignment{Horizontal: "left", Vertical: "center", WrapText: true},
		Border: []excelize.Border{
			{Type: "left", Color: "#E2E8F0", Style: 1},
			{Type: "right", Color: "#E2E8F0", Style: 1},
			{Type: "top", Color: "#E2E8F0", Style: 1},
			{Type: "bottom", Color: "#E2E8F0", Style: 1},
		},
	})

	refRangeByKey := map[string]string{}
	_ = f.SetRowHeight(refSheet, 1, 28)
	for idx, entry := range refOrder {
		colLetter, _ := excelize.ColumnNumberToName(idx + 1)
		_ = f.SetColWidth(refSheet, colLetter, colLetter, 20)
		_ = f.SetCellValue(refSheet, colLetter+"1", entry.Title)
		_ = f.SetCellStyle(refSheet, colLetter+"1", colLetter+"1", refHeaderStyle)

		items := refs[entry.Key]
		for rIdx, val := range items {
			cell := fmt.Sprintf("%s%d", colLetter, rIdx+2)
			_ = f.SetCellValue(refSheet, cell, val)
			_ = f.SetCellStyle(refSheet, cell, cell, refCellStyle)
		}
		if len(items) > 0 {
			refRangeByKey[entry.Key] = fmt.Sprintf("'%s'!$%s$2:$%s$%d", refSheet, colLetter, colLetter, len(items)+1)
		}
	}

	// Styles for Main Sheet (DuLieuNhap)
	colCount := len(layout.Columns)
	lastCol, _ := excelize.ColumnNumberToName(colCount)

	titleStyle, _ := f.NewStyle(&excelize.Style{
		Font:      &excelize.Font{Bold: true, Color: "#FFFFFF", Size: 13, Family: "Calibri"},
		Fill:      excelize.Fill{Type: "pattern", Color: []string{"#0D2E63"}, Pattern: 1},
		Alignment: &excelize.Alignment{Horizontal: "left", Vertical: "center", Indent: 1},
	})
	legendStyle, _ := f.NewStyle(&excelize.Style{
		Font:      &excelize.Font{Bold: true, Color: "#163A6B", Size: 10, Family: "Calibri"},
		Fill:      excelize.Fill{Type: "pattern", Color: []string{"#EBF4FF"}, Pattern: 1},
		Alignment: &excelize.Alignment{Horizontal: "left", Vertical: "center", Indent: 1, WrapText: true},
		Border: []excelize.Border{
			{Type: "bottom", Color: "#BFDBFE", Style: 2},
		},
	})
	reqHeaderStyle, _ := f.NewStyle(&excelize.Style{
		Font:      &excelize.Font{Bold: true, Color: "#FFFFFF", Size: 10.5, Family: "Calibri"},
		Fill:      excelize.Fill{Type: "pattern", Color: []string{"#E85D04"}, Pattern: 1},
		Alignment: &excelize.Alignment{Horizontal: "center", Vertical: "center", WrapText: true},
		Border: []excelize.Border{
			{Type: "left", Color: "#FFFFFF", Style: 1},
			{Type: "right", Color: "#FFFFFF", Style: 1},
			{Type: "top", Color: "#0D2E63", Style: 1},
			{Type: "bottom", Color: "#9A3412", Style: 2},
		},
	})
	optHeaderStyle, _ := f.NewStyle(&excelize.Style{
		Font:      &excelize.Font{Bold: true, Color: "#FFFFFF", Size: 10.5, Family: "Calibri"},
		Fill:      excelize.Fill{Type: "pattern", Color: []string{"#0D4EA6"}, Pattern: 1},
		Alignment: &excelize.Alignment{Horizontal: "center", Vertical: "center", WrapText: true},
		Border: []excelize.Border{
			{Type: "left", Color: "#FFFFFF", Style: 1},
			{Type: "right", Color: "#FFFFFF", Style: 1},
			{Type: "top", Color: "#0D2E63", Style: 1},
			{Type: "bottom", Color: "#0D2E63", Style: 2},
		},
	})
	reqNoteStyle, _ := f.NewStyle(&excelize.Style{
		Font:      &excelize.Font{Italic: true, Color: "#9A3412", Size: 9, Family: "Calibri"},
		Fill:      excelize.Fill{Type: "pattern", Color: []string{"#FFF2E8"}, Pattern: 1},
		Alignment: &excelize.Alignment{Horizontal: "center", Vertical: "center", WrapText: true},
		Border: []excelize.Border{
			{Type: "left", Color: "#FED7AA", Style: 1},
			{Type: "right", Color: "#FED7AA", Style: 1},
			{Type: "bottom", Color: "#FDBA74", Style: 2},
		},
	})
	optNoteStyle, _ := f.NewStyle(&excelize.Style{
		Font:      &excelize.Font{Italic: true, Color: "#334E68", Size: 9, Family: "Calibri"},
		Fill:      excelize.Fill{Type: "pattern", Color: []string{"#F0F6FC"}, Pattern: 1},
		Alignment: &excelize.Alignment{Horizontal: "center", Vertical: "center", WrapText: true},
		Border: []excelize.Border{
			{Type: "left", Color: "#CBD5E1", Style: 1},
			{Type: "right", Color: "#CBD5E1", Style: 1},
			{Type: "bottom", Color: "#94A3B8", Style: 2},
		},
	})
	sampleRowStyle, _ := f.NewStyle(&excelize.Style{
		Font:      &excelize.Font{Color: "#0F172A", Size: 10, Family: "Calibri"},
		Fill:      excelize.Fill{Type: "pattern", Color: []string{"#F0FDF4"}, Pattern: 1},
		Alignment: &excelize.Alignment{Horizontal: "left", Vertical: "center", WrapText: true},
		Border: []excelize.Border{
			{Type: "left", Color: "#CBD5E1", Style: 1},
			{Type: "right", Color: "#CBD5E1", Style: 1},
			{Type: "top", Color: "#CBD5E1", Style: 1},
			{Type: "bottom", Color: "#CBD5E1", Style: 1},
		},
	})
	evenRowStyle, _ := f.NewStyle(&excelize.Style{
		Font:      &excelize.Font{Color: "#0F172A", Size: 10, Family: "Calibri"},
		Fill:      excelize.Fill{Type: "pattern", Color: []string{"#FFFFFF"}, Pattern: 1},
		Alignment: &excelize.Alignment{Horizontal: "left", Vertical: "center", WrapText: true},
		Border: []excelize.Border{
			{Type: "left", Color: "#E2E8F0", Style: 1},
			{Type: "right", Color: "#E2E8F0", Style: 1},
			{Type: "top", Color: "#E2E8F0", Style: 1},
			{Type: "bottom", Color: "#E2E8F0", Style: 1},
		},
	})
	oddRowStyle, _ := f.NewStyle(&excelize.Style{
		Font:      &excelize.Font{Color: "#0F172A", Size: 10, Family: "Calibri"},
		Fill:      excelize.Fill{Type: "pattern", Color: []string{"#F8FAFC"}, Pattern: 1},
		Alignment: &excelize.Alignment{Horizontal: "left", Vertical: "center", WrapText: true},
		Border: []excelize.Border{
			{Type: "left", Color: "#E2E8F0", Style: 1},
			{Type: "right", Color: "#E2E8F0", Style: 1},
			{Type: "top", Color: "#E2E8F0", Style: 1},
			{Type: "bottom", Color: "#E2E8F0", Style: 1},
		},
	})

	// Row 1: Title Banner
	_ = f.MergeCell(mainSheet, "A1", lastCol+"1")
	titleText := layout.Title
	if !isTemplate {
		titleText = strings.Replace(titleText, "FILE MẪU NHẬP", "XUẤT DỮ LIỆU", 1)
	}
	_ = f.SetCellValue(mainSheet, "A1", titleText)
	_ = f.SetCellStyle(mainSheet, "A1", lastCol+"1", titleStyle)
	_ = f.SetRowHeight(mainSheet, 1, 34)

	// Row 2: Legend Banner
	_ = f.MergeCell(mainSheet, "A2", lastCol+"2")
	_ = f.SetCellValue(mainSheet, "A2", "HƯỚNG DẪN:  [Ô CAM có dấu (*)] = BẮT BUỘC NHẬP   |   [Ô XANH] = TÙY CHỌN (bỏ trống sẽ tự sinh/bỏ qua)   |   Cột có mũi tên xổ xuống = Chọn Key có sẵn từ website (xem thêm sheet DanhMucThamChieu)")
	_ = f.SetCellStyle(mainSheet, "A2", lastCol+"2", legendStyle)
	_ = f.SetRowHeight(mainSheet, 2, 26)

	// Row 3 (Keys) & Row 4 (Vietnamese Notes) + Set width=20 on EVERY column
	_ = f.SetRowHeight(mainSheet, 3, 28)
	_ = f.SetRowHeight(mainSheet, 4, 46)
	for i, col := range layout.Columns {
		colLetter, _ := excelize.ColumnNumberToName(i + 1)
		_ = f.SetColWidth(mainSheet, colLetter, colLetter, 20)

		headerLabel := col.Key
		if col.Required {
			headerLabel = col.Key + " (*)"
		}
		_ = f.SetCellValue(mainSheet, colLetter+"3", headerLabel)
		_ = f.SetCellValue(mainSheet, colLetter+"4", col.Note)
		if col.Required {
			_ = f.SetCellStyle(mainSheet, colLetter+"3", colLetter+"3", reqHeaderStyle)
			_ = f.SetCellStyle(mainSheet, colLetter+"4", colLetter+"4", reqNoteStyle)
		} else {
			_ = f.SetCellStyle(mainSheet, colLetter+"3", colLetter+"3", optHeaderStyle)
			_ = f.SetCellStyle(mainSheet, colLetter+"4", colLetter+"4", optNoteStyle)
		}
	}

	// Data rows starting at Row 5
	dataStartRow := 5
	totalGridRows := len(rows)
	if isTemplate && totalGridRows < 200 {
		totalGridRows = 200
	}
	if totalGridRows < 10 {
		totalGridRows = 10
	}

	for rIdx := 0; rIdx < totalGridRows; rIdx++ {
		excelRow := dataStartRow + rIdx
		rowStyle := evenRowStyle
		if isTemplate && rIdx == 0 && len(rows) > 0 {
			rowStyle = sampleRowStyle
			_ = f.SetRowHeight(mainSheet, excelRow, 30)
		} else if rIdx%2 == 1 {
			rowStyle = oddRowStyle
			_ = f.SetRowHeight(mainSheet, excelRow, 24)
		} else {
			_ = f.SetRowHeight(mainSheet, excelRow, 24)
		}

		var rec map[string]any
		if rIdx < len(rows) {
			rec = rows[rIdx]
		}
		for cIdx, col := range layout.Columns {
			colLetter, _ := excelize.ColumnNumberToName(cIdx + 1)
			cell := fmt.Sprintf("%s%d", colLetter, excelRow)
			if rec != nil {
				if val, ok := rec[col.Key]; ok && val != nil && fmt.Sprintf("%v", val) != "" {
					_ = f.SetCellValue(mainSheet, cell, val)
				}
			}
			_ = f.SetCellStyle(mainSheet, cell, cell, rowStyle)
		}
	}

	// Attach live Excel Data Validations (dropdown lists) to every key/enum column across Rows 5..dataEnd
	dataEndRow := dataStartRow + totalGridRows - 1
	for cIdx, col := range layout.Columns {
		if col.DropdownOf == "" {
			continue
		}
		formulaRange, ok := refRangeByKey[col.DropdownOf]
		if !ok {
			continue
		}
		colLetter, _ := excelize.ColumnNumberToName(cIdx + 1)
		dv := excelize.NewDataValidation(true)
		dv.Sqref = fmt.Sprintf("%s%d:%s%d", colLetter, dataStartRow, colLetter, dataEndRow)
		dv.SetSqrefDropList(formulaRange)
		dv.SetInput("Chọn từ danh sách website", col.Note)
		dv.SetError(excelize.DataValidationErrorStyleStop, "Giá trị chưa hợp lệ", "Vui lòng chọn đúng Key có sẵn trong danh sách xổ xuống.")
		_ = f.AddDataValidation(mainSheet, dv)
	}

	// Freeze top 4 rows (Title + Legend + Key Headers + Notes)
	_ = f.SetPanes(mainSheet, &excelize.Panes{
		Freeze:      true,
		YSplit:      4,
		TopLeftCell: "A5",
		ActivePane:  "bottomLeft",
	})
	f.SetActiveSheet(0)

	var buf bytes.Buffer
	if err := f.Write(&buf); err != nil {
		return err
	}

	w.Header().Set("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
	w.Header().Set("Content-Disposition", fmt.Sprintf(`attachment; filename="%s"`, filename))
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(buf.Bytes())
	return nil
}

func parseExcelRecords(data []byte) ([]map[string]any, []string, error) {
	f, err := excelize.OpenReader(bytes.NewReader(data))
	if err != nil {
		return nil, nil, fmt.Errorf("không thể đọc file Excel (.xlsx): %w", err)
	}
	defer func() { _ = f.Close() }()

	sheetName := "DuLieuNhap"
	if idx, err := f.GetSheetIndex(sheetName); err != nil || idx < 0 {
		sheetName = f.GetSheetName(0)
	}
	allRows, err := f.GetRows(sheetName)
	if err != nil {
		return nil, nil, fmt.Errorf("không thể đọc dữ liệu sheet %s: %w", sheetName, err)
	}
	if len(allRows) < 2 {
		return nil, nil, fmt.Errorf("file Excel chưa có dữ liệu nhập")
	}

	// Auto-detect header row (supports both our styled template with headers on Row 3 and plain Excel with headers on Row 1)
	headerRowIdx := 0
	knownCols := map[string]bool{
		"name": true, "title": true, "sku": true, "slug": true,
		"categorykey": true, "categoryslug": true, "brandkey": true, "brandslug": true,
		"branchkey": true, "branchcode": true, "code": true, "label": true,
		"phone": true, "locale": true, "billtier": true, "status": true,
	}
	for rIdx := 0; rIdx < len(allRows) && rIdx < 6; rIdx++ {
		hits := 0
		for _, cell := range allRows[rIdx] {
			clean := cleanExcelHeaderKey(cell)
			if knownCols[strings.ToLower(clean)] {
				hits++
			}
		}
		if hits >= 2 {
			headerRowIdx = rIdx
			break
		}
	}

	rawHeaders := allRows[headerRowIdx]
	headers := make([]string, len(rawHeaders))
	for i, cell := range rawHeaders {
		headers[i] = cleanExcelHeaderKey(cell)
	}

	out := make([]map[string]any, 0)
	for _, line := range allRows[headerRowIdx+1:] {
		// Skip annotation row ([BẮT BUỘC] / [TÙY CHỌN])
		if isAnnotationRow(line) {
			continue
		}
		m := map[string]any{}
		nonEmpty := false
		for i, key := range headers {
			if key == "" {
				continue
			}
			val := ""
			if i < len(line) {
				val = strings.TrimSpace(line[i])
			}
			if val != "" {
				nonEmpty = true
			}
			m[key] = val
		}
		if nonEmpty {
			out = append(out, m)
		}
	}

	cleanHeaders := make([]string, 0, len(headers))
	for _, h := range headers {
		if h != "" {
			cleanHeaders = append(cleanHeaders, h)
		}
	}
	return out, cleanHeaders, nil
}

func cleanExcelHeaderKey(raw string) string {
	s := strings.TrimSpace(strings.TrimPrefix(raw, "\uFEFF"))
	s = strings.TrimSuffix(s, "(*)")
	s = strings.TrimSuffix(s, "*")
	return strings.TrimSpace(s)
}

func isAnnotationRow(line []string) bool {
	for _, cell := range line {
		t := strings.TrimSpace(cell)
		if t == "" {
			continue
		}
		if strings.HasPrefix(t, "[BẮT BUỘC]") || strings.HasPrefix(t, "[TÙY CHỌN]") {
			return true
		}
		return false
	}
	return false
}
