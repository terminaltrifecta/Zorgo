"""Load the USDA FNDDS ingredients table into Supabase.

The script:
1. discovers the current official USDA FNDDS ingredients workbook URL,
2. parses the XLSX with only the Python standard library,
3. creates `public.fndds_ingredients` when creation access is available, and
4. upserts the workbook rows into Supabase through PostgREST.

Required environment variables:
- SUPABASE_URL
- SUPABASE_SERVICE_ROLE_KEY (preferred) or SUPABASE_ANON_KEY

Optional environment variables:
- SUPABASE_PG_META_URL
  Explicit pg-meta query endpoint if your project exposes one.
"""

from __future__ import annotations

import json
import os
import re
import urllib.error
import urllib.parse
import urllib.request
import zipfile
from dataclasses import dataclass
from io import BytesIO
from pathlib import Path
from typing import Any
from xml.etree import ElementTree as ET


DEFAULT_PAGE_SIZE = 1000
UPSERT_BATCH_SIZE = 500
TABLE_NAME = "fndds_ingredients"
USDA_DISCOVERY_URL = (
    "https://www.ars.usda.gov/northeast-area/beltsville-md-bhnrc/"
    "beltsville-human-nutrition-research-center/food-surveys-research-group/"
    "docs/fndds-download-databases/"
)
USDA_FALLBACK_XLSX_URL = (
    "https://www.ars.usda.gov/ARSUserFiles/80400530/apps/"
    "2021-2023%20FNDDS%20At%20A%20Glance%20-%20FNDDS%20Ingredients.xlsx"
)
XML_NS = {
    "main": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
    "rel": "http://schemas.openxmlformats.org/package/2006/relationships",
}
DEFAULT_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/123.0.0.0 Safari/537.36"
    ),
    "Accept": "*/*",
}


class SupabaseRequestError(RuntimeError):
    """Raised when a Supabase REST request fails."""


class FnddsImportError(RuntimeError):
    """Raised when the USDA workbook cannot be discovered or parsed."""


@dataclass(frozen=True)
class WorkbookMetadata:
    source_url: str
    dataset_label: str


def _load_dotenv_file(path: Path, override: bool = False) -> bool:
    if not path.exists() or not path.is_file():
        return False

    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#"):
            continue
        if line.startswith("export "):
            line = line[len("export ") :].strip()
        if "=" not in line:
            continue

        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip()
        if not key:
            continue

        if len(value) >= 2 and value[0] == value[-1] and value[0] in {"'", '"'}:
            value = value[1:-1]

        if override or key not in os.environ:
            os.environ[key] = value

    return True


def _load_local_dotenv() -> None:
    searched: set[Path] = set()
    cwd = Path.cwd().resolve()

    cwd_env = cwd / ".env"
    if cwd_env not in searched:
        _load_dotenv_file(cwd_env)
        searched.add(cwd_env)

    this_file = Path(__file__).resolve()
    for parent in this_file.parents:
        env_path = parent / ".env"
        if env_path in searched:
            continue
        if _load_dotenv_file(env_path):
            break
        searched.add(env_path)


def _required_env(name: str) -> str:
    value = os.getenv(name, "").strip()
    if not value:
        raise ValueError(f"Missing required environment variable: {name}")
    return value


def _supabase_config() -> tuple[str, str]:
    _load_local_dotenv()
    url = _required_env("SUPABASE_URL").rstrip("/")
    key = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip() or os.getenv(
        "SUPABASE_ANON_KEY", ""
    ).strip()
    if not key:
        raise ValueError(
            "Missing SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_ANON_KEY as fallback)."
        )
    return url, key


def _project_ref(supabase_url: str) -> str:
    parsed = urllib.parse.urlparse(supabase_url)
    host = parsed.netloc
    return host.split(".", 1)[0]


def _http_request(
    method: str,
    url: str,
    *,
    headers: dict[str, str] | None = None,
    body: bytes | None = None,
    expected_statuses: set[int] | None = None,
) -> tuple[int, bytes]:
    merged_headers = dict(DEFAULT_HEADERS)
    if headers:
        merged_headers.update(headers)
    request = urllib.request.Request(url, data=body, method=method, headers=merged_headers)
    try:
        with urllib.request.urlopen(request) as response:
            return response.status, response.read()
    except urllib.error.HTTPError as exc:
        payload = exc.read()
        if expected_statuses and exc.code in expected_statuses:
            return exc.code, payload
        message = payload.decode("utf-8", errors="replace")
        raise SupabaseRequestError(f"{method} {url} failed with {exc.code}: {message}") from exc
    except urllib.error.URLError as exc:
        raise SupabaseRequestError(f"{method} {url} failed: {exc.reason}") from exc


