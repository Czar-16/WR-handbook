"""Copy a sanitized, text-only WarRoom source snapshot into the static handbook."""
from pathlib import Path
import json
import os
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1]
SOURCE = Path(os.environ.get("WARROOM_SOURCE", ROOT / "../../warroom")).resolve()
if not (SOURCE / ".git").exists():
    raise SystemExit(f"WarRoom git repository not found at {SOURCE}; set WARROOM_SOURCE")

paths = subprocess.check_output(["git", "-C", str(SOURCE), "ls-files", "-z"]).decode().split("\0")
commit = subprocess.check_output(["git", "-C", str(SOURCE), "rev-parse", "HEAD"]).decode().strip()
commit_date = subprocess.check_output(["git", "-C", str(SOURCE), "show", "-s", "--format=%cs", "HEAD"]).decode().strip()
items = []
inventory = []
for rel in filter(None, paths):
    path = SOURCE / rel
    if not path.is_file():
        continue
    size = path.stat().st_size
    inventory.append({"path": rel, "bytes": size})
    if size > 1_500_000:
        continue
    if rel == ".env" or rel.startswith(".git/") or rel.startswith("node_modules/"):
        continue
    try:
        text = path.read_text(encoding="utf-8")
    except (UnicodeDecodeError, OSError):
        continue
    items.append({"path": rel, "text": text})

