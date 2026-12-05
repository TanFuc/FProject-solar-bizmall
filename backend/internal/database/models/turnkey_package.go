package models

import "time"

// TurnkeyPackage represents an Admin-managed turnkey solar installation package grouped by electricity bill tier.
type TurnkeyPackage struct {
	English           *EnglishContent `gorm:"serializer:json;type:text" json:"english,omitempty"`
	ID                string          `gorm:"primaryKey;type:varchar(64)" json:"id"`
	Slug              string    `gorm:"type:varchar(150);not null;uniqueIndex" json:"slug"`
	BillTier          string    `gorm:"type:varchar(40);not null;index" json:"billTier"`
	BillLabel         string    `gorm:"type:varchar(80);not null" json:"billLabel"`
	SystemType        string    `gorm:"type:varchar(24);not null;default:'on_grid'" json:"systemType"` // on_grid | hybrid
	BadgeLabel        string    `gorm:"type:varchar(60);not null" json:"badgeLabel"`
	Title             string    `gorm:"type:varchar(220);not null" json:"title"`
	PriceVND          int64     `gorm:"not null;default:0" json:"priceVnd"`
	CapacityLabel     string    `gorm:"type:varchar(80);not null" json:"capacityLabel"`
	DailyYield        string    `gorm:"type:varchar(80);not null" json:"dailyYield"`
	MonthlySavings    string    `gorm:"type:varchar(80);not null" json:"monthlySavings"`
	PaybackYears      string    `gorm:"type:varchar(60);not null" json:"paybackYears"`
	Lifespan          string    `gorm:"type:varchar(40);not null;default:'25+ năm'" json:"lifespan"`
	LegalNote         string    `gorm:"type:varchar(255);not null;default:''" json:"legalNote"`
	ConfigDetailsJSON string    `gorm:"type:text;not null" json:"configDetailsJson"`
	MonthlyYieldJSON  string    `gorm:"type:text;not null" json:"monthlyYieldJson"`
	PaybackCurveJSON  string    `gorm:"type:text;not null" json:"paybackCurveJson"`
	CertNote          string    `gorm:"type:text;not null" json:"certNote"`
	SortOrder         int       `gorm:"not null;default:0" json:"sortOrder"`
	Status            string    `gorm:"type:varchar(24);not null;default:'published'" json:"status"`
	CreatedAt         time.Time `json:"createdAt"`
	UpdatedAt         time.Time `json:"updatedAt"`
}

func (TurnkeyPackage) TableName() string {
	return "turnkey_packages"
}