def _request_json(
    method: str,
    url: str,
    api_key: str,
    body: bytes | None = None,
    extra_headers: dict[str, str] | None = None,
    expected_statuses: set[int] | None = None,
) -> tuple[int, Any]:
    headers = {
        "apikey": api_key,
        "Authorization": f"Bearer {api_key}",
    }
    if extra_headers:
        headers.update(extra_headers)

    status, payload = _http_request(
        method,
        url,
        headers=headers,
        body=body,
        expected_statuses=expected_statuses,
    )
    if not payload:
        return status, None

    text = payload.decode("utf-8", errors="replace")
    try:
        return status, json.loads(text)
    except json.JSONDecodeError:
        return status, text


def _download_text(url: str) -> str:
    status, payload = _http_request("GET", url)
    if status != 200:
        raise FnddsImportError(f"Expected 200 from {url}, got {status}")
    return payload.decode("utf-8", errors="replace")


def _download_bytes(url: str) -> bytes:
    status, payload = _http_request("GET", url)
    if status != 200:
        raise FnddsImportError(f"Expected 200 from {url}, got {status}")
    return payload


def _normalize_header(value: str) -> str:
    normalized = re.sub(r"[^a-z0-9]+", "_", value.strip().lower()).strip("_")
    return normalized


def _parse_dataset_label(source_url: str) -> str:
    filename = Path(urllib.parse.urlparse(source_url).path).name
    match = re.search(r"(20\d{2})[_-](20\d{2})", filename)
    if match:
        return f"FNDDS {match.group(1)}-{match.group(2)}"
    return "FNDDS Ingredients"


def _sanitize_url(url: str) -> str:
    parsed = urllib.parse.urlsplit(url)
    path = urllib.parse.quote(parsed.path, safe="/%")
    query = urllib.parse.quote_plus(parsed.query, safe="=&%")
    return urllib.parse.urlunsplit((parsed.scheme, parsed.netloc, path, query, parsed.fragment))


def discover_workbook_metadata() -> WorkbookMetadata:
    try:
        html = _download_text(USDA_DISCOVERY_URL)
    except SupabaseRequestError:
        return WorkbookMetadata(
            source_url=_sanitize_url(USDA_FALLBACK_XLSX_URL),
            dataset_label=_parse_dataset_label(USDA_FALLBACK_XLSX_URL),
        )

    hrefs = re.findall(r"""href=["']([^"']+\.xlsx)["']""", html, flags=re.IGNORECASE)
    candidates: list[str] = []
    for href in hrefs:
        absolute = _sanitize_url(urllib.parse.urljoin(USDA_DISCOVERY_URL, href))
        lowered = absolute.lower()
        if "fndds" in lowered and "ingredient" in lowered and "2021-2023" in absolute:
            candidates.append(absolute)

    if not candidates:
        return WorkbookMetadata(
            source_url=_sanitize_url(USDA_FALLBACK_XLSX_URL),
            dataset_label=_parse_dataset_label(USDA_FALLBACK_XLSX_URL),
        )

    source_url = candidates[0]
    return WorkbookMetadata(source_url=source_url, dataset_label=_parse_dataset_label(source_url))


def _read_shared_strings(zf: zipfile.ZipFile) -> list[str]:
    try:
        root = ET.fromstring(zf.read("xl/sharedStrings.xml"))
    except KeyError:
        return []

    values: list[str] = []
    for item in root.findall("main:si", XML_NS):
        parts = [node.text or "" for node in item.findall(".//main:t", XML_NS)]
        values.append("".join(parts))
    return values


def _resolve_sheet_path(zf: zipfile.ZipFile) -> str:
    workbook = ET.fromstring(zf.read("xl/workbook.xml"))
    rels = ET.fromstring(zf.read("xl/_rels/workbook.xml.rels"))

    rel_map = {
        rel.attrib["Id"]: rel.attrib["Target"]
        for rel in rels.findall("rel:Relationship", XML_NS)
    }
    first_sheet = workbook.find("main:sheets/main:sheet", XML_NS)
    if first_sheet is None:
        raise FnddsImportError("Workbook contains no sheets.")

    rel_id = first_sheet.attrib.get("{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id")
    if not rel_id or rel_id not in rel_map:
        raise FnddsImportError("Could not resolve the first worksheet path.")

    target = rel_map[rel_id]
    if target.startswith("/"):
        return target.lstrip("/")
    if target.startswith("xl/"):
        return target
    return f"xl/{target}"


