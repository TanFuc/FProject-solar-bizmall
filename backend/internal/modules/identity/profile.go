package identity

import (
	"encoding/json"
	stderrors "errors"
	"net/http"
	"net/mail"
	"strings"

	"bmsolar-backend/internal/common/errors"
	"bmsolar-backend/internal/database/models"
	"gorm.io/gorm"
)

func (h *Handler) UpdateMe(w http.ResponseWriter, r *http.Request) {
	actor := GetUserFromContext(r.Context())
	var req struct {
		Email           string `json:"email"`
		DisplayName     string `json:"displayName"`
		CurrentPassword string `json:"currentPassword"`
		NewPassword     string `json:"newPassword"`
		ConfirmPassword string `json:"confirmPassword"`
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 8192)).Decode(&req); err != nil {
		errors.WriteJSON(w, r, errors.BadRequest("INVALID_JSON", "Dữ liệu không hợp lệ."))
		return
	}
	req.Email = strings.TrimSpace(req.Email)
	req.DisplayName = strings.TrimSpace(req.DisplayName)
	address, err := mail.ParseAddress(req.Email)
	if err != nil || address.Address != req.Email || len(req.Email) > 120 || req.DisplayName == "" || len([]rune(req.DisplayName)) > 100 || req.CurrentPassword == "" {
		errors.WriteJSON(w, r, errors.BadRequest("VALIDATION_ERROR", "Kiểm tra email, tên hiển thị và mật khẩu hiện tại."))
		return
	}
	if req.NewPassword != req.ConfirmPassword || (req.NewPassword != "" && (len(req.NewPassword) < 12 || len(req.NewPassword) > 72)) {
		errors.WriteJSON(w, r, errors.BadRequest("VALIDATION_ERROR", "Mật khẩu mới phải dài 12–72 byte và khớp với phần xác nhận."))
		return
	}

	var user models.User
	if err := h.db.Where("id = ? AND status = ?", actor.ID, "active").First(&user).Error; err != nil || !CheckPassword(req.CurrentPassword, user.PasswordHash) {
		errors.WriteJSON(w, r, errors.Forbidden("Mật khẩu hiện tại không đúng hoặc tài khoản không còn hoạt động."))
		return
	}
	var existing int64
	if err := h.db.Model(&models.User{}).Where("LOWER(email) = LOWER(?) AND id <> ?", req.Email, user.ID).Count(&existing).Error; err != nil {
		errors.WriteJSON(w, r, errors.Internal("Không kiểm tra được email."))
		return
	}
	if existing > 0 {
		errors.WriteJSON(w, r, errors.Conflict("USER_EXISTS", "Email này đã được sử dụng."))
		return
	}
	hash := user.PasswordHash
	if req.NewPassword != "" {
		hash, err = HashPassword(req.NewPassword)
		if err != nil {
			errors.WriteJSON(w, r, errors.Internal("Không lưu được mật khẩu."))
			return
		}
	}
	conflict := stderrors.New("account changed")
	err = h.db.Transaction(func(tx *gorm.DB) error {
		result := tx.Model(&models.User{}).
			Where("id = ? AND status = ? AND password_hash = ? AND updated_at = ?", user.ID, "active", user.PasswordHash, user.UpdatedAt).
			Updates(map[string]any{"email": req.Email, "display_name": req.DisplayName, "password_hash": hash})
		if result.Error != nil {
			return result.Error
		}
		if result.RowsAffected == 0 {
			return conflict
		}
		return AuditContentWrite(tx, r.Context(), "identity.profile.update", "user", user.ID)
	})
	if stderrors.Is(err, conflict) {
		errors.WriteJSON(w, r, errors.Conflict("ACCOUNT_CHANGED", "Tài khoản vừa thay đổi. Hãy tải lại và thử lại."))
		return
	}
	if err != nil {
		errors.WriteJSON(w, r, errors.Internal("Không cập nhật được tài khoản."))
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
