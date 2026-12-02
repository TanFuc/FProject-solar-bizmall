package seed

import (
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
				if category, ok := strings.CutPrefix(*tab.TargetRef, "/san-pham?category="); ok && *root.TargetRef == "/gia-thiet-bi" {
					if err := seedEquipmentGroups(tx, cfg, tab, category); err != nil {
						return err
					}
				}
			}
		}
		return nil
	})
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
		{"Hệ không có lưu trữ", "Khoảng 80% điện dùng ban ngày. Các mức công suất chỉ để tham khảo trước khi khảo sát."},
		{"Hệ có pin lưu trữ", "Khoảng 30% ban ngày, 70% ban đêm. Dung lượng pin cần tính riêng theo phụ tải dự phòng."},
	}
	ranges := [][2]string{
		{"Dưới 1 triệu / tháng", "3–4 kWp"}, {"2–3 triệu / tháng", "5–6 kWp"},
		{"3–5 triệu / tháng", "8–10 kWp"}, {"5–8 triệu / tháng", "12–15 kWp"},
		{"8–10 triệu / tháng", "15–20 kWp"}, {"10–20 triệu / tháng", "20–30 kWp"},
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
		for rank, band := range ranges {
			row := pricingNode(group, band[0], "Công suất gợi ý", "/lien-he#tu-van", rank)
			row.PriceText = strPtr(band[1])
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
