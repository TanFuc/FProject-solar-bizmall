package seed

import (
	"encoding/json"
	"errors"

	"bmsolar-backend/internal/common/id"
	"bmsolar-backend/internal/database/models"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// AboutDetails adds an editable section to the published Vietnamese About page.
func AboutDetails(db *gorm.DB) error {
	return db.Transaction(func(tx *gorm.DB) error {
		var page models.Page
		err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			First(&page, "page_key = ? AND locale = ?", "about", "vi-VN").Error
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil
		}
		if err != nil {
			return err
		}
		if page.PublicationState != "published" || page.PublishedRevisionID == nil ||
			(page.CurrentDraftRevisionID != nil && *page.CurrentDraftRevisionID != *page.PublishedRevisionID) {
			return nil
		}
		var revision models.PageRevision
		if err := tx.First(&revision, "id = ? AND page_id = ?", *page.PublishedRevisionID, page.ID).Error; err != nil {
			return err
		}
		var blocks []json.RawMessage
		if err := json.Unmarshal([]byte(revision.BlocksJSON), &blocks); err != nil {
			return err
		}
		for _, block := range blocks {
			var key struct {
				ID string `json:"id"`
			}
			if err := json.Unmarshal(block, &key); err != nil {
				return err
			}
			if key.ID == "about_service_details" {
				return nil
			}
		}
		document, err := formattedDocument([]string{
			"Điện mặt trời bắt đầu từ nhu cầu sử dụng điện",
			"Với hộ gia đình, dữ liệu quan trọng là hóa đơn điện, thời gian có người ở nhà và các thiết bị cần duy trì khi mất điện. Với doanh nghiệp và nhà xưởng, cần xem phụ tải theo ca, diện tích mái có thể sử dụng và kế hoạch mở rộng sản xuất.",
			"Từ khảo sát đến phương án kỹ thuật",
			"Một phương án cần làm rõ kết cấu mái, vùng che bóng, vị trí đặt inverter và tủ điện, đường đi dây và khả năng bảo trì. Những thông tin này giúp đối chiếu hệ hòa lưới, hệ có lưu trữ và phạm vi công việc trong báo giá.",
			"Những gì cần kiểm tra khi bàn giao",
			"Đối chiếu model và số lượng thiết bị, sơ đồ điện, hồ sơ bảo hành, quyền truy cập hệ thống giám sát và hướng dẫn ngắt điện an toàn. Khi cần hỗ trợ, hãy chuẩn bị mã thiết bị, thời điểm xảy ra lỗi và ảnh cảnh báo để việc kiểm tra thuận tiện hơn.",
		})
		if err != nil {
			return err
		}
		block, err := json.Marshal(map[string]json.RawMessage{
			"id": json.RawMessage(`"about_service_details"`), "type": json.RawMessage(`"richText"`),
			"enabled": json.RawMessage("true"), "version": json.RawMessage("1"),
			"visibility": json.RawMessage(`"all"`), "sortOrder": json.RawMessage("85"), "data": document,
		})
		if err != nil {
			return err
		}
		body, err := json.Marshal(append(blocks, block))
		if err != nil {
			return err
		}
		var latest models.PageRevision
		if err := tx.Order("revision_no desc").First(&latest, "page_id = ?", page.ID).Error; err != nil {
			return err
		}
		next := models.PageRevision{ID: id.New(), PageID: page.ID, RevisionNo: latest.RevisionNo + 1, BlocksJSON: string(body), SeoJSON: revision.SeoJSON}
		if err := tx.Create(&next).Error; err != nil {
			return err
		}
		return tx.Model(&page).Updates(models.Page{CurrentDraftRevisionID: &next.ID, PublishedRevisionID: &next.ID}).Error
	})
}
