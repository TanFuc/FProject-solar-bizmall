package seed

import (
	"time"

	"bmsolar-backend/internal/common/id"
	"bmsolar-backend/internal/database/models"

	"gorm.io/gorm"
)

// SeedFullBrandCatalog idempotently populates all official Tier-1 brands with verified logos & authority metadata,
// ensures all 6 equipment categories exist, and seeds real products across every brand.
func SeedFullBrandCatalog(db *gorm.DB) error {
	now := time.Now().UTC()

	// 1. Ensure all 6 core equipment categories requested for /san-pham (plus legacy showcase slugs)
	categories := []struct {
		slug      string
		name      string
		enName    string
		desc      string
		enDesc    string
		sortOrder int
	}{
		{"tam-pin-nang-luong-mat-troi", "Tấm pin năng lượng mặt trời", "Solar Panels", "Tấm pin năng lượng mặt trời N-type TOPCon & ABC hiệu suất cao Tier-1.", "High-efficiency Tier-1 N-type TOPCon & ABC solar modules.", 10},
		{"bien-tan-inverter", "Biến tần Inverter", "Solar Inverters", "Biến tần hòa lưới, Hybrid và Microinverter chuẩn IP65/IP66.", "On-grid, Hybrid, and Microinverters rated IP65/IP66.", 20},
		{"pin-luu-tru-lithium", "Pin lưu trữ Lithium (ESS)", "Lithium Energy Storage (ESS)", "Pin lưu trữ LiFePO4 chu kỳ 6000+ lần cho hộ gia đình & doanh nghiệp.", "LiFePO4 energy storage batteries with 6,000+ cycles for residential & C&I.", 30},
		{"tram-sac-xe-dien", "Trạm sạc xe điện", "EV Chargers", "Bộ sạc xe điện AC/DC thông minh tích hợp đồng bộ với hệ thống điện mặt trời.", "Smart AC/DC EV chargers seamlessly integrated with rooftop solar.", 40},
		{"phu-kien-he-thong-khung", "Phụ kiện & Khung giá đỡ", "Mounting & Accessories", "Cáp DC Solar TÜV EN50618, khung nhôm AL6005-T5, tủ bảo vệ AC/DC & chống sét.", "TÜV-certified DC solar cables, AL6005-T5 aluminum rails, AC/DC protection boxes.", 50},
		{"den-nang-luong", "Đèn năng lượng", "Solar Lighting", "Đèn đường, đèn pha và đèn sân vườn năng lượng mặt trời dùng pin LiFePO4 chuẩn IP67.", "IP67 solar street lights, floodlights, and garden lights powered by LiFePO4.", 60},
		{"all-in-one-dong-bo", "All In One - Đồng Bộ", "All-in-One Storage", "Hệ thống Inverter + Pin lưu trữ + BMS + EMS tích hợp đồng bộ nguyên khối.", "Integrated Inverter + Battery + BMS + EMS all-in-one storage.", 70},
		{"bess-luu-tru-lon", "BESS - Lưu Trữ Lớn", "Commercial BESS", "Hệ thống tủ pin lưu trữ năng lượng công nghiệp C&I 50kWh – nhiều MWh.", "Commercial & industrial BESS cabinets from 50kWh to multi-MWh.", 80},
		{"phu-kien-solar", "Phụ Kiện Solar", "Solar Accessories", "Cáp DC Solar TÜV EN50618, khung nhôm AL6005-T5, tủ bảo vệ AC/DC & chống sét.", "Certified solar balance-of-system components.", 90},
	}

	catIDBySlug := make(map[string]string, len(categories))
	for _, c := range categories {
		var row models.ProductCategory
		if err := db.Where("slug = ?", c.slug).First(&row).Error; err != nil {
			row = models.ProductCategory{
				ID:          id.New(),
				Slug:        c.slug,
				Name:        c.name,
				Description: strPtr(c.desc),
				SortOrder:   c.sortOrder,
				Status:      "published",
				Locale:      "vi-VN",
				English: &models.EnglishContent{
					Title:   c.enName,
					Summary: c.enDesc,
				},
			}
			if err := db.Create(&row).Error; err != nil {
				return err
			}
		} else {
			changed := false
			if row.Status != "published" {
				row.Status = "published"
				changed = true
			}
			if row.English == nil || row.English.Title == "" {
				row.English = &models.EnglishContent{
					Title:   c.enName,
					Summary: c.enDesc,
				}
				changed = true
			}
			if changed {
				_ = db.Save(&row).Error
			}
		}
		catIDBySlug[c.slug] = row.ID
	}

	// 2. Ensure ALL 20 official verified brands with real local logos + authority metadata
	type brandSpec struct {
		slug        string
		name        string
		logoURL     string
		origin      string
		founded     string
		revenue     string
		markets     string
		isEuropean  bool
		description string
	}

	brands := []brandSpec{
		{"aiko", "AIKO Solar", "/images/brands/aiko.webp", "Trung Quốc", "2009", "~2,2 tỷ USD", "79 quốc gia", false, "Tiên phong công nghệ tế bào quang điện N-Type ABC hiệu suất đứng đầu thế giới (24%+)."},
		{"panasonic", "Panasonic", "/images/brands/panasonic.webp", "Nhật Bản", "1918", "~54 tỷ USD", "Toàn cầu", false, "Thương hiệu Nhật Bản hơn 100 năm uy tín với tấm pin N-Type TOPCon bền bỉ hàng đầu."},
		{"trina-solar", "Trina Solar", "/images/brands/trina.webp", "Trung Quốc", "1997", "~15 tỷ USD", "170+ quốc gia", false, "Tập đoàn năng lượng mặt trời Tier-1 Bloomberg với dòng tấm pin Vertex N công suất lớn."},
		{"ja-solar", "JA Solar", "/images/brands/ja-solar.webp", "Trung Quốc", "2005", "~11 tỷ USD", "165+ quốc gia", false, "Nhà sản xuất tấm pin DeepBlue 4.0 Pro N-Type hàng đầu thế giới."},
		{"canadian-solar", "Canadian Solar", "/images/brands/canadian-solar.webp", "Canada", "2001", "~7,6 tỷ USD", "160+ quốc gia", false, "Tập đoàn Canada chuyên tấm pin TOPBiHiKu6 và hệ thống lưu trữ năng lượng quy mô lớn."},
		{"risen", "Risen", "/images/brands/risen.webp", "Trung Quốc", "1986", "~5,2 tỷ USD", "150+ quốc gia", false, "Dòng tấm pin dị thể HJT Hyper-ion hệ số suy giảm nhiệt độ cực thấp."},
		{"tongwei", "Tongwei", "/images/brands/tongwei.webp", "Trung Quốc", "1992", "~19 tỷ USD", "100+ quốc gia", false, "Nhà sản xuất cell quang điện lớn nhất toàn cầu, chuỗi cung ứng tích hợp dọc."},
		{"longi", "LONGi Solar", "/images/brands/longi.png", "Trung Quốc", "2000", "~18 tỷ USD", "150+ quốc gia", false, "Thương hiệu tấm pin đơn tinh thể Hi-MO X6 / Hi-MO 7 dẫn đầu sản lượng toàn cầu."},
		{"huawei", "Huawei FusionSolar", "/images/brands/huawei.webp", "Trung Quốc", "1987", "~100 tỷ USD", "170+ quốc gia", false, "Hệ sinh thái Inverter thông minh SUN2000, pin LUNA2000 và bộ tối ưu công suất hàng đầu."},
		{"sigenergy", "Sigenergy", "/images/brands/sigenergy.webp", "Trung Quốc", "2022", "Tăng trưởng nhanh", "60+ quốc gia", false, "Hệ thống lưu trữ All-in-One 5-trong-1 SigenStor tích hợp AI EMS, sạc EV DC và PCCC đa tầng."},
		{"solis", "Solis", "/images/brands/solis.webp", "Trung Quốc", "2005", "~1,1 tỷ USD", "100+ quốc gia", false, "Top 3 nhà sản xuất biến tần chuỗi toàn cầu với dòng S6 Hybrid và biến tần công nghiệp."},
		{"anker-solix", "Anker SOLIX", "/images/brands/anker.webp", "Hoa Kỳ / Trung Quốc", "2011", "~2,5 tỷ USD", "140+ quốc gia", false, "Giải pháp lưu trữ năng lượng dân dụng X1 thiết kế siêu mỏng thẩm mỹ châu Âu."},
		{"victron-energy", "Victron Energy", "/images/brands/victron.webp", "Hà Lan", "1975", "Hàng đầu Châu Âu", "120+ quốc gia", true, "Thương hiệu Hà Lan 50 năm chuẩn mực cho hệ thống Hybrid, Off-Grid và Hàng hải."},
		{"fimer", "FIMER", "/images/brands/fimer.webp", "Italia", "1942", "Di sản ABB Solar", "100+ quốc gia", true, "Biến tần công nghiệp và dân dụng sản xuất theo tiêu chuẩn kỹ thuật Italia (châu Âu)."},
		{"deye", "Deye", "/images/brands/deye.png", "Trung Quốc", "2000", "~1,4 tỷ USD", "110+ quốc gia", false, "Biến tần Hybrid áp thấp/áp cao đa năng hỗ trợ máy phát và pin lưu trữ LiFePO4 phổ biến nhất."},
		{"hoymiles", "Hoymiles", "/images/brands/hoymiles.webp", "Trung Quốc", "2012", "~350 triệu USD", "110+ quốc gia", false, "Chuyên gia biến tần vi mô Microinverter an toàn điện áp thấp chuẩn Mỹ/Châu Âu."},
		{"sungrow", "Sungrow", "/images/brands/sungrow.webp", "Trung Quốc", "1997", "~10 tỷ USD", "170+ quốc gia", false, "Nhà sản xuất biến tần và hệ thống lưu trữ BESS công suất lớn hàng đầu thế giới."},
		{"byd", "BYD", "/images/brands/byd.webp", "Trung Quốc", "1995", "~85 tỷ USD", "90+ quốc gia", false, "Tập đoàn công nghệ pin Lithium Blade/LiFePO4 số 1 toàn cầu với dòng Battery-Box & Chess Plus."},
		{"dyness", "Dyness", "/images/brands/dyness.webp", "Trung Quốc", "2017", "Top 5 ESS", "100+ quốc gia", false, "Chuyên gia pin lưu trữ Lithium mô-đun Powerbox Pro, DL5.0C và tủ lưu trữ Stack100."},
		{"alphaess", "AlphaESS", "/images/brands/alphaess.webp", "Trung Quốc", "2012", "Top ESS Toàn cầu", "90+ quốc gia", false, "Hệ thống lưu trữ thông minh SMILE-G3 và tủ lưu trữ C&I Storion đạt chuẩn Đức."},
		{"sunkean", "Sunkean", "/images/brands/sunkean.webp", "Trung Quốc", "2006", "Chuyên cáp Solar", "80+ quốc gia", false, "Cáp điện mặt trời DC 4mm²/6mm² chuẩn TÜV EN50618 chống UV, chịu nhiệt 120°C tuổi thọ 25 năm."},
	}

	brandIDBySlug := make(map[string]string, len(brands))
	for _, b := range brands {
		var row models.Brand
		if err := db.Where("slug = ?", b.slug).First(&row).Error; err != nil {
			row = models.Brand{
				ID:          id.New(),
				Slug:        b.slug,
				Name:        b.name,
				LogoURL:     strPtr(b.logoURL),
				Origin:      b.origin,
				FoundedYear: b.founded,
				Revenue:     b.revenue,
				Markets:     b.markets,
				IsEuropean:  b.isEuropean,
				Description: strPtr(b.description),
			}
			if err := db.Create(&row).Error; err != nil {
				return err
			}
		} else {
			updates := map[string]any{}
			if row.LogoURL == nil || *row.LogoURL == "" {
				updates["logo_url"] = b.logoURL
			}
			if row.Origin == "" {
				updates["origin"] = b.origin
			}
			if row.FoundedYear == "" {
				updates["founded_year"] = b.founded
			}
			if row.Revenue == "" {
				updates["revenue"] = b.revenue
			}
			if row.Markets == "" {
				updates["markets"] = b.markets
			}
			if !row.IsEuropean && b.isEuropean {
				updates["is_european"] = true
			}
			if len(updates) > 0 {
				db.Model(&row).Updates(updates)
			}
		}
		brandIDBySlug[b.slug] = row.ID
	}

	// Default homepage brand rows (only when none have been curated in Admin yet)
	var homeCount int64
	db.Model(&models.Brand{}).Where("show_on_home = ?", true).Count(&homeCount)
	if homeCount == 0 {
		defaults := []struct {
			slug     string
			priority int
			limit    int
		}{
			{"aiko", 1, 4},
			{"byd", 2, 4},
			{"deye", 3, 4},
		}
		for _, d := range defaults {
			db.Model(&models.Brand{}).Where("slug = ?", d.slug).Updates(map[string]any{
				"show_on_home":       true,
				"home_priority":      d.priority,
				"home_product_limit": d.limit,
			})
		}
	}

	// Ensure reusable local MediaAssets for product covers
	ensureMedia := func(storageKey, alt string) *string {
		var asset models.MediaAsset
		if err := db.Where("storage_key = ?", storageKey).First(&asset).Error; err != nil {
			asset = models.MediaAsset{
				ID:           id.New(),
				StorageKey:   storageKey,
				OriginalName: storageKey,
				MimeType:     "image/png",
				Status:       "ready",
				AltText:      strPtr(alt),
			}
			if err := db.Create(&asset).Error; err != nil {
				return nil
			}
		}
		return &asset.ID
	}

	panelImg := ensureMedia("/images/designs/cat-panel.png", "Tấm pin năng lượng mặt trời chính hãng")
	inverterImg := ensureMedia("/images/designs/cat-inverter.png", "Biến tần năng lượng mặt trời chính hãng")
	batteryImg := ensureMedia("/images/designs/cat-battery.png", "Pin lưu trữ Lithium LiFePO4")
	aioImg := ensureMedia("/images/designs/cat-charger.png", "Hệ thống lưu trữ All-in-One đồng bộ")
	accImg := ensureMedia("/images/designs/cat-accessories.png", "Phụ kiện lắp đặt điện mặt trời chuẩn TÜV")

	// 3. Seed real products across ALL brands & categories (idempotent by SKU/slug)
	type prodSeed struct {
		sku      string
		slug     string
		name     string
		brand    string
		category string
		summary  string
		specs    string
		media    *string
		featured bool
	}

	products := []prodSeed{
		// Tấm Pin NLMT
		{"AIKO-STELLAR-650W", "tam-pin-aiko-stellar-series-640-800wp", "Tấm Pin AIKO Stellar Series 640Wp – 800Wp (N-Type ABC)", "aiko", "tam-pin-nang-luong-mat-troi", "Dòng tấm pin công nghiệp hiệu suất siêu cao 24.2%, công nghệ N-Type ABC chống che bóng tối ưu.", `{"power":"640Wp – 800Wp","efficiency":"24.2%","technology":"N-Type ABC 2 mặt kính","warranty":"15 năm vật lý / 30 năm hiệu suất"}`, panelImg, true},
		{"AIKO-COMET-650W", "tam-pin-aiko-comet-series-610-690wp", "Tấm Pin AIKO Comet Series 610Wp – 690Wp", "aiko", "tam-pin-nang-luong-mat-troi", "Tối ưu cho mái thương mại và nhà xưởng, suy giảm năm đầu ≤ 1%, chịu tải gió bão vượt trội.", `{"power":"610Wp – 690Wp","efficiency":"23.8%","technology":"N-Type ABC","warranty":"15 năm vật lý / 30 năm hiệu suất"}`, panelImg, false},
		{"AIKO-NEOSTAR-700W", "tam-pin-aiko-neostar-series-660-760wp", "Tấm Pin AIKO Neostar Series 660Wp – 760Wp", "aiko", "tam-pin-nang-luong-mat-troi", "Thiết kế thẩm mỹ đen tuyền không đường hàn mặt trước, lý tưởng cho biệt thự và mái kiến trúc cao cấp.", `{"power":"660Wp – 760Wp","efficiency":"24.0%","technology":"N-Type ABC Full Black","warranty":"25 năm vật lý / 30 năm hiệu suất"}`, panelImg, true},
		{"AIKO-NEBULAR-450W", "tam-pin-aiko-nebular-series-450wp", "Tấm Pin Siêu Nhẹ AIKO Nebular Series 450Wp", "aiko", "tam-pin-nang-luong-mat-troi", "Trọng lượng nhẹ hơn 50% so với tấm pin kính truyền thống, lắp đặt an toàn cho mái tôn tải trọng yếu.", `{"power":"450Wp","efficiency":"22.6%","technology":"N-Type ABC Siêu nhẹ","warranty":"15 năm vật lý / 25 năm hiệu suất"}`, panelImg, false},
		{"PANA-TOPCON-620W", "tam-pin-panasonic-620wp-nhat-ban", "Tấm Pin Panasonic 620Wp N-Type TOPCon (Nhật Bản)", "panasonic", "tam-pin-nang-luong-mat-troi", "Tiêu chuẩn chất lượng Nhật Bản, công nghệ N-Type TOPCon hai mặt kính, bảo hành 15 năm sản phẩm & 30 năm hiệu suất.", `{"power":"620Wp","efficiency":"23.0%","origin":"Nhật Bản","warranty":"15 năm sản phẩm / 30 năm hiệu suất"}`, panelImg, true},
		{"TRINA-VERTEXN-700W", "tam-pin-trina-solar-vertex-n-700w", "Tấm Pin Trina Solar Vertex N 700Wp (2 Mặt Kính)", "trina-solar", "tam-pin-nang-luong-mat-troi", "Công nghệ i-TOPCon thế hệ mới, giảm chi phí BOS và LCOE cho nhà xưởng và trang trại điện mặt trời.", `{"power":"700Wp","efficiency":"22.8%","technology":"N-Type i-TOPCon","warranty":"12 năm vật lý / 30 năm hiệu suất"}`, panelImg, false},
		{"JA-DEEPBLUE4-585W", "tam-pin-ja-solar-deepblue-4-0-pro-585w", "Tấm Pin JA Solar DeepBlue 4.0 Pro 585Wp", "ja-solar", "tam-pin-nang-luong-mat-troi", "Hiệu suất cao trong điều kiện ánh sáng yếu, hệ số nhiệt độ -0.29%/°C, chống PID và sương muối.", `{"power":"585Wp","efficiency":"22.6%","technology":"Bycium+ N-Type","warranty":"12 năm vật lý / 30 năm hiệu suất"}`, panelImg, false},
		{"CS-TOPBIHIKU6-620W", "tam-pin-canadian-solar-topbihiku6-620w", "Tấm Pin Canadian Solar TOPBiHiKu6 620Wp", "canadian-solar", "tam-pin-nang-luong-mat-troi", "Tấm pin hai mặt kính thương hiệu Canada, tăng sản lượng mặt sau đến 25%, phù hợp mọi mái dân dụng & C&I.", `{"power":"620Wp","efficiency":"22.9%","technology":"N-Type TOPCon Bifacial","warranty":"15 năm vật lý / 30 năm hiệu suất"}`, panelImg, false},
		{"RISEN-HYPERION-700W", "tam-pin-risen-hyper-ion-hjt-700w", "Tấm Pin Risen Hyper-ion HJT 700Wp", "risen", "tam-pin-nang-luong-mat-troi", "Công nghệ HJT dị thể khung thép hợp kim siêu bền, suy giảm nhiệt độ thấp nhất phân khúc -0.24%/°C.", `{"power":"700Wp","efficiency":"22.9%","technology":"HJT Bifacial","warranty":"15 năm vật lý / 30 năm hiệu suất"}`, panelImg, false},
		{"TW-TNC-G12R-615W", "tam-pin-tongwei-tnc-g12r-615w", "Tấm Pin Tongwei TNC-G12R 615Wp N-Type", "tongwei", "tam-pin-nang-luong-mat-troi", "Sản xuất trực tiếp từ nhà máy cell hàng đầu thế giới, tối ưu hiệu suất/chi phí cho dự án mái xưởng.", `{"power":"615Wp","efficiency":"22.8%","technology":"TNC N-Type","warranty":"12 năm vật lý / 30 năm hiệu suất"}`, panelImg, false},

		// Inverter - Biến Tần
		{"HUAWEI-SUN2000-10KTL", "bien-tan-huawei-sun2000-10ktl-m1-3-pha", "Biến Tần Hybrid Huawei SUN2000-10KTL-M1 (3 Pha)", "huawei", "bien-tan-inverter", "Biến tần Hybrid 3 pha tích hợp AI phát hiện hồ quang AFCI, tương thích pin LUNA2000 và bộ tối ưu công suất.", `{"power":"10kW (3 Pha)","efficiency":"98.6%","protection":"IP65 + AFCI AI","warranty":"10 năm chính hãng"}`, inverterImg, true},
		{"SOLIS-S6-EH3P15K", "bien-tan-solis-s6-hybrid-15kw-3-pha", "Biến Tần Hybrid Solis S6-EH3P15K-H (15kW 3 Pha)", "solis", "bien-tan-inverter", "Hỗ trợ 100% tải không cân bằng 3 pha, 4 MPPT độc lập, chuyển mạch UPS < 10ms và hỗ trợ máy phát.", `{"power":"15kW (3 Pha)","mppt":"4 MPPT","protection":"IP66","warranty":"5–10 năm"}`, inverterImg, true},
		{"VICTRON-MP2-48-5000", "bien-tan-victron-energy-multiplus-ii-48-5000", "Biến Tần Victron Energy MultiPlus-II 48/5000 (Hà Lan)", "victron-energy", "bien-tan-inverter", "Biến tần biến áp xuyến siêu bền chuẩn Châu Âu (Hà Lan), hoạt động độc lập Off-Grid/ESS và chịu tải khởi động gấp đôi.", `{"power":"5000VA / 48V","origin":"Hà Lan (Châu Âu)","mode":"ESS / Hybrid / Off-Grid","warranty":"5 năm toàn cầu"}`, inverterImg, true},
		{"FIMER-PVS100-TL", "bien-tan-fimer-pvs-100-tl-100kw-italia", "Biến Tần Công Nghiệp FIMER PVS-100-TL (100kW Italia)", "fimer", "bien-tan-inverter", "Biến tần hòa lưới 100kW sản xuất tại Italia với 6 MPPT độc lập, thiết kế mô-đun tối ưu cho mái nhà xưởng.", `{"power":"100kW (3 Pha)","mppt":"6 MPPT","origin":"Italia (Châu Âu)","warranty":"5–10 năm"}`, inverterImg, false},
		{"HOYMILES-HMS-2000", "bien-tan-vi-mo-hoymiles-hms-2000-4t", "Microinverter Hoymiles HMS-2000-4T (4-trong-1)", "hoymiles", "bien-tan-inverter", "Biến tần vi mô tối ưu từng tấm pin độc lập, điện áp DC dưới 60V an toàn tuyệt đối chống cháy nổ mái nhà.", `{"power":"2000VA (4 tấm pin)","efficiency":"96.7%","protection":"IP67","warranty":"12 năm chính hãng"}`, inverterImg, false},
		{"SUNGROW-SH10RT", "bien-tan-hybrid-sungrow-sh10rt-10kw-3-pha", "Biến Tần Hybrid Sungrow SH10RT (10kW 3 Pha)", "sungrow", "bien-tan-inverter", "Hiệu suất chuyển đổi 98.4%, chuyển mạch dự phòng < 20ms, chống ăn mòn C5 phù hợp vùng ven biển.", `{"power":"10kW (3 Pha)","efficiency":"98.4%","protection":"IP65 / C5","warranty":"10 năm chính hãng"}`, inverterImg, false},

		// Lithium - Lưu Trữ
		{"BYD-HVS-10-2", "pin-luu-tru-byd-battery-box-premium-hvs-10-2kwh", "Pin Lưu Trữ BYD Battery-Box Premium HVS 10.2 kWh", "byd", "pin-luu-tru-lithium", "Pin Lithium LiFePO4 áp cao không chứa Coban, thiết kế xếp chồng không dây kết nối, tương thích Huawei/Solis/Fronius.", `{"capacity":"10.24 kWh","chemistry":"LiFePO4 (Không Coban)","cycles":"6.000+ chu kỳ","warranty":"10 năm chính hãng"}`, batteryImg, true},
		{"DYNESS-POWERBOX-10", "pin-luu-tru-dyness-powerbox-pro-10-24kwh", "Pin Lưu Trữ Dyness Powerbox Pro 10.24 kWh (IP65)", "dyness", "pin-luu-tru-lithium", "Thiết kế chuẩn chống nước bụi IP65 lắp được ngoài trời, kết nối song song tối đa 50 bộ, tương thích Deye/Solis/Luxpower.", `{"capacity":"10.24 kWh","protection":"IP65","cycles":"6.000+ chu kỳ","warranty":"10 năm chính hãng"}`, batteryImg, true},
		{"HUAWEI-LUNA2000-15", "pin-luu-tru-huawei-luna2000-15-s0-15kwh", "Pin Lưu Trữ Huawei LUNA2000-15-S0 (15 kWh)", "huawei", "pin-luu-tru-lithium", "Tích hợp bộ tối ưu năng lượng từng mô-đun pin, xả sâu 100% DoD và bảo vệ an toàn 5 lớp thông minh.", `{"capacity":"15 kWh (3×5kWh)","dod":"100% DoD","protection":"IP66","warranty":"10 năm chính hãng"}`, batteryImg, false},

		// Trạm sạc xe điện
		{"SIGEN-EVAC-7KW", "tram-sac-xe-dien-sigenergy-sigen-ev-ac-7kw", "Trạm Sạc Xe Điện Sigenergy Sigen EV AC 7kW (1 Pha)", "sigenergy", "tram-sac-xe-dien", "Sạc thông minh ưu tiên điện mặt trời dư thừa, cân bằng tải động DLB, chuẩn chống nước IP65 và kết nối app mySigen.", `{"power":"7kW (1 Pha)","type":"Sạc AC thông minh","protection":"IP65","warranty":"5 năm chính hãng"}`, aioImg, true},
		{"SIGEN-EVAC-22KW", "tram-sac-xe-dien-sigenergy-sigen-ev-ac-22kw", "Trạm Sạc Xe Điện Sigenergy Sigen EV AC 22kW (3 Pha)", "sigenergy", "tram-sac-xe-dien", "Trạm sạc AC 3 pha công suất 22kW tương thích mọi dòng xe điện VinFast/BYD/Tesla, tự động chuyển đổi 1P/3P theo nắng.", `{"power":"22kW (3 Pha)","type":"Sạc AC 3 Pha","protection":"IP65","warranty":"5 năm chính hãng"}`, aioImg, true},
		{"HUAWEI-SCHARGER-22", "tram-sac-xe-dien-huawei-scharger-22kt-s0", "Trạm Sạc Xe Điện Huawei FusionCharge SCharger-22KT-S0 (22kW)", "huawei", "tram-sac-xe-dien", "Tích hợp liền mạch hệ sinh thái FusionSolar, ưu tiên 100% năng lượng xanh dư từ mái nhà, xác thực RFID & Bluetooth.", `{"power":"22kW (3 Pha)","type":"Sạc AC FusionSolar","protection":"IP54","warranty":"5 năm chính hãng"}`, aioImg, false},
		{"SUNGROW-EVAC-11", "tram-sac-xe-dien-sungrow-ac011e-01-11kw", "Trạm Sạc Xe Điện Sungrow AC011E-01 (11kW 3 Pha)", "sungrow", "tram-sac-xe-dien", "Thiết kế nhỏ gọn đạt chuẩn IP65 ngoài trời, quản lý qua iSolarCloud cùng biến tần Hybrid Sungrow.", `{"power":"11kW (3 Pha)","type":"Sạc AC 3 Pha","protection":"IP65","warranty":"5 năm chính hãng"}`, aioImg, false},

		// Phụ kiện & Khung giá đỡ
		{"SUNKEAN-DC-6MM-ACC", "cap-dien-mat-troi-sunkean-dc-6mm2-chuan-tuv", "Cáp Điện Mặt Trời Sunkean DC 6.0mm² (TÜV EN50618)", "sunkean", "phu-kien-he-thong-khung", "Lõi đồng mạ thiếc nguyên chất, 2 lớp cách điện XLPO chống tia UV, chịu nhiệt -40°C đến +120°C, độ bền 25 năm.", `{"power":"1500V DC","type":"Cáp DC Solar","section":"6.0 mm²","warranty":"25 năm"}`, accImg, true},
		{"BM-RAIL-AL6005", "bo-khung-nhom-al6005-t5-anodized-ap-mai", "Hệ Khung Rail Nhôm AL6005-T5 Anodized & Kẹp Inox 304", "sunkean", "phu-kien-he-thong-khung", "Thanh ray nhôm định hình AL6005-T5 mạ Anodized chống oxy hóa vùng biển, kèm kẹp biên/kẹp giữa Inox 304 đồng bộ.", `{"power":"Tải gió 60m/s","type":"Khung giá đỡ nhôm","material":"AL6005-T5 / SUS304","warranty":"15 năm"}`, accImg, false},
		{"BM-ACDC-BOX-3P", "tu-dien-bao-ve-ac-dc-chong-set-3-pha", "Tủ Điện Bảo Vệ AC/DC & Chống Sét Lan Truyền Type II (3 Pha)", "sunkean", "phu-kien-he-thong-khung", "Tích hợp CB DC 1000V, chống sét SPD DC/AC Type II, cầu chì gPV và vỏ tủ IP65 lắp đặt sẵn đấu nối nhanh.", `{"power":"10kW – 30kW","type":"Tủ điện AC/DC","protection":"IP65","warranty":"5 năm"}`, accImg, false},
		{"BM-MC4-IP68", "bo-dau-noi-mc4-chuan-ip68-1500v", "Bộ Đầu Nối MC4 Chống Nước IP68 (1500V DC / 45A)", "sunkean", "phu-kien-he-thong-khung", "Tiếp điểm đồng mạ bạc điện trở tiếp xúc < 0.25mΩ, chống tia UV, đảm bảo kết nối an toàn tuyệt đối ngoài trời.", `{"power":"1500V DC / 45A","type":"Đầu nối MC4","protection":"IP68","warranty":"10 năm"}`, accImg, false},

		// Đèn năng lượng
		{"BM-SOLAR-STREET-100W", "den-duong-nang-luong-mat-troi-100w-ip67", "Đèn Đường Năng Lượng Mặt Trời LED 100W (Pin LiFePO4 IP67)", "sunkean", "den-nang-luong", "Chip LED SMD hiệu suất 170 lm/W, pin lưu trữ LiFePO4 chiếu sáng liên tục 2–3 ngày mưa, vỏ nhôm đúc nguyên khối IP67.", `{"power":"100W","type":"Đèn đường Solar","protection":"IP67","warranty":"3 năm chính hãng"}`, accImg, true},
		{"BM-SOLAR-FLOOD-200W", "den-pha-nang-luong-mat-troi-200w-lifepo4", "Đèn Pha Năng Lượng Mặt Trời 200W Tấm Pin Mono Rời", "sunkean", "den-nang-luong", "Kính cường lực chống va đập IK08, cảm biến ánh sáng tự bật/tắt thông minh và điều khiển hẹn giờ từ xa.", `{"power":"200W","type":"Đèn pha Solar","protection":"IP67","warranty":"3 năm chính hãng"}`, accImg, false},
		{"BM-SOLAR-AIO-150W", "den-lien-the-all-in-one-nang-luong-mat-troi-150w", "Đèn Liền Thể All-in-One Năng Lượng Mặt Trời 150W Cảm Biến Radar", "sunkean", "den-nang-luong", "Thiết kế liền thể dễ lắp đặt cho khuôn viên nhà xưởng, đường nội khu và trang trại không cần kéo dây điện lưới.", `{"power":"150W","type":"Đèn liền thể All-in-One","protection":"IP66","warranty":"3 năm chính hãng"}`, accImg, false},
		{"BM-SOLAR-GARDEN-60W", "den-san-vuon-biet-thu-nang-luong-mat-troi-60w", "Đèn Trụ Sân Vườn Biệt Thự Năng Lượng Mặt Trời 60W", "sunkean", "den-nang-luong", "Ánh sáng vàng/trắng thẩm mỹ cho sân vườn biệt thự & resort, sạc nhanh bằng tấm pin Mono hiệu suất cao.", `{"power":"60W","type":"Đèn sân vườn Solar","protection":"IP65","warranty":"2 năm chính hãng"}`, accImg, false},

		// All In One - Đồng Bộ
		{"SIGENSTOR-EC15-AIO", "sigenstor-ec-15kw-all-in-one-sigenergy", "SigenStor EC 15kW + 16kWh All-in-One Sigenergy (3 Pha)", "sigenergy", "pin-luu-tru-lithium", "Hệ thống 5-trong-1 đột phá: Inverter Hybrid + Pin lưu trữ + BMS + Sạc xe điện DC 25kW + EMS tích hợp AI và bình chữa cháy tự động.", `{"power":"15kW 3 Pha + 16kWh","type":"All-in-One 5-in-1","protection":"IP66","warranty":"10 năm đồng bộ"}`, aioImg, true},
		{"ANKER-SOLIX-X1-10", "anker-solix-x1-hybrid-10kwh-all-in-one", "Anker SOLIX X1 All-in-One Hybrid 6kW + 10kWh", "anker-solix", "pin-luu-tru-lithium", "Thiết kế siêu mỏng chỉ 15cm, vận hành êm ái < 30dB, chuyển mạch mất điện < 10ms, tối ưu thẩm mỹ cho biệt thự.", `{"power":"6kW + 10kWh","type":"All-in-One Hybrid","protection":"IP66 / C5","warranty":"10 năm chính hãng"}`, aioImg, true},
		{"ALPHAESS-SMILE-G3", "alphaess-smile-g3-t10-all-in-one-10kw", "AlphaESS SMILE-G3-T10 All-in-One 10kW + 11.4kWh", "alphaess", "pin-luu-tru-lithium", "Giải pháp lưu trữ đồng bộ tiêu chuẩn Đức, tích hợp điều khiển thông minh qua đám mây AlphaCloud.", `{"power":"10kW 3 Pha + 11.4kWh","type":"All-in-One 3 Pha","protection":"IP65","warranty":"10 năm chính hãng"}`, aioImg, false},

		// BESS - Lưu Trữ Lớn
		{"SIGENSTACK-215KWH", "tu-bess-sigenergy-sigenstack-215kwh-ci", "Tủ Lưu Trữ Công Nghiệp Sigenergy SigenStack 215 kWh", "sigenergy", "pin-luu-tru-lithium", "Hệ thống BESS C&I làm mát thông minh, cắt công suất đỉnh giờ cao điểm và dự phòng nhà xưởng chuẩn PCCC NFPA.", `{"power":"100kW / 215kWh","type":"Tủ BESS C&I","protection":"IP55 / NFPA 855","warranty":"10 năm"}`, batteryImg, false},
		{"BYD-CHESS-PLUS-233", "tu-bess-byd-chess-plus-233kwh", "Tủ Lưu Trữ Công Nghiệp BYD Chess Plus 233 kWh", "byd", "pin-luu-tru-lithium", "Sử dụng cell pin BYD Blade siêu an toàn, mật độ năng lượng cao, dễ dàng mở rộng lên quy mô MWh.", `{"power":"233kWh","type":"Tủ BESS Blade","application":"C&I / Microgrid","warranty":"10 năm"}`, batteryImg, false},

		// Phụ Kiện Solar (legacy SKU kept)
		{"SUNKEAN-DC-6MM", "cap-dien-mat-troi-sunkean-dc-6mm2-tuv", "Cáp Điện Mặt Trời Sunkean DC 6.0mm² (TÜV EN50618)", "sunkean", "phu-kien-he-thong-khung", "Lõi đồng mạ thiếc nguyên chất, 2 lớp cách điện XLPO chống tia UV, chịu nhiệt -40°C đến +120°C, độ bền 25 năm ngoài trời.", `{"power":"1500V DC","type":"Cáp DC Solar","section":"6.0 mm²","lifespan":"25+ năm ngoài trời"}`, accImg, false},
	}

	// Track which of the 6 core categories currently have zero published products
	emptyCoreCat := make(map[string]bool)
	for _, slug := range []string{
		"tam-pin-nang-luong-mat-troi",
		"bien-tan-inverter",
		"pin-luu-tru-lithium",
		"tram-sac-xe-dien",
		"phu-kien-he-thong-khung",
		"den-nang-luong",
	} {
		if cid := catIDBySlug[slug]; cid != "" {
			var pubCount int64
			db.Model(&models.Product{}).Where("category_id = ? AND status = 'published'", cid).Count(&pubCount)
			if pubCount == 0 {
				emptyCoreCat[slug] = true
			}
		}
	}

	for _, p := range products {
		brandID := brandIDBySlug[p.brand]
		catID := catIDBySlug[p.category]
		if brandID == "" || catID == "" {
			continue
		}
		var existing models.Product
		if err := db.Where("slug = ? OR sku = ?", p.slug, p.sku).First(&existing).Error; err == nil {
			// If this core category has zero published products, restore seeded baseline products to published
			if emptyCoreCat[p.category] && existing.Status != "published" {
				existing.CategoryID = catID
				existing.Status = "published"
				if existing.PublishedAt == nil {
					existing.PublishedAt = &now
				}
				_ = db.Save(&existing).Error
			}
			continue // Keep admin edits untouched
		}
		row := models.Product{
			ID:                id.New(),
			SKU:               p.sku,
			Slug:              p.slug,
			Name:              p.name,
			CategoryID:        catID,
			BrandID:           &brandID,
			CoverMediaID:      p.media,
			Summary:           p.summary,
			Description:       p.summary,
			SpecificationJSON: strPtr(p.specs),
			Status:            "published",
			PublishedAt:       &now,
		}
		if err := db.Create(&row).Error; err != nil {
			return err
		}
	}

	return nil
}

