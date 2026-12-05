package models

import (
	"encoding/json"
	"strings"
)

// EnglishContent stores an optional English edition of a record.
// Shared media, identifiers, slugs, pricing, and technical metadata stay on the source record.
type EnglishContent struct {
	BenefitsText  string `json:"benefitsText,omitempty"`
	EquipmentText string `json:"equipmentText,omitempty"`
	ProcessText   string `json:"processText,omitempty"`
	Title         string `json:"title,omitempty"`
	Summary       string `json:"summary,omitempty"`
	Body          string `json:"body,omitempty"`
	Subtitle      string `json:"subtitle,omitempty"`
	Capacity      string `json:"capacity,omitempty"`
	Savings       string `json:"savings,omitempty"`
	ROI           string `json:"roi,omitempty"`
	Warranty      string `json:"warranty,omitempty"`
	Origin        string `json:"origin,omitempty"`
	Revenue       string `json:"revenue,omitempty"`
	Markets       string `json:"markets,omitempty"`
	DailyYield    string `json:"dailyYield,omitempty"`
	Lifespan      string `json:"lifespan,omitempty"`
	LegalNote     string `json:"legalNote,omitempty"`
	CertNote      string `json:"certNote,omitempty"`
	BadgeLabel    string `json:"badgeLabel,omitempty"`
	ConfigDetails string `json:"configDetails,omitempty"`
}

func (c *EnglishContent) Available() bool {
	if c == nil {
		return false
	}
	return strings.TrimSpace(c.Title) != "" ||
		strings.TrimSpace(c.Summary) != "" ||
		strings.TrimSpace(c.Body) != "" ||
		strings.TrimSpace(c.Subtitle) != "" ||
		strings.TrimSpace(c.Origin) != "" ||
		strings.TrimSpace(c.Markets) != "" ||
		strings.TrimSpace(c.ConfigDetails) != ""
}

func LocalizedText(fallback string, translation string) string {
	if strings.TrimSpace(translation) == "" {
		return fallback
	}
	return translation
}

// ResolveLocalized picks the preferred language value and falls back bi-directionally (EN <-> VI).
func ResolveLocalized(locale string, viVal string, enVal string) string {
	viTrim := strings.TrimSpace(viVal)
	enTrim := strings.TrimSpace(enVal)
	if viTrim == "" && enTrim == "" {
		return ""
	}
	if locale == "en-US" {
		if enTrim != "" {
			return enVal
		}
		return viVal
	}
	if viTrim != "" {
		return viVal
	}
	return enVal
}

func (c *EnglishContent) ContentBody() string {
	if c == nil {
		return ""
	}
	return c.Body
}

func (c *EnglishContent) BodyJSON(fallback string) string {
	if c == nil || strings.TrimSpace(c.Body) == "" {
		return fallback
	}
	var document struct {
		Type string `json:"type"`
	}
	if json.Unmarshal([]byte(c.Body), &document) == nil && document.Type == "doc" {
		return c.Body
	}
	encoded, err := json.Marshal(struct {
		Content string `json:"content"`
	}{Content: c.Body})
	if err != nil {
		return fallback
	}
	return string(encoded)
}

func (c *EnglishContent) ConfigDetailsJSON(fallback string) string {
	if c == nil || strings.TrimSpace(c.ConfigDetails) == "" {
		return fallback
	}
	trimmed := strings.TrimSpace(c.ConfigDetails)
	if strings.HasPrefix(trimmed, "[") && json.Valid([]byte(trimmed)) {
		return trimmed
	}
	lines := strings.Split(trimmed, "\n")
	items := make([]string, 0, len(lines))
	for _, line := range lines {
		if s := strings.TrimSpace(line); s != "" {
			items = append(items, s)
		}
	}
	if len(items) == 0 {
		return fallback
	}
	b, err := json.Marshal(items)
	if err != nil {
		return fallback
	}
	return string(b)
}