def _column_index(cell_ref: str) -> int:
    letters = "".join(ch for ch in cell_ref if ch.isalpha()).upper()
    index = 0
    for char in letters:
        index = index * 26 + (ord(char) - ord("A") + 1)
    return index - 1


def _cell_value(cell: ET.Element, shared_strings: list[str]) -> str:
    cell_type = cell.attrib.get("t")
    if cell_type == "inlineStr":
        parts = [node.text or "" for node in cell.findall(".//main:t", XML_NS)]
        return "".join(parts)

    value_node = cell.find("main:v", XML_NS)
    value = "" if value_node is None or value_node.text is None else value_node.text
    if cell_type == "s" and value:
        return shared_strings[int(value)]
    return value


def parse_xlsx_rows(workbook_bytes: bytes) -> list[dict[str, str]]:
    with zipfile.ZipFile(BytesIO(workbook_bytes)) as zf:
        shared_strings = _read_shared_strings(zf)
        sheet_path = _resolve_sheet_path(zf)
        sheet_root = ET.fromstring(zf.read(sheet_path))

    rows = sheet_root.findall(".//main:sheetData/main:row", XML_NS)
    header: list[str] | None = None
    parsed_rows: list[dict[str, str]] = []

    for row in rows:
        values_by_index: dict[int, str] = {}
        for cell in row.findall("main:c", XML_NS):
            ref = cell.attrib.get("r", "")
            if not ref:
                continue
            values_by_index[_column_index(ref)] = _cell_value(cell, shared_strings).strip()

        if not values_by_index:
            continue

        max_index = max(values_by_index)
        ordered = [values_by_index.get(index, "").strip() for index in range(max_index + 1)]

        if header is None:
            non_empty = [value for value in ordered if value]
            if len(non_empty) < 2:
                continue
            header = [_normalize_header(value) for value in ordered]
            continue

        if header and all(not cell for cell in ordered):
            continue

        row_map = {
            header[index]: ordered[index] if index < len(ordered) else ""
            for index in range(len(header))
            if header[index]
        }
        if any(value for value in row_map.values()):
            parsed_rows.append(row_map)

    if not header:
        raise FnddsImportError("Workbook did not include a header row.")
    return parsed_rows


def _parse_int(value: str) -> int | None:
    cleaned = value.strip()
    if not cleaned:
        return None
    return int(float(cleaned))


def _parse_float(value: str) -> float | None:
    cleaned = value.strip()
    if not cleaned:
        return None
    return float(cleaned)


def transform_rows(rows: list[dict[str, str]], metadata: WorkbookMetadata) -> list[dict[str, Any]]:
    transformed: list[dict[str, Any]] = []
    for row in rows:
        food_code = _parse_int(row.get("food_code", ""))
        ingredient_code = _parse_int(row.get("ingredient_code", ""))
        seq_num = _parse_int(row.get("seq_num", ""))
        ingredient_description = row.get("ingredient_description", "").strip()
        main_food_description = row.get("main_food_description", "").strip()
        if food_code is None or ingredient_code is None or seq_num is None:
            continue
        if not ingredient_description or not main_food_description:
            continue

        transformed.append(
            {
                "food_code": food_code,
                "main_food_description": main_food_description,
                "wweia_category_number": _parse_int(row.get("wweia_category_number", "")),
                "wweia_category_description": row.get("wweia_category_description", "").strip() or None,
                "seq_num": seq_num,
                "ingredient_code": ingredient_code,
                "ingredient_description": ingredient_description,
                "ingredient_weight": _parse_float(
                    row.get("ingredient_weight", "") or row.get("ingredient_weight_g", "")
                ),
                "retention_code": row.get("retention_code", "").strip() or None,
                "moisture_change": _parse_float(row.get("moisture_change", "")),
                "dataset_label": metadata.dataset_label,
                "source_url": metadata.source_url,
            }
        )
    if not transformed:
        raise FnddsImportError("Parsed workbook rows but none matched the expected FNDDS schema.")
    return transformed


def _table_select_url(table_name: str) -> str:
    url, _ = _supabase_config()
    query = urllib.parse.urlencode({"select": "food_code", "limit": 1})
    return f"{url}/rest/v1/{table_name}?{query}"


def table_exists(table_name: str) -> bool:
    _, api_key = _supabase_config()
    status, payload = _request_json(
        "GET",
        _table_select_url(table_name),
        api_key,
        expected_statuses={404},
    )
    if status == 404:
        if isinstance(payload, dict):
            message = str(payload.get("message", "")).lower()
            if "could not find" in message or "relation" in message:
                return False
        return False
    return True


