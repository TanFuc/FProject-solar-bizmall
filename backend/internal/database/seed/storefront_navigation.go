package seed

import (
	"bmsolar-backend/internal/common/id"
	"bmsolar-backend/internal/database/models"
	"gorm.io/gorm"
)

// StorefrontNavigation reorganizes the public site while retaining the catalog data.
func StorefrontNavigation(db *gorm.DB) error {
	return db.Transaction(func(tx *gorm.DB) error {
		menu := tx.Model(&models.NavigationMenu{}).Select("id").Where("menu_key = ?", "main_header")
		if err := tx.Model(&models.NavigationItem{}).
			Where("menu_id IN (?) AND parent_id IS NULL AND target_ref IN ?", menu, []string{"/giai-phap", "/gia-thiet-bi", "/du-an"}).
			Update("visibility", "hidden").Error; err != nil {
			return err
		}
		var viMenu models.NavigationMenu
		if err := tx.First(&viMenu, "menu_key = ? AND locale = ?", "main_header", "vi-VN").Error; err != nil {
			return err
		}
		if err := tx.Model(&models.NavigationItem{}).
			Where("menu_id = ? AND parent_id IS NULL AND target_ref = ? AND label IN ?", viMenu.ID, "/san-pham", []string{"Sản phẩm", "Nhóm sản phẩm"}).
			Update("label", "Thiết bị").Error; err != nil {
			return err
		}
		if err := tx.Model(&models.NavigationItem{}).
			Where("menu_id = ? AND parent_id IS NULL AND target_ref = ? AND label = ?", viMenu.ID, "/tin-tuc", "Tin tức").
			Update("label", "Tin tức sự kiện").Error; err != nil {
			return err
		}
		var location models.NavigationItem
		const route = "/dia-diem"
		if err := tx.Where("menu_id = ? AND parent_id IS NULL AND target_ref = ?", viMenu.ID, route).Attrs(models.NavigationItem{
			ID: id.New(), MenuID: viMenu.ID, Label: "Hệ thống", TargetKind: "internalRoute", TargetRef: strPtr(route),
			Description: strPtr("Tra cứu trung tâm và cửa hàng BM SOLAR theo tỉnh thành."), Visibility: "all", SortOrder: 70,
		}).FirstOrCreate(&location).Error; err != nil {
			return err
		}
		if err := tx.Model(&models.NavigationItem{}).
			Where("menu_id = ? AND parent_id IS NULL AND target_ref = ? AND label = ?", viMenu.ID, route, "Địa điểm").
			Update("label", "Hệ thống").Error; err != nil {
			return err
		}
		brandLogos := [][2]string{
			{"deye", "/images/brands/deye.png"},
			{"huawei", "/images/brands/huawei.webp"},
			{"aiko", "/images/brands/aiko.webp"},
			{"byd", "/images/brands/byd.webp"},
			{"longi", "/images/brands/longi.png"},
			{"canadian-solar", "/images/brands/canadian-solar.webp"},
			{"solis", "/images/brands/solis.webp"},
			{"panasonic", "/images/brands/panasonic.webp"},
			{"trina", "/images/brands/trina.webp"},
			{"risen", "/images/brands/risen.webp"},
			{"tongwei", "/images/brands/tongwei.webp"},
			{"ja-solar", "/images/brands/ja-solar.webp"},
			{"sigenergy", "/images/brands/sigenergy.webp"},
			{"hoymiles", "/images/brands/hoymiles.webp"},
			{"sungrow", "/images/brands/sungrow.webp"},
			{"anker", "/images/brands/anker.webp"},
			{"victron", "/images/brands/victron.webp"},
			{"fimer", "/images/brands/fimer.webp"},
			{"dyness", "/images/brands/dyness.webp"},
			{"alphaess", "/images/brands/alphaess.webp"},
			{"sunkean", "/images/brands/sunkean.webp"},
		}
		for _, entry := range brandLogos {
			slug, path := entry[0], entry[1]
			mime := "image/webp"
			if path[len(path)-4:] == ".png" {
				mime = "image/png"
			}
			var logo models.MediaAsset
			if err := tx.Where("storage_key = ?", path).Attrs(models.MediaAsset{
				ID: id.New(), StorageKey: path, OriginalName: slug, MimeType: mime, Status: "ready",
			}).FirstOrCreate(&logo).Error; err != nil {
				return err
			}
			if err := tx.Model(&models.Brand{}).Where("slug = ?", slug).
				Update("logo_media_id", logo.ID).Error; err != nil {
				return err
			}
		}
		return nil
	})
}
