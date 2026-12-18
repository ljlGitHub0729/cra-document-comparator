"""Flag unfinished text after template rendering, preserving the surrounding runs."""
import re
from copy import deepcopy
from docx.oxml.ns import qn
from docx.enum.text import WD_COLOR_INDEX

TODO = re.compile(r'(?<![a-z])to[ \t\u00a0-]*do(?![a-z])', re.I)
P, R, PR, T = map(qn, ('w:p','w:r','w:rPr','w:t'))


def mark_paragraph(paragraph):
    # A YAML value can span several runs, including differently formatted runs.
    nodes = []
    offset = 0
    for node in paragraph.iter(T):
        if node.text and node.getparent().tag == R and next(node.iterancestors(P)) is paragraph:
            nodes.append((offset, node))
            offset += len(node.text)
    matches = list(TODO.finditer(''.join(n.text for _, n in nodes)))
    if not matches:
        return
    # Split only the affected runs. Preserve drawings, fields, breaks and whitespace.
    for start, node in reversed(nodes):
        text = node.text
        spans = [(max(0, m.start()-start), min(len(text), m.end()-start))
                 for m in matches if m.start() < start+len(text) and m.end() > start]
        if not spans:
            continue
        run = node.getparent()
        def empty_run():
            clone = deepcopy(run)
            for child in list(clone):
                if child.tag != PR:
                    clone.remove(child)
            return clone
        tail = empty_run()
        for child in list(node.itersiblings()):
            tail.append(child)
        anchor = run
        cursor = 0
        for left, right in spans:
            for value, mark in ((text[cursor:left], False), (text[left:right], True)):
                if not value:
                    continue
                segment = empty_run()
                segment.add_t(value)
                if mark:
                    segment.get_or_add_rPr().get_or_add_highlight().val = WD_COLOR_INDEX.YELLOW
                anchor.addnext(segment)
                anchor = segment
            cursor = right
        if text[cursor:]:
            segment = empty_run()
            segment.add_t(text[cursor:])
            anchor.addnext(segment)
            anchor = segment
        if any(c.tag != PR for c in tail):
            anchor.addnext(tail)
        run.remove(node)
        if not any(c.tag != PR for c in run):
            run.getparent().remove(run)


def mark_word(document):
    for part in document.part.package.parts:
        if re.fullmatch(r'/word/(document|header\d+|footer\d+)\.xml', str(part.partname)):
            for paragraph in part.element.iter(P):
                mark_paragraph(paragraph)


def mark_excel(workbook):
    from openpyxl.styles import PatternFill
    yellow = PatternFill('solid', fgColor='FFFFFF00')
    for sheet in workbook:
        for row in sheet.iter_rows():
            for cell in row:
                if cell.data_type == 's' and isinstance(cell.value, str) and TODO.search(cell.value):
                    cell.fill = yellow
