package cms

import (
	"encoding/json"
	"net/http"
	"net/url"
	"strings"

	"bmsolar-backend/internal/common/errors"
	"bmsolar-backend/internal/common/id"
	"bmsolar-backend/internal/common/seoauto"
	"bmsolar-backend/internal/database/models"
	"bmsolar-backend/internal/modules/identity"
	"github.com/go-chi/chi/v5"
	"gorm.io/gorm"
)

func mainNavigation(db *gorm.DB) *gorm.DB {
	return db.Where("menu_key = ? AND locale = ?", "main_header", "vi-VN")
}

func (h *Handler) GetNavigation(w http.ResponseWriter, r *http.Request) {
	items := []models.NavigationItem{}
	if err := h.db.Where("menu_id IN (?)", mainNavigation(h.db.Model(&models.NavigationMenu{})).Select("id")).Order("sort_order, id").Find(&items).Error; err != nil {
		errors.WriteJSON(w, r, errors.Internal("Failed to read navigation"))
		return
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{"data": buildNavigationTree(items, nil)})
}

func (h *Handler) CreateNavigationItem(w http.ResponseWriter, r *http.Request) {
	h.saveNavigationItem(w, r, "")
}
func (h *Handler) UpdateNavigationItem(w http.ResponseWriter, r *http.Request) {
	h.saveNavigationItem(w, r, chi.URLParam(r, "id"))
}

func (h *Handler) saveNavigationItem(w http.ResponseWriter, r *http.Request, itemID string) {
	var input struct {
		Label       string
		Description string
		ImageURL    string
		PriceText   string
		QuoteVND    *int64 `json:"quoteVnd"`
		Href        string
		TargetRef   string
		ExternalURL string
		ParentID    *string
		SortOrder   int
		Visibility  string
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 8192)).Decode(&input); err != nil {
		errors.WriteJSON(w, r, errors.BadRequest("INVALID_JSON", "Invalid navigation item"))
		return
	}
	input.ImageURL = strings.TrimSpace(input.ImageURL)
	if input.ImageURL != "" {
		image, err := url.Parse(input.ImageURL)
		if err != nil || len(input.ImageURL) > 500 || strings.Contains(input.ImageURL, "\\") ||
			!(image.Scheme == "https" && image.Host != "" && image.User == nil ||
				strings.HasPrefix(input.ImageURL, "/") && !strings.HasPrefix(input.ImageURL, "//")) {
			errors.WriteJSON(w, r, errors.BadRequest("INVALID_IMAGE", "Provide an HTTPS image or a local image path"))
			return
		}
	}
	input.Label = strings.TrimSpace(input.Label)
	href := strings.TrimSpace(input.Href)
	if href == "" {
		href = strings.TrimSpace(input.TargetRef)
	}
	if href == "" {
		href = strings.TrimSpace(input.ExternalURL)
	}
	target, err := url.Parse(href)
	if input.QuoteVND != nil && (*input.QuoteVND < 0 || *input.QuoteVND > 100000000000000) {
		errors.WriteJSON(w, r, errors.BadRequest("INVALID_QUOTE", "Invalid indicative quote"))
		return
	}
	if err != nil || input.Label == "" || len([]rune(input.Label)) > 100 || len([]rune(input.Description)) > 255 || len([]rune(input.PriceText)) > 100 ||
		strings.Contains(target.Path, "\\") {
		errors.WriteJSON(w, r, errors.BadRequest("INVALID_NAVIGATION", "Provide a label and a valid link"))
		return
	}
	internal := strings.HasPrefix(href, "/") && !strings.HasPrefix(target.Path, "//") && target.Host == "" && len(href) <= 300
	external := target.Scheme == "https" && target.Host != "" && target.User == nil && len(href) <= 500
	if !internal && !external {
		errors.WriteJSON(w, r, errors.BadRequest("INVALID_NAVIGATION", "Use an internal route or an HTTPS URL"))
		return
	}
	visibility := strings.TrimSpace(input.Visibility)
	if visibility != "" && visibility != "all" && visibility != "hidden" {
		errors.WriteJSON(w, r, errors.BadRequest("INVALID_VISIBILITY", "Visibility must be 'all' or 'hidden'"))
		return
	}
	var invalid bool
	var item models.NavigationItem
	err = h.db.Transaction(func(tx *gorm.DB) error {
		var menu models.NavigationMenu
		if err := mainNavigation(tx).Attrs(models.NavigationMenu{ID: id.New(), MenuKey: "main_header", Locale: "vi-VN", Status: "published"}).FirstOrCreate(&menu).Error; err != nil {
			return err
		}
		if itemID == "" {
			item = models.NavigationItem{ID: id.New(), MenuID: menu.ID, Visibility: "all"}
		} else if err := tx.First(&item, "id = ? AND menu_id = ?", itemID, menu.ID).Error; err != nil {
			return err
		}
		if input.ParentID != nil {
			var parent models.NavigationItem
			if err := tx.First(&parent, "id = ? AND menu_id = ?", *input.ParentID, menu.ID).Error; err != nil {
				return err
			}
			var children int64
			if err := tx.Model(&models.NavigationItem{}).Where("parent_id = ?", item.ID).Count(&children).Error; err != nil {
				return err
			}
			moving := item.ParentID == nil || *item.ParentID != parent.ID
			for depth := 1; ; depth++ {
				if parent.ID == item.ID || depth >= 4 || (moving && children != 0) {
					invalid = true
					return gorm.ErrInvalidData
				}
				if parent.ParentID == nil {
					break
				}
				parentID := *parent.ParentID
				parent = models.NavigationItem{}
				if err := tx.First(&parent, "id = ? AND menu_id = ?", parentID, menu.ID).Error; err != nil {
					return err
				}
			}
		}
		item.Label, item.Description, item.SortOrder, item.ParentID = input.Label, &input.Description, input.SortOrder, input.ParentID
		if visibility != "" {
			item.Visibility = visibility
		}
		item.ImageURL = &input.ImageURL
		item.PriceText = &input.PriceText
		if input.QuoteVND != nil {
			item.QuoteVND = input.QuoteVND
		}
		item.TargetKind, item.TargetRef, item.ExternalURL = "internalRoute", &href, nil
		if external {
			item.TargetKind, item.TargetRef, item.ExternalURL = "externalUrl", nil, &href
		}
		if err := tx.Save(&item).Error; err != nil {
			return err
		}
		return identity.AuditContentWrite(tx, r.Context(), "save", "navigation_item", item.ID)
	})
	if err != nil {
		if invalid {
			errors.WriteJSON(w, r, errors.BadRequest("INVALID_PARENT", "Select a valid parent within the four-level menu"))
			return
		}
		if err == gorm.ErrRecordNotFound {
			errors.WriteJSON(w, r, errors.NotFound("Navigation item not found"))
			return
		}
		errors.WriteJSON(w, r, errors.Internal("Failed to save navigation"))
		return
	}
	seoauto.NotifyRevalidateAsync(h.cfg, seoauto.OutboxEvent{
		EventType:        "ContentUpdated",
		ResourceType:     "page",
		ResourceID:       item.ID,
		CanonicalPath:    "/",
		PublicationState: "published",
	})
	w.Header().Set("Content-Type", "application/json")
	if itemID == "" {
		w.WriteHeader(http.StatusCreated)
	}
	_ = json.NewEncoder(w).Encode(map[string]any{"data": item})
}

