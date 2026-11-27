package models

import "time"

type KeywordSuggestion struct {
	EntityKind string    `gorm:"primaryKey;size:50" json:"entityKind"`
	EntityID   string    `gorm:"primaryKey;size:26" json:"entityId"`
	Title      string    `gorm:"size:255" json:"title"`
	Keywords   []string  `gorm:"serializer:json;type:text" json:"keywords"`
	Hashtags   []string  `gorm:"serializer:json;type:text" json:"hashtags"`
	UpdatedAt  time.Time `json:"updatedAt"`
}
