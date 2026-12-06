package cms

import (
	"regexp"
	"strings"
)

var phoneCleanRegex = regexp.MustCompile(`[^0-9+]`)

// NormalizePhone converts phone numbers to clean E.164-style string
func NormalizePhone(input string) string {
	cleaned := phoneCleanRegex.ReplaceAllString(input, "")
	if strings.HasPrefix(cleaned, "0") {
		// Convert VN 09... to +849...
		return "+84" + cleaned[1:]
	}
	if !strings.HasPrefix(cleaned, "+") && len(cleaned) >= 9 {
		return "+" + cleaned
	}
	return cleaned
}

// ValidateZaloTarget ensures Zalo URL is valid format
func ValidateZaloTarget(target string) string {
	trimmed := strings.TrimSpace(target)
	if strings.HasPrefix(trimmed, "https://zalo.me/") {
		return trimmed
	}
	phone := NormalizePhone(trimmed)
	phoneNum := strings.TrimPrefix(phone, "+84")
	if phoneNum != "" {
		return "https://zalo.me/0" + phoneNum
	}
	return "https://zalo.me/" + trimmed
}

type SiteShellDTO struct {
	EnglishLabels map[string]string   `json:"englishLabels,omitempty"`
	Brand         BrandDTO            `json:"brand"`
	UtilityBar    UtilityBarDTO       `json:"utilityBar"`
	Navigation    []NavigationNodeDTO `json:"navigation"`
	Footer        FooterDTO           `json:"footer"`
	MobileActions []MobileActionDTO   `json:"mobileActions"`
	Theme         ThemeDTO            `json:"theme"`
	SocialDock    []ChannelDTO        `json:"socialDock"`
}

type BrandDTO struct {
	Name string  `json:"name"`
	Logo LogoDTO `json:"logo"`
}

type LogoDTO struct {
	URL string `json:"url"`
	Alt string `json:"alt"`
}

type UtilityBarDTO struct {
	Visible     bool        `json:"visible"`
	Branches    []BranchDTO `json:"branches"`
	ShowHotline bool        `json:"showHotline"`
	ShowEmail   bool        `json:"showEmail"`
	Hotline     string      `json:"hotline,omitempty"`
	Email       string      `json:"email,omitempty"`
}

type BranchEnglishContent struct {
	Name          string `json:"name,omitempty"`
	ProvinceName  string `json:"provinceName,omitempty"`
	StreetAddress string `json:"streetAddress,omitempty"`
	AboutSummary  string `json:"aboutSummary,omitempty"`
	AboutContent  string `json:"aboutContent,omitempty"`
}

type BranchDTO struct {
	ID             string                `json:"id"`
	Code           string                `json:"code"`
	Slug           string                `json:"slug"`
	Name           string                `json:"name"`
	IsHeadquarters bool                  `json:"isHeadquarters"`
	ProvinceName   string                `json:"provinceName,omitempty"`
	StreetAddress  string                `json:"streetAddress"`
	Phone          string                `json:"phone,omitempty"`
	Email          string                `json:"email,omitempty"`
	Zalo           string                `json:"zalo,omitempty"`
	Hours          any                   `json:"hours,omitempty"`
	HoursJSON      string                `json:"hoursJson,omitempty"`
	MapEmbedURL    string                `json:"mapEmbedUrl,omitempty"`
	ImageURL       string                `json:"imageUrl,omitempty"`
	VideoURL       string                `json:"videoUrl,omitempty"`
	AboutSummary   string                `json:"aboutSummary,omitempty"`
	AboutContent   string                `json:"aboutContent,omitempty"`
	EnglishJSON    string                `json:"englishJson,omitempty"`
	English        *BranchEnglishContent `json:"english,omitempty"`
	GeoLat         *float64              `json:"geoLat,omitempty"`
	GeoLng         *float64              `json:"geoLng,omitempty"`
	IsActive       bool                  `json:"isActive"`
	SortOrder      int                   `json:"sortOrder"`
	Channels       []ChannelDTO          `json:"channels"`
}

type ChannelDTO struct {
	ID          string  `json:"id"`
	BranchID    *string `json:"branchId,omitempty"`
	Type        string  `json:"type"`
	Label       string  `json:"label"`
	Target      string  `json:"target"`
	Formatted   string  `json:"formatted"`
	SortOrder   int     `json:"sortOrder"`
	Enabled     bool    `json:"enabled"`
	IsActive    bool    `json:"isActive"`
	Icon        string  `json:"icon,omitempty"`
	AccentColor string  `json:"accentColor,omitempty"`
}

type NavigationNodeDTO struct {
	ID          string              `json:"id"`
	Label       string              `json:"label"`
	Description *string             `json:"description,omitempty"`
	ImageURL    *string             `json:"imageUrl,omitempty"`
	PriceText   *string             `json:"priceText,omitempty"`
	QuoteVND    *int64              `json:"quoteVnd,omitempty"`
	TargetKind  string              `json:"targetKind"`
	TargetRef   *string             `json:"targetRef,omitempty"`
	ExternalURL *string             `json:"externalUrl,omitempty"`
	SortOrder   int                 `json:"sortOrder"`
	Visibility  string              `json:"visibility"`
	Children    []NavigationNodeDTO `json:"children,omitempty"`
}

type FooterDTO struct {
	Groups      any          `json:"groups"`
	Branches    []BranchDTO  `json:"branches"`
	LegalText   string       `json:"legalText"`
	SocialLinks []ChannelDTO `json:"socialLinks"`
}

type MobileActionDTO struct {
	Key    string    `json:"key"`
	Label  string    `json:"label"`
	Icon   string    `json:"icon,omitempty"`
	Target CtaTarget `json:"target"`
}

type ThemeDTO struct {
	Primary string `json:"primary"`
	Navy    string `json:"navy"`
	Accent  string `json:"accent"`
	Fonts   string `json:"fonts"`
	Radius  string `json:"radius"`
}
