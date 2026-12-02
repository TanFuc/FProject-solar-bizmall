package assistant

import (
	"encoding/json"
	"net/http"
	"strings"
	"time"

	"bmsolar-backend/internal/common/errors"
	"bmsolar-backend/internal/common/id"
	"bmsolar-backend/internal/common/seoauto"
	"bmsolar-backend/internal/config"
	"bmsolar-backend/internal/database/models"
	"bmsolar-backend/internal/modules/identity"

	"github.com/go-chi/chi/v5"
	"gorm.io/gorm"
)

type Handler struct {
	db  *gorm.DB
	cfg *config.Config
}

func NewHandler(db *gorm.DB, cfg *config.Config) *Handler {
	return &Handler{db: db, cfg: cfg}
}

func (h *Handler) RegisterRoutes(r chi.Router) {
	// Public resolver endpoint
	r.Get("/public/assistant", h.GetPublicAssistant)

	// Admin CRUD & Publishing endpoints
	r.Group(func(pr chi.Router) {
		pr.Use(identity.RequireAuth(h.cfg))
		pr.Use(identity.RequirePermission("cms.page.read"))

		pr.Get("/admin/assistant-configs", h.AdminListConfigs)
		pr.Get("/admin/assistant-configs/{id}", h.AdminGetConfig)

		pr.With(identity.RequirePermission("cms.page.update")).Post("/admin/assistant-configs", h.AdminCreateConfig)
		pr.With(identity.RequirePermission("cms.page.update")).Put("/admin/assistant-configs/{id}", h.AdminUpdateConfig)
		pr.With(identity.RequirePermission("cms.page.publish")).Post("/admin/assistant-configs/{id}/publish", h.AdminPublishConfig)
		pr.With(identity.RequirePermission("cms.page.publish")).Post("/admin/assistant-configs/{id}/unpublish", h.AdminUnpublishConfig)
		pr.With(identity.RequirePermission("cms.page.publish")).Delete("/admin/assistant-configs/{id}", h.AdminDeleteConfig)
	})
}

type ProductContextDTO struct {
	ID   string `json:"id"`
	Slug string `json:"slug"`
	Name string `json:"name"`
	SKU  string `json:"sku"`
}

type PublicAssistantResponse struct {
	Enabled            bool               `json:"enabled"`
	Locale             string             `json:"locale"`
	Scope              string             `json:"scope,omitempty"`
	TargetKey          string             `json:"targetKey,omitempty"`
	ResolvedPath       string             `json:"resolvedPath"`
	Intro              string             `json:"intro,omitempty"`
	TypingEnabled      bool               `json:"typingEnabled"`
	AutoDismissSeconds int                `json:"autoDismissSeconds"`
	FAQs               []FAQItem          `json:"faqs"`
	ProductContext     *ProductContextDTO `json:"productContext,omitempty"`
}

