package keywords

import (
	"strings"
	"testing"
)

func TestDocumentExtractsContentAndSkipsHiddenBlocks(t *testing.T) {
	got := Document(`[{"type":"richText","enabled":true,"data":{"document":{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Pin lưu trữ gia đình"}]}]}}},{"type":"heroCarousel","enabled":false,"data":{"title":"Hidden text"}}]`)
	if !strings.Contains(got, "Pin lưu trữ gia đình") || strings.Contains(got, "Hidden text") || strings.Contains(got, "paragraph") {
		t.Fatalf("unexpected extracted content: %q", got)
	}
}
