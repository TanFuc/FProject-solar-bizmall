package seed

import (
	"encoding/json"
	"net/url"
	"strings"

	"bmsolar-backend/internal/common/id"
	"bmsolar-backend/internal/config"
	"bmsolar-backend/internal/database/models"
	"bmsolar-backend/internal/modules/media"
	"gorm.io/gorm"
)

// PricingCatalog adds editable comparison tables and groups equipment by catalog brand.
func PricingCatalog(db *gorm.DB, cfg *config.Config) error {
	return db.Transaction(func(tx *gorm.DB) error {
		menu := tx.Model(&models.NavigationMenu{}).Select("id").Where("menu_key = ? AND locale = ?", "main_header", "vi-VN")
		var roots []models.NavigationItem
		if err := tx.Where("menu_id IN (?) AND parent_id IS NULL AND target_ref IN ?", menu,
			[]string{"/gia-lap-tron-goi", "/gia-thiet-bi", "/giai-phap"}).Find(&roots).Error; err != nil {
			return err
		}
		for _, root := range roots {
			if *root.TargetRef == "/giai-phap" {
				if err := seedServiceTabs(tx, root); err != nil {
					return err
				}
				continue
			}
			cover, previous := "/images/header/solar-panel.jpg", "/images/designs/hero-san-pham.png"
			if *root.TargetRef == "/gia-lap-tron-goi" {
				cover, previous = "https://images.bizmallgroup.com/01M6TP4KD9HNRWYKZ9QNKGBAKH_large.jpg", "/images/designs/hero-giai-phap.png"
				if err := seedServiceTabs(tx, root); err != nil {
					return err
				}
			}
			if err := tx.Model(&root).Where("image_url IS NULL OR image_url = ?", previous).Update("image_url", cover).Error; err != nil {
				return err
			}
			var tabs []models.NavigationItem
			if err := tx.Where("menu_id = ? AND parent_id = ?", root.MenuID, root.ID).Find(&tabs).Error; err != nil {
				return err
			}
			for _, tab := range tabs {
				if tab.TargetRef == nil {
					continue
				}
				if *root.TargetRef == "/gia-lap-tron-goi" && *tab.TargetRef == "/giai-phap/ho-gia-dinh" {
					if err := seedHouseholdComparison(tx, tab); err != nil {
						return err
					}
				}
				if *root.TargetRef == "/gia-lap-tron-goi" {
					if err := seedInstallationOptions(tx, tab); err != nil {
						return err
					}
				}
				if category, ok := strings.CutPrefix(*tab.TargetRef, "/san-pham?category="); ok && *root.TargetRef == "/gia-thiet-bi" {
					if err := seedEquipmentGroups(tx, cfg, tab, category); err != nil {
						return err
					}
					if err := seedEquipmentReferences(tx, tab, category); err != nil {
						return err
					}
				}
			}
		}
		return nil
	})
}