// GetPublicAssistant resolves the published assistant configuration for a given path and locale.
// Priority: product (by stable ID) -> path (exact normalized) -> product_detail -> site.
// A published config with enabled=false stops fallback immediately.
func (h *Handler) GetPublicAssistant(w http.ResponseWriter, r *http.Request) {
	rawPath := r.URL.Query().Get("path")
	locale := strings.TrimSpace(r.URL.Query().Get("locale"))
	if locale == "" {
		locale = "vi-VN"
	}

	normalizedPath, err := NormalizeInternalPath(rawPath, h.cfg.WebPublicURL)
	if err != nil {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		_ = json.NewEncoder(w).Encode(map[string]any{
			"data": PublicAssistantResponse{
				Enabled:      false,
				Locale:       locale,
				ResolvedPath: "/",
				FAQs:         []FAQItem{},
			},
		})
		return
	}

	// Detect published product detail route: /san-pham/{slug}
	var prodCtx *ProductContextDTO
	if strings.HasPrefix(normalizedPath, "/san-pham/") {
		slugPart := strings.TrimPrefix(normalizedPath, "/san-pham/")
		if slugPart != "" && !strings.Contains(slugPart, "/") {
			var prod models.Product
			if err := h.db.Select("id", "slug", "name", "sku").
				Where("slug = ? AND status = ?", slugPart, "published").
				First(&prod).Error; err == nil {
				prodCtx = &ProductContextDTO{
					ID:   prod.ID,
					Slug: prod.Slug,
					Name: prod.Name,
					SKU:  prod.SKU,
				}
			}
		}
	}

	// Build candidate priority chain
	type candidate struct {
		kind string
		key  string
	}
	candidates := make([]candidate, 0, 4)
	if prodCtx != nil {
		candidates = append(candidates, candidate{kind: TargetProduct, key: prodCtx.ID})
	}
	candidates = append(candidates, candidate{kind: TargetPath, key: normalizedPath})
	if prodCtx != nil {
		candidates = append(candidates, candidate{kind: TargetProductDetail, key: ""})
	}
	candidates = append(candidates, candidate{kind: TargetSite, key: ""})

	// Fetch all published configs for this locale matching any candidate kind
	var rows []models.AssistantConfig
	h.db.Where("locale = ? AND published_json IS NOT NULL AND published_json != ''", locale).Find(&rows)

	byScope := make(map[string]models.AssistantConfig, len(rows))
	for _, row := range rows {
		byScope[row.TargetKind+"::"+row.TargetKey] = row
	}

	resp := PublicAssistantResponse{
		Enabled:        false,
		Locale:         locale,
		ResolvedPath:   normalizedPath,
		FAQs:           []FAQItem{},
		ProductContext: prodCtx,
	}

	for _, cand := range candidates {
		row, ok := byScope[cand.kind+"::"+cand.key]
		if !ok || row.PublishedJSON == nil || strings.TrimSpace(*row.PublishedJSON) == "" {
			continue
		}
		var payload Payload
		if err := json.Unmarshal([]byte(*row.PublishedJSON), &payload); err != nil {
			continue
		}
		resp.Scope = row.TargetKind
		resp.TargetKey = row.TargetKey
		if !payload.Enabled {
			// Explicitly disabled at this target — stop fallback immediately!
			resp.Enabled = false
			break
		}
		resp.Enabled = true
		resp.Intro = payload.Intro
		resp.TypingEnabled = payload.TypingEnabled
		resp.AutoDismissSeconds = payload.AutoDismissSeconds
		if payload.FAQs != nil {
			resp.FAQs = payload.FAQs
		}
		break
	}

	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-cache, no-store, must-revalidate")
	_ = json.NewEncoder(w).Encode(map[string]any{"data": resp})
}

// ---------------- Admin Endpoints ----------------

type AdminConfigDTO struct {
	ID             string     `json:"id"`
	Locale         string     `json:"locale"`
	TargetKind     string     `json:"targetKind"`
	TargetKey      string     `json:"targetKey"`
	TargetLabel    string     `json:"targetLabel"`
	ResolvedPath   string     `json:"resolvedPath"`
	Draft          Payload    `json:"draft"`
	Published      *Payload   `json:"published,omitempty"`
	Status         string     `json:"status"` // "published" | "draft" | "disabled"
	Revision       int        `json:"revision"`
	PublishedAt    *time.Time `json:"publishedAt,omitempty"`
	UpdatedBy      *string    `json:"updatedBy,omitempty"`
	UpdatedByEmail *string    `json:"updatedByEmail,omitempty"`
	CreatedAt      time.Time  `json:"createdAt"`
	UpdatedAt      time.Time  `json:"updatedAt"`
}

func (h *Handler) toAdminDTO(row models.AssistantConfig, productMap map[string]models.Product) AdminConfigDTO {
	var draft Payload
	_ = json.Unmarshal([]byte(row.DraftJSON), &draft)
	if draft.FAQs == nil {
		draft.FAQs = []FAQItem{}
	}

	var pub *Payload
	status := "draft"
	if row.PublishedJSON != nil && strings.TrimSpace(*row.PublishedJSON) != "" {
		var p Payload
		if json.Unmarshal([]byte(*row.PublishedJSON), &p) == nil {
			if p.FAQs == nil {
				p.FAQs = []FAQItem{}
			}
			pub = &p
			if p.Enabled {
				status = "published"
			} else {
				status = "disabled"
			}
		}
	}

	label := "Mặc định toàn website"
	resolvedPath := "/"
	switch row.TargetKind {
	case TargetSite:
		label = "Toàn website (mặc định)"
		resolvedPath = "*"
	case TargetProductDetail:
		label = "Tất cả trang chi tiết sản phẩm"
		resolvedPath = "/san-pham/*"
	case TargetPath:
		label = "Trang: " + row.TargetKey
		resolvedPath = row.TargetKey
	case TargetProduct:
		if prod, ok := productMap[row.TargetKey]; ok {
			label = prod.Name
			if prod.SKU != "" {
				label += " (" + prod.SKU + ")"
			}
			resolvedPath = "/san-pham/" + prod.Slug
		} else {
			label = "Sản phẩm #" + row.TargetKey
			resolvedPath = "/san-pham/" + row.TargetKey
		}
	}

	return AdminConfigDTO{
		ID:             row.ID,
		Locale:         row.Locale,
		TargetKind:     row.TargetKind,
		TargetKey:      row.TargetKey,
		TargetLabel:    label,
		ResolvedPath:   resolvedPath,
		Draft:          draft,
		Published:      pub,
		Status:         status,
		Revision:       row.Revision,
		PublishedAt:    row.PublishedAt,
		UpdatedBy:      row.UpdatedBy,
		UpdatedByEmail: row.UpdatedByEmail,
		CreatedAt:      row.CreatedAt,
		UpdatedAt:      row.UpdatedAt,
	}
}