def _postgrest_insert_url(table_name: str) -> str:
    url, _ = _supabase_config()
    conflict = urllib.parse.quote("food_code,seq_num,ingredient_code", safe=",")
    return f"{url}/rest/v1/{table_name}?on_conflict={conflict}"


def _run_sql_via_rpc(sql: str) -> bool:
    url, api_key = _supabase_config()
    function_names = ["exec_sql", "execute_sql", "run_sql", "sql", "query"]
    payload_options = [
        {"sql": sql},
        {"query": sql},
        {"statement": sql},
    ]

    for function_name in function_names:
        endpoint = f"{url}/rest/v1/rpc/{function_name}"
        for payload in payload_options:
            status, _ = _request_json(
                "POST",
                endpoint,
                api_key,
                body=json.dumps(payload).encode("utf-8"),
                extra_headers={"Content-Type": "application/json"},
                expected_statuses={400, 404},
            )
            if status in {200, 201, 204}:
                return True
    return False


def _run_sql_via_pg_meta(sql: str) -> bool:
    url, api_key = _supabase_config()
    explicit = os.getenv("SUPABASE_PG_META_URL", "").strip()
    candidates: list[str] = []
    if explicit:
        candidates.append(explicit)
    project_ref = _project_ref(url)
    candidates.extend(
        [
            f"{url}/pg-meta/query",
            f"{url}/pg/query",
            f"{url}/pg/v1/query",
            f"{url}/platform/pg-meta/{project_ref}/query",
        ]
    )

    body = json.dumps({"query": sql}).encode("utf-8")
    headers = {
        "apikey": api_key,
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }

    for endpoint in candidates:
        try:
            status, _ = _http_request(
                "POST",
                endpoint,
                headers=headers,
                body=body,
                expected_statuses={400, 401, 403, 404},
            )
        except SupabaseRequestError:
            continue
        if status in {200, 201, 204}:
            return True
    return False


def create_table_if_needed() -> str:
    if table_exists(TABLE_NAME):
        return "existing"

    statements = [
        f"""
        create table if not exists public.{TABLE_NAME} (
            id bigint generated by default as identity primary key,
            food_code bigint not null,
            main_food_description text not null,
            wweia_category_number integer,
            wweia_category_description text,
            seq_num integer not null,
            ingredient_code bigint not null,
            ingredient_description text not null,
            ingredient_weight double precision,
            retention_code text,
            moisture_change double precision,
            dataset_label text not null,
            source_url text not null,
            created_at timestamptz not null default timezone('utc', now()),
            unique (food_code, seq_num, ingredient_code)
        )
        """.strip(),
        (
            f"create index if not exists idx_{TABLE_NAME}_food_code "
            f"on public.{TABLE_NAME} (food_code)"
        ),
        (
            f"create index if not exists idx_{TABLE_NAME}_ingredient_code "
            f"on public.{TABLE_NAME} (ingredient_code)"
        ),
    ]

    for statement in statements:
        if _run_sql_via_rpc(statement):
            continue
        if _run_sql_via_pg_meta(statement):
            continue
        break

    if table_exists(TABLE_NAME):
        return "created"

    raise FnddsImportError(
        "Unable to create public.fndds_ingredients with the available credentials. "
        "Provide direct database access, a working SQL RPC, or a pg-meta endpoint."
    )


def upsert_rows(rows: list[dict[str, Any]]) -> int:
    _, api_key = _supabase_config()
    endpoint = _postgrest_insert_url(TABLE_NAME)
    total = 0

    for start in range(0, len(rows), UPSERT_BATCH_SIZE):
        batch = rows[start : start + UPSERT_BATCH_SIZE]
        body = json.dumps(batch, separators=(",", ":"), ensure_ascii=True).encode("utf-8")
        _request_json(
            "POST",
            endpoint,
            api_key,
            body=body,
            extra_headers={
                "Content-Type": "application/json",
                "Prefer": "resolution=merge-duplicates,return=minimal",
            },
        )
        total += len(batch)

    return total


def main() -> None:
    metadata = discover_workbook_metadata()
    workbook_bytes = _download_bytes(metadata.source_url)
    raw_rows = parse_xlsx_rows(workbook_bytes)
    rows = transform_rows(raw_rows, metadata)
    table_status = create_table_if_needed()
    inserted_count = upsert_rows(rows)

    print(
        json.dumps(
            {
                "table": TABLE_NAME,
                "table_status": table_status,
                "row_count": len(rows),
                "inserted_count": inserted_count,
                "dataset_label": metadata.dataset_label,
                "source_url": metadata.source_url,
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
