"""檢查 docs/ 的規格是否自洽，以及和資料層是否對得上。需要 pip install pyyaml。"""
import re
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
METHODS = ("get", "post", "put", "patch", "delete")
WRITES = """saveDraft submit withdraw addFile removeFile upsertLog removeLog comment approve returnItem reopen
signItem clearSign createSignLink signByToken fetchFromSIS toggleSaved markRead markAllRead postNotice updateNotice
deleteNotice extendDue clearDue postActivity deleteActivity setAwardAmount clearAwardAmount reviewCredits createBatch
markBatch removeFromBatch deleteBatch importCredits createPlan cancelPlan restoreFile restoreLog""".split()
# 這些操作不需要帶內容，網址本身就說完了；其他會改資料的操作都要寫清楚要傳什麼
NO_BODY = {"/auth/logout", "/items/{itemId}/withdraw", "/me/notices/read-all", "/notices/{noticeId}/read", "/me/activities/{activityId}/save",
           "/items/{itemId}/files/{fileId}/restore"}


class Strict(yaml.SafeLoader):
    """safe_load 遇到重複的鍵會默默蓋掉前一個，這裡改成記錄下來。"""
    dups = []


def _mapping(loader, node):
    out = {}
    for k, v in node.value:
        key = loader.construct_object(k, deep=True)
        if key in out:
            Strict.dups.append(f"openapi.yaml 第 {k.start_mark.line + 1} 行重複的鍵 {key}")
        out[key] = loader.construct_object(v, deep=True)
    return out


Strict.add_constructor(yaml.resolver.BaseResolver.DEFAULT_MAPPING_TAG, _mapping)


def main():
    text = (ROOT / "docs/openapi.yaml").read_text(encoding="utf-8")
    sql = (ROOT / "docs/schema.sql").read_text(encoding="utf-8")
    guide = (ROOT / "docs/index.html").read_text(encoding="utf-8")
    data = (ROOT / "assets/data.js").read_text(encoding="utf-8")
    doc = yaml.load(text, Strict)
    bad, ops, comp = list(Strict.dups), 0, doc["components"]
    for kind, name in sorted(set(re.findall(r"#/components/(\w+)/(\w+)", text))):
        if name not in comp.get(kind, {}):
            bad.append(f"引用不存在：{kind}/{name}")
    for path, node in doc["paths"].items():
        need = set(re.findall(r"{(\w+)}", path))
        for m in METHODS:
            if m not in node:
                continue
            ops += 1
            op = node[m]
            params = [comp["parameters"][p["$ref"].split("/")[-1]] if "$ref" in p else p
                      for p in node.get("parameters", []) + op.get("parameters", [])]
            if {p["name"] for p in params if p["in"] == "path"} != need:
                bad.append(f"{m} {path} 的路徑參數沒宣告齊")
            if m in ("post", "put", "patch") and path not in NO_BODY and not op.get("requestBody"):
                bad.append(f"{m} {path} 沒寫要傳什麼內容")
            if not op.get("responses"):
                bad.append(f"{m} {path} 沒有 responses")
            for code, r in (op.get("responses") or {}).items():
                if "$ref" not in r and not r.get("description"):
                    bad.append(f"{m} {path} {code} 沒有 description")
    tables = len(re.findall(r"^CREATE TABLE ", sql, re.M))
    if f"<b>{ops}</b><span>API 操作" not in guide:
        bad.append(f"接入說明寫的操作數和實際的 {ops} 不同")
    if f"<b>{tables}</b><span>資料表" not in guide:
        bad.append(f"接入說明寫的資料表數和實際的 {tables} 不同")
    exported = data[data.index("window.LX = {"):]
    for name in WRITES:
        if not re.search(rf"\b{name}: {name}\b", exported):
            bad.append(f"資料層沒有 LX.{name}")
        if not re.search(rf"LX\.{name}\b", text):
            bad.append(f"openapi.yaml 沒有對應 LX.{name}")
    print("\n".join(bad) if bad else f"全部通過（{ops} 個操作、{tables} 張表）")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
