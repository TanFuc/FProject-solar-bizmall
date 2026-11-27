package seo

import (
	"encoding/json"
	stderrors "errors"
	"net/http"

	"bmsolar-backend/internal/common/errors"
	"bmsolar-backend/internal/common/pagination"
	"bmsolar-backend/internal/database/models"
	"github.com/go-chi/chi/v5"
	"gorm.io/gorm"
)

func (h *Handler) ListAutomaticKeywords(w http.ResponseWriter, r *http.Request) {
	p := pagination.FromRequest(r)
	var rows []models.KeywordSuggestion
	var total int64
	if err := h.db.Model(&models.KeywordSuggestion{}).Count(&total).Error; err != nil {
		errors.WriteJSON(w, r, errors.Internal("Không đếm được gợi ý tự động."))
		return
	}
	if err := h.db.Order("updated_at desc").Offset(p.Offset).Limit(p.PageSize).Find(&rows).Error; err != nil {
		errors.WriteJSON(w, r, errors.Internal("Không tải được gợi ý tự động."))
		return
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(pagination.PaginatedResponse[models.KeywordSuggestion]{Data: rows, Meta: pagination.BuildMeta(int(total), p.Page, p.PageSize)})
}

func (h *Handler) GetAutomaticKeywords(w http.ResponseWriter, r *http.Request) {
	var row models.KeywordSuggestion
	err := h.db.Where("entity_kind = ? AND entity_id = ?", chi.URLParam(r, "entityKind"), chi.URLParam(r, "entityId")).First(&row).Error
	if stderrors.Is(err, gorm.ErrRecordNotFound) {
		errors.WriteJSON(w, r, errors.NotFound("Chưa có gợi ý tự động. Lưu nội dung để tạo từ khóa."))
		return
	}
	if err != nil {
		errors.WriteJSON(w, r, errors.Internal("Không tải được gợi ý tự động."))
		return
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(struct {
		Data models.KeywordSuggestion `json:"data"`
	}{row})
}
