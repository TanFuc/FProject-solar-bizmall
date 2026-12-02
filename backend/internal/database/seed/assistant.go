package seed

import (
	"encoding/json"
	"time"

	"bmsolar-backend/internal/common/id"
	"bmsolar-backend/internal/database/models"
	"bmsolar-backend/internal/modules/assistant"

	"gorm.io/gorm"
)

// SeedAssistantConfigs seeds idempotent Vietnamese starter configurations for Trợ lý BM SOLAR.
// Never overwrites any existing configuration edited by an admin.
func SeedAssistantConfigs(db *gorm.DB) error {
	now := time.Now().UTC()

	type starter struct {
		locale     string
		targetKind string
		targetKey  string
		payload    assistant.Payload
	}

	starters := []starter{
		{
			locale:     "vi-VN",
			targetKind: assistant.TargetSite,
			targetKey:  "",
			payload: assistant.Payload{
				Enabled:            true,
				Intro:              "Chào bạn! Chọn nhanh một câu hỏi để BM SOLAR hướng dẫn chọn giải pháp điện mặt trời phù hợp.",
				TypingEnabled:      true,
				AutoDismissSeconds: 8,
				FAQs: []assistant.FAQItem{
					{
						ID:       "site-faq-quote",
						Question: "Làm sao để nhận khảo sát 3D và báo giá miễn phí?",
						Answer:   "Bạn chỉ cần để lại số điện thoại và khu vực lắp đặt. Kỹ sư BM SOLAR sẽ liên hệ trong 15 phút để khảo sát hiện trạng mái, mô phỏng sản lượng và gửi báo giá chi tiết miễn phí.",
						Action:   &assistant.Action{Type: assistant.ActionOpenConsultation, Label: "Nhận báo giá miễn phí"},
					},
					{
						ID:       "site-faq-pricing",
						Question: "Xem bảng giá lắp điện mặt trời trọn gói ở đâu?",
						Answer:   "BM SOLAR phân chia sẵn bảng giá trọn gói theo hóa đơn điện hàng tháng cho hộ gia đình, doanh nghiệp, nhà xưởng và bơm nước năng lượng mặt trời kèm công cụ tính hoàn vốn ROI.",
						Action:   &assistant.Action{Type: assistant.ActionInternalLink, Label: "Xem bảng giá trọn gói", URL: "/gia-lap-tron-goi"},
					},
					{
						ID:       "site-faq-warranty",
						Question: "Chính sách bảo hành thiết bị và thi công như thế nào?",
						Answer:   "100% tấm pin Tier-1 bảo hành hiệu suất tuyến tính 25–30 năm, biến tần và pin lưu trữ bảo hành chính hãng 5–10 năm theo tiêu chuẩn nhà sản xuất, kèm đầy đủ CO/CQ và hóa đơn VAT.",
						Action:   &assistant.Action{Type: assistant.ActionInternalLink, Label: "Xem thiết bị chính hãng", URL: "/san-pham"},
					},
				},
			},
		},
		{
			locale:     "vi-VN",
			targetKind: assistant.TargetPath,
			targetKey:  "/",
			payload: assistant.Payload{
				Enabled:            true,
				Intro:              "Chào mừng đến với BM SOLAR! Bạn muốn xem bảng giá trọn gói hay tìm thiết bị chính hãng?",
				TypingEnabled:      true,
				AutoDismissSeconds: 8,
				FAQs: []assistant.FAQItem{
					{
						ID:       "home-faq-packages",
						Question: "Hóa đơn điện 2–5 triệu/tháng nên lắp gói bao nhiêu kWp?",
						Answer:   "Với hóa đơn 2–5 triệu/tháng, hộ gia đình thường tối ưu nhất với hệ 5–10 kWp hòa lưới hoặc Hybrid có lưu trữ 10–15 kWh giúp tiết kiệm 70–85% tiền điện và chống mất điện 24/7.",
						Action:   &assistant.Action{Type: assistant.ActionInternalLink, Label: "Xem gói Hộ gia đình", URL: "/gia-lap-tron-goi/ho-gia-dinh"},
					},
					{
						ID:       "home-faq-brands",
						Question: "BM SOLAR phân phối chính thức những hãng nào?",
						Answer:   "Chúng tôi phân phối chính ngạch các hãng Tier-1 hàng đầu: tấm pin Panasonic, AIKO, Trina, JA Solar, Canadian Solar; biến tần Huawei, Deye, Solis, Sigenergy, Victron, FIMER; pin lưu trữ BYD, Dyness, Anker SOLIX.",
						Action:   &assistant.Action{Type: assistant.ActionInternalLink, Label: "Khám phá kho thiết bị", URL: "/san-pham"},
					},
					{
						ID:       "home-faq-survey",
						Question: "Đặt lịch kỹ sư khảo sát mái miễn phí như thế nào?",
						Answer:   "Bấm nút bên dưới để gửi thông tin, chi nhánh BM SOLAR gần nhất (TP.HCM, Gia Lai, Đà Nẵng, Hà Nội) sẽ đặt lịch khảo sát mái và tính toán hoàn vốn miễn phí cho bạn.",
						Action:   &assistant.Action{Type: assistant.ActionOpenConsultation, Label: "Đặt lịch khảo sát 3D"},
					},
				},
			},
		},
		{
			locale:     "vi-VN",
			targetKind: assistant.TargetPath,
			targetKey:  "/gia-lap-tron-goi",
			payload: assistant.Payload{
				Enabled:            true,
				Intro:              "Bạn đang cân nhắc lắp điện mặt trời? Chọn một câu hỏi để xem hướng dẫn chọn gói nhanh.",
				TypingEnabled:      true,
				AutoDismissSeconds: 9,
				FAQs: []assistant.FAQItem{
					{
						ID:       "pricing-faq-quote",
						Question: "Làm sao để nhận báo giá trọn gói chính xác cho mái nhà mình?",
						Answer:   "Bảng giá trên trang là mức dự toán tiêu chuẩn. Để chốt chi phí chính xác theo loại mái (mái tôn, mái ngói, mái bằng) và phụ tải thực tế, hãy gửi yêu cầu khảo sát 3D miễn phí.",
						Action:   &assistant.Action{Type: assistant.ActionOpenConsultation, Label: "Yêu cầu báo giá"},
					},
					{
						ID:       "pricing-faq-hybrid",
						Question: "Nên chọn hệ không lưu trữ (bám tải) hay hệ có pin lưu trữ?",
						Answer:   "Nếu bạn dùng trên 70–80% điện vào ban ngày, hệ bám tải hoàn vốn nhanh nhất (khoảng 3–4 năm). Nếu gia đình dùng nhiều ban đêm hoặc muốn dự phòng khi cúp điện, hệ Hybrid có pin Lithium sẽ tối ưu hơn.",
						Action:   &assistant.Action{Type: assistant.ActionInternalLink, Label: "So sánh gói Hộ gia đình", URL: "/gia-lap-tron-goi/ho-gia-dinh"},
					},
					{
						ID:       "pricing-faq-esco",
						Question: "Nhà xưởng muốn lắp điện mặt trời 0 đồng (ESCO) cần điều kiện gì?",
						Answer:   "Với mô hình hợp tác ESCO thuê mái, nhà xưởng chỉ cần diện tích mái từ 2.000 m² trở lên và hóa đơn điện từ 100 triệu/tháng để tiết kiệm ngay 15–25% giá điện mà không bỏ vốn đầu tư ban đầu.",
						Action:   &assistant.Action{Type: assistant.ActionInternalLink, Label: "Xem phương án Nhà xưởng", URL: "/gia-lap-tron-goi/nha-xuong"},
					},
				},
			},
		},
		{
			locale:     "vi-VN",
			targetKind: assistant.TargetPath,
			targetKey:  "/san-pham",
			payload: assistant.Payload{
				Enabled:            true,
				Intro:              "Cần chọn tấm pin, biến tần hay pin lưu trữ phù hợp? Xem nhanh hướng dẫn tại đây.",
				TypingEnabled:      true,
				AutoDismissSeconds: 8,
				FAQs: []assistant.FAQItem{
					{
						ID:       "catalog-faq-filter",
						Question: "Làm sao lọc thiết bị theo thương hiệu hoặc nhu cầu?",
						Answer:   "Bạn có thể gõ tên model ở ô tìm kiếm góc trên bên trái hoặc bấm trực tiếp vào logo thương hiệu (Huawei, AIKO, Deye, BYD...) để xem đúng các dòng thiết bị tương ứng.",
					},
					{
						ID:       "catalog-faq-cocq",
						Question: "Thiết bị bán lẻ có đầy đủ CO/CQ và bảo hành hãng không?",
						Answer:   "Tất cả thiết bị tại BM SOLAR đều nhập khẩu chính ngạch, kèm đầy đủ chứng nhận CO/CQ, phiếu bảo hành điện tử theo serial và xuất hóa đơn VAT.",
						Action:   &assistant.Action{Type: assistant.ActionOpenConsultation, Label: "Nhận báo giá thiết bị"},
					},
					{
						ID:       "catalog-faq-combo",
						Question: "Mua combo trọn bộ có được giảm chi phí lắp đặt không?",
						Answer:   "Khi chọn lắp trọn gói đồng bộ tấm pin + inverter + khung phụ kiện tại BM SOLAR, bạn được tối ưu chi phí vật tư và bảo hành đồng nhất toàn hệ thống.",
						Action:   &assistant.Action{Type: assistant.ActionInternalLink, Label: "Xem 5 Combo Trọn Gói", URL: "/gia-lap-tron-goi"},
					},
				},
			},
		},
		{
			locale:     "vi-VN",
			targetKind: assistant.TargetPath,
			targetKey:  "/dia-diem",
			payload: assistant.Payload{
				Enabled:            true,
				Intro:              "Bạn đang tìm chi nhánh BM SOLAR gần nhất? Chọn câu hỏi để xem hỗ trợ khu vực.",
				TypingEnabled:      true,
				AutoDismissSeconds: 8,
				FAQs: []assistant.FAQItem{
					{
						ID:       "loc-faq-coverage",
						Question: "BM SOLAR có thi công tại tỉnh ngoài 4 chi nhánh không?",
						Answer:   "Có. Từ 4 trung tâm TP.HCM, Gia Lai, Đà Nẵng và Hà Nội, đội kỹ sư BM SOLAR triển khai khảo sát, lắp đặt và bảo hành trực tiếp trên toàn quốc.",
						Action:   &assistant.Action{Type: assistant.ActionOpenConsultation, Label: "Đăng ký khảo sát khu vực"},
					},
					{
						ID:       "loc-faq-visit",
						Question: "Có thể đến showroom xem mẫu tấm pin và inverter thực tế không?",
						Answer:   "Quý khách có thể ghé trực tiếp các chi nhánh BM SOLAR trong giờ hành chính (Thứ 2 – Thứ 7) để xem mẫu thiết bị và nhận tư vấn kỹ thuật trực tiếp.",
						Action:   &assistant.Action{Type: assistant.ActionInternalLink, Label: "Xem bản đồ & Liên hệ", URL: "/lien-he#chi-nhanh"},
					},
				},
			},
		},
		{
			locale:     "vi-VN",
			targetKind: assistant.TargetProductDetail,
			targetKey:  "",
			payload: assistant.Payload{
				Enabled:            true,
				Intro:              "Bạn đang xem chi tiết thiết bị này? Chọn câu hỏi để kiểm tra tương thích & nhận báo giá nhanh.",
				TypingEnabled:      true,
				AutoDismissSeconds: 9,
				FAQs: []assistant.FAQItem{
					{
						ID:       "prod-faq-quote",
						Question: "Nhận báo giá tốt nhất cho model này như thế nào?",
						Answer:   "Bấm nút bên dưới để gửi yêu cầu — hệ thống sẽ tự đính kèm tên và mã model bạn đang xem để đội kỹ sư BM SOLAR báo giá nhanh kèm phương án phối ghép đồng bộ.",
						Action:   &assistant.Action{Type: assistant.ActionOpenConsultation, Label: "Yêu cầu báo giá model này"},
					},
					{
						ID:       "prod-faq-compat",
						Question: "Thiết bị này có tương thích với hệ thống hiện có không?",
						Answer:   "Kỹ sư BM SOLAR sẽ kiểm tra thông số điện áp chuỗi pin (MPPT), chuẩn giao tiếp BMS pin lưu trữ và sơ đồ đấu nối của mái hiện hữu hoàn toàn miễn phí trước khi bạn quyết định.",
						Action:   &assistant.Action{Type: assistant.ActionOpenConsultation, Label: "Hỏi kỹ sư về tương thích"},
					},
					{
						ID:       "prod-faq-bundle",
						Question: "Xem các gói lắp trọn gói sử dụng thiết bị chính hãng?",
						Answer:   "Bạn có thể tham khảo ngay các cấu hình trọn gói từ 3 kWp đến nhiều MWp kèm ước tính thời gian hoàn vốn ROI chi tiết.",
						Action:   &assistant.Action{Type: assistant.ActionInternalLink, Label: "Xem giá lắp trọn gói", URL: "/gia-lap-tron-goi"},
					},
				},
			},
		},
	}

	for _, s := range starters {
		var existing models.AssistantConfig
		err := db.Where("locale = ? AND target_kind = ? AND target_key = ?", s.locale, s.targetKind, s.targetKey).First(&existing).Error
		if err == nil {
			continue // Never overwrite admin-managed configs
		}
		bytes, err := json.Marshal(s.payload)
		if err != nil {
			return err
		}
		jsonStr := string(bytes)
		row := models.AssistantConfig{
			ID:            id.New(),
			Locale:        s.locale,
			TargetKind:    s.targetKind,
			TargetKey:     s.targetKey,
			DraftJSON:     jsonStr,
			PublishedJSON: &jsonStr,
			Revision:      1,
			PublishedAt:   &now,
		}
		if err := db.Create(&row).Error; err != nil {
			return err
		}
	}
	return nil
}
