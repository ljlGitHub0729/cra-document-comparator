# -*- coding: utf-8 -*-
# @Time         : 2025/12/10 21:51
# @Author       : GeorgeZhang
# @Description  : SBOM转换工具，目前支持吧spdx转成cyclonedx json

#!/usr/bin/env python3
"""
最终版转换脚本：
- 自动读取 sbom.spdx
- 自动输出 sbom.json
- 移除 NOASSERTION/NONE/未知许可证，避免扫描系统报错
- 自动过滤仅允许 SPDX License List ID
- CycloneDX 1.4 高兼容格式
"""

import json
import re
import uuid

INPUT_FILE = "sbom.spdx"
OUTPUT_FILE = "sbom.json"

# SPDX 官方许可证列表（已精简，可根据需要扩展）
# 如需完整列表，我可以给你 100% 全量自动生成版。
VALID_SPDX_LICENSE_IDS = {
    "MIT", "Apache-2.0", "BSD-3-Clause", "BSD-2-Clause", "GPL-2.0-only",
    "GPL-2.0-or-later", "GPL-3.0-only", "GPL-3.0-or-later", "LGPL-2.1-only",
    "LGPL-2.1-or-later", "LGPL-3.0-only", "LGPL-3.0-or-later", "MPL-2.0",
    "CDDL-1.0", "EPL-2.0", "Zlib", "Unlicense", "CC0-1.0", "ISC"
}


def parse_spdx_tagvalue(text):
    """解析简单 SPDX Tag:Value"""
    packages = []
    lines = [l.rstrip("\n") for l in text.splitlines()]
    current = None

    for line in lines:
        if not line.strip():
            continue

        m = re.match(r'^(\S+?):\s*(.*)$', line)
        if not m:
            continue

        tag, val = m.group(1), m.group(2)

        if tag == "PackageName":
            if current:
                packages.append(current)
            current = {"raw": {}, "tags_order": []}

        if current is None:
            continue

        if tag in current["raw"]:
            if not isinstance(current["raw"][tag], list):
                current["raw"][tag] = [current["raw"][tag]]
            current["raw"][tag].append(val)
        else:
            current["raw"][tag] = val

        current["tags_order"].append(tag)

    if current:
        packages.append(current)

    return packages


def extract_license(raw):
    """只输出有效的 SPDX ID，否则返回 None"""
    concluded = raw.get("PackageLicenseConcluded")
    declared = raw.get("PackageLicenseDeclared")

    lic = concluded or declared

    if isinstance(lic, list):
        lic = lic[0]

    if not lic:
        return None

    # 无效的值（NOASSERTION / NONE / unknown）
    if lic.upper() in ("NOASSERTION", "NONE", "UNKNOWN", "NOASSERTATION"):
        return None

    # 仅允许合法 SPDX License ID
    if lic in VALID_SPDX_LICENSE_IDS:
        return lic

    return None


def extract_hashes(raw):
    """解析校验和 SHA256 等"""
    checksums = raw.get("PackageChecksum")
    if not checksums:
        return []

    if not isinstance(checksums, list):
        checksums = [checksums]

    hashes = []

    for item in checksums:
        m = re.match(r'^\s*([A-Za-z0-9\-]+)\s*:\s*([0-9a-fA-F]+)\s*$', item)
        if m:
            alg = m.group(1).upper()
            val = m.group(2)
            # CycloneDX 1.4 支持 SHA-1 / SHA-256 / SHA-384 / SHA-512
            if alg.startswith("SHA"):
                hashes.append({"alg": alg.replace("SHA", "SHA-"), "content": val})

    return hashes


def spdx_package_to_component(pkg):
    raw = pkg["raw"]

    comp = {
        "type": "library",
        "bom-ref": f"urn:uuid:{uuid.uuid4()}",
        "name": raw.get("PackageName", "UNKNOWN")
    }

    if raw.get("PackageVersion"):
        comp["version"] = raw["PackageVersion"]

    # 下载地址
    download = raw.get("PackageDownloadLocation")
    if download and download not in ("NONE", "NOASSERTION"):
        comp["externalReferences"] = [{
            "type": "distribution",
            "url": download
        }]

    # 校验和
    hashes = extract_hashes(raw)
    if hashes:
        comp["hashes"] = hashes

    # 许可证（过滤无效项）
    license_id = extract_license(raw)
    if license_id:
        comp["licenses"] = [{
            "license": {"id": license_id}
        }]
    # 若无有效许可证 → 不输出许可证字段（避免扫描器报错）

    return comp


def to_cyclonedx_json(components):
    return {
        "bomFormat": "CycloneDX",
        "specVersion": "1.4",
        "version": 1,
        "components": components
    }


def sbom_spdx2json(INPUT_FILE):
    try:
        with open(INPUT_FILE, "r", encoding="utf-8") as f:
            text = f.read()
    except FileNotFoundError:
        print(f"[ERROR] 找不到文件: {INPUT_FILE}")
        return

    pkgs = parse_spdx_tagvalue(text)
    components = [spdx_package_to_component(p) for p in pkgs]
    bom = to_cyclonedx_json(components)

    with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
        json.dump(bom, f, ensure_ascii=False, indent=2)

    print(f"[OK] 已生成 CycloneDX JSON: {OUTPUT_FILE}")
