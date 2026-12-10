package database

import (
	"fmt"
	"log/slog"
	"net/url"
	"strings"
	"time"

	"bmsolar-backend/internal/common/id"
	"bmsolar-backend/internal/config"
	"bmsolar-backend/internal/database/models"

	"github.com/glebarez/sqlite"
	"gorm.io/driver/mysql"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

// Connect initializes the database connection based on config
func Connect(cfg *config.Config, log *slog.Logger) (*gorm.DB, error) {
	var dialector gorm.Dialector

	if cfg.DBDriver == "mysql" {
		dsn := formatMySQLDSN(cfg.DatabaseURL)
		dialector = mysql.Open(dsn)
	} else {
		// SQLite (pure Go, CGO-free via modernc.org/sqlite)
		dbPath := cfg.DatabaseURL
		if strings.HasPrefix(dbPath, "sqlite://") {
			dbPath = strings.TrimPrefix(dbPath, "sqlite://")
		}
		dialector = sqlite.Open(dbPath)
	}

	gormConfig := &gorm.Config{
		Logger:                                   logger.Default.LogMode(logger.Silent),
		DisableForeignKeyConstraintWhenMigrating: true,
		NowFunc: func() time.Time {
			return time.Now().UTC()
		},
	}

	db, err := gorm.Open(dialector, gormConfig)
	if err != nil {
		return nil, fmt.Errorf("failed to open database connection: %w", err)
	}

	sqlDB, err := db.DB()
	if err != nil {
		return nil, fmt.Errorf("failed to get sql.DB: %w", err)
	}

	sqlDB.SetMaxIdleConns(10)
	sqlDB.SetMaxOpenConns(50)
	sqlDB.SetConnMaxLifetime(time.Hour)
	if cfg.DBMaxOpenConns != nil {
		sqlDB.SetMaxOpenConns(*cfg.DBMaxOpenConns)
	}
	if cfg.DBMaxIdleConns != nil {
		sqlDB.SetMaxIdleConns(*cfg.DBMaxIdleConns)
	}
	if cfg.DBConnLifetimeMinutes != nil {
		sqlDB.SetConnMaxLifetime(time.Duration(*cfg.DBConnLifetimeMinutes) * time.Minute)
	}

	// Run automigrations
	if err := AutoMigrate(db); err != nil {
		return nil, fmt.Errorf("failed to automigrate database: %w", err)
	}

	log.Info("database_connected",
		slog.String("driver", cfg.DBDriver),
	)

	return db, nil
}

// ConnectTestMemory creates an isolated in-memory SQLite database for testing
func ConnectTestMemory() (*gorm.DB, error) {
	dialector := sqlite.Open(":memory:?cache=shared")
	db, err := gorm.Open(dialector, &gorm.Config{
		Logger:                                   logger.Default.LogMode(logger.Silent),
		DisableForeignKeyConstraintWhenMigrating: true,
		NowFunc: func() time.Time {
			return time.Now().UTC()
		},
	})
	if err != nil {
		return nil, err
	}

	if err := AutoMigrate(db); err != nil {
		return nil, err
	}

	return db, nil
}

// AutoMigrate migrates all schema models
func AutoMigrate(db *gorm.DB) error {
	if err := db.AutoMigrate(
		&models.SiteSetting{},
		&models.ThemeSetting{},
		&models.Branch{},
		&models.ContactChannel{},
		&models.NavigationMenu{},
		&models.NavigationItem{},
		&models.Page{},
		&models.PageRevision{},
		&models.Audience{},
		&models.ProductCategory{},
		&models.Brand{},
		&models.Product{},
		&models.ProductBrand{},
		&models.ProductMedia{},
		&models.ProductAudience{},
		&models.ProjectType{},
		&models.Province{},
		&models.Project{},
		&models.ProjectProduct{},
		&models.Article{},
		&models.Tag{},
		&models.ContentTag{},
		&models.MediaAsset{},
		&models.MediaVariant{},
		&models.SeoMetadata{},
		&models.KeywordSuggestion{},
		&models.SeoRedirect{},
		&models.SeoJob{},
		&models.SeoGenerationDraft{},
		&models.Lead{},
		&models.LeadActivity{},
		&models.User{},
		&models.Role{},
		&models.Permission{},
		&models.RolePermission{},
		&models.UserRole{},
		&models.AuditLog{},
		&models.OutboxEvent{},
		&models.Solution{},
		&models.AssistantConfig{},
		&models.TurnkeyPackage{},
	); err != nil {
		return err
	}
	return MigrateBranchInformation(db)
}

// MigrateBranchInformation guarantees standard nationwide branches and matching channels
func MigrateBranchInformation(db *gorm.DB) error {
	type stdBranch struct {
		code      string
		slug      string
		name      string
		isHQ      bool
		province  string
		address   string
		phone     string
		email     string
		zalo      string
		hoursJSON    string
		mapEmbed     string
		aboutSummary string
		aboutContent string
		englishJSON  string
		order        int
	}

	stdBranches := []stdBranch{
		{
			code:      "HCM-GV",
			slug:      "go-vap",
			name:      "Trụ Sở Chính — Gò Vấp, TP.HCM",
			isHQ:      true,
			province:  "TP. Hồ Chí Minh",
			address:   "568 Quang Trung, Phường 11, Quận Gò Vấp, TP. Hồ Chí Minh",
			phone:     "0901 234 567",
			email:     "govap@bmsolar.vn",
			zalo:      "0901234567",
			hoursJSON: `{"T2 - T7":"07:30 - 18:00","Chủ Nhật":"Trực hotline 24/7"}`,
			mapEmbed:  "https://maps.google.com/maps?q=568+Quang+Trung+Phuong+11+Go+Vap+Ho+Chi+Minh&output=embed",
			aboutSummary: "Trung tâm điều hành tổng thầu EPC, showroom thiết bị Tier-1 và đội ngũ kỹ sư thiết kế điện mặt trời cho khu vực TP.HCM và Đông Nam Bộ.",
			aboutContent: "Trụ Sở Chính BM SOLAR tại Gò Vấp, TP. Hồ Chí Minh là trung tâm điều hành kỹ thuật EPC, trưng bày giải pháp điện mặt trời hòa lưới, Hybrid và hệ thống pin lưu trữ LFP chính hãng cho hộ gia đình, biệt thự, tòa nhà văn phòng và nhà xưởng khu vực phía Nam.\n\nTại đây, khách hàng có thể trực tiếp trải nghiệm các dòng tấm pin năng lượng mặt trời Tier-1, biến tần Inverter Hybrid/On-Grid, pin lưu trữ Lithium (ESS) và nhận tư vấn mô phỏng sản lượng – thời gian hoàn vốn hoàn toàn miễn phí từ đội ngũ kỹ sư giàu kinh nghiệm.\n\nDịch vụ trọng tâm tại Trụ Sở Chính Gò Vấp:\n- Khảo sát thực địa mái nhà, đo bóng che và thiết kế 3D miễn phí trong 24 giờ.\n- Cung ứng thiết bị chính hãng đầy đủ CO/CQ, bảo hành trực tiếp theo tiêu chuẩn hãng.\n- Thi công trọn gói chuẩn an toàn điện, PCCC và giám sát vận hành 24/7 qua ứng dụng.",
			englishJSON: `{"name":"Headquarters — Go Vap, Ho Chi Minh City","provinceName":"Ho Chi Minh City","streetAddress":"568 Quang Trung, Ward 11, Go Vap District, Ho Chi Minh City","aboutSummary":"BM SOLAR EPC engineering headquarters, Tier-1 equipment showroom, and technical center serving Ho Chi Minh City and Southern Vietnam.","aboutContent":"BM SOLAR Headquarters in Go Vap, Ho Chi Minh City serves as our central EPC engineering office and flagship showroom for residential, commercial, and industrial solar & BESS storage systems across Southern Vietnam.\n\nVisitors can inspect genuine Tier-1 solar modules, hybrid inverters, and LFP battery storage units first-hand while receiving complimentary yield simulations and ROI modeling from certified engineers.\n\nCore services at Go Vap Headquarters:\n- On-site rooftop inspection, shading analysis, and 3D system design within 24 hours.\n- Certified Tier-1 equipment supply with complete CO/CQ documentation and direct manufacturer warranties.\n- Turnkey installation compliant with electrical and fire safety standards plus 24/7 remote monitoring."}`,
			order:     1,
		},
		{
			code:      "BDI-QN",
			slug:      "quy-nhon",
			name:      "Chi Nhánh Miền Trung — TP. Quy Nhơn",
			isHQ:      false,
			province:  "Gia Lai",
			address:   "01 Lê Duẩn, Phường Lý Thường Kiệt, TP. Quy Nhơn, Tỉnh Bình Định",
			phone:     "0909 876 543",
			email:     "quynhon@bmsolar.vn",
			zalo:      "0909876543",
			hoursJSON: `{"T2 - T7":"07:30 - 17:30","Chủ Nhật":"Nghỉ"}`,
			mapEmbed:  "https://maps.google.com/maps?q=01+Le+Duan+Ly+Thuong+Kiet+Quy+Nhon+Binh+Dinh&output=embed",
			aboutSummary: "Trung tâm kỹ thuật & bảo hành khu vực Nam Trung Bộ – Tây Nguyên, chuyên giải pháp mái nhà dân dụng, nhà xưởng và bơm nước năng lượng mặt trời.",
			aboutContent: "Chi Nhánh Miền Trung BM SOLAR đặt tại trung tâm TP. Quy Nhơn phụ trách tư vấn, thi công và bảo hành trọn gói cho khách hàng tại khu vực Nam Trung Bộ và Tây Nguyên (Gia Lai, Bình Định, Phú Yên, Quảng Ngãi).\n\nVới đặc thù bức xạ nắng cao và điều kiện gió bão ven biển, đội ngũ kỹ sư tại chi nhánh luôn chú trọng giải pháp kết cấu khung giàn nhôm anodized chịu tải gió lớn, chống ăn mòn muối biển và tối ưu hiệu suất phát điện quanh năm.\n\nDịch vụ nổi bật tại Chi Nhánh Miền Trung:\n- Lắp đặt điện mặt trời hộ gia đình, khách sạn, resort ven biển và trang trại nông nghiệp.\n- Hệ thống bơm nước năng lượng mặt trời và lưu trữ điện cho khu vực điện lưới yếu.\n- Bảo trì, vệ sinh tấm pin định kỳ và tiếp nhận bảo hành trực tiếp tại khu vực.",
			englishJSON: `{"name":"Central Vietnam Branch — Quy Nhon City","provinceName":"Gia Lai","streetAddress":"01 Le Duan, Ly Thuong Kiet Ward, Quy Nhon City, Binh Dinh","aboutSummary":"Regional EPC & warranty center for South Central Vietnam and the Central Highlands, specializing in coastal rooftop solar and agricultural solar pumping.","aboutContent":"The BM SOLAR Central Vietnam Branch in Quy Nhon delivers full-service consultation, installation, and local warranty support across South Central Vietnam and the Central Highlands.\n\nEngineered for high solar irradiance and coastal wind loads, our local technical team prioritizes corrosion-resistant anodized mounting structures and dependable energy yields year-round.\n\nKey regional services:\n- Residential rooftops, coastal hotels, resorts, and commercial facilities.\n- Solar water pumping and hybrid storage systems for farms and rural grids.\n- Scheduled panel cleaning, O&M inspections, and direct regional warranty handling."}`,
			order:     2,
		},
		{
			code:      "DNG-HC",
			slug:      "da-nang",
			name:      "Chi Nhánh Đà Nẵng — Hải Châu",
			isHQ:      false,
			province:  "Đà Nẵng",
			address:   "120 Nguyễn Hữu Thọ, Phường Hòa Thuận Tây, Quận Hải Châu, TP. Đà Nẵng",
			phone:     "0911 234 567",
			email:     "danang@bmsolar.vn",
			zalo:      "0911234567",
			hoursJSON: `{"T2 - T7":"07:30 - 17:30","Chủ Nhật":"Nghỉ"}`,
			mapEmbed:  "https://maps.google.com/maps?q=120+Nguyen+Huu+Tho+Hai+Chau+Da+Nang&output=embed",
			aboutSummary: "Văn phòng kỹ thuật & showroom tại trung tâm Đà Nẵng, phục vụ khu vực miền Trung với giải pháp điện mặt trời hòa lưới, Hybrid và sạc xe điện EV.",
			aboutContent: "Chi Nhánh Đà Nẵng — Hải Châu là đầu mối tư vấn, trưng bày thiết bị và triển khai dự án của BM SOLAR tại TP. Đà Nẵng, Quảng Nam, Thừa Thiên Huế và các tỉnh Bắc Trung Bộ.\n\nChi nhánh cung cấp đồng bộ từ thiết bị đơn lẻ đến giải pháp trọn gói cho biệt thự, văn phòng, khách sạn, khu công nghiệp và trạm sạc xe điện tích hợp năng lượng mặt trời.\n\nCam kết tại Chi Nhánh Đà Nẵng:\n- Khảo sát tận nơi nhanh chóng, báo giá minh bạch theo từng hạng mục thiết bị.\n- Kho thiết bị sẵn sàng tại miền Trung giúp rút ngắn thời gian giao hàng và bảo hành.\n- Hỗ trợ kỹ thuật 1-1 và bảo trì trọn vòng đời hệ thống.",
			englishJSON: `{"name":"Da Nang Branch — Hai Chau","provinceName":"Da Nang","streetAddress":"120 Nguyen Huu Tho, Hoa Thuan Tay Ward, Hai Chau District, Da Nang","aboutSummary":"Engineering office and showroom in central Da Nang serving Central Vietnam with rooftop solar, hybrid storage, and EV charging integration.","aboutContent":"BM SOLAR Da Nang Branch in Hai Chau District serves homeowners, hospitality businesses, and industrial parks across Da Nang, Quang Nam, Hue, and neighboring provinces.\n\nFrom individual Tier-1 components to turnkey rooftop systems and solar-assisted EV charging stations, our Da Nang team delivers transparent quotes and rapid deployment.\n\nBranch commitments:\n- Prompt on-site surveys and clear itemized quotations.\n- Regional equipment stock for faster installation and warranty turnaround.\n- Dedicated technical support and lifecycle O&M care."}`,
			order:     3,
		},
		{
			code:      "HAN-DD",
			slug:      "ha-noi",
			name:      "Văn Phòng Đại Diện — TP. Hà Nội",
			isHQ:      false,
			province:  "Hà Nội",
			address:   "Số 88 Phố Vọng, Phường Phương Mai, Quận Đống Đa, TP. Hà Nội",
			phone:     "0988 777 666",
			email:     "hanoi@bmsolar.vn",
			zalo:      "0988777666",
			hoursJSON: `{"T2 - T6":"08:00 - 17:30","T7 - CN":"Nghỉ"}`,
			mapEmbed:  "https://maps.google.com/maps?q=88+Pho+Vong+Dong+Da+Ha+Noi&output=embed",
			aboutSummary: "Văn phòng đại diện phía Bắc tại Đống Đa, Hà Nội — tư vấn giải pháp điện mặt trời Hybrid lưu trữ và BESS cho nhà phố, biệt thự và nhà máy miền Bắc.",
			aboutContent: "Văn Phòng Đại Diện BM SOLAR tại TP. Hà Nội là trung tâm kết nối khách hàng, đối tác và tổng thầu dự án điện mặt trời – lưu trữ năng lượng trên toàn khu vực miền Bắc.\n\nĐội ngũ kỹ sư phía Bắc chuyên thiết kế các cấu hình tối ưu cho điều kiện thời tiết 4 mùa, đặc biệt là hệ thống Hybrid có lưu trữ dự phòng mùa nắng nóng cao điểm và giải pháp BESS cắt đỉnh cho nhà xưởng, khu công nghiệp tại Hà Nội, Bắc Ninh, Hải Phòng, Hưng Yên.\n\nThế mạnh tại Văn Phòng Hà Nội:\n- Tư vấn giải pháp tiết kiệm điện giờ cao điểm và dự phòng mất điện tức thì cho gia đình.\n- Thiết kế – thẩm định kỹ thuật cho các dự án C&I công suất từ 50 kWp đến hàng MWp.\n- Đồng hành trọn gói thủ tục kỹ thuật, bảo hành chính hãng và bảo trì định kỳ.",
			englishJSON: `{"name":"Northern Representative Office — Hanoi","provinceName":"Hanoi","streetAddress":"88 Pho Vong, Phuong Mai Ward, Dong Da District, Hanoi","aboutSummary":"Northern Vietnam representative office in Dong Da, Hanoi delivering hybrid storage and C&I BESS solar solutions across the Red River Delta.","aboutContent":"The BM SOLAR Representative Office in Hanoi connects residential homeowners, enterprises, and industrial investors across Northern Vietnam with certified solar and BESS technologies.\n\nOur northern engineers tailor system architectures for four-season irradiance, peak-summer backup power, and industrial peak-shaving across Hanoi, Bac Ninh, Hai Phong, and Hung Yen.\n\nKey strengths in Hanoi:\n- Hybrid backup solutions ensuring uninterrupted household power during summer peaks.\n- Technical design and EPC execution for C&I projects from 50 kWp to multi-MWp.\n- End-to-end engineering documentation, manufacturer warranties, and scheduled maintenance."}`,
			order:     4,
		},
	}

	for _, sb := range stdBranches {
		var existing models.Branch
		if err := db.Where("code = ?", sb.code).First(&existing).Error; err != nil {
			newB := models.Branch{
				ID:             id.New(),
				Code:           sb.code,
				Slug:           sb.slug,
				Name:           sb.name,
				IsHeadquarters: sb.isHQ,
				ProvinceName:   sb.province,
				StreetAddress:  sb.address,
				Phone:          sb.phone,
				Email:          sb.email,
				Zalo:           sb.zalo,
				HoursJSON:      &sb.hoursJSON,
				MapEmbedURL:    sb.mapEmbed,
				AboutSummary:   sb.aboutSummary,
				AboutContent:   sb.aboutContent,
				EnglishJSON:    sb.englishJSON,
				IsActive:       true,
				SortOrder:      sb.order,
			}
			db.Create(&newB)
			existing = newB
		} else {
			existing.Name = sb.name
			existing.IsHeadquarters = sb.isHQ
			existing.ProvinceName = sb.province
			existing.StreetAddress = sb.address
			existing.Phone = sb.phone
			existing.Email = sb.email
			existing.Zalo = sb.zalo
			existing.HoursJSON = &sb.hoursJSON
			existing.MapEmbedURL = sb.mapEmbed
			if strings.TrimSpace(existing.AboutSummary) == "" {
				existing.AboutSummary = sb.aboutSummary
			}
			if strings.TrimSpace(existing.AboutContent) == "" {
				existing.AboutContent = sb.aboutContent
			}
			if strings.TrimSpace(existing.EnglishJSON) == "" {
				existing.EnglishJSON = sb.englishJSON
			}
			existing.SortOrder = sb.order
			existing.IsActive = true
			db.Save(&existing)
		}

		syncStdBranchChannels(db, existing)
	}

	return nil
}

func syncStdBranchChannels(db *gorm.DB, b models.Branch) {
	if b.Phone != "" {
		var phoneChan models.ContactChannel
		if err := db.Where("branch_id = ? AND type = 'phone'", b.ID).First(&phoneChan).Error; err != nil {
			db.Create(&models.ContactChannel{
				ID:        id.New(),
				BranchID:  &b.ID,
				Type:      "phone",
				Label:     "Hotline " + b.Name,
				Target:    b.Phone,
				SortOrder: 1,
				Enabled:   true,
			})
		} else {
			phoneChan.Target = b.Phone
			phoneChan.Enabled = true
			db.Save(&phoneChan)
		}
	}
	if b.Email != "" {
		var emailChan models.ContactChannel
		if err := db.Where("branch_id = ? AND type = 'email'", b.ID).First(&emailChan).Error; err != nil {
			db.Create(&models.ContactChannel{
				ID:        id.New(),
				BranchID:  &b.ID,
				Type:      "email",
				Label:     "Email " + b.Name,
				Target:    b.Email,
				SortOrder: 2,
				Enabled:   true,
			})
		} else {
			emailChan.Target = b.Email
			emailChan.Enabled = true
			db.Save(&emailChan)
		}
	}
	if b.Zalo != "" {
		var zaloChan models.ContactChannel
		if err := db.Where("branch_id = ? AND type = 'zalo'", b.ID).First(&zaloChan).Error; err != nil {
			db.Create(&models.ContactChannel{
				ID:        id.New(),
				BranchID:  &b.ID,
				Type:      "zalo",
				Label:     "Zalo " + b.Name,
				Target:    b.Zalo,
				SortOrder: 3,
				Enabled:   true,
			})
		} else {
			zaloChan.Target = b.Zalo
			zaloChan.Enabled = true
			db.Save(&zaloChan)
		}
	}
}

func formatMySQLDSN(rawURL string) string {
	if strings.Contains(rawURL, "@tcp(") {
		return rawURL
	}
	u, err := url.Parse(rawURL)
	if err != nil {
		return rawURL
	}
	user := u.User.Username()
	pass, _ := u.User.Password()
	host := u.Host
	if !strings.Contains(host, ":") {
		host += ":3306"
	}
	dbName := strings.TrimPrefix(u.Path, "/")
	return fmt.Sprintf("%s:%s@tcp(%s)/%s?charset=utf8mb4&parseTime=True&loc=UTC", user, pass, host, dbName)
}
