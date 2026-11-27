-- MariaDB / phpMyAdmin. Select the BM SOLAR database before importing.
-- Requires the pages and page_revisions tables created by the Go migration.
SET NAMES utf8mb4;
START TRANSACTION;

SET @page_id = LEFT(REPLACE(UUID(), '-', ''), 26);
SET @revision_id = LEFT(REPLACE(UUID(), '-', ''), 26);

INSERT INTO pages (
  id, page_key, route_slug, title, locale, publication_state, created_at, updated_at
)
SELECT @page_id, 'home', '/', 'BM SOLAR — Giải pháp điện mặt trời', 'vi-VN',
       'draft', UTC_TIMESTAMP(), UTC_TIMESTAMP()
WHERE NOT EXISTS (
  SELECT 1 FROM pages WHERE locale = 'vi-VN' AND (page_key = 'home' OR route_slug = '/')
);

INSERT INTO page_revisions (id, page_id, revision_no, blocks_json, seo_json, created_at)
SELECT @revision_id, id, 1,
       '[{"id":"blk_home_hero","type":"heroCarousel","version":1,"enabled":true,"sortOrder":1,"visibility":"all","data":{"slides":[{"title":"Giải pháp điện mặt trời và lưu trữ năng lượng","subtitle":"BM SOLAR tư vấn hệ thống phù hợp cho hộ gia đình và doanh nghiệp."}]}}]',
       '{"metaTitle":"BM SOLAR — Giải pháp điện mặt trời","metaDescription":"Giải pháp điện mặt trời và lưu trữ năng lượng cho hộ gia đình và doanh nghiệp."}',
       UTC_TIMESTAMP()
FROM pages WHERE id = @page_id;

UPDATE pages
SET current_draft_revision_id = @revision_id,
    published_revision_id = @revision_id,
    publication_state = 'published',
    updated_at = UTC_TIMESTAMP()
WHERE id = @page_id
  AND EXISTS (SELECT 1 FROM page_revisions WHERE id = @revision_id AND page_id = @page_id);

COMMIT;

SELECT p.page_key, p.locale, p.publication_state, r.revision_no
FROM pages AS p
LEFT JOIN page_revisions AS r ON r.id = p.published_revision_id AND r.page_id = p.id
WHERE p.locale = 'vi-VN' AND (p.page_key = 'home' OR p.route_slug = '/');
