package seed

import (
	"encoding/json"
	"fmt"
	"maps"
	"path"
	"strings"
	"time"

	"bmsolar-backend/internal/common/id"
	"bmsolar-backend/internal/database/models"
	"gorm.io/gorm"
)

// CatalogPreview adds editable, clearly marked catalog examples in development.
func CatalogPreview(db *gorm.DB) error {
	return db.Transaction(func(tx *gorm.DB) error {
		now := time.Now().UTC()
		var packages models.ProductCategory
		if err := tx.Where("slug = ? AND locale = ?", "goi-lap-dat", "vi-VN").Attrs(models.ProductCategory{
			ID: id.New(), Slug: "goi-lap-dat", Locale: "vi-VN", Name: "Gói lắp đặt và dịch vụ",
			Description: strPtr("Cấu hình lắp đặt và phạm vi dịch vụ để tham khảo trước khi khảo sát."),
			Status:      "published", SortOrder: 35,
		}).FirstOrCreate(&packages).Error; err != nil {
			return err
		}
		for _, entry := range catalogExamples {
			var category models.ProductCategory
			if err := tx.First(&category, "slug = ? AND locale = ?", entry.category, "vi-VN").Error; err != nil {
				return err
			}
			legacyImage := "http://localhost:3000/images/" + entry.image
			imageURL := legacyImage
			if entry.category == "goi-lap-dat" {
				route := "/lien-he#tu-van"
				switch {
				case strings.HasPrefix(entry.key, "goi-ho-gia-dinh"):
					route = "/giai-phap/ho-gia-dinh"
				case strings.HasPrefix(entry.key, "goi-doanh-nghiep"):
					route = "/giai-phap/doanh-nghiep"
				case strings.HasPrefix(entry.key, "goi-nha-xuong"):
					route = "/giai-phap/nha-xuong-cong-nghiep"
				}
				imageURL = installationPreviewImages[route]
			}
			var asset models.MediaAsset
			if err := tx.Where("storage_key = ?", imageURL).Attrs(models.MediaAsset{
				ID: id.New(), StorageKey: imageURL, OriginalName: path.Base(imageURL), MimeType: "image/jpeg", Status: "ready",
			}).FirstOrCreate(&asset).Error; err != nil {
				return err
			}
			specs, err := json.Marshal(entry.specs)
			if err != nil {
				return err
			}
			description, err := formattedDocumentRoot([]string{
				"Phạm vi tham khảo", entry.description,
				"Thông tin cần xác nhận", entry.survey,
				"Báo giá và hình ảnh", "Đây là cấu hình mẫu. Hình ảnh minh họa và báo giá thực tế được xác nhận sau khi đối chiếu yêu cầu với BM SOLAR.",
			})
			if err != nil {
				return err
			}
			slug := "preview-" + entry.key
			var brandID *string
			if entry.brandSlug != "" {
				var brand models.Brand
				if err := tx.Where("slug = ?", entry.brandSlug).Attrs(models.Brand{
					ID: id.New(), Slug: entry.brandSlug, Name: entry.brandName,
				}).FirstOrCreate(&brand).Error; err != nil {
					return err
				}
				brandID = &brand.ID
			}
			summary := "Cấu hình mẫu. " + entry.summary
			var product models.Product
			if err := tx.Where("slug = ?", slug).Attrs(models.Product{
				ID: id.New(), SKU: "DEMO-" + entry.key, Slug: slug, Name: entry.name + " (mẫu)",
				CategoryID: category.ID, BrandID: brandID, CoverMediaID: &asset.ID, Status: "published", PublishedAt: &now,
				Summary: summary, Description: string(description), SpecificationJSON: strPtr(string(specs)),
			}).FirstOrCreate(&product).Error; err != nil {
				return fmt.Errorf("seed example %s: %w", slug, err)
			}
			// Expand the untouched placeholders from the initial preview seed.
			if err := tx.Model(&product).Where("summary = ? AND description = ?",
				"Dữ liệu mẫu dùng để kiểm tra bộ lọc, ảnh và bố cục kết quả tìm kiếm.",
				"Bản ghi thử nghiệm giao diện. Hình ảnh minh họa cho danh mục.").
				Updates(models.Product{Summary: summary, Description: string(description), SpecificationJSON: strPtr(string(specs))}).Error; err != nil {
				return err
			}
			legacyDocument := `{"document":` + string(description) + "}"
			if err := tx.Model(&product).Where("description = ?", legacyDocument).
				Update("description", string(description)).Error; err != nil {
				return err
			}
			if capacity := entry.specs["capacityKwp"]; capacity != "" {
				previous := maps.Clone(entry.specs)
				delete(previous, "capacityKwp")
				previous["powerKW"] = capacity
				legacySpecs, err := json.Marshal(previous)
				if err != nil {
					return err
				}
				if err := tx.Model(&product).Where("specification_json = ?", string(legacySpecs)).
					Update("specification_json", string(specs)).Error; err != nil {
					return err
				}
			}
			if imageURL != legacyImage {
				oldAsset := tx.Model(&models.MediaAsset{}).Select("id").Where("storage_key = ?", legacyImage)
				if err := tx.Model(&product).Where("cover_media_id IN (?)", oldAsset).Update("cover_media_id", asset.ID).Error; err != nil {
					return err
				}
			}
		}
		return nil
	})
}

