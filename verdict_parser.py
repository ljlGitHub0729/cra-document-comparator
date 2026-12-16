"""Extract verdicts from specific Word table locations, including form fields."""
import re
import zipfile
from xml.etree import ElementTree as ET

W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
ID = r'[A-Z]{2,5}-\d+-(?:RQ|RC)-\d+'
ID_START = re.compile(r'^\[?(' + ID + r')\]?(?=\s|$)', re.I)
NAMES = {'red': 'RED 网络安全', 'vulnerability': 'CRA 漏洞处理', 'risk': 'CRA 风险分析'}
SOURCE_NAMES = {'table': 'Verdict Table / Result', 'header': '正文条款右上角', 'observation': 'Assessment observation / Verdict is'}


def norm(text):
    value = re.sub(r'\s+', ' ', text).strip(' \t\n:：.;。').upper()
    return {'P': 'PASS', 'F': 'FAIL', 'NA': 'N/A', 'N / A': 'N/A',
            'NOT APPLICABLE': 'N/A', 'PASS ON CONDITION': 'PC',
            'PASS ON CONDITIONS': 'PC', 'PASS (ON CONDITION)': 'PC',
            'PASS ON CONDITION (PC)': 'PC'}.get(value, value)


def verdict(text):
    value = norm(text)
    return value if value in {'PASS', 'FAIL', 'N/A', 'PC', 'PENDING'} else ''


def plain(node):
    return '\n'.join(''.join(t.text or '' for t in p.iter(W+'t')) for p in node.iter(W+'p'))


def paragraph_text(p):
    """Use stored dropdown selection/default, never all the list choices."""
    chunks, stack, methods = [], [], []
    for node in p.iter():
        if node.tag == W+'fldChar':
            kind = node.get(W+'fldCharType')
            if kind == 'begin':
                dropdown = node.find('.//'+W+'ddList')
                selected, method = '', ''
                if dropdown is not None:
                    entries = [e.get(W+'val', '') for e in dropdown.findall(W+'listEntry')]
                    def index(tag, fallback):
                        item = dropdown.find(W+tag)
                        try:
                            number = int(item.get(W+'val')) if item is not None else fallback
                            return number if 0 <= number < len(entries) else fallback
                        except (TypeError, ValueError):
                            return fallback
                    default = index('default', 0)
                    choice = index('result', default)
                    if entries:
                        selected = entries[choice]
                        method = '下拉字段已选值' if dropdown.find(W+'result') is not None else '下拉字段默认值'
                stack.append({'selected': selected, 'method': method, 'cache': [], 'result': False})
            elif kind == 'separate' and stack:
                stack[-1]['result'] = True
            elif kind == 'end' and stack:
                field = stack.pop()
                cached = ''.join(field['cache'])
                value = field['selected'] or cached
                if field['method']:
                    methods.append(field['method'])
                if stack:
                    stack[-1]['cache'].append(value)
                else:
                    chunks.append(value)
        elif node.tag == W+'t':
            if stack:
                if stack[-1]['result']:
                    stack[-1]['cache'].append(node.text or '')
            else:
                chunks.append(node.text or '')
    return ''.join(chunks), ', '.join(dict.fromkeys(methods)) or '正文文本'


def cell_values(cell, location):
    found = []
    for p in cell.iter(W+'p'):
        text, method = paragraph_text(p)
        value = verdict(text)
        if value:
            found.append({'value': value, 'raw': text.strip(), 'method': method, 'location': location})
    return found


