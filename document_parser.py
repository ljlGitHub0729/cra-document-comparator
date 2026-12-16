from __future__ import annotations

import re
import subprocess
import unicodedata
import zipfile
from collections import OrderedDict
from pathlib import Path
from xml.etree import ElementTree as ET

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
CLAUSE_RE = re.compile(r"\[([A-Z]{2,5}(?:-\d+)?-(?:RQ|RC)-\d{2})\]", re.I)
VERDICT_RE = re.compile(r"^(PASS|FAIL|P|F|N/?A|NOT APPLICABLE)$", re.I)

FIELDS = OrderedDict([
    ("project_no", ("项目号", ["Report No.", "Order No/Item No.", "Project number"])),
    ("client", ("客户", ["Client", "Applier (full name & add.)/ Customer No."])),
    ("product", ("产品名称", ["Type of test object", "ToE", "Product", "Name of product in PS-AUF ( E. & G.)", "Name in CBW"])),
    ("model", ("代表型号", ["Model No.", "Model and/ or type reference", "Type of product"])),
    ("standard", ("适用标准", ["Standard", "Proper standards/ Correct parameters of the product"])),
    ("firmware", ("固件版本", ["Firmware Version", "Device firmware version"])),
    ("pcb", ("PCB 版本", ["Hardware PCB Version", "PCB"])),
    ("communication", ("通信接口", ["Communication interface", "Supported Interface"])),
    ("local_interface", ("本地接口", ["Local interfaces", "Local Interface"])),
    ("user_interface", ("用户界面", ["Human user interfaces", "User Interface"])),
    ("protocol", ("网络协议", ["Network Protocols", "Supported protocol"])),
    ("os", ("操作系统", ["OS"])),
    ("cloud", ("云平台", ["Cloud", "Support cloud service"])),
    ("trademark", ("商标", ["Trademark"])),
    ("manufacturer", ("制造商", ["Manufacturer", "Factory 1"])),
    ("project_handler", ("项目负责人", ["Project handler", "Project Handler"])),
    ("test_engineer", ("测试工程师", ["Test Engineer", "Name of Engineer"])),
    ("date", ("日期", ["Date of issue", "Order date", "Application for test date"])),
])


def extract_docx(path: Path) -> str:
    with zipfile.ZipFile(path) as zf:
        root = ET.fromstring(zf.read("word/document.xml"))
    lines = []
    body = root.find(f"{W}body")
    if body is None:
        return ""
    for element in body.iter():
        if element.tag == f"{W}p":
            text = "".join((node.text or "") for node in element.iter(f"{W}t")).strip()
            if text:
                lines.append(text)
    return "\n".join(lines)


def extract_doc(path: Path) -> str:
    tool = Path("/usr/bin/textutil")
    if not tool.exists():
        raise RuntimeError("当前系统缺少 textutil，无法读取旧版 .doc 文件；请先另存为 .docx")
    proc = subprocess.run([str(tool), "-convert", "txt", "-stdout", str(path)], capture_output=True)
    if proc.returncode:
        raise RuntimeError("旧版 .doc 文件读取失败，请先用 Word 另存为 .docx")
    return proc.stdout.decode("utf-8", errors="replace")


def extract_text(path: Path) -> str:
    return extract_docx(path) if path.suffix.lower() == ".docx" else extract_doc(path)


def clean(value: str) -> str:
    value = unicodedata.normalize("NFKC", value)
    return re.sub(r"\s+", " ", value).strip(" \t:：")


def canonical(value: str) -> str:
    value = clean(value).lower().replace("recommendation", "recommendation")
    return re.sub(r"[^a-z0-9]+", "", value)


