package seed

import (
	"strings"

	"bmsolar-backend/internal/common/id"
	"bmsolar-backend/internal/database/models"
	"gorm.io/gorm"
)

var installationPreviewImages = map[string]string{
	"/giai-phap/ho-gia-dinh":           "https://images.bizmallgroup.com/01M6TP4KD9HNRWYKZ9QNKGBAKH.jpg",
	"/giai-phap/doanh-nghiep":          "https://images.bizmallgroup.com/01M6TP4SJEJ2Y7W113MJEYB031.jpg",
	"/giai-phap/nha-xuong-cong-nghiep": "https://images.bizmallgroup.com/01M6TP4PS6300GAMM6GRHVDX58.jpg",
	"/lien-he#tu-van":                  "https://images.bizmallgroup.com/01M6TP4VY5Z57SZ379ZKDEVH0E.jpg",
}

// PricingMenuDetails fills empty submenu sections with links to the local catalog and consultation form.
func PricingMenuDetails(db *gorm.DB) error {
	return db.Transaction(func(tx *gorm.DB) error {
		var groups []models.NavigationItem
		menu := tx.Model(&models.NavigationMenu{}).Select("id").Where("menu_key = ? AND locale = ?", "main_header", "vi-VN")
		if err := tx.Where("menu_id IN (?) AND parent_id IS NULL", menu).Find(&groups).Error; err != nil {
			return err
		}
		rootAssets := map[string][2]string{
			"/":                 {"hero-home.png", "Khám phá danh mục thiết bị, giải pháp điện mặt trời và các dự án BM SOLAR."},
			"/gioi-thieu":       {"hero-gioi-thieu.png", "Tìm hiểu về BM SOLAR, năng lực và quy trình triển khai."},
			"/giai-phap":        {"hero-giai-phap.png", "Chọn giải pháp theo loại công trình và nhu cầu sử dụng điện."},
			"/san-pham":         {"hero-san-pham.png", "Tra cứu thiết bị theo danh mục, thương hiệu và mã model."},
			"/du-an":            {"hero-du-an.png", "Xem các dự án điện mặt trời đã thực hiện."},
			"/tin-tuc":          {"hero-tin-tuc.png", "Đọc tin tức và hướng dẫn về điện mặt trời."},
			"/lien-he":          {"hero-lien-he.png", "Tìm chi nhánh phụ trách hoặc gửi yêu cầu tư vấn."},
			"/gia-lap-tron-goi": {"hero-giai-phap.png", "Chọn nhóm dịch vụ để tìm hiểu các phương án khảo sát và lắp đặt."},
			"/gia-thiet-bi":     {"hero-san-pham.png", "Xem thiết bị theo nhóm và đối chiếu mã model."},
		}
		tabAssets := map[string]string{
			"/giai-phap/ho-gia-dinh":                         "giai-phap-card-1.png",
			"/giai-phap/doanh-nghiep":                        "giai-phap-card-2.png",
			"/giai-phap/nha-xuong-cong-nghiep":               "giai-phap-card-3.png",
			"/lien-he#tu-van":                                "hero-lien-he.png",
			"/san-pham?category=tam-pin-nang-luong-mat-troi": "cat-panel.png",
			"/san-pham?category=bien-tan-inverter":           "cat-inverter.png",
			"/san-pham?category=pin-luu-tru-lithium":         "cat-battery.png",
			"/san-pham?category=all-in-one":                  "hero-san-pham.png",
			"/san-pham?category=bess":                        "cat-battery.png",
			"/san-pham?category=phu-kien-he-thong-khung":     "cat-accessories.png",
		}
		equipmentImages := map[string]string{
			"/san-pham?category=tam-pin-nang-luong-mat-troi": "solar-panel.jpg",
			"/san-pham?category=bien-tan-inverter":           "inverter.jpg",
			"/san-pham?category=pin-luu-tru-lithium":         "lithium.jpg",
			"/san-pham?category=all-in-one":                  "all-in-one.jpg",
			"/san-pham?category=bess":                        "bess.jpg",
			"/san-pham?category=phu-kien-he-thong-khung":     "accessories.jpg",
		}
		for _, group := range groups {
			if group.TargetRef == nil {
				continue
			}
			route := *group.TargetRef
			if asset, known := rootAssets[route]; known {
				if err := fillMenuPreview(tx, group, "/images/designs/"+asset[0], asset[1]); err != nil {
					return err
				}
			}
			if route != "/gia-lap-tron-goi" && route != "/gia-thiet-bi" && route != "/giai-phap" {
				continue
			}
			var tabs []models.NavigationItem
			if err := tx.Where("menu_id = ? AND parent_id = ?", group.MenuID, group.ID).Find(&tabs).Error; err != nil {
				return err
			}
			for _, tab := range tabs {
				if tab.TargetRef == nil {
					continue
				}
				file, known := tabAssets[*tab.TargetRef]
				if !known {
					continue
				}
				legacy := "/images/designs/" + file
				image := legacy
				if filename := equipmentImages[*tab.TargetRef]; filename != "" {
					image = "/images/header/" + filename
				}
				if photo := installationPreviewImages[*tab.TargetRef]; photo != "" {
					image = photo
				}
				switch tab.Label {
				case "Bơm nước năng lượng mặt trời":
					image = "/images/designs/giai-phap-feature-1.png"
				case "Vận hành và bảo trì":
					image = "/images/designs/giai-phap-feature-2.png"
				case "Vệ sinh và kiểm tra":
					image = "/images/designs/giai-phap-feature-3.png"
				}
				sharedFallback := installationPreviewImages["/lien-he#tu-van"]
				if tab.ImageURL != nil && *tab.ImageURL != "" && *tab.ImageURL != legacy && *tab.ImageURL != sharedFallback {
					image = *tab.ImageURL
				}
				if image != legacy && tab.ImageURL != nil && (*tab.ImageURL == legacy || *tab.ImageURL == sharedFallback) {
					if err := tx.Model(&tab).Update("image_url", image).Error; err != nil {
						return err
					}
				}
				if err := fillMenuPreview(tx, tab, image, "Xem nội dung và các lựa chọn trong nhóm "+tab.Label+"."); err != nil {
					return err
				}
				var existing []models.NavigationItem
				if err := tx.Preload("Children").Where("parent_id = ? AND menu_id = ?", tab.ID, tab.MenuID).Find(&existing).Error; err != nil {
					return err
				}
				for _, row := range existing {
					if len(row.Children) > 0 {
						continue
					}
					if image != legacy && row.ImageURL != nil && *row.ImageURL == legacy {
						if err := tx.Model(&row).Update("image_url", image).Error; err != nil {
							return err
						}
					}
					if err := fillMenuPreview(tx, row, image, "Xem chi tiết "+row.Label+"."); err != nil {
						return err
					}
				}
				previewPlaceholder := len(existing) == 1 && existing[0].Label == "Hỏi về thiết bị trong danh mục"
				if len(existing) > 0 && !previewPlaceholder {
					continue
				}
				var rows []models.NavigationItem
				if category, ok := strings.CutPrefix(*tab.TargetRef, "/san-pham?category="); ok {
					var products []models.Product
					if err := tx.Where("status = ? AND category_id IN (SELECT id FROM product_categories WHERE slug = ?)", "published", category).
						Order("published_at DESC, id").Limit(6).Find(&products).Error; err != nil {
						return err
					}
					for _, product := range products {
						name := []rune(product.Name)
						if len(name) > 100 {
							name = append(name[:99], '…')
						}
						rows = append(rows, models.NavigationItem{Label: string(name), Description: strPtr(product.SKU), TargetRef: strPtr("/san-pham/" + product.Slug)})
					}
				} else if strings.HasPrefix(*tab.TargetRef, "/giai-phap/") {
					rows = append(rows, models.NavigationItem{Label: "Xem các dự án đã thực hiện", Description: strPtr("Tham khảo hình ảnh và quy mô công trình."), TargetRef: strPtr("/du-an")})
				}
				if route != "/gia-thiet-bi" {
					rows = append(rows, models.NavigationItem{Label: "Gửi nhu cầu khảo sát và tư vấn", Description: strPtr("Trao đổi về mặt bằng, mức sử dụng điện và phạm vi lắp đặt."), TargetRef: strPtr("/lien-he#tu-van")})
				} else if len(rows) == 0 && !previewPlaceholder {
					rows = append(rows, models.NavigationItem{Label: "Hỏi về thiết bị trong danh mục", Description: strPtr("Gửi mã model hoặc cấu hình cần tìm để được tư vấn."), TargetRef: strPtr("/lien-he#tu-van")})
				}
				for index := range rows {
					row := &rows[index]
					row.ID, row.MenuID, row.ParentID = id.New(), tab.MenuID, &tab.ID
					row.TargetKind, row.Visibility, row.SortOrder = "internalRoute", "all", len(existing)+index
					row.ImageURL = &image
					if err := tx.Create(row).Error; err != nil {
						return err
					}
				}
			}
		}
		return nil
	})
}

func fillMenuPreview(tx *gorm.DB, item models.NavigationItem, image, description string) error {
	values := map[string]interface{}{}
	if item.ImageURL == nil || *item.ImageURL == "" {
		values["image_url"] = image
	}
	if item.Description == nil || *item.Description == "" {
		values["description"] = description
	}
	if len(values) == 0 {
		return nil
	}
	return tx.Model(&item).Updates(values).Error
}
