package seo

import (
	"encoding/xml"
	"fmt"
	"net/http"
	"strings"
	"time"

	"bmsolar-backend/internal/common/seoauto"
	"bmsolar-backend/internal/config"
	"bmsolar-backend/internal/database/models"

	"gorm.io/gorm"
)

type URL struct {
	XMLName    xml.Name `xml:"url"`
	Loc        string   `xml:"loc"`
	LastMod    string   `xml:"lastmod,omitempty"`
	ChangeFreq string   `xml:"changefreq,omitempty"`
	Priority   string   `xml:"priority,omitempty"`
}

type URLSet struct {
	XMLName xml.Name `xml:"urlset"`
	XMLNS   string   `xml:"xmlns,attr"`
	URLs    []URL    `xml:"url"`
}

// GenerateSitemap builds dynamic XML sitemap containing only canonical published indexable pages (deduplicated).
func GenerateSitemap(db *gorm.DB, cfg *config.Config) ([]byte, error) {
	baseURL := seoauto.SanitizePublicBaseURL(cfg.WebPublicURL)
	now := time.Now().UTC().Format("2006-01-02")

	urls := make([]URL, 0)
	seen := make(map[string]bool)
	addURL := func(loc, lastmod, changefreq, priority string) {
		loc = strings.TrimRight(loc, "/")
		if loc == "" {
			loc = baseURL
		}
		if seen[loc] {
			return
		}
		seen[loc] = true
		urls = append(urls, URL{
			Loc:        loc,
			LastMod:    lastmod,
			ChangeFreq: changefreq,
			Priority:   priority,
		})
	}

	// Core static & turnkey service pages
	staticRoutes := []struct {
		Path       string
		ChangeFreq string
		Priority   string
	}{
		{"/", "daily", "1.0"},
		{"/en", "daily", "0.9"},
		{"/gioi-thieu", "monthly", "0.8"},
		{"/giai-phap", "weekly", "0.9"},
		{"/gia-lap-tron-goi", "weekly", "0.9"},
		{"/gia-lap-tron-goi/ho-gia-dinh", "monthly", "0.8"},
		{"/gia-lap-tron-goi/doanh-nghiep", "monthly", "0.8"},
		{"/gia-lap-tron-goi/nha-xuong", "monthly", "0.8"},
		{"/gia-lap-tron-goi/bom-nuoc-nang-luong-mat-troi", "monthly", "0.8"},
		{"/gia-lap-tron-goi/van-hanh-va-bao-tri", "monthly", "0.8"},
		{"/gia-lap-tron-goi/ve-sinh-va-kiem-tra", "monthly", "0.8"},
		{"/gia-thiet-bi", "weekly", "0.8"},
		{"/san-pham", "daily", "0.9"},
		{"/dia-diem", "weekly", "0.8"},
		{"/tin-tuc", "daily", "0.8"},
		{"/lien-he", "monthly", "0.7"},
	}

	for _, sr := range staticRoutes {
		loc := baseURL
		if sr.Path != "/" {
			loc += sr.Path
		}
		addURL(loc, now, sr.ChangeFreq, sr.Priority)
	}

	// Published dynamic CMS pages
	var pages []models.Page
	db.Where("publication_state = ? AND locale = ?", "published", "vi-VN").Find(&pages)
	for _, p := range pages {
		slugPath := strings.TrimLeft(strings.TrimSpace(p.RouteSlug), "/")
		if slugPath == "" || slugPath == "du-an" || strings.HasPrefix(slugPath, "du-an/") {
			continue
		}
		addURL(fmt.Sprintf("%s/%s", baseURL, slugPath), p.UpdatedAt.Format("2006-01-02"), "weekly", "0.8")
	}

	// Published solutions
	var solutions []models.Solution
	db.Where("status = 'published'").Find(&solutions)
	for _, sol := range solutions {
		if sol.Slug != "" {
			addURL(fmt.Sprintf("%s/giai-phap/%s", baseURL, sol.Slug), sol.UpdatedAt.Format("2006-01-02"), "monthly", "0.8")
		}
	}

	// Published products
	var products []models.Product
	db.Where("status = 'published'").Find(&products)
	for _, prod := range products {
		lastmod := prod.UpdatedAt.Format("2006-01-02")
		if prod.PublishedAt != nil {
			lastmod = prod.PublishedAt.Format("2006-01-02")
		}
		addURL(fmt.Sprintf("%s/san-pham/%s", baseURL, prod.Slug), lastmod, "weekly", "0.8")
	}

	// Active branch about pages
	var branches []models.Branch
	db.Where("is_active = ?", true).Order("sort_order asc, name asc").Find(&branches)
	for _, br := range branches {
		if strings.TrimSpace(br.Slug) != "" {
			addURL(fmt.Sprintf("%s/gioi-thieu/%s", baseURL, br.Slug), br.UpdatedAt.Format("2006-01-02"), "monthly", "0.8")
		}
	}

	// Published articles
	var articles []models.Article
	db.Where("status = 'published'").Find(&articles)
	for _, art := range articles {
		lastmod := art.UpdatedAt.Format("2006-01-02")
		if art.PublishedAt != nil {
			lastmod = art.PublishedAt.Format("2006-01-02")
		}
		addURL(fmt.Sprintf("%s/tin-tuc/%s", baseURL, art.Slug), lastmod, "weekly", "0.7")
	}

	urlSet := URLSet{
		XMLNS: "http://www.sitemaps.org/schemas/sitemap/0.9",
		URLs:  urls,
	}

	data, err := xml.MarshalIndent(urlSet, "", "  ")
	if err != nil {
		return nil, err
	}

	output := []byte(xml.Header + string(data))
	return output, nil
}

// ServeSitemap returns XML sitemap with caching headers
func ServeSitemap(db *gorm.DB, cfg *config.Config) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		sitemapBytes, err := GenerateSitemap(db, cfg)
		if err != nil {
			http.Error(w, "Failed to build sitemap", http.StatusInternalServerError)
			return
		}

		w.Header().Set("Content-Type", "application/xml; charset=utf-8")
		w.Header().Set("Cache-Control", "public, max-age=60")
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write(sitemapBytes)
	}
}