func (h *Handler) loadProductMap(rows []models.AssistantConfig) map[string]models.Product {
	ids := make([]string, 0)
	for _, r := range rows {
		if r.TargetKind == TargetProduct && r.TargetKey != "" {
			ids = append(ids, r.TargetKey)
		}
	}
	res := make(map[string]models.Product, len(ids))
	if len(ids) == 0 {
		return res
	}
	var products []models.Product
	h.db.Select("id", "slug", "name", "sku").Where("id IN ?", ids).Find(&products)
	for _, p := range products {
		res[p.ID] = p
	}
	return res
}

func (h *Handler) AdminListConfigs(w http.ResponseWriter, r *http.Request) {
	q := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("q")))
	targetKind := strings.TrimSpace(r.URL.Query().Get("targetKind"))
	statusFilter := strings.TrimSpace(r.URL.Query().Get("status"))
	localeFilter := strings.TrimSpace(r.URL.Query().Get("locale"))

	query := h.db.Model(&models.AssistantConfig{})
	if targetKind != "" {
		query = query.Where("target_kind = ?", targetKind)
	}
	if localeFilter != "" {
		query = query.Where("locale = ?", localeFilter)
	}

	var rows []models.AssistantConfig
	query.Order("updated_at desc").Find(&rows)

	prodMap := h.loadProductMap(rows)
	out := make([]AdminConfigDTO, 0, len(rows))
	for _, row := range rows {
		dto := h.toAdminDTO(row, prodMap)
		if statusFilter != "" && dto.Status != statusFilter {
			continue
		}
		if q != "" {
			haystack := strings.ToLower(dto.TargetLabel + " " + dto.ResolvedPath + " " + dto.Draft.Intro)
			if !strings.Contains(haystack, q) {
				continue
			}
		}
		out = append(out, dto)
	}

	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{"data": out})
}

func (h *Handler) AdminGetConfig(w http.ResponseWriter, r *http.Request) {
	cfgID := chi.URLParam(r, "id")
	var row models.AssistantConfig
	if err := h.db.Where("id = ?", cfgID).First(&row).Error; err != nil {
		errors.WriteJSON(w, r, errors.NotFound("Không tìm thấy cấu hình trợ lý"))
		return
	}
	prodMap := h.loadProductMap([]models.AssistantConfig{row})
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{"data": h.toAdminDTO(row, prodMap)})
}

func (h *Handler) resolveTarget(targetKind, targetKey string) (string, string, error) {
	switch targetKind {
	case TargetSite:
		return TargetSite, "", nil
	case TargetProductDetail:
		return TargetProductDetail, "", nil
	case TargetPath:
		norm, err := NormalizeInternalPath(targetKey, h.cfg.WebPublicURL)
		if err != nil {
			return "", "", err
		}
		return TargetPath, norm, nil
	case TargetProduct:
		key := strings.TrimSpace(targetKey)
		if key == "" {
			return "", "", gorm.ErrRecordNotFound
		}
		var prod models.Product
		if err := h.db.Select("id").Where("id = ?", key).First(&prod).Error; err != nil {
			return "", "", err
		}
		return TargetProduct, prod.ID, nil
	default:
		return "", "", gorm.ErrInvalidData
	}
}

