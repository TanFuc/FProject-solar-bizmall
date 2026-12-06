package seoauto

import (
	"bytes"
	"crypto"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/json"
	"encoding/pem"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"net/url"
	"os"
	"strings"
	"sync"
	"time"

	"bmsolar-backend/internal/config"
)

// IndexingLogEntry records each automated or manual search-engine submission.
type IndexingLogEntry struct {
	Timestamp  string `json:"timestamp"`
	Channel    string `json:"channel"` // revalidate | google_gsc_sitemap | google_indexing_api | indexnow
	EventType  string `json:"eventType"`
	URL        string `json:"url"`
	Success    bool   `json:"success"`
	HTTPStatus int    `json:"httpStatus,omitempty"`
	Message    string `json:"message"`
}

// IndexingStatus summarizes automated search-engine indexing configuration and recent dispatches.
type IndexingStatus struct {
	WebPublicURL             string             `json:"webPublicUrl"`
	SitemapURL               string             `json:"sitemapUrl"`
	RevalidateConfigured     bool               `json:"revalidateConfigured"`
	GoogleGSCConfigured      bool               `json:"googleGscConfigured"`
	GoogleGSCSiteURL         string             `json:"googleGscSiteUrl"`
	GoogleServiceAccountHint string             `json:"googleServiceAccountHint,omitempty"`
	GoogleIndexingAPIEnabled bool               `json:"googleIndexingApiEnabled"`
	IndexNowConfigured       bool               `json:"indexNowConfigured"`
	RecentEvents             []IndexingLogEntry `json:"recentEvents"`
}

type googleServiceAccount struct {
	ClientEmail string `json:"client_email"`
	PrivateKey  string `json:"private_key"`
	TokenURI    string `json:"token_uri"`
}

type cachedGoogleToken struct {
	accessToken string
	expiresAt   time.Time
}

var (
	googleHTTPClient = &http.Client{Timeout: 8 * time.Second}

	indexingLogMu sync.RWMutex
	indexingLogs  = make([]IndexingLogEntry, 0, 50)

	gscMu           sync.Mutex
	gscLastSubmitAt time.Time
	googleTokens    = map[string]cachedGoogleToken{}
)

func recordIndexingLog(entry IndexingLogEntry) {
	if entry.Timestamp == "" {
		entry.Timestamp = time.Now().UTC().Format(time.RFC3339)
	}
	indexingLogMu.Lock()
	defer indexingLogMu.Unlock()
	indexingLogs = append([]IndexingLogEntry{entry}, indexingLogs...)
	if len(indexingLogs) > 50 {
		indexingLogs = indexingLogs[:50]
	}
}

func loadGoogleServiceAccount(cfg *config.Config) (*googleServiceAccount, error) {
	if cfg == nil {
		return nil, fmt.Errorf("missing config")
	}
	raw := strings.TrimSpace(cfg.GoogleServiceAccountJSON)
	if raw == "" && strings.TrimSpace(cfg.GoogleServiceAccountFile) != "" {
		data, err := os.ReadFile(strings.TrimSpace(cfg.GoogleServiceAccountFile))
		if err != nil {
			return nil, fmt.Errorf("read GOOGLE_SERVICE_ACCOUNT_FILE: %w", err)
		}
		raw = strings.TrimSpace(string(data))
	}
	if raw == "" {
		return nil, nil
	}
	// Support base64-encoded service account JSON in env vars
	if !strings.HasPrefix(raw, "{") {
		if decoded, err := base64.StdEncoding.DecodeString(raw); err == nil && strings.HasPrefix(strings.TrimSpace(string(decoded)), "{") {
			raw = strings.TrimSpace(string(decoded))
		}
	}
	var sa googleServiceAccount
	if err := json.Unmarshal([]byte(raw), &sa); err != nil {
		return nil, fmt.Errorf("parse Google service account JSON: %w", err)
	}
	if sa.ClientEmail == "" || sa.PrivateKey == "" {
		return nil, fmt.Errorf("Google service account JSON missing client_email or private_key")
	}
	if sa.TokenURI == "" {
		sa.TokenURI = "https://oauth2.googleapis.com/token"
	}
	return &sa, nil
}

func parseRSAPrivateKey(pemStr string) (*rsa.PrivateKey, error) {
	normalized := strings.ReplaceAll(pemStr, `\n`, "\n")
	block, _ := pem.Decode([]byte(normalized))
	if block == nil {
		return nil, fmt.Errorf("invalid PEM private key")
	}
	if key, err := x509.ParsePKCS8PrivateKey(block.Bytes); err == nil {
		if rsaKey, ok := key.(*rsa.PrivateKey); ok {
			return rsaKey, nil
		}
		return nil, fmt.Errorf("PKCS8 key is not RSA")
	}
	return x509.ParsePKCS1PrivateKey(block.Bytes)
}

