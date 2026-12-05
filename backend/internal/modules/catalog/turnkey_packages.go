package catalog

import (
	"encoding/json"
	"net/http"
	"strings"

	"bmsolar-backend/internal/common/errors"
	"bmsolar-backend/internal/common/id"
	"bmsolar-backend/internal/common/seoauto"
	"bmsolar-backend/internal/common/slug"
	"bmsolar-backend/internal/database/models"
	"bmsolar-backend/internal/modules/identity"

	"github.com/go-chi/chi/v5"
	"gorm.io/gorm"
)

func (h *Handler) GetPublicTurnkeyPackages(w http.ResponseWriter, r *http.Request) {
	locale := r.URL.Query().Get("locale")
	query := h.db.Model(&models.TurnkeyPackage{}).Where("status = ?", "published")
	if tier := strings.TrimSpace(r.URL.Query().Get("billTier")); tier != "" {
		query = query.Where("bill_tier = ?", tier)
	}
	if sysType := strings.TrimSpace(r.URL.Query().Get("systemType")); sysType != "" {
		query = query.Where("system_type = ?", sysType)
	}
	var rows []models.TurnkeyPackage
	if err := query.Order("sort_order asc, price_vnd asc").Find(&rows).Error; err != nil {
		errors.WriteJSON(w, r, errors.Internal("Failed to load turnkey packages"))
		return
	}
	for i := range rows {
		if rows[i].English != nil {
			en := rows[i].English
			rows[i].Title = models.ResolveLocalized(locale, rows[i].Title, en.Title)
			rows[i].BadgeLabel = models.ResolveLocalized(locale, rows[i].BadgeLabel, en.BadgeLabel)
			rows[i].CapacityLabel = models.ResolveLocalized(locale, rows[i].CapacityLabel, en.Capacity)
			rows[i].DailyYield = models.ResolveLocalized(locale, rows[i].DailyYield, en.DailyYield)
			rows[i].MonthlySavings = models.ResolveLocalized(locale, rows[i].MonthlySavings, en.Savings)
			rows[i].PaybackYears = models.ResolveLocalized(locale, rows[i].PaybackYears, en.ROI)
			rows[i].Lifespan = models.ResolveLocalized(locale, rows[i].Lifespan, en.Lifespan)
			rows[i].LegalNote = models.ResolveLocalized(locale, rows[i].LegalNote, en.LegalNote)
			rows[i].CertNote = models.ResolveLocalized(locale, rows[i].CertNote, en.CertNote)
			if locale == "en-US" {
				rows[i].ConfigDetailsJSON = en.ConfigDetailsJSON(rows[i].ConfigDetailsJSON)
			} else if strings.TrimSpace(rows[i].ConfigDetailsJSON) == "" || strings.TrimSpace(rows[i].ConfigDetailsJSON) == "[]" {
				rows[i].ConfigDetailsJSON = en.ConfigDetailsJSON(rows[i].ConfigDetailsJSON)
			}
		}
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{"data": rows})
}

func (h *Handler) AdminListTurnkeyPackages(w http.ResponseWriter, r *http.Request) {
	var rows []models.TurnkeyPackage
	if err := h.db.Order("sort_order asc, price_vnd asc").Find(&rows).Error; err != nil {
		errors.WriteJSON(w, r, errors.Internal("Failed to list turnkey packages"))
		return
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{"data": rows})
}

