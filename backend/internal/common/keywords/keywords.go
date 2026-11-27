package keywords

import (
	"bmsolar-backend/internal/common/slug"
	"bmsolar-backend/internal/database/models"
	"encoding/json"
	"regexp"
	"strings"
	"unicode"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

var markup = regexp.MustCompile(`<[^>]+>`)

// Save replaces generated suggestions only. Editors' SEO metadata stays separate.
func Save(tx *gorm.DB, kind, id string, phrases ...string) error {
	terms, tags := []string{}, []string{}
	seen := make(map[string]bool)
	for _, phrase := range phrases {
		for _, part := range strings.FieldsFunc(markup.ReplaceAllString(phrase, " "), func(r rune) bool {
			return r == '\n' || r == ';' || r == '!' || r == '?'
		}) {
			part = strings.Join(strings.Fields(part), " ")
			if part == "" || len([]rune(part)) > 120 || strings.Contains(part, "://") {
				continue
			}
			key := slug.Make(part)
			if key == "untitled" || seen[key] {
				continue
			}
			seen[key] = true
			terms = append(terms, part)
			var tag strings.Builder
			tag.WriteByte('#')
			for _, word := range strings.Split(key, "-") {
				if word != "" {
					tag.WriteRune(unicode.ToUpper(rune(word[0])))
					tag.WriteString(word[1:])
				}
			}
			tags = append(tags, tag.String())
			if len(terms) == 12 {
				break
			}
		}
		if len(terms) == 12 {
			break
		}
	}
	title := ""
	if len(phrases) > 0 {
		title = string([]rune(phrases[0])[:min(255, len([]rune(phrases[0])))])
	}
	row := models.KeywordSuggestion{EntityKind: kind, EntityID: id, Title: title, Keywords: terms, Hashtags: tags}
	return tx.Clauses(clause.OnConflict{
		Columns:   []clause.Column{{Name: "entity_kind"}, {Name: "entity_id"}},
		DoUpdates: clause.AssignmentColumns([]string{"title", "keywords", "hashtags", "updated_at"}),
	}).Create(&row).Error
}

func Optional(value *string) string {
	if value == nil {
		return ""
	}
	return *value
}

// Document extracts editorial text from a CMS revision or rich-text document.
func Document(raw string) string {
	if !json.Valid([]byte(raw)) {
		return raw
	}
	var text []string
	var walk func(json.RawMessage)
	walk = func(node json.RawMessage) {
		var value string
		if json.Unmarshal(node, &value) == nil {
			text = append(text, value)
			return
		}
		var children []json.RawMessage
		if json.Unmarshal(node, &children) == nil {
			for _, child := range children {
				walk(child)
			}
			return
		}
		var fields map[string]json.RawMessage
		if json.Unmarshal(node, &fields) != nil {
			return
		}
		if string(fields["enabled"]) == "false" {
			return
		}
		for _, key := range []string{"title", "headline", "subtitle", "summary", "description", "text", "data", "content", "slides", "items", "document"} {
			walk(fields[key])
		}
	}
	walk(json.RawMessage(raw))
	return strings.Join(text, "\n")
}