def extract_clauses(text: str):
    lines = [clean(x) for x in text.splitlines() if clean(x)]
    occurrences = {}
    for i, line in enumerate(lines):
        match = re.fullmatch(r"\[([A-Z]{2,5}(?:-\d+)?-(?:RQ|RC)-\d{2})\]", line, re.I)
        if not match:
            continue
        clause_id = match.group(1).upper()
        # TDS uses: [ID] / [ID] In Scope / PASS / x.x.x Requirement / requirement text.
        # TRF uses: [ID] / requirement text / P. Prefer only these canonical ID rows,
        # never cross-references embedded in evidence paragraphs.
        end = next((j for j in range(i + 1, len(lines))
                    if re.fullmatch(r"\[[A-Z]{2,5}(?:-\d+)?-(?:RQ|RC)-\d{2}\]", lines[j], re.I)), len(lines))
        window = lines[i + 1:end]
        requirement_at = next((n for n, value in enumerate(window[:8])
                               if re.match(r"^\d+(?:\.\d+){2,}\s+Requirement$", value, re.I)), None)
        start = requirement_at + 1 if requirement_at is not None else 0
        parts = []
        verdict = ""
        for nxt in window:
            if VERDICT_RE.match(nxt):
                verdict = normalize_verdict(nxt)
                break
        for nxt in window[start:]:
            if re.fullmatch(r"\[[A-Z]{2,5}(?:-\d+)?-(?:RQ|RC)-\d{2}\]", nxt, re.I):
                break
            if re.match(r"^(Assessment units|Assessment observation|Verdict is|Remark is)", nxt, re.I):
                break
            if VERDICT_RE.match(nxt):
                if not verdict:
                    verdict = normalize_verdict(nxt)
                break
            if re.match(rf"^\[{re.escape(clause_id)}\]\s+In Scope$", nxt, re.I):
                continue
            if re.match(r"^\d+(?:\.\d+){2,}\s+Requirement$", nxt, re.I):
                continue
            parts.append(nxt)
        body = clean(" ".join(parts))
        score = len(canonical(body))
        previous = occurrences.get(clause_id)
        verdicts = list(previous[1].get("verdicts", [])) if previous else []
        if verdict and verdict not in verdicts:
            verdicts.append(verdict)
        if previous is None or score > previous[0]:
            occurrences[clause_id] = (score, {"id": clause_id, "text": body, "verdict": verdict or (previous[1]["verdict"] if previous else "")})
        occurrences[clause_id][1]["verdicts"] = verdicts
        occurrences[clause_id][1]["conflict"] = len(verdicts) > 1
    return {key: value[1] for key, value in occurrences.items()}


def extract_parameters(text: str):
    lines = [clean(x) for x in text.splitlines() if clean(x)][:420]
    result = {}
    for key, (label, aliases) in FIELDS.items():
        candidates = []
        for i, line in enumerate(lines):
            for alias in aliases:
                pattern = re.compile(rf"^[•\-]?\s*{re.escape(alias)}\s*[:：]?\s*(.*)$", re.I)
                match = pattern.match(line)
                if not match:
                    continue
                value = clean(match.group(1))
                if value.startswith("("):
                    value = ""
                if not value and i + 1 < len(lines):
                    value = lines[i + 1]
                if key == "standard" and value.lower().startswith("this tuv"):
                    value = next((x for x in lines[i + 1:i + 6] if re.search(r"(?:PPP|EN)\s*\d", x, re.I)), value)
                blocked = {"parameters", "paramters", "other information", "date", "signature", "remark"}
                if value and value.lower() not in blocked:
                    candidates.append(value)
        if candidates:
            value = candidates[0]
            result[key] = {"label": label, "value": value[:1200]}
    return result


def normalize_verdict(value):
    value = clean(value).upper()
    return {"P": "PASS", "F": "FAIL", "NA": "N/A", "NOT APPLICABLE": "N/A"}.get(value, value)


def compare_clause_sets(left, right):
    rows = []
    for clause_id in sorted(set(left) | set(right), key=clause_sort_key):
        a, b = left.get(clause_id), right.get(clause_id)
        if not a:
            status = "missing_left"
        elif not b:
            status = "missing_right"
        else:
            if a.get("conflict") or b.get("conflict"):
                status = "internal_conflict"
            elif not a["verdict"] or not b["verdict"]:
                status = "unknown"
            elif normalize_verdict(a["verdict"]) != normalize_verdict(b["verdict"]):
                status = "verdict_diff"
            else:
                status = "same"
        rows.append({"id": clause_id, "status": status, "left": a, "right": b})
    return rows


