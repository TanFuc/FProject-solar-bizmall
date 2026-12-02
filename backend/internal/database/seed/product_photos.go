package seed

import (
	"errors"
	"path"

	"bmsolar-backend/internal/common/id"
	"bmsolar-backend/internal/database/models"
	"gorm.io/gorm"
)

// ProductPhotos fills the missing cover with imagery from the manufacturer's Hi-MO 5 family page.
func ProductPhotos(db *gorm.DB) error {
	return db.Transaction(func(tx *gorm.DB) error {
		var product models.Product
		err := tx.First(&product, "sku = ?", "LONGI-HI-MO5-550W").Error
		if errors.Is(err, gorm.ErrRecordNotFound) || (err == nil && product.CoverMediaID != nil) {
			return nil
		}
		if err != nil {
			return err
		}
		for index, image := range []string{
			"https://static.longi.com/5_412_612_f1b4307b5e.png",
			"https://static.longi.com/5_412_612_110b5d0bf1.png",
		} {
			var asset models.MediaAsset
			if err := tx.Where("storage_key = ?", image).Attrs(models.MediaAsset{
				ID: id.New(), StorageKey: image, OriginalName: path.Base(image), MimeType: "image/png", Status: "ready",
				AltText: strPtr("Ảnh dòng sản phẩm LONGi Hi-MO 5 từ nhà sản xuất"),
			}).FirstOrCreate(&asset).Error; err != nil {
				return err
			}
			if index == 0 {
				if err := tx.Model(&product).Where("cover_media_id IS NULL").Update("cover_media_id", asset.ID).Error; err != nil {
					return err
				}
				continue
			}
			var photo models.ProductMedia
			if err := tx.Where("product_id = ? AND media_id = ?", product.ID, asset.ID).Attrs(models.ProductMedia{
				ID: id.New(), ProductID: product.ID, MediaID: asset.ID, SortOrder: index,
			}).FirstOrCreate(&photo).Error; err != nil {
				return err
			}
		}
		return nil
	})
}