type catalogExample struct {
	category, key, name, image, brandSlug, brandName string
	summary, description, survey                     string
	specs                                            map[string]string
}

var catalogExamples = []catalogExample{
	{"tam-pin-nang-luong-mat-troi", "aiko-stellar", "Tấm pin AIKO Stellar Series", "header/solar-panel.jpg", "aiko", "AIKO Solar",
		"Ví dụ chọn mô-đun 650 Wp cho mái có diện tích lắp giới hạn.",
		"Dùng để đối chiếu công suất mỗi tấm, số tấm theo chuỗi và bố trí lối đi trên mái.",
		"Cung cấp mã mô-đun, hướng mái và thông số MPPT của biến tần.", map[string]string{"wattage": "650", "priceText": "Liên hệ báo giá"}},
	{"bien-tan-inverter", "huawei-hybrid", "Biến tần Huawei Hybrid 5 kW", "header/inverter.jpg", "huawei", "Huawei",
		"Ví dụ biến tần một pha cho hệ điện mặt trời có lưu trữ.",
		"Đối chiếu công suất AC, điện áp chuỗi, lựa chọn pin và phương án cấp tải dự phòng.",
		"Xác nhận mã biến tần, mã pin tương thích, pha cấp điện và phụ tải dự phòng.", map[string]string{"powerKW": "5", "phase": "1 pha", "priceText": "Liên hệ báo giá"}},
	{"pin-luu-tru-lithium", "byd-ho-gia-dinh", "Pin lưu trữ BYD cho hộ gia đình", "header/lithium.jpg", "byd", "BYD",
		"Ví dụ cấu hình lưu trữ 5 kWh cho các phụ tải ưu tiên.",
		"Dung lượng danh định và dung lượng khả dụng cần được đối chiếu với mức xả cho phép và yêu cầu về thời gian dự phòng.",
		"Xác nhận điện áp hệ, biến tần tương thích và thiết bị cần duy trì khi mất điện.", map[string]string{"capacityKWh": "5", "priceText": "Liên hệ báo giá"}},
	{"all-in-one", "all-in-one", "Hệ điện mặt trời tích hợp All-in-One", "header/all-in-one.jpg", "", "",
		"Ví dụ tổ hợp biến tần 5 kW và bộ lưu trữ 10 kWh.",
		"Tổ hợp minh họa cách bố trí biến tần, pin và bộ giám sát cùng một vị trí lắp đặt.",
		"Đối chiếu nhu cầu dự phòng, điều kiện tản nhiệt và mặt bằng lắp thiết bị.", map[string]string{"powerKW": "5", "capacityKWh": "10", "priceText": "Liên hệ báo giá"}},
	{"bess", "bess", "Hệ Lưu Trữ Điện Công Nghiệp EverCore-120kWh (Solis 60kW)", "header/bess.jpg", "solis", "Solis",
		"Tủ lưu trữ C&I ESS 120,6 kWh (khả dụng 119,2 kWh) kết hợp biến tần Hybrid Solis S6-EH3P60K-H, cell LFP EVE 314Ah, 8.000 chu kỳ, chuyển mạch < 10ms.",
		"Thiết kế All-in-One tách biệt khoang AC/DC giúp tản nhiệt tối ưu, tích hợp 4 trong 1 (PCS + PV 100kW 4 MPPT + STS + EMS AI SolisStorageCloud) và hệ thống PCCC tự động đa tầng đạt chuẩn IEC62619, IEC62477, UN38.3. Mở rộng song song linh hoạt lên tới 1,25MW / 15,66MWh.",
		"Chuẩn bị biểu đồ phụ tải, công suất trạm biến áp, vị trí đặt tủ (1.250 × 2.030 × 1.540 mm, IP55/C4-C5) và yêu cầu cắt đỉnh / dự phòng.",
		map[string]string{
			"capacityKWh":     "120",
			"usableEnergy":    "119,2 kWh (Tổng 120,6 kWh)",
			"powerKW":         "60",
			"phase":           "3 pha · 384 V (348–432 V)",
			"cellType":        "LFP (LiFePO4) EVE 3.2V / 314Ah · 1P120S (6 pack)",
			"cycleLife":       "8.000 chu kỳ (0.5P, SOH 70%)",
			"inverterModel":   "Solis S6-EH3P60K-H (PV Max 100 kW · 4 MPPT)",
			"switchTime":      "< 10 ms (Backup / Off-grid không gián đoạn)",
			"ipRating":        "Tủ pin IP55 · Biến tần IP66 · Chống ăn mòn C4/C5",
			"fireProtection":  "Bình xịt PCCC tự động, van giảm áp nổ, báo động âm thanh/ánh sáng",
			"dimensions":      "1250x2030x1540mm (Tủ 1.630 kg + Inverter 73 kg)",
			"certifications":  "IEC62619, IEC61000-6/2/4, IEC62040, IEC63056, IEC62477, UN38.3",
			"warrantyYears":   "5 năm Inverter Solis · Bảo hành hiệu suất pin LFP chính hãng (CO/CQ & VAT)",
			"priceText":       "Liên hệ báo giá dự án",
		}},
	{"phu-kien-he-thong-khung", "phu-kien-he-thong-khung", "Bộ phụ kiện và khung lắp tấm pin", "header/accessories.jpg", "", "",
		"Ví dụ bộ rail, kẹp giữa, kẹp biên và vật tư tiếp địa.",
		"Chọn hệ khung theo loại mái, chiều dày khung tấm pin, nhịp gối đỡ và yêu cầu chống ăn mòn.",
		"Cung cấp loại mái, vị trí xà gồ và bản vẽ bố trí tấm pin để bóc tách số lượng.", map[string]string{"priceText": "Báo giá theo danh mục vật tư"}},
	{"goi-lap-dat", "goi-ho-gia-dinh-5kwp", "Gói hộ gia đình hòa lưới 5 kWp", "designs/giai-phap-card-1.png", "", "",
		"Phương án ưu tiên tự dùng điện mặt trời vào ban ngày.",
		"Khảo sát bố trí tấm pin, biến tần hòa lưới, khung mái, tủ bảo vệ và kết nối giám sát.",
		"Chuẩn bị hóa đơn điện, ảnh mái và khung giờ sử dụng thiết bị công suất lớn.", map[string]string{"capacityKwp": "5", "priceText": "Báo giá sau khảo sát"}},
	{"goi-lap-dat", "goi-ho-gia-dinh-luu-tru", "Gói hộ gia đình 5 kWp có lưu trữ", "designs/giai-phap-card-1.png", "", "",
		"Phương án có pin 5 kWh để tham khảo cho các tải ưu tiên.",
		"Khảo sát hệ pin mặt trời, biến tần hybrid, pin lưu trữ và tủ phụ tải dự phòng.",
		"Liệt kê thiết bị cần cấp điện, công suất và số giờ dự phòng mong muốn.", map[string]string{"capacityKwp": "5", "capacityKWh": "5", "priceText": "Báo giá sau khảo sát"}},
	{"goi-lap-dat", "goi-doanh-nghiep-30kwp", "Gói doanh nghiệp 30 kWp", "designs/giai-phap-card-2.png", "", "",
		"Phương án mái thương mại cho cơ sở có phụ tải ổn định ban ngày.",
		"Khảo sát mặt bằng, tấm pin, biến tần ba pha, khả năng đấu nối và giám sát.",
		"Gửi hóa đơn điện, lịch vận hành và ảnh tủ điện để lập phương án.", map[string]string{"capacityKwp": "30", "phase": "3 pha", "priceText": "Báo giá sau khảo sát"}},
	{"goi-lap-dat", "goi-nha-xuong-100kwp", "Gói nhà xưởng 100 kWp", "designs/giai-phap-card-3.png", "", "",
		"Phương án mái công nghiệp ưu tiên sản lượng tự tiêu thụ.",
		"Phạm vi tham khảo gồm khảo sát kết cấu, bố trí mảng pin, đường cáp và phương án đấu nối.",
		"Chuẩn bị bản vẽ kết cấu, sơ đồ điện và biểu đồ tải theo ca sản xuất.", map[string]string{"capacityKwp": "100", "phase": "3 pha", "priceText": "Báo giá sau khảo sát"}},
	{"goi-lap-dat", "goi-bom-nuoc-3hp", "Gói bơm nước năng lượng mặt trời 3 HP", "designs/giai-phap-feature-1.png", "", "",
		"Phương án tham khảo cho bơm tưới chạy theo thời gian có nắng.",
		"Khảo sát nguồn nước, chọn bơm và bộ điều khiển theo lưu lượng, cột áp và thời gian chạy.",
		"Gửi độ sâu nguồn nước, quãng đường ống và nhu cầu nước theo ngày.", map[string]string{"priceText": "Báo giá theo cột áp và lưu lượng"}},
	{"goi-lap-dat", "goi-van-hanh-bao-tri", "Gói vận hành và bảo trì hệ điện mặt trời", "designs/giai-phap-feature-2.png", "", "",
		"Ví dụ phạm vi theo dõi sản lượng và kiểm tra hệ thống định kỳ.",
		"Rà soát nhật ký cảnh báo, kiểm tra các điểm đấu nối và lập danh sách việc cần xử lý theo ưu tiên.",
		"Cung cấp sơ đồ hệ thống, lịch bảo trì và báo cáo sản lượng gần nhất.", map[string]string{"priceText": "Báo giá theo quy mô hệ thống"}},
	{"goi-lap-dat", "goi-ve-sinh-kiem-tra", "Gói vệ sinh và kiểm tra tấm pin", "designs/giai-phap-feature-3.png", "", "",
		"Ví dụ dịch vụ chăm sóc bề mặt mô-đun và ghi nhận hiện trạng.",
		"Kiểm tra khả năng tiếp cận mái, tình trạng bề mặt và ghi nhận các bất thường trước khi bàn giao.",
		"Cung cấp số lượng tấm, ảnh mái, lối tiếp cận và nguồn nước khả dụng.", map[string]string{"priceText": "Báo giá theo số tấm và hiện trạng mái"}},
}