def clause_sort_key(value):
    parts = re.split(r"(\d+)", value)
    return [int(x) if x.isdigit() else x for x in parts]


def parameter_matrix(documents):
    keys = []
    for _, _, params in documents:
        for key in params:
            if key not in keys:
                keys.append(key)
    rows = []
    for key in keys:
        values = [params.get(key, {}).get("value", "") for _, _, params in documents]
        present = [canonical(v) for v in values if v]
        consistent = len(set(present)) <= 1 if present else True
        label = next((params[key]["label"] for _, _, params in documents if key in params), key)
        rows.append({"key": key, "label": label, "values": values, "consistent": consistent})
    return rows


def analyze_documents(files, report_type='auto', review_options=None):
    from verdict_parser import extract_docx_verdicts, detect_type, compare_sources, NAMES
    if report_type not in {'auto','risk','vulnerability','red'}:
        raise ValueError('无效的报告类型')
    parsed = []
    detected = []
    red_scope = None
    for index, (path, original_name) in enumerate(files):
        text = extract_text(path)
        if len(text.strip()) < 20:
            raise ValueError(f"无法从 {original_name} 读取有效文本")
        if index < 2:
            if path.suffix.lower() != '.docx':
                raise ValueError('TRF/TDS 三处判定核对需要 .docx 文件，请先另存为 .docx；Checklist 仍可选填 .doc')
            if re.search(r'EN\s*18031\s*[-–]\s*[123]\b',text,re.I) and not CLAUSE_RE.search(text):
                from red_parser import trf_part, extract_trf, extract_tds
                if index==0:red_scope=trf_part(path)
                if red_scope is None:raise ValueError('TRF 与 TDS 类型不同，请上传对应的 RED 报告')
                clauses=extract_trf(path,red_scope) if index==0 else extract_tds(path,red_scope)
                kind='red'
            else:
                clauses = extract_docx_verdicts(path, 'trf' if index==0 else 'tds')
                kind = detect_type(clauses, text)
            if not clauses or kind == 'unknown':
                raise ValueError(f'{original_name}：未识别到支持的条款判定表，不能判为一致')
            detected.append(kind)
        else:
            clauses = {}
        parsed.append((original_name, clauses, extract_parameters(text)))
    if len(set(detected)) != 1:
        raise ValueError('TRF 与 TDS 的报告类型不同，请上传同一类型的两份报告')
    actual = detected[0]
    if report_type != 'auto' and actual != report_type:
        raise ValueError(f'上传文件识别为{NAMES[actual]}，与选择的报告类型不符')
    if actual=='red':
        from red_parser import compare_red
        comparison=compare_red(parsed[0][1],parsed[1][1])
    else:comparison = compare_sources(parsed[0][1], parsed[1][1])
    counts = {key: sum(row["status"] == key for row in comparison) for key in (
        "same", "verdict_diff", "unknown", "internal_conflict", "missing_left", "missing_right"
    )}
    result = {
        'reportType': actual,
        'reportTypeLabel': NAMES[actual],
        'warnings': ['TDS 三处判定独立核对；缺少位置时标记未完整核对，不推定一致。PC 表示有条件通过，与 PASS 不同。'],
        "files": [{"name": name, "clauseCount": len(clauses), "parameterCount": len(params)} for name, clauses, params in parsed],
        "summary": {"total": len(comparison), **counts},
        "clauses": comparison,
        "parameters": parameter_matrix(parsed),
    }
    if actual=='red':
        result['reportTypeLabel'] += ' · EN 18031-'+{'D':'1','E':'2','F':'3'}[red_scope]+' / '+red_scope
        result['warnings']=['仅对照本次 TRF 分册对应范围；TDS 的 C / FC / FS 及子项逐项核对。None 表示无需该类评估，不等同 N/A。条款汇总按 FAIL、PENDING、PC、PASS、N/A 优先级推导，需人工确认适用性；缺失判定不推定通过。']
    from review_engine import review_documents
    result['review'] = review_documents(files,result,review_options)
    result['parameters'] = result['review']['parameters']
    return result
