import io
import unittest
import zipfile
from xml.etree import ElementTree as ET
from report_replace import W, analyze, replace_report

OLD = {'project': '123456789012', 'name': 'EXAMPLE INC.', 'client_no': '000123', 'address': 'Old Road'}
NEW = {'project': '987654321012', 'name': 'NEW & COMPANY', 'client_no': '000456', 'address': 'New Road'}

def p(value):
    return f'<w:p><w:r><w:rPr><w:rFonts w:ascii="Arial"/><w:sz w:val="20"/></w:rPr><w:t>{value}</w:t></w:r></w:p>'

def fixture(form=False, missing=False, extra=''):
    number = p(OLD['project'])
    if form:
        number = ('<w:p><w:r><w:fldChar w:fldCharType="begin"><w:ffData><w:textInput>'
                  f'<w:default w:val="{OLD["project"]}"/></w:textInput></w:ffData></w:fldChar></w:r>'
                  '<w:r><w:instrText> FORMTEXT </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r>'
                  f'<w:r><w:t>{OLD["project"]}</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p>')
    split = '<w:p><w:r><w:rPr><w:b/></w:rPr><w:t>EXAMPLE </w:t></w:r><w:r><w:rPr><w:i/></w:rPr><w:t>INC.</w:t></w:r></w:p>'
    rows = [('Report No.:', number), ('Client:', split)]
    if not missing: rows += [('Client number:', p(OLD['client_no'])), ('Address:', p(OLD['address']))]
    rows += [('Manufacturer:', p(OLD['name'])), ('Manufacturer number:', p(OLD['client_no'])), ('Address:', p(OLD['address']))]
    table = '<w:tbl>' + ''.join('<w:tr><w:tc>'+p(k)+'</w:tc><w:tc>'+v+'</w:tc></w:tr>' for k,v in rows) + '</w:tbl>'
    raw = f'<w:document xmlns:w="{W}"><w:body>{table}{p("ref " + OLD["project"] + " MEQ.pdf")}{p("X" + OLD["project"] + "1")}{extra}</w:body></w:document>'
    out = io.BytesIO()
    with zipfile.ZipFile(out,'w') as z:
        z.writestr('word/document.xml',raw)
        z.writestr('word/header1.xml',f'<w:hdr xmlns:w="{W}">{p(OLD["project"])}</w:hdr>')
        z.writestr('word/styles.xml', b'untouched styles')
        z.writestr('word/media/image1.png', b'untouched media')
        z.writestr('docProps/core.xml', b'untouched properties')
    return out.getvalue()

class ReplacementTests(unittest.TestCase):
    def test_minimal_changes_and_styles(self):
        source=fixture(); meta=analyze(source)[0]
        self.assertEqual(meta['counts'],dict(project=3,name=1,address=1,client_no=1))
        output,audit=replace_report(source,NEW,meta['sha256'])
        with zipfile.ZipFile(io.BytesIO(source)) as before, zipfile.ZipFile(io.BytesIO(output)) as after:
            for name in before.namelist():
                if name not in audit['changedParts']:self.assertEqual(before.read(name),after.read(name))
            raw=after.read('word/document.xml'); root=ET.fromstring(raw); ns={'w':W}
            full=''.join(root.itertext())
            self.assertIn(NEW['name'],full)
            self.assertIn('X'+OLD['project']+'1',full)
            self.assertEqual(full.count(OLD['name']),1)  # Manufacturer remains unchanged.
            self.assertEqual(full.count(OLD['address']),1)
            self.assertIn(b'<w:b/><w:highlight w:val="yellow"/>',raw)
            self.assertIn(b'<w:i/><w:highlight w:val="yellow"/>',raw)
            for run in root.findall('.//w:r',ns):
                value=''.join(run.itertext())
                if value in ('ref ',' MEQ.pdf',OLD['name'],OLD['address']):
                    self.assertIsNone(run.find('w:rPr/w:highlight',ns))
    def test_form_default_and_missing(self):
        source=fixture(form=True,missing=True);meta=analyze(source)[0]
        self.assertEqual(set(meta['missing']),{'address','client_no'})
        out,_=replace_report(source,NEW,meta['sha256'])
        with zipfile.ZipFile(io.BytesIO(out)) as z:
            raw=z.read('word/document.xml')
            self.assertIn(f'<w:default w:val="{NEW["project"]}"/>'.encode(),raw)
            self.assertIn(b'<w:instrText> FORMTEXT </w:instrText>',raw)
            self.assertEqual(raw.count(b'w:fldCharType='),3)
    def test_unchanged_is_identical(self):
        source=fixture(); self.assertEqual(replace_report(source,OLD,analyze(source)[0]['sha256'])[0],source)
    def test_hash_mismatch(self):
        with self.assertRaises(ValueError):replace_report(fixture(),NEW,'wrong')
    def test_dynamic_field_rejected(self):
        with self.assertRaises(ValueError):analyze(fixture(extra=f'<w:p><w:fldSimple w:instr="REF Project"> <w:r><w:t>{OLD["project"]}</w:t></w:r></w:fldSimple></w:p>'))
    def test_invalid_values(self):
        source=fixture();digest=analyze(source)[0]['sha256']
        for value in ('', 'a\nb', '../bad'):
            with self.assertRaises(ValueError):replace_report(source,dict(NEW,project=value),digest)

if __name__=='__main__': unittest.main()