func seedInstallationOptions(tx *gorm.DB, tab models.NavigationItem) error {
	type optionRow struct {
		label, capacity string
		quoteVnd        int64
	}
	type optionGroup struct {
		label, note string
		rows        []optionRow
	}
	var groups []optionGroup
	switch *tab.TargetRef {
	case "/giai-phap/doanh-nghiep":
		groups = []optionGroup{
			{
				label: "Hệ Bám Tải Doanh Nghiệp",
				note:  "Tự dùng ban ngày (cắt cao điểm). Tối ưu hóa đơn điện giờ cao điểm cho văn phòng, khách sạn, siêu thị.",
				rows: []optionRow{
					{"10–20 triệu", "15–20 kWp", 195000000},
					{"20–40 triệu", "25–35 kWp", 320000000},
					{"40–70 triệu", "45–60 kWp", 540000000},
					{"70–100 triệu", "70–90 kWp", 790000000},
					{"100–150 triệu", "100–130 kWp", 1120000000},
					{"150–250 triệu", "150–220 kWp", 1780000000},
					{"Trên 250 triệu", "250+ kWp", 0},
				},
			},
			{
				label: "Hệ Lưu Trữ Công Nghiệp (C&I ESS)",
				note:  "Dự phòng sự cố & mất điện 24/7. Kết hợp tủ pin BESS LFP (EverCore / BYD / Huawei) chuyển mạch < 10ms.",
				rows: []optionRow{
					{"20–50 triệu", "30 kWp · 60 kWh", 680000000},
					{"50–80 triệu", "50 kWp · 100 kWh", 1150000000},
					{"80–120 triệu", "60 kWp · 120 kWh", 1450000000},
					{"120–200 triệu", "100 kWp · 215 kWh", 2350000000},
					{"200–350 triệu", "150 kWp · 300 kWh", 3400000000},
					{"350–500 triệu", "250 kWp · 500 kWh", 5200000000},
					{"Trên 500 triệu", "500+ kWp · MWh", 0},
				},
			},
		}
	case "/giai-phap/nha-xuong-cong-nghiep":
		groups = []optionGroup{
			{
				label: "Hệ Mái Xưởng Tự Đầu Tư",
				note:  "Quy mô 100 kWp – vài MWp. Trọn gói EPC, Zero-Export, hồ sơ PCCC & chứng chỉ xanh I-REC / ESG.",
				rows: []optionRow{
					{"50–100 triệu", "100–150 kWp", 1050000000},
					{"100–200 triệu", "200–300 kWp", 2150000000},
					{"200–400 triệu", "400–600 kWp", 4200000000},
					{"400–700 triệu", "700 kWp – 1 MWp", 7200000000},
					{"700tr – 1 tỷ", "1 – 1,5 MWp", 10800000000},
					{"1 – 2 tỷ", "2 – 3 MWp", 21000000000},
					{"Trên 2 tỷ", "3 – 10+ MWp", 0},
				},
			},
			{
				label: "Mô Hình Hợp Tác ESCO Thuê Mái",
				note:  "Đầu tư 0 đồng · Tiết kiệm 15–25% giá điện. BM SOLAR & quỹ đầu tư tài trợ 100% thiết bị và vận hành O&M.",
				rows: []optionRow{
					{"Điện > 100tr", "Từ 200 kWp", 0},
					{"Điện > 200tr", "Từ 400 kWp", 0},
					{"Điện > 500tr", "Từ 1 MWp", 0},
					{"Mái > 2.000m²", "~350 kWp", 0},
					{"Mái > 5.000m²", "~900 kWp", 0},
					{"Mái > 10.000m²", "~1,8 MWp", 0},
					{"Hợp đồng 20 năm", "Chuyển giao 0đ", 0},
				},
			},
		}
	default:
		switch tab.Label {
		case "Bơm nước năng lượng mặt trời":
			groups = []optionGroup{
				{
					label: "Bơm Tưới 1 Pha",
					note:  "Chọn công suất động cơ 1 pha đang dùng hoặc dự kiến lắp cho nông nghiệp, trang trại.",
					rows: []optionRow{
						{"3 HP", "2,2 kW · 1 Pha", 36000000},
					},
				},
				{
					label: "Bơm Tưới 3 Pha",
					note:  "Biến tần bơm chuyên dụng MPPT dải rộng, chạy trực tiếp quang năng cho cột áp và lưu lượng lớn.",
					rows: []optionRow{
						{"3 HP", "2,2 kW · 3 Pha", 38000000},
						{"5,5 HP", "4 kW · 3 Pha", 58000000},
						{"7,5 HP", "5,5 kW · 3 Pha", 76000000},
						{"10 HP", "7,5 kW · 3 Pha", 98000000},
						{"15 HP", "11 kW · 3 Pha", 142000000},
						{"20 HP", "15 kW · 3 Pha", 188000000},
						{"25 HP", "18,5 kW · 3 Pha", 232000000},
						{"30 HP", "22 kW · 3 Pha", 275000000},
					},
				},
			}
		case "Vận hành và bảo trì":
			groups = []optionGroup{
				{
					label: "Dịch Vụ O&M Trọn Gói",
					note:  "Giám sát SCADA 24/7, đo kiểm đường cong I-V, kiểm tra nhiệt hồng ngoại và bảo trì định kỳ chuẩn IEC.",
					rows: []optionRow{
						{"1 MWp", "O&M tiêu chuẩn", 0},
						{"2 MWp", "O&M nhà máy", 0},
						{"5 MWp", "O&M khu công nghiệp", 0},
						{"10 MWp", "O&M quy mô lớn", 0},
					},
				},
			}
		case "Vệ sinh và kiểm tra":
			groups = []optionGroup{
				{
					label: "Dịch Vụ Vệ Sinh & Kiểm Tra",
					note:  "Vệ sinh tấm pin bằng robot/chổi chuyên dụng, kiểm tra hotspot nhiệt và đo điện trở cách điện sau vệ sinh.",
					rows: []optionRow{
						{"1 MWp", "Vệ sinh + đo kiểm", 0},
						{"2 MWp", "Vệ sinh + ảnh nhiệt", 0},
						{"5 MWp", "Robot vệ sinh tự động", 0},
						{"10 MWp", "Gói tổng thể định kỳ", 0},
					},
				},
			}
		}
	}
	for index, profile := range groups {
		var group models.NavigationItem
		result := tx.Where("parent_id = ? AND label = ?", tab.ID, profile.label).
			Attrs(pricingNode(tab, profile.label, profile.note, "/lien-he#tu-van", index-2)).FirstOrCreate(&group)
		if result.Error != nil {
			return result.Error
		}
		if result.RowsAffected == 0 {
			continue
		}
		for order, entry := range profile.rows {
			row := pricingNode(group, entry.label, "", "/lien-he#tu-van", order)
			if entry.capacity != "" {
				row.PriceText = strPtr(entry.capacity)
			}
			if entry.quoteVnd > 0 {
				q := entry.quoteVnd
				row.QuoteVND = &q
			}
			if err := tx.Create(&row).Error; err != nil {
				return err
			}
		}
	}
	return nil
}