func getGoogleAccessToken(sa *googleServiceAccount, scope string) (string, error) {
	cacheKey := sa.ClientEmail + "|" + scope
	gscMu.Lock()
	if cached, ok := googleTokens[cacheKey]; ok && time.Now().Before(cached.expiresAt.Add(-60*time.Second)) {
		gscMu.Unlock()
		return cached.accessToken, nil
	}
	gscMu.Unlock()

	privKey, err := parseRSAPrivateKey(sa.PrivateKey)
	if err != nil {
		return "", err
	}

	now := time.Now().UTC()
	headerJSON, _ := json.Marshal(map[string]string{"alg": "RS256", "typ": "JWT"})
	claimsJSON, _ := json.Marshal(map[string]any{
		"iss":   sa.ClientEmail,
		"scope": scope,
		"aud":   sa.TokenURI,
		"iat":   now.Unix(),
		"exp":   now.Add(55 * time.Minute).Unix(),
	})

	signingInput := base64.RawURLEncoding.EncodeToString(headerJSON) + "." + base64.RawURLEncoding.EncodeToString(claimsJSON)
	digest := sha256.Sum256([]byte(signingInput))
	sig, err := rsa.SignPKCS1v15(rand.Reader, privKey, crypto.SHA256, digest[:])
	if err != nil {
		return "", fmt.Errorf("sign JWT: %w", err)
	}
	assertion := signingInput + "." + base64.RawURLEncoding.EncodeToString(sig)

	form := url.Values{}
	form.Set("grant_type", "urn:ietf:params:oauth:grant-type:jwt-bearer")
	form.Set("assertion", assertion)

	req, err := http.NewRequest(http.MethodPost, sa.TokenURI, strings.NewReader(form.Encode()))
	if err != nil {
		return "", err
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")

	resp, err := googleHTTPClient.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()
	bodyBytes, _ := io.ReadAll(io.LimitReader(resp.Body, 4096))
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return "", fmt.Errorf("oauth token HTTP %d: %s", resp.StatusCode, strings.TrimSpace(string(bodyBytes)))
	}

	var tokenResp struct {
		AccessToken string `json:"access_token"`
		ExpiresIn   int    `json:"expires_in"`
	}
	if err := json.Unmarshal(bodyBytes, &tokenResp); err != nil || tokenResp.AccessToken == "" {
		return "", fmt.Errorf("invalid oauth token response")
	}
	ttl := time.Duration(tokenResp.ExpiresIn) * time.Second
	if ttl <= 0 {
		ttl = 50 * time.Minute
	}

	gscMu.Lock()
	googleTokens[cacheKey] = cachedGoogleToken{
		accessToken: tokenResp.AccessToken,
		expiresAt:   time.Now().Add(ttl),
	}
	gscMu.Unlock()
	return tokenResp.AccessToken, nil
}

func resolveGSCSiteURL(cfg *config.Config, baseURL string) string {
	if cfg != nil && strings.TrimSpace(cfg.GSCSiteURL) != "" {
		return strings.TrimSpace(cfg.GSCSiteURL)
	}
	return strings.TrimRight(baseURL, "/") + "/"
}