func (h *Handler) AdminCreateConfig(w http.ResponseWriter, r *http.Request) {
	var input struct {
		Locale     string  `json:"locale"`
		TargetKind string  `json:"targetKind"`
		TargetKey  string  `json:"targetKey"`
		Draft      Payload `json:"draft"`
	}
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		errors.WriteJSON(w, r, errors.BadRequest("INVALID_JSON", "Dữ liệu JSON không hợp lệ"))
		return
	}
	locale := strings.TrimSpace(input.Locale)
	if locale == "" {
		locale = "vi-VN"
	}
	if locale != "vi-VN" && locale != "en-US" {
		errors.WriteJSON(w, r, errors.BadRequest("INVALID_LOCALE", "Ngôn ngữ chỉ hỗ trợ vi-VN hoặc en-US"))
		return
	}

	kind, key, err := h.resolveTarget(input.TargetKind, input.TargetKey)
	if err != nil {
		errors.WriteJSON(w, r, errors.BadRequest("INVALID_TARGET", "Đích cấu hình không hợp lệ hoặc sản phẩm không tồn tại: "+err.Error()))
		return
	}

	if err := NormalizeAndValidatePayload(&input.Draft, h.cfg.WebPublicURL, false); err != nil {
		errors.WriteJSON(w, r, errors.Unprocessable("VALIDATION_ERROR", err.Error()))
		return
	}

	// Check uniqueness for (locale, target_kind, target_key)
	var duplicate models.AssistantConfig
	if err := h.db.Where("locale = ? AND target_kind = ? AND target_key = ?", locale, kind, key).First(&duplicate).Error; err == nil {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusConflict)
		_ = json.NewEncoder(w).Encode(map[string]any{
			"error": map[string]any{
				"code":       "DUPLICATE_TARGET",
				"message":    "Đã tồn tại cấu hình trợ lý cho đích và ngôn ngữ này.",
				"existingId": duplicate.ID,
			},
		})
		return
	}

	draftBytes, _ := json.Marshal(input.Draft)
	user := identity.GetUserFromContext(r.Context())
	var actorID, actorEmail *string
	if user != nil {
		actorID = &user.ID
		actorEmail = &user.Email
	}

	row := models.AssistantConfig{
		ID:             id.New(),
		Locale:         locale,
		TargetKind:     kind,
		TargetKey:      key,
		DraftJSON:      string(draftBytes),
		Revision:       1,
		UpdatedBy:      actorID,
		UpdatedByEmail: actorEmail,
	}

	if err := h.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(&row).Error; err != nil {
			return err
		}
		return identity.AuditContentWrite(tx, r.Context(), "create", "assistant_config", row.ID)
	}); err != nil {
		errors.WriteJSON(w, r, errors.Internal("Không thể tạo cấu hình trợ lý"))
		return
	}

	prodMap := h.loadProductMap([]models.AssistantConfig{row})
	w.WriteHeader(http.StatusCreated)
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{"data": h.toAdminDTO(row, prodMap)})
}

func (h *Handler) AdminUpdateConfig(w http.ResponseWriter, r *http.Request) {
	cfgID := chi.URLParam(r, "id")
	var row models.AssistantConfig
	if err := h.db.Where("id = ?", cfgID).First(&row).Error; err != nil {
		errors.WriteJSON(w, r, errors.NotFound("Không tìm thấy cấu hình trợ lý"))
		return
	}

	var input struct {
		Revision int     `json:"revision"`
		Draft    Payload `json:"draft"`
	}
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		errors.WriteJSON(w, r, errors.BadRequest("INVALID_JSON", "Dữ liệu JSON không hợp lệ"))
		return
	}

	// Optimistic concurrency check on revision
	if input.Revision > 0 && input.Revision != row.Revision {
		prodMap := h.loadProductMap([]models.AssistantConfig{row})
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusConflict)
		_ = json.NewEncoder(w).Encode(map[string]any{
			"error": map[string]any{
				"code":    "REVISION_CONFLICT",
				"message": "Cấu hình đã được chỉnh sửa bởi phiên khác. Hãy tải lại phiên bản mới để đối chiếu.",
				"latest":  h.toAdminDTO(row, prodMap),
			},
		})
		return
	}

	if err := NormalizeAndValidatePayload(&input.Draft, h.cfg.WebPublicURL, false); err != nil {
		errors.WriteJSON(w, r, errors.Unprocessable("VALIDATION_ERROR", err.Error()))
		return
	}

	draftBytes, _ := json.Marshal(input.Draft)
	user := identity.GetUserFromContext(r.Context())
	if user != nil {
		row.UpdatedBy = &user.ID
		row.UpdatedByEmail = &user.Email
	}
	row.DraftJSON = string(draftBytes)
	row.Revision++

	if err := h.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Save(&row).Error; err != nil {
			return err
		}
		return identity.AuditContentWrite(tx, r.Context(), "update", "assistant_config", row.ID)
	}); err != nil {
		errors.WriteJSON(w, r, errors.Internal("Không thể lưu bản nháp"))
		return
	}

	prodMap := h.loadProductMap([]models.AssistantConfig{row})
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{"data": h.toAdminDTO(row, prodMap)})
}