func seedServiceTabs(tx *gorm.DB, root models.NavigationItem) error {
	profiles := map[string][][2]string{
		"/giai-phap/ho-gia-dinh": {
			{"Khảo sát mái nhà", "Chuẩn bị ảnh mái, hướng mái, diện tích dùng được và vị trí đặt thiết bị."},
			{"Phụ tải và dự phòng", "Gửi hóa đơn gần đây và danh sách thiết bị cần duy trì khi mất điện."},
		},
		"/giai-phap/doanh-nghiep": {
			{"Phân tích phụ tải theo ca", "Chuẩn bị hóa đơn và khung giờ vận hành để xác định lượng điện có thể dùng trực tiếp."},
			{"Khảo sát mặt bằng thương mại", "Kiểm tra mái, tủ điện, đường cáp và thời gian có thể triển khai."},
		},
		"/giai-phap/nha-xuong-cong-nghiep": {
			{"Khảo sát kết cấu mái xưởng", "Chuẩn bị bản vẽ mái, lộ trình tiếp cận, vị trí tủ điện và lịch sản xuất."},
			{"Rà soát phương án đấu nối", "Cung cấp sơ đồ điện, biểu đồ công suất và yêu cầu về nguồn dự phòng hoặc giới hạn phát ngược."},
		},
		"Bơm nước năng lượng mặt trời": {
			{"Khảo sát nguồn nước và cột áp", "Gửi độ sâu nguồn nước, chênh cao và lưu lượng cần cấp trong ngày."},
			{"Chọn cấu hình bơm", "Đối chiếu đường ống, nhu cầu tưới và thiết bị đang sử dụng để xác định phương án."},
		},
		"Vận hành và bảo trì": {
			{"Rà soát dữ liệu sản lượng", "Chuẩn bị báo cáo sản lượng, lịch sử cảnh báo và thông tin thiết bị."},
			{"Lên phạm vi bảo trì", "Xác định lịch kiểm tra, điểm đo và hạng mục cần theo dõi cùng đơn vị vận hành."},
		},
		"Vệ sinh và kiểm tra": {
			{"Khảo sát khả năng tiếp cận", "Cung cấp ảnh mái, lối lên, nguồn nước và số lượng tấm pin."},
			{"Kiểm tra sau vệ sinh", "Đối chiếu tình trạng bề mặt, kết nối và số liệu giám sát sau khi hoàn tất."},
		},
	}
	var tabs []models.NavigationItem
	if err := tx.Where("menu_id = ? AND parent_id = ?", root.MenuID, root.ID).Find(&tabs).Error; err != nil {
		return err
	}
	for _, tab := range tabs {
		if tab.TargetRef == nil {
			continue
		}
		rows := profiles[*tab.TargetRef]
		if len(rows) == 0 {
			rows = profiles[tab.Label]
		}
		for order, entry := range rows {
			href := "/lien-he?nhuCau=" + url.QueryEscape(entry[0]) + "#tu-van"
			template := pricingNode(tab, entry[0], entry[1], href, 10+order)
			template.ImageURL = tab.ImageURL
			var row models.NavigationItem
			if err := tx.Where("parent_id = ? AND label = ?", tab.ID, entry[0]).Attrs(template).FirstOrCreate(&row).Error; err != nil {
				return err
			}
		}
	}
	return nil
}

