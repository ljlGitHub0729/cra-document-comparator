import unittest
from unittest.mock import patch
import subprocess
from automatic_word_service import inspect_yaml,generate,form_yaml

RAW=b'''WriteParameters:
  Base:
    Project_No: "TEST123"
    Test_Standard: PSTI
    Tested_By: Tianxue He
    Checked_By: Ke Jin
    Approved_By: Jiacheng Zhang
    TC_By: Johson (Xiaoxiao) Li
'''

class GenerationTests(unittest.TestCase):
    def test_form_preserves_types_and_unknown_fields(self):
        result=form_yaml(b'WriteParameters:\n  Client:\n    Client_No: "00123"\n    Samples: ["A", "B"]\n    Extra: false\n    Date: 2026-11-25\n')
        self.assertEqual(result['WriteParameters']['Client'],{'Client_No':'00123','Samples':['A','B'],'Extra':False,'Date':'2026-11-25'})
    def test_form_allows_incomplete_inputs(self):
        self.assertEqual(form_yaml(b'WriteParameters:\n  Base:\n    Project_No: ""\n')['WriteParameters']['Base']['Project_No'],'')
    def test_inspect(self):
        result=inspect_yaml(RAW)
        self.assertEqual(result['project'],'TEST123')
        self.assertEqual(len(result['signatures']),4)
    def test_path_injection(self):
        with self.assertRaises(ValueError):inspect_yaml(RAW.replace(b'TEST123',b'../escape'))
    def test_duplicate(self):
        with self.assertRaises(ValueError):inspect_yaml(RAW+b'    Project_No: OTHER\n')
    def test_invalid_yaml_rejected_on_generate(self):
        from yaml import YAMLError
        with self.assertRaises(YAMLError):generate(b"WriteParameters: [")
    def test_failed_job_cleanup(self):
        seen=[]
        def fail(*args,**kwargs):
            seen.append(kwargs['cwd'])
            return subprocess.CompletedProcess(args[0],1,b'',b'Test failure')
        with patch('automatic_word_service.subprocess.run',side_effect=fail):
            with self.assertRaises(ValueError):generate(RAW)
        self.assertFalse(seen[0].exists())

    def test_modes(self):
        with self.assertRaises(ValueError):inspect_yaml(RAW,report_mode='tuya')
        with self.assertRaises(ValueError):inspect_yaml(RAW,folder_mode='invalid')
        red=RAW.replace(b'PSTI',b'RED')+b'    Test_Scope_d: In scope\n    Test_Scope_e: Out of scope\n'
        self.assertEqual(inspect_yaml(red,'tuya','minimal')['report_mode'],'tuya')
        with self.assertRaises(ValueError):inspect_yaml(red.replace(b'Out of scope',b'In scope'),'tuya')

    def test_folder_contents(self):
        import io, zipfile, tempfile
        from pathlib import Path
        with tempfile.TemporaryDirectory() as tmp:
            engine=Path(tmp)
            template=engine/'files/test_folder_template'
            (template/'empty').mkdir(parents=True)
            (template/'reference.txt').write_text('reference')
            def produce(*args,**kwargs):
                target=kwargs['cwd']/'files/generation';target.mkdir(parents=True)
                for i in range(8):
                    with zipfile.ZipFile(target/f'report{i}.docx','w') as z:z.writestr('document.xml','<document/>')
                return subprocess.CompletedProcess(args[0],0,b'',b'')
            with patch('automatic_word_service.ENGINE',engine), patch('automatic_word_service.inspect_yaml',return_value={'project':'TEST123','standard':'PSTI'}), patch('automatic_word_service.subprocess.run',side_effect=produce):
                full=zipfile.ZipFile(io.BytesIO(generate(RAW,folder_mode='full')))
                self.assertIn('TEST123/empty/',full.namelist())
                self.assertIn('TEST123/reference.txt',full.namelist())
                self.assertTrue(all(n.startswith('TEST123/') for n in full.namelist()))
                minimal=zipfile.ZipFile(io.BytesIO(generate(RAW,folder_mode='minimal')))
                self.assertEqual(len(minimal.namelist()),8)
                self.assertTrue(all(n.startswith('TEST123/') for n in minimal.namelist()))

    def test_en303645_dual_trf(self):
        import io
        import zipfile
        from automatic_word_service import ENGINE
        if not (ENGINE / 'files/template/EN303645').is_dir():
            self.skipTest('Local Word templates required')
        raw = RAW.replace(b'PSTI', b'EN303645') + b'    Product_Name: Demo Product\n    Samples: ["A1"]\n'
        with zipfile.ZipFile(io.BytesIO(generate(raw, folder_mode='minimal'))) as archive:
            self.assertEqual(len(archive.namelist()), 9)
            for suffix in (' New', ''):
                name = f'TEST123/TEST123 TRF{suffix}.docx'
                with zipfile.ZipFile(io.BytesIO(archive.read(name))) as report:
                    body = report.read('word/document.xml')
                    self.assertIn(b'TEST123', body)
                    self.assertIn(b'Demo Product', body)
                    self.assertNotIn(b'{{', body)

                    self.assertEqual(b'CB Testing Laboratory' in body, suffix == ' New')
                    for part in report.namelist():
                        self.assertFalse(part.startswith('word/comments'))
                        if part.endswith(('.xml', '.rels')):
                            xml = report.read(part)
                            self.assertNotIn(b'<w:comment', xml)
                            self.assertNotIn(b'<w:highlight w:val="yellow"', xml)
                    # Both references mix title, copyright and inherited text sizes.
                    import xml.etree.ElementTree as ET
                    w = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
                    runs = list(ET.fromstring(body).iter(w+'r'))

                    def properties(text):
                        run = next(r for r in runs if text in ''.join(
                            t.text or '' for t in r.iter(w+'t')))
                        return run.find(w+'rPr')

                    title = properties('ETSI')
                    self.assertEqual(title.find(w+'sz').get(w+'val'), '24')
                    sizes = {r.find(w+'rPr/'+w+'sz').get(w+'val') for r in runs
                             if r.find(w+'t') is not None and r.find(w+'rPr/'+w+'sz') is not None}
                    self.assertIn('16', sizes)
                    for value in ('TEST123', 'Demo Product'):
                        props = properties(value)
                        self.assertEqual(props.find(w+'rFonts').get(w+'ascii'), 'Arial')
                        self.assertIsNone(props.find(w+'sz'))

    def test_highlights_preserve_text_and_styles(self):
        from automatic_word_engine.utils.report_marks import mark_word
        from docx import Document
        from docx.enum.text import WD_COLOR_INDEX
        doc = Document()
        p = doc.add_paragraph()
        p.add_run("URL: To").bold = True
        p.add_run("Do / to do / todo.")
        doc.sections[0].header.paragraphs[0].text = "TODO"
        mark_word(doc)
        self.assertEqual(p.text, "URL: ToDo / to do / todo.")
        marked = [r for r in p.runs if r.font.highlight_color == WD_COLOR_INDEX.YELLOW]
        self.assertEqual(''.join(r.text for r in marked), "ToDoto dotodo")
        self.assertTrue(marked[0].bold)
        self.assertEqual(doc.sections[0].header.paragraphs[0].runs[0].font.highlight_color, WD_COLOR_INDEX.YELLOW)

    def test_view_uploads(self):
        import tempfile
        from pathlib import Path
        from automatic_word_service import save_views
        for invalid in ({'Top':b'invalid'}, {'../Front':b'x'}):
            with tempfile.TemporaryDirectory() as tmp, self.assertRaises(ValueError):
                save_views(Path(tmp), invalid)

    def test_partial_view_http(self):
        import io, zipfile
        from pathlib import Path
        from PIL import Image
        from server import AppHandler
        from automatic_word_service import ENGINE
        if not (ENGINE / 'config/photo/ATT1').is_dir():
            self.skipTest('Local photos required')
        buf=io.BytesIO()
        Image.new('RGB',(453,278),'orange').save(buf,'PNG')
        def part(key, data):
            return (f'--boundary\r\nContent-Disposition: form-data; name="{key}"; filename="upload"\r\n\r\n'.encode()
                    + data + b'\r\n')
        data=part('yaml',RAW)+part('Top',buf.getvalue())+b'--boundary--\r\n'
        request=(f'POST /api/automatic-word/generate HTTP/1.0\r\nContent-Type: multipart/form-data; boundary=boundary\r\nX-Folder-Mode: minimal\r\nContent-Length: {len(data)}\r\n\r\n'.encode()+data)
        class LocalRequest(AppHandler):
            def _require_login(self):return True
            def setup(self):
                self.rfile=io.BytesIO(request)
                self.wfile=io.BytesIO()
            def finish(self):pass
        response=LocalRequest(None,('127.0.0.1',0),None).wfile.getvalue()
        header,body=response.split(b'\r\n\r\n',1)
        self.assertIn(b'200 OK',header,body[:200])
        with zipfile.ZipFile(io.BytesIO(body)) as archive:
            photo=archive.read('TEST123/TEST123 TRF Att1 PhotoDocument.docx')
        with zipfile.ZipFile(io.BytesIO(photo)) as doc:
            images=[doc.read(n) for n in doc.namelist() if n.startswith('word/media/')]
            defaults=ENGINE/'config/photo/ATT1'
            self.assertTrue((defaults/'Front View.jpeg').read_bytes() in images)
            self.assertFalse((defaults/'Top View.jpeg').read_bytes() in images)
            self.assertTrue(any(Image.open(io.BytesIO(im)).size==(453,278) for im in images))
