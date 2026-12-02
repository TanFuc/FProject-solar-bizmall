package models

import "time"

// AssistantConfig stores draft and published guidance configurations for Trợ lý BM SOLAR.
// Scopes: site, path, product_detail, product (where target_key is stable product ID).
type AssistantConfig struct {
	ID             string     `gorm:"primaryKey;type:varchar(64)" json:"id"`
	Locale         string     `gorm:"type:varchar(16);not null;default:'vi-VN';uniqueIndex:idx_assistant_scope_target" json:"locale"`
	TargetKind     string     `gorm:"type:varchar(32);not null;uniqueIndex:idx_assistant_scope_target" json:"targetKind"`
	TargetKey      string     `gorm:"type:varchar(255);not null;default:'';uniqueIndex:idx_assistant_scope_target" json:"targetKey"`
	DraftJSON      string     `gorm:"type:text;not null" json:"draftJson"`
	PublishedJSON  *string    `gorm:"type:text" json:"publishedJson,omitempty"`
	Revision       int        `gorm:"not null;default:1" json:"revision"`
	PublishedAt    *time.Time `json:"publishedAt,omitempty"`
	UpdatedBy      *string    `gorm:"type:varchar(64)" json:"updatedBy,omitempty"`
	UpdatedByEmail *string    `gorm:"type:varchar(255)" json:"updatedByEmail,omitempty"`
	CreatedAt      time.Time  `json:"createdAt"`
	UpdatedAt      time.Time  `json:"updatedAt"`
}

func (AssistantConfig) TableName() string {
	return "assistant_configs"
}