func (h *Handler) AdminPublishConfig(w http.ResponseWriter, r *http.Request) {
	cfgID := chi.URLParam(r, "id")
	var row models.AssistantConfig
	if err := h.db.Where("id = ?", cfgID).First(&row).Error; err != nil {
		errors.WriteJSON(w, r, errors.NotFound("Không tìm thấy cấu hình trợ lý"))
		return
	}

	var draft Payload
	if err := json.Unmarshal([]byte(row.DraftJSON), &draft); err != nil {
		errors.WriteJSON(w, r, errors.Unprocessable("INVALID_DRAFT", "Dữ liệu bản nháp không hợp lệ"))
		return
	}
	if err := NormalizeAndValidatePayload(&draft, h.cfg.WebPublicURL, true); err != nil {
		errors.WriteJSON(w, r, errors.Unprocessable("VALIDATION_ERROR", err.Error()))
		return
	}

	cleanBytes, _ := json.Marshal(draft)
	cleanStr := string(cleanBytes)
	now := time.Now().UTC()

	user := identity.GetUserFromContext(r.Context())
	if user != nil {
		row.UpdatedBy = &user.ID
		row.UpdatedByEmail = &user.Email
	}
	row.DraftJSON = cleanStr
	row.PublishedJSON = &cleanStr
	row.PublishedAt = &now
	row.Revision++

	if err := h.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Save(&row).Error; err != nil {
			return err
		}
		return identity.AuditContentWrite(tx, r.Context(), "publish", "assistant_config", row.ID)
	}); err != nil {
		errors.WriteJSON(w, r, errors.Internal("Không thể xuất bản cấu hình trợ lý"))
		return
	}

	h.notifyPathRevalidate(row)
	prodMap := h.loadProductMap([]models.AssistantConfig{row})
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{"data": h.toAdminDTO(row, prodMap)})
}

func (h *Handler) AdminUnpublishConfig(w http.ResponseWriter, r *http.Request) {
	cfgID := chi.URLParam(r, "id")
	var row models.AssistantConfig
	if err := h.db.Where("id = ?", cfgID).First(&row).Error; err != nil {
		errors.WriteJSON(w, r, errors.NotFound("Không tìm thấy cấu hình trợ lý"))
		return
	}

	user := identity.GetUserFromContext(r.Context())
	if user != nil {
		row.UpdatedBy = &user.ID
		row.UpdatedByEmail = &user.Email
	}
	row.PublishedJSON = nil
	row.PublishedAt = nil
	row.Revision++

	if err := h.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Save(&row).Error; err != nil {
			return err
		}
		return identity.AuditContentWrite(tx, r.Context(), "unpublish", "assistant_config", row.ID)
	}); err != nil {
		errors.WriteJSON(w, r, errors.Internal("Không thể gỡ xuất bản"))
		return
	}

	h.notifyPathRevalidate(row)
	prodMap := h.loadProductMap([]models.AssistantConfig{row})
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{"data": h.toAdminDTO(row, prodMap)})
}

func (h *Handler) AdminDeleteConfig(w http.ResponseWriter, r *http.Request) {
	cfgID := chi.URLParam(r, "id")
	var row models.AssistantConfig
	if err := h.db.Where("id = ?", cfgID).First(&row).Error; err != nil {
		errors.WriteJSON(w, r, errors.NotFound("Không tìm thấy cấu hình trợ lý"))
		return
	}

	if err := h.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Delete(&row).Error; err != nil {
			return err
		}
		return identity.AuditContentWrite(tx, r.Context(), "delete", "assistant_config", row.ID)
	}); err != nil {
		errors.WriteJSON(w, r, errors.Internal("Không thể xóa cấu hình"))
		return
	}

	h.notifyPathRevalidate(row)
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{"data": map[string]bool{"success": true}})
}

func (h *Handler) notifyPathRevalidate(row models.AssistantConfig) {
	path := "/"
	if row.TargetKind == TargetPath && row.TargetKey != "" {
		path = row.TargetKey
	} else if row.TargetKind == TargetProduct || row.TargetKind == TargetProductDetail {
		path = "/san-pham"
	}
	seoauto.NotifyRevalidateAsync(h.cfg, seoauto.OutboxEvent{
		EventType:        "ContentUpdated",
		ResourceType:     "page",
		ResourceID:       row.ID,
		CanonicalPath:    path,
		PublicationState: "published",
	})
}