func (h *Handler) AdminCreateTurnkeyPackage(w http.ResponseWriter, r *http.Request) {
	var pkg models.TurnkeyPackage
	if err := json.NewDecoder(r.Body).Decode(&pkg); err != nil {
		errors.WriteJSON(w, r, errors.BadRequest("INVALID_JSON", "Malformed body"))
		return
	}
	enTitle := ""
	if pkg.English != nil {
		enTitle = strings.TrimSpace(pkg.English.Title)
	}
	effectiveTitle := models.ResolveLocalized("vi-VN", pkg.Title, enTitle)
	if effectiveTitle == "" || strings.TrimSpace(pkg.BillTier) == "" {
		errors.WriteJSON(w, r, errors.BadRequest("VALIDATION_ERROR", "Title (VI or EN) and billTier are required"))
		return
	}
	pkg.ID = id.New()
	if strings.TrimSpace(pkg.Slug) == "" {
		pkg.Slug = slug.Make(effectiveTitle + "-" + pkg.BillTier)
	}
	if pkg.SystemType == "" {
		pkg.SystemType = "on_grid"
	}
	if pkg.BadgeLabel == "" {
		if pkg.SystemType == "hybrid" {
			pkg.BadgeLabel = "HỆ CÓ LƯU TRỮ"
		} else {
			pkg.BadgeLabel = "HỆ HÒA LƯỚI"
		}
	}
	if pkg.Lifespan == "" {
		pkg.Lifespan = "25+ năm"
	}
	if pkg.Status == "" {
		pkg.Status = "published"
	}
	if pkg.ConfigDetailsJSON == "" {
		pkg.ConfigDetailsJSON = "[]"
	}
	if pkg.MonthlyYieldJSON == "" {
		pkg.MonthlyYieldJSON = "[]"
	}
	if pkg.PaybackCurveJSON == "" {
		pkg.PaybackCurveJSON = "[]"
	}

	if err := h.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(&pkg).Error; err != nil {
			return err
		}
		return identity.AuditContentWrite(tx, r.Context(), "create", "turnkey_package", pkg.ID)
	}); err != nil {
		errors.WriteJSON(w, r, errors.Conflict("PACKAGE_EXISTS", "Package slug already exists"))
		return
	}

	seoauto.NotifyRevalidateAsync(h.cfg, seoauto.OutboxEvent{
		EventType:        "ContentUpdated",
		ResourceType:     "page",
		ResourceID:       pkg.ID,
		CanonicalPath:    "/gia-lap-tron-goi",
		PublicationState: pkg.Status,
	})

	w.WriteHeader(http.StatusCreated)
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{"data": pkg})
}

func (h *Handler) AdminUpdateTurnkeyPackage(w http.ResponseWriter, r *http.Request) {
	pkgID := chi.URLParam(r, "id")
	var existing models.TurnkeyPackage
	if err := h.db.Where("id = ?", pkgID).First(&existing).Error; err != nil {
		errors.WriteJSON(w, r, errors.NotFound("Turnkey package not found"))
		return
	}
	if err := json.NewDecoder(r.Body).Decode(&existing); err != nil {
		errors.WriteJSON(w, r, errors.BadRequest("INVALID_JSON", "Malformed body"))
		return
	}
	existing.ID = pkgID
	if err := h.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Save(&existing).Error; err != nil {
			return err
		}
		return identity.AuditContentWrite(tx, r.Context(), "update", "turnkey_package", existing.ID)
	}); err != nil {
		errors.WriteJSON(w, r, errors.Internal("Failed to save turnkey package"))
		return
	}

	seoauto.NotifyRevalidateAsync(h.cfg, seoauto.OutboxEvent{
		EventType:        "ContentUpdated",
		ResourceType:     "page",
		ResourceID:       existing.ID,
		CanonicalPath:    "/gia-lap-tron-goi",
		PublicationState: existing.Status,
	})

	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{"data": existing})
}

func (h *Handler) AdminDeleteTurnkeyPackage(w http.ResponseWriter, r *http.Request) {
	pkgID := chi.URLParam(r, "id")
	if err := h.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Delete(&models.TurnkeyPackage{}, "id = ?", pkgID).Error; err != nil {
			return err
		}
		return identity.AuditContentWrite(tx, r.Context(), "delete", "turnkey_package", pkgID)
	}); err != nil {
		errors.WriteJSON(w, r, errors.Internal("Failed to delete turnkey package"))
		return
	}

	seoauto.NotifyRevalidateAsync(h.cfg, seoauto.OutboxEvent{
		EventType:        "ContentUpdated",
		ResourceType:     "page",
		ResourceID:       pkgID,
		CanonicalPath:    "/gia-lap-tron-goi",
		PublicationState: "published",
	})

	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{"data": map[string]bool{"success": true}})
}