func seedHouseholdComparison(tx *gorm.DB, tab models.NavigationItem) error {
	profiles := [][2]string{
		{"Dùng Điện Chủ Yếu Ban Ngày", "80% dùng ban ngày (Hệ Hòa Lưới On-Grid). Tối ưu chi phí đầu tư, hoàn vốn nhanh 3,5–4,5 năm."},
		{"Hệ Có Pin Lưu Trữ", "30% ban ngày · 70% ban đêm (Hệ Hybrid BESS). Chủ động điện 24/7, chuyển mạch UPS < 10ms khi mất lưới."},
	}
	type band struct {
		label, capacity string
		onGridVnd       int64
		hybridVnd       int64
	}
	ranges := []band{
		{"Dưới 1 triệu", "3–4 kWp", 48000000, 88000000},
		{"1–2 triệu", "4–5 kWp", 62000000, 108000000},
		{"2–4 triệu", "6–8 kWp", 88000000, 148000000},
		{"4–6 triệu", "8–10 kWp", 118000000, 185000000},
		{"6–10 triệu", "12–15 kWp", 158000000, 245000000},
		{"10–15 triệu", "15–20 kWp", 198000000, 315000000},
		{"Trên 15 triệu", "20–30 kWp", 268000000, 420000000},
	}
	for index, profile := range profiles {
		group := models.NavigationItem{}
		result := tx.Where("parent_id = ? AND label = ?", tab.ID, profile[0]).
			Attrs(pricingNode(tab, profile[0], profile[1], "/lien-he#tu-van", index-2)).FirstOrCreate(&group)
		if result.Error != nil {
			return result.Error
		}
		if result.RowsAffected == 0 {
			continue
		}
		for rank, b := range ranges {
			row := pricingNode(group, b.label, "Công suất gợi ý", "/lien-he#tu-van", rank)
			row.PriceText = strPtr(b.capacity)
			quote := b.onGridVnd
			if index == 1 {
				quote = b.hybridVnd
			}
			row.QuoteVND = &quote
			if err := tx.Create(&row).Error; err != nil {
				return err
			}
		}
	}
	return nil
}

