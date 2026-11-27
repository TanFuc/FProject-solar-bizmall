-- Run against the same database configured in the Solar backend.
SELECT DATABASE() AS database_name;

SELECT 'pages' AS item, COUNT(*) AS total FROM pages
UNION ALL SELECT 'page_revisions', COUNT(*) FROM page_revisions
UNION ALL SELECT 'navigation_items', COUNT(*) FROM navigation_items
UNION ALL SELECT 'products', COUNT(*) FROM products
UNION ALL SELECT 'projects', COUNT(*) FROM projects
UNION ALL SELECT 'articles', COUNT(*) FROM articles
UNION ALL SELECT 'brands', COUNT(*) FROM brands
UNION ALL SELECT 'media_assets', COUNT(*) FROM media_assets;

SELECT p.page_key, p.locale, p.publication_state, r.revision_no
FROM pages AS p
LEFT JOIN page_revisions AS r ON r.id = p.published_revision_id AND r.page_id = p.id
WHERE p.page_key IN ('home', 'about');

SELECT id, storage_key, status, replacement_id
FROM media_assets
WHERE id = '01M6TP4KD9HNRWYKZ9QNKGBAKH';
