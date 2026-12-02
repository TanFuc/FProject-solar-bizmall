package assistant

import (
	"fmt"
	"net/url"
	"strings"
	"unicode/utf8"
)

const (
	TargetSite          = "site"
	TargetPath          = "path"
	TargetProductDetail = "product_detail"
	TargetProduct       = "product"

	ActionInternalLink     = "internal_link"
	ActionOpenConsultation = "open_consultation"

	MaxFAQs           = 12
	MaxIntroRunes     = 250
	MaxQuestionRunes  = 160
	MaxAnswerRunes    = 2000
	MaxActionLabel    = 60
	MinAutoDismissSec = 3
	MaxAutoDismissSec = 30
	DefaultDismissSec = 8
)

// Action represents an optional CTA button attached to a FAQ answer.
type Action struct {
	Type  string `json:"type"`            // "internal_link" | "open_consultation"
	Label string `json:"label"`           // CTA label
	URL   string `json:"url,omitempty"`   // Normalized internal path for internal_link
}

// FAQItem represents a single predefined Q&A item.
type FAQItem struct {
	ID       string  `json:"id"`
	Question string  `json:"question"`
	Answer   string  `json:"answer"`
	Action   *Action `json:"action,omitempty"`
}

// Payload is the structured JSON stored inside draft_json and published_json.
type Payload struct {
	Enabled            bool      `json:"enabled"`
	Intro              string    `json:"intro"`
	TypingEnabled      bool      `json:"typingEnabled"`
	AutoDismissSeconds int       `json:"autoDismissSeconds"`
	FAQs               []FAQItem `json:"faqs"`
}

// NormalizeInternalPath normalizes an internal path or same-origin URL to a canonical internal path.
// Strips query string, fragment, and trailing slash (except "/").
// Rejects external hosts, protocol-relative URLs (//host), and executable schemes (javascript:, data:, etc.).
func NormalizeInternalPath(raw string, allowedOrigin string) (string, error) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return "/", nil
	}

	lower := strings.ToLower(trimmed)
	for _, banned := range []string{"javascript:", "data:", "vbscript:", "file:"} {
		if strings.HasPrefix(lower, banned) {
			return "", fmt.Errorf("không chấp nhận đường dẫn chứa giao thức không an toàn")
		}
	}
	if strings.HasPrefix(trimmed, "//") {
		return "", fmt.Errorf("không chấp nhận đường dẫn dạng //host")
	}

	var path string
	if strings.HasPrefix(lower, "http://") || strings.HasPrefix(lower, "https://") {
		parsed, err := url.Parse(trimmed)
		if err != nil || parsed.Host == "" {
			return "", fmt.Errorf("URL không hợp lệ")
		}
		if !isSameOrigin(parsed.Host, allowedOrigin) {
			return "", fmt.Errorf("chỉ chấp nhận đường dẫn nội bộ hoặc cùng tên miền BM SOLAR")
		}
		path = parsed.Path
	} else {
		if !strings.HasPrefix(trimmed, "/") {
			trimmed = "/" + trimmed
		}
		parsed, err := url.Parse(trimmed)
		if err != nil {
			return "", fmt.Errorf("đường dẫn nội bộ không hợp lệ")
		}
		if parsed.Host != "" {
			return "", fmt.Errorf("chỉ chấp nhận đường dẫn nội bộ")
		}
		path = parsed.Path
	}

	if path == "" {
		return "/", nil
	}
	for strings.Contains(path, "//") {
		path = strings.ReplaceAll(path, "//", "/")
	}
	if len(path) > 1 {
		path = strings.TrimRight(path, "/")
	}
	if !strings.HasPrefix(path, "/") {
		path = "/" + path
	}
	// Block admin/api private paths as public targets
	if strings.HasPrefix(strings.ToLower(path), "/admin") || strings.HasPrefix(strings.ToLower(path), "/api/") {
		return "", fmt.Errorf("không áp dụng trợ lý cho đường dẫn quản trị hoặc API")
	}
	return path, nil
}

// NormalizeActionURL validates a CTA internal_link URL, keeping optional safe hash/query on internal routes.
func NormalizeActionURL(raw string, allowedOrigin string) (string, error) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return "", fmt.Errorf("nút liên kết nội bộ cần có đường dẫn")
	}
	lower := strings.ToLower(trimmed)
	for _, banned := range []string{"javascript:", "data:", "vbscript:", "file:"} {
		if strings.HasPrefix(lower, banned) {
			return "", fmt.Errorf("đường dẫn hành động không an toàn")
		}
	}
	if strings.HasPrefix(trimmed, "//") {
		return "", fmt.Errorf("không chấp nhận đường dẫn dạng //host")
	}

	var parsed *url.URL
	var err error
	if strings.HasPrefix(lower, "http://") || strings.HasPrefix(lower, "https://") {
		parsed, err = url.Parse(trimmed)
		if err != nil || parsed.Host == "" {
			return "", fmt.Errorf("URL hành động không hợp lệ")
		}
		if !isSameOrigin(parsed.Host, allowedOrigin) {
			return "", fmt.Errorf("nút hành động chỉ chấp nhận đường dẫn cùng tên miền BM SOLAR")
		}
	} else {
		if !strings.HasPrefix(trimmed, "/") {
			trimmed = "/" + trimmed
		}
		parsed, err = url.Parse(trimmed)
		if err != nil || parsed.Host != "" {
			return "", fmt.Errorf("đường dẫn hành động không hợp lệ")
		}
	}

	p := parsed.Path
	if p == "" {
		p = "/"
	}
	if len(p) > 1 {
		p = strings.TrimRight(p, "/")
	}
	if strings.HasPrefix(strings.ToLower(p), "/admin") || strings.HasPrefix(strings.ToLower(p), "/api/") {
		return "", fmt.Errorf("nút hành động không được trỏ vào trang quản trị hoặc API")
	}
	res := p
	if parsed.RawQuery != "" {
		res += "?" + parsed.RawQuery
	}
	if parsed.Fragment != "" {
		res += "#" + parsed.Fragment
	}
	return res, nil
}

