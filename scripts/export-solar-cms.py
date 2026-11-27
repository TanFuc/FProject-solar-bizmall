"""Export BM SOLAR content from SQLite for a freshly migrated MariaDB database."""

import argparse
from datetime import datetime, timezone
from pathlib import Path
import sqlite3


TABLES = (
    "provinces", "branches", "contact_channels", "media_assets", "media_variants",
    "site_settings", "theme_settings", "navigation_menus", "navigation_items",
    "pages", "page_revisions", "audiences", "product_categories", "brands",
    "products", "product_media", "product_audiences", "project_types", "projects",
    "project_products", "articles", "tags", "content_tags", "seo_metadata",
    "seo_redirects", "solutions",
)


def literal(value, declared_type=""):
    if value is None:
        return "NULL"
    if isinstance(value, (int, float)):
        return str(value)
    if declared_type.lower() in {"datetime", "timestamp"}:
        timestamp = datetime.fromisoformat(value)
        if timestamp.tzinfo:
            timestamp = timestamp.astimezone(timezone.utc)
        return "'" + timestamp.strftime("%Y-%m-%d %H:%M:%S.%f") + "'"
    return "CONVERT(X'" + value.encode("utf-8").hex() + "' USING utf8mb4)"


def parent_first(rows):
    by_id = {row["id"]: row for row in rows}
    emitted = set()
    visiting = set()

    def visit(row):
        key = row["id"]
        if key in emitted:
            return
        if key in visiting:
            raise ValueError("Circular CMS hierarchy")
        visiting.add(key)
        if row["parent_id"] in by_id:
            yield from visit(by_id[row["parent_id"]])
        visiting.remove(key)
        emitted.add(key)
        yield row

    for row in rows:
        yield from visit(row)


def export(source, output):
    with sqlite3.connect(source.resolve().as_uri() + "?mode=ro", uri=True) as db:
        db.row_factory = sqlite3.Row
        db.execute("BEGIN")
        branches = dict(db.execute("SELECT id, code FROM branches"))
        statements = [
            "-- Import once into a dedicated, freshly migrated BM SOLAR database.",
            "-- Keep the target's admin accounts. Stop Go before importing.",
            "-- Migration creates default branches/channels; reuse branch IDs and replace their channels.",
            "SET NAMES utf8mb4;", "START TRANSACTION;",
            "DELETE FROM `contact_channels` WHERE branch_id IN (SELECT id FROM `branches` WHERE code IN ("
            + ", ".join(literal(code) for code in branches.values()) + "));",
        ]
        for table in TABLES:
            columns = {row[1]: row[2] for row in db.execute(f"PRAGMA table_info(`{table}`)")}
            rows = db.execute(f"SELECT * FROM `{table}`").fetchall()
            if "parent_id" in columns:
                rows = parent_first(rows)
            names = ", ".join(f"`{name}`" for name in columns)
            for row in rows:
                if table == "contact_channels" and row["branch_id"] is not None and row["branch_id"] not in branches:
                    continue
                values = []
                for name, kind in columns.items():
                    value = row[name]
                    if name in {"author_id", "created_by", "uploader_id"}:
                        value = None
                    if name in {"branch_id", "default_branch_id"} and value is not None and value not in branches:
                        raise ValueError(f"Missing branch referenced by {table}.{name}")
                    if name in {"branch_id", "default_branch_id"} and value is not None:
                        values.append(f"(SELECT id FROM `branches` WHERE code = {literal(branches[value])})")
                    else:
                        values.append(literal(value, kind))
                suffix = " ON DUPLICATE KEY UPDATE id = id" if table == "branches" else ""
                statements.append(f"INSERT INTO `{table}` ({names}) VALUES ({', '.join(values)}){suffix};")
        statements.append("COMMIT;")
    output.write_text("\n".join(statements) + "\n", encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    export(args.source, args.output)
