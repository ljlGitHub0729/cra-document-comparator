import tempfile
import unittest
import zipfile
from pathlib import Path
from xml.etree import ElementTree as ET

from verdict_parser import W, paragraph_text, extract_docx_verdicts, compare_sources, norm


class VerdictTests(unittest.TestCase):
    def extract(self, xml, role='tds'):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder)/'test.docx'
            with zipfile.ZipFile(path,'w') as archive:
                archive.writestr('word/document.xml',f'<w:document xmlns:w="{W[1:-1]}"><w:body>{xml}</w:body></w:document>')
            return extract_docx_verdicts(path,role)

    def cell(self,text):
        return f'<w:tc><w:p><w:r><w:t>{text}</w:t></w:r></w:p></w:tc>'

    def table(self, rows):
        return '<w:tbl>'+''.join('<w:tr>'+''.join(self.cell(c) for c in row)+'</w:tr>' for row in rows)+'</w:tbl>'

    def test_sources_are_independent(self):
        xml = self.table([['Clause(s) §','Result','Remark'],['RMA-01-RQ-01 Product Context','PASS','']])
        xml += self.table([['RMA-01-RQ-01','N/A'],['Assessment observation:'],['The verdict is FAIL'],['The verdict PASS is assigned if conditions apply']])
        clauses=self.extract(xml)
        self.assertEqual({k:v['values'] for k,v in clauses['RMA-01-RQ-01']['sources'].items()}, {'table':['PASS'],'header':['N/A'],'observation':['FAIL']})
        trf=self.extract(self.table([['RMA-01-RQ-01','requirement','','P']]),'trf')
        row=compare_sources(trf,clauses)[0]
        self.assertEqual(row['tdsStatus'],'conflict')
        self.assertEqual(row['crossStatus'],'same')

    def test_risk_missing_header_is_not_pass(self):
        xml=self.table([['Clause(s) §','Result'],['RMA-07-RQ-01','PC']])+self.table([['RMA-07-RQ-01'],['The verdict is PASS on condition']])
        tds=self.extract(xml)
        trf=self.extract(self.table([['RMA-07-RQ-01','PC']]),'trf')
        row=compare_sources(trf,tds)[0]
        self.assertEqual(row['status'],'unknown')
        self.assertEqual(row['crossStatus'],'same')
        self.assertEqual(tds['RMA-07-RQ-01']['sources']['observation']['values'],['PC'])

    def test_dropdown_selection_and_default(self):
        for config,want in [('', 'PASS'),('<w:default w:val="1"/>','N/A'),('<w:result w:val="2"/>','Pending')]:
            p=ET.fromstring(f'<w:p xmlns:w="{W[1:-1]}"><w:r><w:t>Verdict is </w:t></w:r><w:r><w:fldChar w:fldCharType="begin"><w:ffData><w:ddList>{config}<w:listEntry w:val="PASS"/><w:listEntry w:val="N/A"/><w:listEntry w:val="Pending"/></w:ddList></w:ffData></w:fldChar></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p>')
            self.assertEqual(paragraph_text(p)[0],'Verdict is '+want)

    def test_boilerplate_never_becomes_actual_verdict(self):
        tds=self.extract(self.table([['[PRE-1-RQ-01] In Scope','PASS'],['Verdict is'],['The verdict PASS is assigned if'],['The verdict FAIL is assigned otherwise.']]))
        self.assertEqual(tds['PRE-1-RQ-01']['sources']['observation']['values'],[])

    def test_no_leakage_between_clauses(self):
        xml=self.table([['Clause(s) §','Result'],['RMA-01-RQ-01',''],['RMA-01-RQ-02','PASS']])
        tds=self.extract(xml)
        self.assertEqual(tds['RMA-01-RQ-01']['sources']['table']['values'],[])

    def test_pc_different_from_pass(self):
        self.assertEqual(norm('Pass on condition'),'PC')
        self.assertNotEqual(norm('PC'),norm('PASS'))

    def test_duplicate_source_conflicts(self):
        tds=self.extract(self.table([['Clause(s) §','Result'],['RMA-01-RQ-01','PASS'],['RMA-01-RQ-01','FAIL']]))
        self.assertEqual(tds['RMA-01-RQ-01']['sources']['table']['values'],['PASS','FAIL'])


if __name__=='__main__':
    unittest.main()