// SubmitGoogleSearchConsoleSitemap notifies Google Search Console via the official Webmasters Sitemaps API
// whenever new content is published or updated.
func SubmitGoogleSearchConsoleSitemap(cfg *config.Config, baseURL, eventType string, force bool) IndexingLogEntry {
	sitemapURL := strings.TrimRight(baseURL, "/") + "/sitemap.xml"
	sa, err := loadGoogleServiceAccount(cfg)
	if err != nil {
		entry := IndexingLogEntry{
			Channel:   "google_gsc_sitemap",
			EventType: eventType,
			URL:       sitemapURL,
			Success:   false,
			Message:   err.Error(),
		}
		recordIndexingLog(entry)
		return entry
	}
	if sa == nil {
		return IndexingLogEntry{
			Channel:   "google_gsc_sitemap",
			EventType: eventType,
			URL:       sitemapURL,
			Success:   false,
			Message:   "Chưa cấu hình GOOGLE_SERVICE_ACCOUNT_JSON / GOOGLE_SERVICE_ACCOUNT_FILE",
		}
	}

	if !force {
		gscMu.Lock()
		if time.Since(gscLastSubmitAt) < 30*time.Second {
			gscMu.Unlock()
			return IndexingLogEntry{
				Channel:   "google_gsc_sitemap",
				EventType: eventType,
				URL:       sitemapURL,
				Success:   true,
				Message:   "Debounced (đã gửi GSC trong 30 giây gần nhất)",
			}
		}
		gscLastSubmitAt = time.Now()
		gscMu.Unlock()
	}

	token, err := getGoogleAccessToken(sa, "https://www.googleapis.com/auth/webmasters")
	if err != nil {
		entry := IndexingLogEntry{
			Channel:   "google_gsc_sitemap",
			EventType: eventType,
			URL:       sitemapURL,
			Success:   false,
			Message:   "GSC OAuth error: " + err.Error(),
		}
		recordIndexingLog(entry)
		slog.Warn("seo_gsc_oauth_failed", "error", err.Error())
		return entry
	}

	siteURL := resolveGSCSiteURL(cfg, baseURL)
	endpoint := fmt.Sprintf(
		"https://www.googleapis.com/webmasters/v3/sites/%s/sitemaps/%s",
		url.PathEscape(siteURL),
		url.PathEscape(sitemapURL),
	)
	req, err := http.NewRequest(http.MethodPut, endpoint, nil)
	if err != nil {
		entry := IndexingLogEntry{
			Channel:   "google_gsc_sitemap",
			EventType: eventType,
			URL:       sitemapURL,
			Success:   false,
			Message:   err.Error(),
		}
		recordIndexingLog(entry)
		return entry
	}
	req.Header.Set("Authorization", "Bearer "+token)

	resp, err := googleHTTPClient.Do(req)
	if err != nil {
		entry := IndexingLogEntry{
			Channel:   "google_gsc_sitemap",
			EventType: eventType,
			URL:       sitemapURL,
			Success:   false,
			Message:   err.Error(),
		}
		recordIndexingLog(entry)
		return entry
	}
	defer resp.Body.Close()
	bodyBytes, _ := io.ReadAll(io.LimitReader(resp.Body, 2048))
	ok := resp.StatusCode >= 200 && resp.StatusCode < 300
	msg := "Đã gửi sitemap.xml lên Google Search Console thành công"
	if !ok {
		msg = fmt.Sprintf("GSC HTTP %d: %s", resp.StatusCode, strings.TrimSpace(string(bodyBytes)))
	}
	entry := IndexingLogEntry{
		Channel:    "google_gsc_sitemap",
		EventType:  eventType,
		URL:        sitemapURL,
		Success:    ok,
		HTTPStatus: resp.StatusCode,
		Message:    msg,
	}
	recordIndexingLog(entry)
	slog.Info("seo_gsc_sitemap_submitted", "sitemap", sitemapURL, "status", resp.StatusCode, "ok", ok)
	return entry
}

// SubmitGoogleIndexingAPI publishes a URL notification to Google Indexing API when explicitly enabled via env.
func SubmitGoogleIndexingAPI(cfg *config.Config, fullURL, eventType string) IndexingLogEntry {
	sa, err := loadGoogleServiceAccount(cfg)
	if err != nil || sa == nil {
		return IndexingLogEntry{
			Channel:   "google_indexing_api",
			EventType: eventType,
			URL:       fullURL,
			Success:   false,
			Message:   "Chưa cấu hình Google Service Account",
		}
	}

	token, err := getGoogleAccessToken(sa, "https://www.googleapis.com/auth/indexing")
	if err != nil {
		entry := IndexingLogEntry{
			Channel:   "google_indexing_api",
			EventType: eventType,
			URL:       fullURL,
			Success:   false,
			Message:   "Indexing API OAuth error: " + err.Error(),
		}
		recordIndexingLog(entry)
		return entry
	}

	notifType := "URL_UPDATED"
	if eventType == "ContentUnpublished" {
		notifType = "URL_DELETED"
	}
	payload, _ := json.Marshal(map[string]string{
		"url":  fullURL,
		"type": notifType,
	})
	req, err := http.NewRequest(http.MethodPost, "https://indexing.googleapis.com/v3/urlNotifications:publish", bytes.NewReader(payload))
	if err != nil {
		entry := IndexingLogEntry{
			Channel:   "google_indexing_api",
			EventType: eventType,
			URL:       fullURL,
			Success:   false,
			Message:   err.Error(),
		}
		recordIndexingLog(entry)
		return entry
	}
	req.Header.Set("Authorization", "Bearer "+token)
	req.Header.Set("Content-Type", "application/json")

	resp, err := googleHTTPClient.Do(req)
	if err != nil {
		entry := IndexingLogEntry{
			Channel:   "google_indexing_api",
			EventType: eventType,
			URL:       fullURL,
			Success:   false,
			Message:   err.Error(),
		}
		recordIndexingLog(entry)
		return entry
	}
	defer resp.Body.Close()
	bodyBytes, _ := io.ReadAll(io.LimitReader(resp.Body, 2048))
	ok := resp.StatusCode >= 200 && resp.StatusCode < 300
	msg := fmt.Sprintf("Google Indexing API (%s) thành công", notifType)
	if !ok {
		msg = fmt.Sprintf("Google Indexing API HTTP %d: %s", resp.StatusCode, strings.TrimSpace(string(bodyBytes)))
	}
	entry := IndexingLogEntry{
		Channel:    "google_indexing_api",
		EventType:  eventType,
		URL:        fullURL,
		Success:    ok,
		HTTPStatus: resp.StatusCode,
		Message:    msg,
	}
	recordIndexingLog(entry)
	slog.Info("seo_google_indexing_api_submitted", "url", fullURL, "type", notifType, "status", resp.StatusCode, "ok", ok)
	return entry
}

