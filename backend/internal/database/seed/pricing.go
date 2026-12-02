package seed

import (
	"encoding/json"
	"errors"
	"strings"

	"bmsolar-backend/internal/common/id"
	"bmsolar-backend/internal/database/models"
	"gorm.io/gorm"
)

// Pricing adds the initial editable pricing pages and navigation groups.
func Pricing(db *gorm.DB) error {
	type entry struct{ label, description, route string }
	categoryImages := map[string]string{
		"tam-pin-nang-luong-mat-troi": "/images/designs/cat-panel.png",
		"bien-tan-inverter":           "/images/designs/cat-inverter.png",
		"pin-luu-tru-lithium":         "/images/designs/cat-battery.png",
		"phu-kien-he-thong-khung":     "/images/designs/cat-accessories.png",
	}
	groups := []struct {
		key, title, summary string
		details             []string
		entries             []entry
	}{
		{"gia-lap-tron-goi", "Giải pháp trọn gói", "Chọn phương án điện mặt trời theo nhu cầu sử dụng và gửi yêu cầu khảo sát để nhận báo giá.", []string{
			"Thông tin cần chuẩn bị", "Gửi hóa đơn điện gần đây, ảnh mái và khung giờ sử dụng điện. Nếu cần nguồn dự phòng, liệt kê các thiết bị cần duy trì và thời gian dự kiến sử dụng.",
			"Nội dung cần đối chiếu trong báo giá", "Kiểm tra danh mục thiết bị, khung đỡ, dây dẫn, tủ bảo vệ, thi công, cấu hình vận hành và điều kiện bảo hành. Ghi rõ các hạng mục phát sinh do hiện trạng mái hoặc tủ điện.",
		}, []entry{
			{"Hộ gia đình", "Chọn cấu hình theo hóa đơn điện, diện tích mái và nhu cầu dự phòng.", "/giai-phap/ho-gia-dinh"},
			{"Doanh nghiệp", "Xem phương án theo phụ tải ban ngày và kế hoạch vận hành.", "/giai-phap/doanh-nghiep"},
			{"Nhà xưởng", "Đánh giá mái, biểu đồ tiêu thụ và điều kiện đấu nối trước khi lập dự toán.", "/giai-phap/nha-xuong-cong-nghiep"},
			{"Bơm nước năng lượng mặt trời", "Chuẩn bị lưu lượng, cột áp và thời gian vận hành để chọn bơm và hệ pin phù hợp.", "/lien-he#tu-van"},
			{"Vận hành và bảo trì", "Cung cấp sơ đồ hệ thống, nhật ký cảnh báo và lịch sử sản lượng để xác định phạm vi kiểm tra.", "/lien-he#tu-van"},
			{"Vệ sinh và kiểm tra", "Gửi số lượng tấm pin, điều kiện tiếp cận mái và hiện trạng thiết bị để được tư vấn.", "/lien-he#tu-van"},
		}},
		{"gia-thiet-bi", "Giá Thiết Bị", "Tra cứu thiết bị, đối chiếu mã model và yêu cầu báo giá theo cấu hình.", []string{
			"Đối chiếu đúng mã model", "Ghi lại mã trên tem thiết bị hoặc tài liệu kỹ thuật. Khi so sánh, kiểm tra điện áp, công suất, kết nối và điều kiện bảo hành cho đúng phiên bản.",
			"Yêu cầu báo giá thiết bị", "Gửi mã model, số lượng và địa điểm nhận hàng. Nếu đang bổ sung thiết bị vào hệ thống có sẵn, đính kèm cấu hình hiện tại để kiểm tra tương thích.",
		}, []entry{
			{"Tấm pin mặt trời", "Xem công suất, kích thước và thông tin bảo hành trong danh mục.", "/san-pham?category=tam-pin-nang-luong-mat-troi"},
			{"Inverter", "Tra cứu biến tần theo model và kiến trúc hệ thống.", "/san-pham?category=bien-tan-inverter"},
			{"Pin lưu trữ", "Xem dung lượng và thông số tương thích của từng model.", "/san-pham?category=pin-luu-tru-lithium"},
			{"Hệ đồng bộ All-in-One", "Tra cứu cấu hình tích hợp theo model.", "/san-pham?category=all-in-one"},
			{"Hệ lưu trữ BESS", "Tìm hệ lưu trữ theo dung lượng và điều kiện lắp đặt.", "/san-pham?category=bess"},
			{"Phụ kiện solar", "Tra cứu phụ kiện phù hợp với thiết bị và phương án lắp đặt.", "/san-pham?category=phu-kien-he-thong-khung"},
			{"Đèn năng lượng", "Đèn chiếu sáng sử dụng năng lượng mặt trời.", "/san-pham?category=den-nang-luong"},
		}},
	}
	return db.Transaction(func(tx *gorm.DB) error {
		var menu models.NavigationMenu
		if err := tx.Where("menu_key = ? AND locale = ?", "main_header", "vi-VN").
			Attrs(models.NavigationMenu{ID: id.New(), MenuKey: "main_header", Locale: "vi-VN", Status: "published"}).FirstOrCreate(&menu).Error; err != nil {
			return err
		}
		for index, group := range groups {
			cover := []string{"/images/designs/hero-giai-phap.png", "/images/designs/hero-san-pham.png"}[index]
			if group.key == "gia-thiet-bi" {
				for order, option := range group.entries {
					category, found := strings.CutPrefix(option.route, "/san-pham?category=")
					if !found {
						continue
					}
					var row models.ProductCategory
					if err := tx.Where("slug = ? AND locale = ?", category, "vi-VN").Attrs(models.ProductCategory{
						ID: id.New(), Slug: category, Locale: "vi-VN", Name: option.label,
						Description: strPtr(option.description), Status: "published", SortOrder: 30 + order,
					}).FirstOrCreate(&row).Error; err != nil {
						return err
					}
				}
			}
			route := "/" + group.key
			var page models.Page
			result := tx.Where("page_key = ? AND locale = ?", group.key, "vi-VN").
				Attrs(models.Page{ID: id.New(), PageKey: group.key, RouteSlug: route, Title: group.title, Locale: "vi-VN", PublicationState: "published"}).FirstOrCreate(&page)
			if result.Error != nil {
				return result.Error
			}
			if group.key == "gia-lap-tron-goi" {
				if err := tx.Model(&page).Where("title = ?", "Giá Lắp Trọn Gói").Update("title", group.title).Error; err != nil {
					return err
				}
			}
			if result.RowsAffected == 1 {
				document, err := formattedDocument(group.details)
				if err != nil {
					return err
				}
				blocks, err := json.Marshal([]map[string]json.RawMessage{{
					"id": json.RawMessage(`"editor_long_content"`), "type": json.RawMessage(`"richText"`),
					"enabled": json.RawMessage("true"), "version": json.RawMessage("1"),
					"visibility": json.RawMessage(`"all"`), "sortOrder": json.RawMessage("0"),
					"data": document,
				}})
				if err != nil {
					return err
				}
				revision := models.PageRevision{ID: id.New(), PageID: page.ID, RevisionNo: 1, BlocksJSON: string(blocks)}
				if err := tx.Create(&revision).Error; err != nil {
					return err
				}
				if err := tx.Model(&page).Updates(models.Page{PublishedRevisionID: &revision.ID, CurrentDraftRevisionID: &revision.ID}).Error; err != nil {
					return err
				}
			}
			var parent models.NavigationItem
			result = tx.Where("menu_id = ? AND parent_id IS NULL AND target_ref = ?", menu.ID, route).
				Attrs(models.NavigationItem{ID: id.New(), MenuID: menu.ID, Label: group.title, Description: strPtr(group.summary), ImageURL: &cover, TargetKind: "internalRoute", TargetRef: &route, Visibility: "all", SortOrder: 50 + index*10}).FirstOrCreate(&parent)
			if result.Error != nil {
				return result.Error
			}
			if group.key == "gia-lap-tron-goi" {
				if err := tx.Model(&parent).Where("label = ?", "Giá Lắp Trọn Gói").Updates(models.NavigationItem{Label: group.title, Description: strPtr(group.summary)}).Error; err != nil {
					return err
				}
			}
			if group.key == "gia-thiet-bi" {
				if err := tx.Model(&parent).Update("visibility", "hidden").Error; err != nil {
					return err
				}
			}
			if result.RowsAffected == 0 && parent.ImageURL == nil && parent.Label == group.title &&
				parent.Description != nil && *parent.Description == group.summary {
				if err := tx.Model(&parent).Update("image_url", cover).Error; err != nil {
					return err
				}
			}
			if result.RowsAffected == 1 {
				for order, option := range group.entries {
					item := models.NavigationItem{ID: id.New(), MenuID: menu.ID, ParentID: &parent.ID, Label: option.label, Description: strPtr(option.description), TargetKind: "internalRoute", TargetRef: strPtr(option.route), Visibility: "all", SortOrder: order}
					category, _ := strings.CutPrefix(option.route, "/san-pham?category=")
					if image := categoryImages[category]; image != "" {
						item.ImageURL = &image
					}
					if err := tx.Create(&item).Error; err != nil {
						return err
					}
				}
			} else {
				// Upgrade only the original seeded links, preserving edited entries.
				legacy := [][]string{
					{"/giai-phap/ho-gia-dinh", "/giai-phap/doanh-nghiep", "/giai-phap/nha-xuong"},
					{"/san-pham?q=tấm+pin", "/san-pham?q=inverter", "/san-pham?q=pin+lưu+trữ", "/san-pham?q=all-in-one", "/san-pham?q=bess", "/san-pham?q=phụ+kiện"},
				}[index]
				var previous []models.NavigationItem
				if err := tx.Where("parent_id = ?", parent.ID).Order("sort_order, id").Find(&previous).Error; err != nil {
					return err
				}
				isLegacy := len(previous) == len(legacy)
				for order, item := range previous {
					if !isLegacy || item.TargetRef == nil || *item.TargetRef != legacy[order] ||
						item.Label != group.entries[order].label || item.SortOrder != order {
						isLegacy = false
						break
					}
				}
				if isLegacy {
					for order, option := range group.entries {
						if order >= len(previous) {
							if err := tx.Create(&models.NavigationItem{ID: id.New(), MenuID: menu.ID, ParentID: &parent.ID, Label: option.label, Description: strPtr(option.description), TargetKind: "internalRoute", TargetRef: strPtr(option.route), Visibility: "all", SortOrder: order}).Error; err != nil {
								return err
							}
							continue
						}
						item := previous[order]
						changes := map[string]interface{}{"target_ref": option.route}
						category, _ := strings.CutPrefix(option.route, "/san-pham?category=")
						if image := categoryImages[category]; image != "" && (item.ImageURL == nil || *item.ImageURL == "") {
							changes["image_url"] = image
						}
						if err := tx.Model(&item).Updates(changes).Error; err != nil {
							return err
						}
					}
				}
			}
		}
		// Leave the order chosen by the administrator in place.
		legacyOrder := []string{"/", "/gioi-thieu", "/giai-phap", "/san-pham", "/du-an", "/tin-tuc", "/lien-he", "/gia-lap-tron-goi", "/gia-thiet-bi"}
		oldRanks := []int{1, 2, 3, 4, 5, 6, 7, 10, 11}
		newRanks := []int{10, 20, 30, 40, 70, 80, 90, 50, 60}
		var legacyItems []models.NavigationItem
		for index, route := range legacyOrder {
			var row models.NavigationItem
			err := tx.First(&row, "menu_id = ? AND parent_id IS NULL AND target_ref = ? AND sort_order = ?", menu.ID, route, oldRanks[index]).Error
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return nil
			}
			if err != nil {
				return err
			}
			legacyItems = append(legacyItems, row)
		}
		for index, item := range legacyItems {
			if err := tx.Model(&item).Update("sort_order", newRanks[index]).Error; err != nil {
				return err
			}
		}
		return nil
	})
}

func formattedDocument(details []string) (json.RawMessage, error) {
	doc, err := formattedDocumentRoot(details)
	if err != nil {
		return nil, err
	}
	return json.Marshal(struct {
		Document json.RawMessage `json:"document"`
	}{doc})
}

func formattedDocumentRoot(details []string) (json.RawMessage, error) {
	type node struct {
		Type    string         `json:"type"`
		Attrs   map[string]int `json:"attrs,omitempty"`
		Content []node         `json:"content,omitempty"`
		Text    string         `json:"text,omitempty"`
	}
	doc := node{Type: "doc"}
	for index, value := range details {
		block := node{Type: "paragraph", Content: []node{{Type: "text", Text: value}}}
		if index%2 == 0 {
			block.Type = "heading"
			block.Attrs = map[string]int{"level": 2}
		}
		doc.Content = append(doc.Content, block)
	}
	return json.Marshal(doc)
}