func seedEquipmentGroups(tx *gorm.DB, cfg *config.Config, tab models.NavigationItem, category string) error {
	var products []models.Product
	if err := tx.Preload("Brand").Where("status = ? AND category_id IN (SELECT id FROM product_categories WHERE slug = ?)", "published", category).
		Order("published_at DESC, id").Find(&products).Error; err != nil {
		return err
	}
	groups := make(map[string]models.NavigationItem)
	for _, product := range products {
		label, href := tab.Label, *tab.TargetRef
		if product.Brand != nil {
			label = product.Brand.Name
			href += "&brand=" + url.QueryEscape(product.Brand.Slug)
		}
		group, exists := groups[href]
		if !exists {
			template := pricingNode(tab, label, "", href, len(groups)-100)
			if product.Brand != nil && product.Brand.Description != nil {
				description := []rune(*product.Brand.Description)
				if len(description) > 255 {
					description = append(description[:254], '…')
				}
				template.Description = strPtr(string(description))
			}
			if product.Brand != nil && product.Brand.LogoMediaID != nil {
				logo, err := media.ResolvePublicURL(tx, cfg, *product.Brand.LogoMediaID)
				if err != nil {
					return err
				}
				if logo != "" {
					template.ImageURL = &logo
				}
			}
			if err := tx.Where("parent_id = ? AND target_ref = ?", tab.ID, href).Attrs(template).FirstOrCreate(&group).Error; err != nil {
				return err
			}
			if template.ImageURL != nil {
				if err := tx.Model(&group).Where("image_url IS NULL").Update("image_url", template.ImageURL).Error; err != nil {
					return err
				}
			}
			if template.Description != nil && *template.Description != "" {
				if err := tx.Model(&group).Where("description IS NULL OR description IN ?", []string{"", "Xem chi tiết " + group.Label + "."}).
					Update("description", template.Description).Error; err != nil {
					return err
				}
			}
			groups[href] = group
		}
		target := "/san-pham/" + product.Slug
		moved := tx.Model(&models.NavigationItem{}).Where(
			"menu_id = ? AND parent_id = ? AND target_ref = ? AND description = ?",
			tab.MenuID, tab.ID, target, product.SKU).Update("parent_id", group.ID)
		if moved.Error != nil {
			return moved.Error
		}
		var row models.NavigationItem
		description := product.SKU
		if summary := strings.TrimSpace(product.Summary); summary != "" {
			runes := []rune(description + " · " + summary)
			if len(runes) > 255 {
				runes = append(runes[:254], '…')
			}
			description = string(runes)
		}
		template := pricingNode(group, product.Name, description, target, 0)
		if product.SpecificationJSON != nil {
			var specs struct {
				PriceText string `json:"priceText"`
			}
			if err := json.Unmarshal([]byte(*product.SpecificationJSON), &specs); err == nil && specs.PriceText != "" {
				template.PriceText = &specs.PriceText
			}
		}
		if product.CoverMediaID != nil {
			image, err := media.ResolvePublicURL(tx, cfg, *product.CoverMediaID)
			if err != nil {
				return err
			}
			if image != "" {
				template.ImageURL = strPtr(strings.TrimPrefix(image, "http://localhost:3000"))
			}
		}
		if template.ImageURL == nil {
			template.ImageURL = tab.ImageURL
		}
		result := tx.Where("parent_id = ? AND target_ref = ?", group.ID, target).Attrs(template).FirstOrCreate(&row)
		if result.Error != nil {
			return result.Error
		}
		if template.PriceText != nil {
			if err := tx.Model(&row).Where("price_text IS NULL").Update("price_text", template.PriceText).Error; err != nil {
				return err
			}
		}
		if description != product.SKU {
			if err := tx.Model(&row).Where("description = ?", product.SKU).Update("description", description).Error; err != nil {
				return err
			}
		}
	}
	return nil
}

func pricingNode(parent models.NavigationItem, label, description, href string, rank int) models.NavigationItem {
	name := []rune(label)
	if len(name) > 100 {
		label = string(name[:99]) + "…"
	}
	return models.NavigationItem{ID: id.New(), MenuID: parent.MenuID, ParentID: &parent.ID,
		Label: label, Description: strPtr(description), TargetKind: "internalRoute", TargetRef: strPtr(href),
		Visibility: "all", SortOrder: rank}
}
