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
			Where("menu_id = ? AND parent_id IS NULL AND target_ref = ? AND label = ?", viMenu.ID, "/san-pham", "Sản phẩm").
			Update("label", "Nhóm sản phẩm").Error; err != nil {
			return err
		}
		var location models.NavigationItem
		const route = "/dia-diem"
		if err := tx.Where("menu_id = ? AND parent_id IS NULL AND target_ref = ?", viMenu.ID, route).Attrs(models.NavigationItem{
			ID: id.New(), MenuID: viMenu.ID, Label: "Địa điểm", TargetKind: "internalRoute", TargetRef: strPtr(route),
			Description: strPtr("Tra cứu trung tâm và cửa hàng BM SOLAR theo tỉnh thành."), Visibility: "all", SortOrder: 70,
		}).FirstOrCreate(&location).Error; err != nil {
			return err
		}
		brandLogos := [][2]string{
			{"deye", "/images/brands/deye.png"},
			{"huawei", "/images/brands/huawei.png"},
			{"aiko", "/images/brands/aiko.png"},
			{"byd", "/images/brands/byd.png"},
			{"longi", "/images/brands/longi.png"},
			{"canadian-solar", "/images/brands/canadian-solar.svg"},
			{"growatt", "/images/brands/growatt.svg"},
			{"solis", "/images/brands/solis.svg"},
			{"panasonic", "/images/brands/panasonic.svg"},
			{"trina", "/images/brands/trina.svg"},
			{"risen", "/images/brands/risen.svg"},
			{"jinko", "/images/brands/jinko.svg"},
			{"sigenergy", "/images/brands/sigenergy.svg"},
			{"sungrow", "/images/brands/sungrow.svg"},
			{"anker", "/images/brands/anker.svg"},
			{"victron", "/images/brands/victron.svg"},
			{"fimer", "/images/brands/fimer.svg"},
			{"dyness", "/images/brands/dyness.svg"},
			{"pylontech", "/images/brands/pylontech.svg"},
			{"evercore", "/images/brands/evercore.svg"},
		}
		for _, entry := range brandLogos {
			slug, path := entry[0], entry[1]
			mime := "image/svg+xml"
			if path[len(path)-4:] == ".png" {
				mime = "image/png"
			}
			var logo models.MediaAsset
			if err := tx.Where("storage_key = ?", path).Attrs(models.MediaAsset{
				ID: id.New(), StorageKey: path, OriginalName: slug, MimeType: mime, Status: "ready",
			}).FirstOrCreate(&logo).Error; err != nil {
				return err
			}
			if err := tx.Model(&models.Brand{}).Where("slug = ? AND (logo_media_id IS NULL OR logo_media_id = '')", slug).
				Update("logo_media_id", logo.ID).Error; err != nil {
				return err
			}
		}
		return nil
	})
}