func (h *Handler) DeleteNavigationItem(w http.ResponseWriter, r *http.Request) {
	itemID := chi.URLParam(r, "id")
	err := h.db.Transaction(func(tx *gorm.DB) error {
		var item models.NavigationItem
		menu := mainNavigation(tx.Model(&models.NavigationMenu{})).Select("id")
		if err := tx.First(&item, "id = ? AND menu_id IN (?)", itemID, menu).Error; err != nil {
			return err
		}
		levels := [][]string{{itemID}}
		for len(levels) < 4 {
			var descendants []string
			if err := tx.Model(&models.NavigationItem{}).Where("menu_id = ? AND parent_id IN ?", item.MenuID, levels[len(levels)-1]).Pluck("id", &descendants).Error; err != nil {
				return err
			}
			if len(descendants) == 0 {
				break
			}
			levels = append(levels, descendants)
		}
		for i := len(levels) - 1; i >= 0; i-- {
			if err := tx.Delete(&models.NavigationItem{}, "menu_id = ? AND id IN ?", item.MenuID, levels[i]).Error; err != nil {
				return err
			}
		}
		return identity.AuditContentWrite(tx, r.Context(), "delete", "navigation_item", item.ID)
	})
	if err != nil {
		errors.WriteJSON(w, r, errors.Internal("Failed to delete navigation"))
		return
	}
	seoauto.NotifyRevalidateAsync(h.cfg, seoauto.OutboxEvent{
		EventType:        "ContentUpdated",
		ResourceType:     "page",
		ResourceID:       itemID,
		CanonicalPath:    "/",
		PublicationState: "published",
	})
	w.WriteHeader(http.StatusNoContent)
}