// SanitizePublicBaseURL blocks temporary tunnel hosts (ngrok, trycloudflare, etc.) from leaking into SEO canonicals, sitemaps, or search engine pings.
func SanitizePublicBaseURL(raw string) string {
	trimmed := strings.TrimRight(strings.TrimSpace(raw), "/")
	if trimmed == "" {
		return ""
	}
	u, err := url.Parse(trimmed)
	if err != nil {
		return trimmed
	}
	host := strings.ToLower(u.Hostname())
	for _, suffix := range []string{"ngrok-free.dev", "ngrok-free.app", "ngrok.io", "trycloudflare.com", "loca.lt", "serveo.net"} {
		if host == suffix || strings.HasSuffix(host, "."+suffix) {
			return "https://solar.bizmallgroup.com"
		}
	}
	return trimmed
}

// GetIndexingStatus returns live configuration status and recent auto-indexing dispatches for Admin UI.
func GetIndexingStatus(cfg *config.Config) IndexingStatus {
	baseURL := ""
	if cfg != nil {
		baseURL = SanitizePublicBaseURL(cfg.WebPublicURL)
	}
	sa, _ := loadGoogleServiceAccount(cfg)
	hint := ""
	if sa != nil {
		hint = sa.ClientEmail
	}
	indexingLogMu.RLock()
	logsCopy := make([]IndexingLogEntry, len(indexingLogs))
	copy(logsCopy, indexingLogs)
	indexingLogMu.RUnlock()

	return IndexingStatus{
		WebPublicURL:             baseURL,
		SitemapURL:               baseURL + "/sitemap.xml",
		RevalidateConfigured:     cfg != nil && strings.TrimSpace(cfg.CMSRevalidateSecret) != "",
		GoogleGSCConfigured:      sa != nil,
		GoogleGSCSiteURL:         resolveGSCSiteURL(cfg, baseURL),
		GoogleServiceAccountHint: hint,
		GoogleIndexingAPIEnabled: cfg != nil && cfg.GoogleIndexingAPIEnabled && sa != nil,
		IndexNowConfigured:       cfg != nil && strings.TrimSpace(cfg.IndexNowKey) != "",
		RecentEvents:             logsCopy,
	}
}

// TriggerManualIndexing runs Next.js revalidation + Google Search Console Sitemap submit + IndexNow immediately.
func TriggerManualIndexing(cfg *config.Config, canonicalPath string) []IndexingLogEntry {
	if cfg == nil || strings.TrimSpace(cfg.WebPublicURL) == "" {
		return nil
	}
	path := NormalizeCanonicalPath(canonicalPath)
	baseURL := SanitizePublicBaseURL(cfg.WebPublicURL)
	fullURL := baseURL
	if path != "/" {
		fullURL += path
	}

	ev := OutboxEvent{
		EventID:          fmt.Sprintf("manual_%d", time.Now().UnixNano()),
		EventType:        "ContentUpdated",
		ResourceType:     "page",
		ResourceID:       "manual_ping",
		CanonicalPath:    path,
		Revision:         1,
		Timestamp:        time.Now().UTC().Format(time.RFC3339),
		PublicationState: "published",
	}

	results := make([]IndexingLogEntry, 0, 4)
	results = append(results, dispatchRevalidate(cfg, ev))

	if !isLocalURL(baseURL) {
		if sa, _ := loadGoogleServiceAccount(cfg); sa != nil {
			results = append(results, SubmitGoogleSearchConsoleSitemap(cfg, baseURL, "ManualPing", true))
			if cfg.GoogleIndexingAPIEnabled {
				results = append(results, SubmitGoogleIndexingAPI(cfg, fullURL, "ContentUpdated"))
			}
		}
		if key := strings.TrimSpace(cfg.IndexNowKey); key != "" {
			results = append(results, submitIndexNow(baseURL, path, key))
		}
	}
	return results
}