// SeedTurnkeyPackages idempotently populates the 14 turnkey solar packages across all 7 electricity bill tiers.
func SeedTurnkeyPackages(db *gorm.DB) error {
	packages := []models.TurnkeyPackage{
		{
			Slug: "hoa-luoi-3kwp-duoi-1tr", BillTier: "duoi-1-trieu", BillLabel: "Dưới 1 triệu",
			SystemType: "on_grid", BadgeLabel: "HỆ HÒA LƯỚI", Title: "Hệ Hòa lưới 3.5kWp 1 pha (Không lưu trữ)",
			PriceVND: 46000000, CapacityLabel: "3 - 4 kWp", DailyYield: "14 kWh", MonthlySavings: "~950 nghìn",
			PaybackYears: "3.8 - 4.2 năm", Lifespan: "25+ năm", LegalNote: "Thực hiện thông báo theo Nghị định 58/2025",
			ConfigDetailsJSON: `["6 tấm pin N-Type TOPCon / ABC 585Wp – 620Wp (bảo hành 25–30 năm)","1 Biến tần hòa lưới bám tải 3–4kW 1 pha (Huawei / Solis / Deye)","Khung nhôm AL6005-T5, kẹp Inox 304, tủ AC/DC & tiếp địa < 4Ω","Thi công trọn gói, cấu hình App giám sát sản lượng 24/7"]`,
			MonthlyYieldJSON:  `[360,390,450,470,480,440,430,445,410,385,365,355]`,
			PaybackCurveJSON:  `[{"year":"Năm 1","value":11},{"year":"Năm 4","value":46},{"year":"Năm 10","value":114},{"year":"Năm 20","value":228},{"year":"Năm 25","value":285}]`,
			CertNote: "Kỹ sư có chứng chỉ hành nghề thiết kế & thi công điện mặt trời mái nhà; đầy đủ CO/CQ thiết bị Tier-1 và biên bản nghiệm thu an toàn điện.",
			SortOrder: 10, Status: "published",
		},
		{
			Slug: "hybrid-3kwp-5kwh-duoi-1tr", BillTier: "duoi-1-trieu", BillLabel: "Dưới 1 triệu",
			SystemType: "hybrid", BadgeLabel: "HỆ CÓ LƯU TRỮ", Title: "Hệ Hybrid 3.5kWp + 5kWh lưu trữ LiFePO4",
			PriceVND: 82000000, CapacityLabel: "3 - 4 kWp · 5 kWh", DailyYield: "14 kWh", MonthlySavings: "~1,1 triệu",
			PaybackYears: "5.2 - 5.8 năm", Lifespan: "25+ năm", LegalNote: "Thực hiện thông báo theo Nghị định 58/2025",
			ConfigDetailsJSON: `["6 tấm pin N-Type TOPCon / ABC 585Wp – 620Wp chính hãng","1 Biến tần Hybrid 5kW 1 pha chuyển mạch UPS < 10ms","1 Pin lưu trữ Lithium LiFePO4 5.12kWh (6.000+ chu kỳ)","Hệ khung nhôm AL6005-T5, tủ bảo vệ AC/DC & chống sét Type II"]`,
			MonthlyYieldJSON:  `[360,390,450,470,480,440,430,445,410,385,365,355]`,
			PaybackCurveJSON:  `[{"year":"Năm 1","value":13},{"year":"Năm 5","value":66},{"year":"Năm 10","value":132},{"year":"Năm 20","value":264},{"year":"Năm 25","value":330}]`,
			CertNote: "Chứng chỉ hành nghề EPC điện mặt trời, bảo vệ quá tải & chống sét lan truyền đạt chuẩn IEC 62446.",
			SortOrder: 11, Status: "published",
		},
		{
			Slug: "hoa-luoi-5kwp-1-2tr", BillTier: "1-2-trieu", BillLabel: "1 - 2 triệu",
			SystemType: "on_grid", BadgeLabel: "HỆ HÒA LƯỚI", Title: "Hệ Hòa lưới 5kWp 1 pha (Không lưu trữ)",
			PriceVND: 64000000, CapacityLabel: "5 - 6 kWp", DailyYield: "20 kWh", MonthlySavings: "~1,6 triệu",
			PaybackYears: "3.3 - 3.8 năm", Lifespan: "25+ năm", LegalNote: "Thực hiện thông báo theo Nghị định 58/2025",
			ConfigDetailsJSON: `["9 tấm pin N-Type TOPCon / ABC 585Wp – 620Wp Tier-1","1 Biến tần Hòa lưới 5kW 1 pha có Zero-Export bám tải","Hệ khung nhôm Anodized AL6005-T5 & cáp Solar Sunkean TÜV","Tủ điện bảo vệ Schneider/ABB, tiếp địa < 4Ω & App giám sát"]`,
			MonthlyYieldJSON:  `[510,560,640,670,690,630,615,635,585,550,520,505]`,
			PaybackCurveJSON:  `[{"year":"Năm 1","value":19},{"year":"Năm 4","value":76},{"year":"Năm 10","value":192},{"year":"Năm 20","value":384},{"year":"Năm 25","value":480}]`,
			CertNote: "Đội ngũ kỹ sư BM SOLAR trực tiếp khảo sát 3D, thiết kế PVsyst và bảo hành đồng bộ toàn hệ thống.",
			SortOrder: 20, Status: "published",
		},
		{
			Slug: "hybrid-5kwp-5kwh-1-2tr", BillTier: "1-2-trieu", BillLabel: "1 - 2 triệu",
			SystemType: "hybrid", BadgeLabel: "HỆ CÓ LƯU TRỮ", Title: "Hệ Hybrid 5kWp + 5.12kWh lưu trữ",
			PriceVND: 108000000, CapacityLabel: "5 - 6 kWp · 5 kWh", DailyYield: "20 kWh", MonthlySavings: "~1,9 triệu",
			PaybackYears: "4.5 - 5.0 năm", Lifespan: "25+ năm", LegalNote: "Thực hiện thông báo theo Nghị định 58/2025",
			ConfigDetailsJSON: `["9 tấm pin N-Type TOPCon / ABC 585Wp – 620Wp Tier-1","1 Biến tần Hybrid 5kW – 6kW 1 pha (Deye / Solis / Huawei)","1 Pin lưu trữ Lithium LiFePO4 5.12kWh chính hãng CO/CQ","Khung nhôm AL6005-T5, tủ AC/DC, ATS chuyển mạch dự phòng"]`,
			MonthlyYieldJSON:  `[510,560,640,670,690,630,615,635,585,550,520,505]`,
			PaybackCurveJSON:  `[{"year":"Năm 1","value":23},{"year":"Năm 5","value":114},{"year":"Năm 10","value":228},{"year":"Năm 20","value":456},{"year":"Năm 25","value":570}]`,
			CertNote: "Đầy đủ CO/CQ, chứng nhận an toàn PCCC pin LiFePO4 và biên bản đo kiểm điện trở cách điện.",
			SortOrder: 21, Status: "published",
		},
		{
			Slug: "hoa-luoi-6kwp-2-3tr", BillTier: "2-3-trieu", BillLabel: "2 - 3 triệu",
			SystemType: "on_grid", BadgeLabel: "HỆ HÒA LƯỚI", Title: "Hệ Hòa lưới 6kWp 1 pha (Không lưu trữ)",
			PriceVND: 76000000, CapacityLabel: "5 - 6 kWp", DailyYield: "24 kWh", MonthlySavings: "~2,2 triệu",
			PaybackYears: "3.0 - 3.5 năm", Lifespan: "25+ năm", LegalNote: "Thực hiện thông báo theo Nghị định 58/2025",
			ConfigDetailsJSON: `["10 tấm pin AIKO / Panasonic / Canadian Solar 620Wp","1 Biến tần hòa lưới 6kW 1 pha (Huawei / Solis) chuẩn IP65","Khung ray nhôm AL6005-T5, kẹp Inox 304 chuyên dụng theo mái","Tủ AC/DC bảo vệ quá áp, chống sét lan truyền & giám sát App"]`,
			MonthlyYieldJSON:  `[610,670,760,805,825,755,740,760,700,660,625,605]`,
			PaybackCurveJSON:  `[{"year":"Năm 1","value":26},{"year":"Năm 3","value":79},{"year":"Năm 10","value":264},{"year":"Năm 20","value":528},{"year":"Năm 25","value":660}]`,
			CertNote: "Chứng chỉ hành nghề EPC điện mặt trời, nghiệm thu 18 hạng mục an toàn chuẩn IEC.",
			SortOrder: 30, Status: "published",
		},
		{
			Slug: "hybrid-6kwp-10kwh-2-3tr", BillTier: "2-3-trieu", BillLabel: "2 - 3 triệu",
			SystemType: "hybrid", BadgeLabel: "HỆ CÓ LƯU TRỮ", Title: "Hệ Hybrid 6kWp + 10kWh lưu trữ LiFePO4",
			PriceVND: 138000000, CapacityLabel: "6 - 8 kWp · 10 kWh", DailyYield: "26 kWh", MonthlySavings: "~2,8 triệu",
			PaybackYears: "4.0 - 4.5 năm", Lifespan: "25+ năm", LegalNote: "Thực hiện thông báo theo Nghị định 58/2025",
			ConfigDetailsJSON: `["10 tấm pin N-Type ABC / TOPCon 620Wp chính hãng","1 Biến tần Hybrid 6kW – 8kW 1 pha (Deye / Solis / Huawei)","1 Pin lưu trữ Lithium 10.24kWh (BYD / Dyness / Deye)","Cấp điện liên tục cho điều hòa, tủ lạnh, wifi khi cúp lưới"]`,
			MonthlyYieldJSON:  `[660,725,820,870,890,815,800,820,760,715,675,655]`,
			PaybackCurveJSON:  `[{"year":"Năm 1","value":34},{"year":"Năm 4","value":134},{"year":"Năm 10","value":336},{"year":"Năm 20","value":672},{"year":"Năm 25","value":840}]`,
			CertNote: "Bảo hành hiệu suất tấm pin 25–30 năm, biến tần và pin lưu trữ 5–10 năm chính hãng.",
			SortOrder: 31, Status: "published",
		},
		{
			Slug: "hoa-luoi-10kwp-3-5tr", BillTier: "3-5-trieu", BillLabel: "3 - 5 triệu",
			SystemType: "on_grid", BadgeLabel: "HỆ HÒA LƯỚI", Title: "Hệ Hòa lưới 10kWp 3 pha (Không lưu trữ)",
			PriceVND: 122000000, CapacityLabel: "8 - 10 kWp", DailyYield: "40 kWh", MonthlySavings: "~3,6 triệu",
			PaybackYears: "2.9 - 3.4 năm", Lifespan: "25+ năm", LegalNote: "Thực hiện thông báo theo Nghị định 58/2025",
			ConfigDetailsJSON: `["16 tấm pin N-Type TOPCon / ABC 620Wp Tier-1","1 Biến tần hòa lưới 10kW 3 pha (Huawei / Solis / Sungrow)","Bộ cảm biến bám tải Zero-Export 3 pha thông minh","Khung nhôm AL6005-T5, tủ AC/DC 3 pha & tiếp địa < 4Ω"]`,
			MonthlyYieldJSON:  `[1020,1120,1280,1340,1380,1260,1230,1270,1170,1100,1040,1010]`,
			PaybackCurveJSON:  `[{"year":"Năm 1","value":43},{"year":"Năm 3","value":130},{"year":"Năm 10","value":432},{"year":"Năm 20","value":864},{"year":"Năm 25","value":1080}]`,
			CertNote: "Hồ sơ thiết kế, thông báo điện lực trọn gói và bảo trì định kỳ năm đầu miễn phí.",
			SortOrder: 40, Status: "published",
		},
		{
			Slug: "hybrid-10kwp-15kwh-3-5tr", BillTier: "3-5-trieu", BillLabel: "3 - 5 triệu",
			SystemType: "hybrid", BadgeLabel: "HỆ CÓ LƯU TRỮ", Title: "Hệ Hybrid 10kWp 3 pha + 15kWh lưu trữ",
			PriceVND: 215000000, CapacityLabel: "8 - 10 kWp · 15 kWh", DailyYield: "40 kWh", MonthlySavings: "~4,5 triệu",
			PaybackYears: "3.9 - 4.4 năm", Lifespan: "25+ năm", LegalNote: "Thực hiện thông báo theo Nghị định 58/2025",
			ConfigDetailsJSON: `["16 tấm pin AIKO / Panasonic 620Wp N-Type","1 Biến tần Hybrid 10kW 3 pha (Huawei / Solis / Sigenergy)","15 kWh Pin lưu trữ Lithium LiFePO4 (BYD / Huawei / Dyness)","Hỗ trợ tải 3 pha không cân bằng 100%, chuyển mạch UPS < 10ms"]`,
			MonthlyYieldJSON:  `[1020,1120,1280,1340,1380,1260,1230,1270,1170,1100,1040,1010]`,
			PaybackCurveJSON:  `[{"year":"Năm 1","value":54},{"year":"Năm 4","value":216},{"year":"Năm 10","value":540},{"year":"Năm 20","value":1080},{"year":"Năm 25","value":1350}]`,
			CertNote: "Chứng chỉ hành nghề EPC, bảo vệ hồ quang AFCI và hệ thống quản lý năng lượng qua App.",
			SortOrder: 41, Status: "published",
		},
		{
			Slug: "hoa-luoi-15kwp-5-8tr", BillTier: "5-8-trieu", BillLabel: "5 - 8 triệu",
			SystemType: "on_grid", BadgeLabel: "HỆ HÒA LƯỚI", Title: "Hệ Hòa lưới 15kWp 3 pha (Không lưu trữ)",
			PriceVND: 178000000, CapacityLabel: "12 - 15 kWp", DailyYield: "60 kWh", MonthlySavings: "~5,4 triệu",
			PaybackYears: "2.8 - 3.3 năm", Lifespan: "25+ năm", LegalNote: "Thực hiện thông báo theo Nghị định 58/2025",
			ConfigDetailsJSON: `["24 tấm pin N-Type TOPCon / ABC 620Wp – 650Wp","1 Biến tần Hòa lưới 15kW 3 pha chuẩn IP66","Hệ khung nhôm AL6005-T5 + cáp DC Solar Sunkean 6mm²","Tủ điện 3 pha Schneider/ABB & giám sát sản lượng trực tuyến"]`,
			MonthlyYieldJSON:  `[1530,1680,1920,2010,2070,1890,1845,1905,1755,1650,1560,1515]`,
			PaybackCurveJSON:  `[{"year":"Năm 1","value":65},{"year":"Năm 3","value":194},{"year":"Năm 10","value":648},{"year":"Năm 20","value":1296},{"year":"Năm 25","value":1620}]`,
			CertNote: "Kỹ sư BM SOLAR trực tiếp thẩm định kết cấu mái và bàn giao hồ sơ vận hành chuẩn IEC.",
			SortOrder: 50, Status: "published",
		},
		{
			Slug: "hybrid-15kwp-20kwh-5-8tr", BillTier: "5-8-trieu", BillLabel: "5 - 8 triệu",
			SystemType: "hybrid", BadgeLabel: "HỆ CÓ LƯU TRỮ", Title: "Hệ Hybrid 15kWp 3 pha + 20kWh lưu trữ",
			PriceVND: 298000000, CapacityLabel: "12 - 15 kWp · 20 kWh", DailyYield: "60 kWh", MonthlySavings: "~6,8 triệu",
			PaybackYears: "3.6 - 4.2 năm", Lifespan: "25+ năm", LegalNote: "Thực hiện thông báo theo Nghị định 58/2025",
			ConfigDetailsJSON: `["24 tấm pin AIKO / Panasonic / Trina 620Wp – 650Wp","1 Biến tần Hybrid 15kW 3 pha (Sigenergy / Solis / Huawei)","20.48 kWh Pin lưu trữ Lithium LiFePO4 mở rộng mô-đun","Tối ưu cho biệt thự, nhà phố lớn và văn phòng dùng điện 24/7"]`,
			MonthlyYieldJSON:  `[1530,1680,1920,2010,2070,1890,1845,1905,1755,1650,1560,1515]`,
			PaybackCurveJSON:  `[{"year":"Năm 1","value":82},{"year":"Năm 4","value":326},{"year":"Năm 10","value":816},{"year":"Năm 20","value":1632},{"year":"Năm 25","value":2040}]`,
			CertNote: "Đạt chuẩn an toàn PCCC đa tầng, bảo hành hiệu suất tấm pin 30 năm và pin lưu trữ 10 năm.",
			SortOrder: 51, Status: "published",
		},
		{
			Slug: "hoa-luoi-18kwp-8-10tr", BillTier: "8-10-trieu", BillLabel: "8 - 10 triệu",
			SystemType: "on_grid", BadgeLabel: "HỆ HÒA LƯỚI", Title: "Hệ Hòa lưới 18kWp 3 pha (Không lưu trữ)",
			PriceVND: 225000000, CapacityLabel: "15 - 20 kWp", DailyYield: "72 kWh", MonthlySavings: "~6,5 triệu",
			PaybackYears: "2.9 - 3.4 năm", Lifespan: "25+ năm", LegalNote: "Thực hiện thông báo theo Nghị định 58/2025",
			ConfigDetailsJSON: `["30 tấm pin N-Type TOPCon / ABC 620Wp Tier-1","1 Biến tần Hòa lưới 20kW 3 pha (Huawei / Solis / Sungrow)","Khung nhôm AL6005-T5 chống ăn mòn, kẹp Inox 304","Tủ bảo vệ AC/DC 3 pha, chống sét Type II & đo kiểm nhiệt"]`,
			MonthlyYieldJSON:  `[1840,2020,2300,2410,2480,2270,2215,2285,2105,1980,1870,1820]`,
			PaybackCurveJSON:  `[{"year":"Năm 1","value":78},{"year":"Năm 3","value":234},{"year":"Năm 10","value":780},{"year":"Năm 20","value":1560},{"year":"Năm 25","value":1950}]`,
			CertNote: "Chứng chỉ năng lực hoạt động xây dựng & thi công điện mặt trời toàn quốc.",
			SortOrder: 60, Status: "published",
		},
		{
			Slug: "hybrid-20kwp-25kwh-8-10tr", BillTier: "8-10-trieu", BillLabel: "8 - 10 triệu",
			SystemType: "hybrid", BadgeLabel: "HỆ CÓ LƯU TRỮ", Title: "Hệ Hybrid 20kWp 3 pha + 25kWh lưu trữ",
			PriceVND: 418000000, CapacityLabel: "15 - 20 kWp · 25 kWh", DailyYield: "80 kWh", MonthlySavings: "~8,8 triệu",
			PaybackYears: "3.9 - 4.4 năm", Lifespan: "25+ năm", LegalNote: "Thực hiện thông báo theo Nghị định 58/2025",
			ConfigDetailsJSON: `["32 tấm pin AIKO Stellar / Panasonic 620Wp – 650Wp","1 Biến tần Hybrid 20kW 3 pha (SigenStor / Huawei / Solis)","25 kWh Pin lưu trữ Lithium LiFePO4 (BYD / SigenStor)","Tích hợp sẵn khả năng sạc xe điện EV & dự phòng toàn nhà"]`,
			MonthlyYieldJSON:  `[2040,2240,2560,2680,2760,2520,2460,2540,2340,2200,2080,2020]`,
			PaybackCurveJSON:  `[{"year":"Năm 1","value":106},{"year":"Năm 4","value":422},{"year":"Năm 10","value":1056},{"year":"Năm 20","value":2112},{"year":"Năm 25","value":2640}]`,
			CertNote: "Thi công trọn gói chìa khóa trao tay, bảo hành chính hãng 10 năm cho Inverter & Pin lưu trữ.",
			SortOrder: 61, Status: "published",
		},
		{
			Slug: "hoa-luoi-20kwp-10-20tr", BillTier: "10-20-trieu", BillLabel: "10 - 20 triệu",
			SystemType: "on_grid", BadgeLabel: "HỆ HÒA LƯỚI", Title: "Hệ Hòa lưới 20kWp 3 pha (Không lưu trữ)",
			PriceVND: 295000000, CapacityLabel: "20 - 30 kWp", DailyYield: "80 kWh", MonthlySavings: "~7,2 triệu",
			PaybackYears: "3.4 - 4.0 năm", Lifespan: "25+ năm", LegalNote: "Thực hiện thông báo theo Nghị định 58/2025",
			ConfigDetailsJSON: `["34 tấm pin N-Type ABC / TOPCon 620Wp – 650Wp chính hãng","1 Biến tần Hòa lưới 20–30kW 3 pha (Huawei / Solis / FIMER)","Bộ điều khiển bám tải Zero-Export 3 pha + CT đo đếm chính xác","Hệ khung nhôm AL6005-T5, tủ AC/DC Schneider & kiểm tra drone nhiệt"]`,
			MonthlyYieldJSON:  `[2040,2240,2560,2680,2760,2520,2460,2540,2340,2200,2080,2020]`,
			PaybackCurveJSON:  `[{"year":"Năm 1","value":86},{"year":"Năm 4","value":345},{"year":"Năm 10","value":864},{"year":"Năm 20","value":1728},{"year":"Năm 25","value":2160}]`,
			CertNote: "Chứng chỉ hành nghề EPC điện mặt trời, thực hiện trọn gói hồ sơ thông báo Nghị định 58/2025.",
			SortOrder: 70, Status: "published",
		},
		{
			Slug: "hybrid-30kwp-30kwh-10-20tr", BillTier: "10-20-trieu", BillLabel: "10 - 20 triệu",
			SystemType: "hybrid", BadgeLabel: "HỆ CÓ LƯU TRỮ", Title: "Hệ Hybrid 30kWp + 30kWh lưu trữ",
			PriceVND: 585000000, CapacityLabel: "20 - 30 kWp · 30 kWh", DailyYield: "120 kWh", MonthlySavings: "~10 triệu",
			PaybackYears: "4.5 - 5.0 năm", Lifespan: "25+ năm", LegalNote: "Thực hiện thông báo theo Nghị định 58/2025",
			ConfigDetailsJSON: `["48 tấm pin AIKO Stellar / Panasonic 620Wp – 650Wp Tier-1","Biến tần Hybrid 30kW 3 pha (SigenStor / Huawei / Solis)","30 kWh Pin lưu trữ Lithium LiFePO4 (BYD / SigenStor / Dyness)","Dự phòng liên tục 24/7 cho dinh thự, khách sạn mini & showroom"]`,
			MonthlyYieldJSON:  `[3060,3360,3840,4020,4140,3780,3690,3810,3510,3300,3120,3030]`,
			PaybackCurveJSON:  `[{"year":"Năm 1","value":120},{"year":"Năm 5","value":600},{"year":"Năm 10","value":1200},{"year":"Năm 20","value":2400},{"year":"Năm 25","value":3000}]`,
			CertNote: "Chứng chỉ hành nghề EPC, bảo vệ PCCC tích hợp đa tầng và giám sát SCADA 24/7.",
			SortOrder: 71, Status: "published",
		},
	}

	for _, pkg := range packages {
		var existing models.TurnkeyPackage
		if err := db.Where("slug = ?", pkg.Slug).First(&existing).Error; err == nil {
			continue // Never overwrite admin edits
		}
		pkg.ID = id.New()
		if err := db.Create(&pkg).Error; err != nil {
			return err
		}
	}
	return nil
}
