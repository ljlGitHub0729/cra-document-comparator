from __future__ import annotations

import cgi
import json
import os
import sys
import tempfile
import io
import zipfile
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path

from document_parser import analyze_documents

ROOT = Path(__file__).resolve().parent
MAX_UPLOAD = 120 * 1024 * 1024


class AppHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT / "static"), **kwargs)

    def do_POST(self):
        if self.path in {'/api/report-replace/inspect', '/api/report-replace/generate'}:
            self._report_replace()
            return
        if self.path == '/api/cyclonedx/validate':
            try:
                length = int(self.headers.get('Content-Length', '0'))
                if not 0 < length <= MAX_UPLOAD:
                    raise ValueError('请选择不超过 120 MB 的 CycloneDX JSON/XML 文件')
                from cyclonedx_validator import validate_bom
                result = validate_bom(self.rfile.read(length))
                self._json(200, result)
            except Exception as exc:
                self._json(400, {'error': str(exc)})
            return
        if self.path != "/api/compare":
            self.send_error(404)
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length <= 0 or length > MAX_UPLOAD:
                raise ValueError("上传内容为空或超过 120 MB 限制")
            form = cgi.FieldStorage(
                fp=self.rfile,
                headers=self.headers,
                environ={"REQUEST_METHOD": "POST", "CONTENT_TYPE": self.headers.get("Content-Type", "")},
            )
            files = []
            with tempfile.TemporaryDirectory(prefix="cra-compare-") as tmp:
                for field_name in ("document_a", "document_b", "document_c"):
                    item = form[field_name] if field_name in form else None
                    if item is None or not getattr(item, "filename", ""):
                        if field_name == "document_c":
                            continue
                        raise ValueError("请上传 TRF 和 TDS 两份必填文件")
                    safe_name = Path(item.filename).name
                    suffix = Path(safe_name).suffix.lower()
                    if suffix not in {".doc", ".docx"}:
                        raise ValueError(f"不支持的文件类型：{safe_name}")
                    target = Path(tmp) / f"{field_name}{suffix}"
                    target.write_bytes(item.file.read())
                    files.append((target, safe_name))
                options_text = form.getfirst('review_options', '{}')
                if len(options_text)>200000:
                    raise ValueError('审核基准过大')
                result = analyze_documents(files, form.getfirst('report_type', 'auto'), json.loads(options_text))
            self._json(200, result)
        except Exception as exc:
            self._json(400, {"error": str(exc)})

    def _report_replace(self):
        from report_replace import analyze, replace_report
        try:
            length = int(self.headers.get('Content-Length', '0'))
            if not 0 < length <= MAX_UPLOAD:
                raise ValueError('上传总大小须在 120 MB 以内')
            form = cgi.FieldStorage(fp=self.rfile, headers=self.headers,
                environ={'REQUEST_METHOD': 'POST', 'CONTENT_TYPE': self.headers.get('Content-Type', ''),
                         'CONTENT_LENGTH': str(length)})
            items = form['documents'] if 'documents' in form else []
            if not isinstance(items, list): items = [items]
            if not 1 <= len(items) <= 3: raise ValueError('请选择 1–3 份 DOCX 模板')
            files = []
            for item in items:
                name = Path(item.filename or '').name
                if not name.lower().endswith('.docx'): raise ValueError('仅支持 DOCX 文件')
                files.append((name, item.file.read()))
            if self.path.endswith('/inspect'):
                self._json(200, {'documents': [dict(analyze(data)[0], filename=name) for name, data in files]})
                return
            if form.getfirst('confirmed') != 'true': raise ValueError('请先确认替换预览')
            values = json.loads(form.getfirst('values', '{}'))
            hashes = json.loads(form.getfirst('hashes', '[]'))
            if not isinstance(hashes, list) or len(hashes) != len(files): raise ValueError('请重新预览文件')
            output = io.BytesIO()
            with zipfile.ZipFile(output, 'w', zipfile.ZIP_DEFLATED) as archive:
                for index, (name, data) in enumerate(files):
                    modified, audit = replace_report(data, values, hashes[index])
                    archive.writestr(f'{index + 1}-{Path(name).stem}-updated.docx', modified)
            body = output.getvalue()
            self.send_response(200)
            self.send_header('Content-Type', 'application/zip')
            self.send_header('Content-Disposition', 'attachment; filename="updated-reports.zip"')
            self.send_header('Cache-Control', 'no-store')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        except Exception as exc:
            self._json(400, {'error': str(exc)})

    def _json(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, fmt, *args):
        sys.stdout.write("[%s] %s\n" % (self.log_date_time_string(), fmt % args))


if __name__ == "__main__":
    host = os.environ.get("CRA_HOST", "127.0.0.1")
    port = int(os.environ.get("CRA_PORT", "8765"))
    print(f"CRA 文档比对工具已启动：http://{host}:{port}")
    ThreadingHTTPServer((host, port), AppHandler).serve_forever()