def extract_docx_verdicts(path, role):
    with zipfile.ZipFile(path) as archive:
        root = ET.fromstring(archive.read('word/document.xml'))
    clauses = {}
    def record(clause_id, source, evidence=(), present=True):
        item = clauses.setdefault(clause_id, {'id': clause_id, 'text': '', 'sources': {}})
        bucket = item['sources'].setdefault(source, {'present': False, 'values': [], 'evidence': []})
        bucket['present'] |= present
        for entry in evidence:
            if entry['value'] not in bucket['values']:
                bucket['values'].append(entry['value'])
            bucket['evidence'].append(entry)
    for ti, table in enumerate(root.iter(W+'tbl'), 1):
        rows = table.findall(W+'tr')
        result_column = None
        for ri, row in enumerate(rows, 1):
            cells = row.findall(W+'tc')
            if not cells:
                continue
            texts = [plain(c).strip() for c in cells]
            if any('clause' in t.lower() for t in texts) and any(t.lower() in {'result', 'verdict'} for t in texts):
                result_column = next(i for i,t in enumerate(texts) if t.lower() in {'result','verdict'})
                continue
            match = ID_START.match(texts[0])
            if not match:
                continue
            clause_id = match.group(1).upper()
            location = f'表 {ti} / 行 {ri}'
            if result_column is not None:
                cell = cells[result_column] if result_column < len(cells) else None
                record(clause_id, 'table', cell_values(cell, location) if cell is not None else [])
                continue
            if role == 'trf':
                # TRF requirement rows end with a dedicated verdict cell.
                if len(cells) >= 2:
                    record(clause_id, 'table', cell_values(cells[-1], location))
                continue
            if ri != 1:
                continue
            record(clause_id, 'header', [e for c in cells[1:] for e in cell_values(c, location)], len(cells) > 1)
            record(clause_id, 'observation', present=False)
            for body_row in rows[1:]:
                for cell in body_row.findall(W+'tc'):
                    paragraphs = list(cell.iter(W+'p'))
                    for pi, p in enumerate(paragraphs):
                        text, method = paragraph_text(p)
                        # Excludes 'The verdict PASS is assigned if' boilerplate.
                        statement = re.match(r'^\s*(?:the\s+)?verdict\s+is\s*[:：]?\s*(.*?)\s*$', text, re.I)
                        if not statement:
                            continue
                        raw = statement.group(1)
                        if not raw and pi+1 < len(paragraphs):
                            next_text, next_method = paragraph_text(paragraphs[pi+1])
                            if verdict(next_text):
                                raw, method = next_text, next_method
                        value = verdict(raw)
                        evidence = [{'value': value, 'raw': raw, 'method': method,
                                     'location': f'表 {ti} / Verdict is'}] if value else []
                        record(clause_id, 'observation', evidence)
    for item in clauses.values():
        for source in (('table',) if role == 'trf' else ('header','observation','table')):
            item['sources'].setdefault(source, {'present': False, 'values': [], 'evidence': []})
        values = list(dict.fromkeys(v for s in item['sources'].values() for v in s['values']))
        table_values = item['sources']['table']['values']
        item.update(verdict=table_values[0] if len(table_values)==1 else '', verdicts=values, conflict=len(values)>1)
    return clauses


def detect_type(clauses, text):
    prefixes = {key.split('-')[0] for key in clauses}
    if prefixes & {'RMA', 'CLA'}:
        return 'risk'
    if prefixes & {'PRE', 'RCP', 'VRF', 'RMD', 'RLS', 'PRA'}:
        return 'vulnerability'
    return 'unknown'


def compare_sources(left, right):
    from document_parser import clause_sort_key
    rows = []
    for key in sorted(set(left)|set(right), key=clause_sort_key):
        a, b = left.get(key), right.get(key)
        source_values = [s['values'] for s in b['sources'].values()] if b else []
        internal = 'conflict' if len({v for values in source_values for v in values})>1 else (
            'incomplete' if not b or any(not values for values in source_values) else 'same')
        av = a['sources']['table']['values'] if a else []
        bv = b['sources']['table']['values'] if b else []
        cross = 'unknown' if len(av)!=1 or len(bv)!=1 else ('same' if av==bv else 'different')
        if not a: status='missing_left'
        elif not b: status='missing_right'
        elif internal=='conflict' or len(av)>1: status='internal_conflict'
        elif cross=='different': status='verdict_diff'
        elif internal=='incomplete' or cross=='unknown': status='unknown'
        else: status='same'
        rows.append({'id':key,'left':a,'right':b,'status':status,'tdsStatus':internal,'crossStatus':cross})
    return rows
