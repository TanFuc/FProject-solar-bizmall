package seed

import (
	"time"

	"bmsolar-backend/internal/common/id"
	"bmsolar-backend/internal/database/models"
	"gorm.io/gorm"
)

// CatalogPreview adds labeled fixtures for empty equipment categories in development.
func CatalogPreview(db *gorm.DB) error {
	entries := []struct{ category, name, image, oldImage string }{
		{"all-in-one", "Hệ điện mặt trời tích hợp All-in-One", "all-in-one.jpg", "cat-inverter.png"},
		{"bess", "Hệ lưu trữ điện công nghiệp BESS", "bess.jpg", "cat-battery.png"},
		{"phu-kien-he-thong-khung", "Bộ phụ kiện và khung lắp tấm pin", "accessories.jpg", "cat-accessories.png"},
	}
	return db.Transaction(func(tx *gorm.DB) error {
		now := time.Now().UTC()
		for _, entry := range entries {
			var category models.ProductCategory
			if err := tx.First(&category, "slug = ? AND locale = ?", entry.category, "vi-VN").Error; err != nil {
				return err
			}
			slug := "preview-" + entry.category
			var count int64
			if err := tx.Model(&models.Product{}).Where("category_id = ? AND status = ? AND slug <> ?", category.ID, "published", slug).Count(&count).Error; err != nil {
				return err
			}
			if count > 0 {
				continue
			}
			url := "http://localhost:3000/images/header/" + entry.image
			var asset models.MediaAsset
			if err := tx.Where("storage_key = ?", url).Attrs(models.MediaAsset{
				ID: id.New(), StorageKey: url, OriginalName: entry.image, MimeType: "image/jpeg", Status: "ready",
			}).FirstOrCreate(&asset).Error; err != nil {
				return err
			}
			var product models.Product
			if err := tx.Where("slug = ?", slug).Attrs(models.Product{
				ID: id.New(), SKU: "DEMO-" + entry.category, Slug: slug, Name: entry.name + " (mẫu thử)",
				CategoryID: category.ID, CoverMediaID: &asset.ID, Status: "published", PublishedAt: &now,
				Summary:     "Dữ liệu mẫu dùng để kiểm tra bộ lọc, ảnh và bố cục kết quả tìm kiếm.",
				Description: "Bản ghi thử nghiệm giao diện. Hình ảnh minh họa cho danh mục.",
			}).FirstOrCreate(&product).Error; err != nil {
				return err
			}
			oldAsset := tx.Model(&models.MediaAsset{}).Select("id").Where("storage_key = ?", "http://localhost:3000/images/designs/"+entry.oldImage)
			if err := tx.Model(&product).Where("cover_media_id IN (?)", oldAsset).Update("cover_media_id", asset.ID).Error; err != nil {
				return err
			}
		}
		return nil
	})
}