func isSameOrigin(targetHost string, allowedOrigin string) bool {
	targetHost = strings.ToLower(strings.TrimSpace(targetHost))
	if targetHost == "" {
		return false
	}
	allowedHosts := map[string]bool{
		"bmsolar.vn":     true,
		"www.bmsolar.vn": true,
		"localhost:3000": true,
		"127.0.0.1:3000": true,
	}
	if parsed, err := url.Parse(strings.TrimSpace(allowedOrigin)); err == nil && parsed.Host != "" {
		allowedHosts[strings.ToLower(parsed.Host)] = true
	}
	return allowedHosts[targetHost]
}

// NormalizeAndValidatePayload sanitizes and validates a Payload according to the BM SOLAR Assistant rules.
func NormalizeAndValidatePayload(p *Payload, allowedOrigin string, strictForPublish bool) error {
	p.Intro = strings.TrimSpace(p.Intro)
	if utf8.RuneCountInString(p.Intro) > MaxIntroRunes {
		return fmt.Errorf("lời giới thiệu tối đa %d ký tự", MaxIntroRunes)
	}
	if p.AutoDismissSeconds == 0 {
		p.AutoDismissSeconds = DefaultDismissSec
	}
	if p.AutoDismissSeconds < MinAutoDismissSec || p.AutoDismissSeconds > MaxAutoDismissSec {
		return fmt.Errorf("thời gian tự thu gọn phải từ %d đến %d giây", MinAutoDismissSec, MaxAutoDismissSec)
	}
	if p.FAQs == nil {
		p.FAQs = []FAQItem{}
	}
	if len(p.FAQs) > MaxFAQs {
		return fmt.Errorf("mỗi cấu hình tối đa %d câu hỏi FAQ", MaxFAQs)
	}

	if strictForPublish && p.Enabled {
		if p.Intro == "" {
			return fmt.Errorf("cần nhập lời giới thiệu trước khi xuất bản")
		}
		if len(p.FAQs) == 0 {
			return fmt.Errorf("cần có ít nhất 1 câu hỏi FAQ trước khi xuất bản (hoặc chọn Tắt trợ lý tại đích này)")
		}
	}

	seenIDs := make(map[string]bool, len(p.FAQs))
	for i := range p.FAQs {
		faq := &p.FAQs[i]
		faq.ID = strings.TrimSpace(faq.ID)
		if faq.ID == "" {
			faq.ID = fmt.Sprintf("faq-%d", i+1)
		}
		if seenIDs[faq.ID] {
			faq.ID = fmt.Sprintf("%s-%d", faq.ID, i+1)
		}
		seenIDs[faq.ID] = true

		faq.Question = strings.TrimSpace(faq.Question)
		faq.Answer = strings.TrimSpace(faq.Answer)
		if faq.Question == "" {
			return fmt.Errorf("câu hỏi FAQ thứ %d không được để trống", i+1)
		}
		if utf8.RuneCountInString(faq.Question) > MaxQuestionRunes {
			return fmt.Errorf("câu hỏi FAQ thứ %d tối đa %d ký tự", i+1, MaxQuestionRunes)
		}
		if faq.Answer == "" {
			return fmt.Errorf("câu trả lời FAQ thứ %d không được để trống", i+1)
		}
		if utf8.RuneCountInString(faq.Answer) > MaxAnswerRunes {
			return fmt.Errorf("câu trả lời FAQ thứ %d tối đa %d ký tự", i+1, MaxAnswerRunes)
		}

		if faq.Action != nil {
			faq.Action.Type = strings.TrimSpace(faq.Action.Type)
			faq.Action.Label = strings.TrimSpace(faq.Action.Label)
			faq.Action.URL = strings.TrimSpace(faq.Action.URL)
			if faq.Action.Type == "" {
				faq.Action = nil
				continue
			}
			if faq.Action.Label == "" {
				return fmt.Errorf("nút hành động của FAQ thứ %d cần có nhãn hiển thị", i+1)
			}
			if utf8.RuneCountInString(faq.Action.Label) > MaxActionLabel {
				return fmt.Errorf("nhãn nút hành động của FAQ thứ %d tối đa %d ký tự", i+1, MaxActionLabel)
			}
			switch faq.Action.Type {
			case ActionInternalLink:
				cleanURL, err := NormalizeActionURL(faq.Action.URL, allowedOrigin)
				if err != nil {
					return fmt.Errorf("FAQ thứ %d: %w", i+1, err)
				}
				faq.Action.URL = cleanURL
			case ActionOpenConsultation:
				faq.Action.URL = ""
			default:
				return fmt.Errorf("loại hành động không hợp lệ ở FAQ thứ %d", i+1)
			}
		}
	}
	return nil
}