items.sort(key=lambda item: item["path"])
out = ROOT / "public" / "source-files.json"
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(json.dumps(items, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(f"Captured {len(items)} text files ({out.stat().st_size:,} bytes) from {SOURCE}")
(ROOT / "public" / "repository-inventory.json").write_text(json.dumps(inventory, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

def describe(path, text, size):
    suffix = Path(path).suffix.lower()
    base = Path(path).name
    area = path.split("/")[0]
    symbols = []
    tests = []
    what = ""
    if text is None:
        kind = {".mp3": "audio recording", ".ogg": "audio recording", ".webp": "image asset", ".png": "image asset", ".jpg": "image asset", ".jpeg": "image asset", ".ico": "icon asset", ".ttf": "font asset", ".woff2": "font asset"}.get(suffix, "binary asset")
        what = f"A {kind} named {base}, tracked at this path; file size {size:,} bytes."
    elif path.startswith("tests/"):
        tests = re.findall(r"(?:describe|it|test)\s*\(\s*['\"`]([^'\"`]+)", text)
        what = "Test source. " + ("Named cases: " + "; ".join(tests[:8]) + ("; …" if len(tests) > 8 else ".") if tests else f"The file is {base}.")
    elif path.startswith("prisma/migrations/"):
        changes = re.findall(r"(?:CREATE TABLE|ALTER TABLE|DROP TABLE|CREATE (?:UNIQUE )?INDEX)\s+\"?([A-Za-z_][A-Za-z0-9_]*)", text, re.I)
        what = "Versioned PostgreSQL schema migration. " + ("Visible schema objects: " + ", ".join(dict.fromkeys(changes[:10])) + "." if changes else "See its SQL for the exact schema change.")
    elif suffix in {".ts", ".tsx", ".js", ".jsx", ".mjs"}:
        symbols = re.findall(r"export\s+(?:default\s+)?(?:async\s+)?(?:function|const|class|type|interface|enum)\s+([A-Za-z_$][\w$]*)", text)
        imports = re.findall(r"from\s+['\"]([^'\"]+)['\"]", text)
        area_text = {
            "src/app": "App Router page, layout, metadata, or HTTP Route Handler",
            "src/components": "React user interface component",
            "src/hooks": "Client React hook for reusable stateful behavior",
            "src/lib": "Shared application logic or server service",
            "src/store": "Client state store and persistence adapter",
            "prisma": "Database schema, migration, or seed program",
            "scripts": "Project maintenance or asset generation script",
        }.get("/".join(path.split("/")[:2]), "Application source module")
        if path.startswith("src/app/api/"):
            area_text = "Next.js API Route Handler"
        what = f"{area_text}." + (" Exported symbols: " + ", ".join(symbols[:16]) + ("; …" if len(symbols) > 16 else ".") if symbols else "")
        if imports:
            what += " Direct imports include " + ", ".join(dict.fromkeys(imports[:6])) + ("; …" if len(imports) > 6 else ".")
    elif suffix == ".css":
        selectors = re.findall(r"(?:^|})\s*([.#][A-Za-z_][\w-]*)\s*\{", text)
        what = "Stylesheet defining presentation rules." + (" Visible selectors include " + ", ".join(dict.fromkeys(selectors[:10])) + "." if selectors else "")
    elif suffix == ".md":
        headings = re.findall(r"^#\s+(.+)$", text, re.M)
        first = next((line.strip() for line in text.splitlines() if line.strip() and not line.startswith("#")), "")
        what = f"Markdown documentation{': ' + '; '.join(headings[:3]) if headings else ''}." + (" Opening note: " + first[:250] if first else "")
    elif suffix == ".sql":
        what = "SQL source used by the project. Inspect statements to see the exact effect."
    elif suffix == ".json":
        what = f"JSON data or tool configuration file ({base})."
    elif suffix == ".svg":
        titles = re.findall(r"<title[^>]*>(.*?)</title>", text, re.S)
        what = f"Scalable vector asset named {base}." + (" Embedded title: " + titles[0][:120] + "." if titles else "")
    else:
        what = f"Tracked project file ({base}, {suffix or 'no extension'})."

    if path.startswith("src/app/api/"):
        role = "Implements one HTTP boundary. The exported GET/POST methods and imported service calls show its request contract."
    elif path.startswith("src/app/"):
        role = "Connects a route or shared route shell to the page-level UI and metadata."
    elif path.startswith("src/components/"):
        role = "Keeps a user interface concern in a reusable component module."
    elif path.startswith("src/hooks/"):
        role = "Packages reusable browser-side behavior behind a React hook."
    elif path.startswith("src/lib/server/"):
        role = "Keeps database/auth/server-only behavior outside presentation components."
    elif path.startswith("src/lib/"):
        role = "Shares domain behavior or data definitions across the app."
    elif path.startswith("src/store/"):
        role = "Owns a client state boundary and its persistence behavior."
    elif path.startswith("prisma/migrations/"):
        role = "Records an ordered database schema transition for existing installations."
    elif path.startswith("prisma/"):
        role = "Defines or populates the relational persistence layer."
    elif path.startswith("tests/"):
        role = "Checks behavior at the unit, database integration, or browser boundary."
    elif path.startswith("docs/"):
        role = "Preserves project design, feature, performance, source, or verification context."
    elif path.startswith("public/"):
        role = "Makes a static visual, sound, font, or browser asset available to the application."
    elif path.startswith("scripts/"):
        role = "Automates a repeatable repository maintenance or media task."
    elif path.startswith(".github/"):
        role = "Configures repository automation."
    else:
        role = "Supports project setup, tooling, dependency resolution, or contributor workflow."
    return {"path": path, "what": what, "role": role, "symbols": symbols, "tests": tests}

by_text = {item["path"]: item["text"] for item in items}
manifest = json.loads(by_text["package.json"])
locked_packages = json.loads(by_text["package-lock.json"])["packages"]
dependencies = [
    {
        "name": name,
        "declared": declared,
        "locked": locked_packages.get(f"node_modules/{name}", {}).get("version"),
        "scope": scope,
    }
    for key, scope in [("dependencies", "Runtime"), ("devDependencies", "Development")]
    for name, declared in manifest.get(key, {}).items()
]
(ROOT / "content" / "dependencies.json").write_text(
    json.dumps(dependencies, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
)

notes = [describe(file["path"], by_text.get(file["path"]), file["bytes"]) for file in inventory]
(ROOT / "public" / "repository-notes.json").write_text(json.dumps(notes, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(f"Wrote per-file notes for {len(notes)} tracked paths")
(ROOT / "content" / "provenance.json").write_text(json.dumps({"commit": commit, "date": commit_date}, ensure_ascii=False), encoding="utf-8")

ranges = {
    "README.md": [(1, 48)],
    "package.json": [(1, 70)],
    "package-lock.json": [(1, 26)],
    "next.config.ts": [(1, 35)],
    "tsconfig.json": [(1, 45)],
    "eslint.config.mjs": [(1, 40)],
    "postcss.config.mjs": [(1, 20)],
    "playwright.config.ts": [(1, 40)],
    "vitest.config.ts": [(1, 25)],
    "vitest.integration.config.ts": [(1, 25)],
    "compose.yaml": [(1, 25)],
    ".env.example": [(1, 30)],
    ".github/workflows/ci.yml": [(1, 45)],
    "src/auth.ts": [(1, 82)],
    "src/app/page.tsx": [(1, 25)],
    "src/app/pomodoro/page.tsx": [(1, 35)],
    "src/app/api/workspace/route.ts": [(1, 35)],
    "src/app/api/runs/route.ts": [(1, 55)],
    "src/app/api/account/route.ts": [(1, 55)],
    "src/app/api/media/route.ts": [(1, 75)],
    "src/app/api/webhooks/dodo/route.ts": [(1, 25)],
    "src/hooks/use-data-source.ts": [(1, 90)],
    "src/hooks/use-timer.ts": [(1, 115)],
    "src/lib/types.ts": [(1, 105)],
    "src/lib/defaults.ts": [(1, 115)],
    "src/lib/validation.ts": [(1, 130)],
    "src/lib/timer.ts": [(1, 135)],
    "src/lib/stats.ts": [(1, 180)],
    "src/lib/analytics.ts": [(1, 170)],
    "src/lib/server/runs.ts": [(1, 210)],
    "src/lib/server/workspace.ts": [(1, 250)],
    "src/lib/server/user.ts": [(1, 70)],
    "src/lib/server/security.ts": [(1, 90)],
    "src/lib/audio/mixer.ts": [(1, 230)],
    "src/lib/audio/catalog.ts": [(1, 80)],
    "src/lib/media.ts": [(1, 75)],
    "src/components/workspace.tsx": [(1, 115)],
    "src/components/mixer.tsx": [(1, 145)],
    "src/components/tasks.tsx": [(1, 120)],
    "src/components/statistics.tsx": [(1, 105)],
    "src/components/themes.tsx": [(1, 100)],
    "src/components/environment.tsx": [(1, 115)],
    "src/components/settings.tsx": [(1, 140)],
    "prisma/schema.prisma": [(1, 220)],
    "prisma/migrations/20261117000000_init/migration.sql": [(1, 230)],
    "docs/architecture.md": [(1, 100)],
    "docs/feature-inventory.md": [(1, 100)],
    "docs/performance-profile.md": [(1, 140)],
    "docs/rebuild-verification.md": [(1, 130)],
    "docs/design.md": [(1, 100)],
    "docs/rebuild-design.md": [(1, 160)],
    "CREDITS.md": [(1, 150)],
    "tests/timer.test.ts": [(1, 100)],
    "tests/integration.test.ts": [(1, 150)],
    "tests/stats.test.ts": [(1, 145)],
    "tests/mixer.test.ts": [(1, 145)],
    "tests/e2e/workspace.spec.ts": [(1, 170)],
}
by_path = {item["path"]: item["text"].splitlines() for item in items}

def route_path(path):
    relative = Path(path).relative_to("src/app")
    parts = [part for part in relative.parent.parts if not (part.startswith("(") and part.endswith(")"))]
    return "/" + "/".join(parts)

page_routes = []
api_routes = []
for path, lines in by_path.items():
    if not path.startswith("src/app/"):
        continue
    source = "\n".join(lines)
    if re.search(r"/page\.tsx?$", path):
        page_routes.append({"path": route_path(path), "source": path})
    elif path.startswith("src/app/api/") and re.search(r"/route\.tsx?$", path):
        methods = set(re.findall(r"export\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE|OPTIONS|HEAD)\b", source))
        handler_exports = re.search(r"export\s+const\s*\{([^}]+)\}", source, re.S)
        if handler_exports:
            methods.update(re.findall(r"\b(GET|POST|PUT|PATCH|DELETE|OPTIONS|HEAD)\b", handler_exports.group(1)))
        api_routes.append({"path": route_path(path), "source": path, "methods": sorted(methods)})
route_catalog = {"pages": sorted(page_routes, key=lambda item: item["path"]), "apis": sorted(api_routes, key=lambda item: item["path"])}
(ROOT / "content" / "route-inventory.json").write_text(json.dumps(route_catalog, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"Indexed {len(page_routes)} pages and {len(api_routes)} API route files")

feature_doc = "\n".join(by_path.get("docs/feature-inventory.md", []))
def feature_section(title):
    match = re.search(r"^## " + re.escape(title) + r"\s*$", feature_doc, re.M)
    if not match:
        return []
    tail = feature_doc[match.end():]
    next_heading = re.search(r"^## ", tail, re.M)
    return tail[:next_heading.start() if next_heading else len(tail)].splitlines()

def markdown_table(title, fields):
    rows = []
    for line in feature_section(title):
        if not line.strip().startswith("|"):
            continue
        cells = [cell.strip() for cell in line.strip().strip("|").split("|")]
        if not cells or cells[0].lower() in {"id", "name", "feature"} or set(cells[0]) <= {"-", ":"}:
            continue
        cells = [re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", cell) for cell in cells]
        if len(cells) >= len(fields):
            rows.append(dict(zip(fields, cells)))
    return rows

def option_list(title):
    lines = [line.strip() for line in feature_section(title) if line.strip()]
    if not lines:
        return []
    return [item.strip() for item in lines[0].split(",") if item.strip()]

setting_fields = [re.search(r"`([^`]+)`", line).group(1) for line in feature_section("Settings") if re.search(r"^- `", line)]
option_categories = [
    {"name": "Clock fonts", "items": option_list("Clock fonts")},
    {"name": "Timer displays", "items": option_list("Timer displays")},
    {"name": "Techniques", "items": option_list("Techniques")},
    {"name": "Flip palettes", "items": option_list("Flip palettes")},
    {"name": "Tallies", "items": option_list("Tallies")},
    {"name": "Alert sounds", "items": option_list("Alert sounds")},
]
feature_options = {
    "settings": setting_fields,
    "choices": option_categories,
    "environments": markdown_table("Environments (96)", ["id", "name", "category", "asset"]),
    "sounds": markdown_table("Sound channels (94)", ["id", "name", "category", "source"]),
}
(ROOT / "content" / "feature-options.json").write_text(json.dumps(feature_options, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"Indexed {len(setting_fields)} setting fields, {len(feature_options['environments'])} environments, and {len(feature_options['sounds'])} sound channels")

snippets = []
for path, spans in ranges.items():
    lines = by_path.get(path)
    if not lines:
        continue
    for start, end in spans:
        snippets.append({"path": path, "start": start, "end": min(end, len(lines)), "text": "\n".join(lines[start - 1:end])})
(ROOT / "content" / "snippets.json").write_text(json.dumps(snippets, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
