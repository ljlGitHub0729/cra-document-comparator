import tempfile
import unittest
import zipfile
from pathlib import Path
from xml.sax.saxutils import escape
from red_parser import extract_tds, extract_trf, compare_red, trf_part
from review_engine import model_items


def p(s):return '<w:p><w:r><w:t>'+escape(s)+'</w:t></w:r></w:p>'
def table(rows):return '<w:tbl>'+''.join('<w:tr>'+''.join('<w:tc>'+''.join(p(x) for x in cell.split('\n'))+'</w:tc>' for cell in row)+'</w:tr>' for row in rows)+'</w:tbl>'
def save(path,body):
    with zipfile.ZipFile(path,'w') as z:z.writestr('word/document.xml','<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+body+'</w:body></w:document>')


class RedTests(unittest.TestCase):
    def run_pair(self,header='C: PASS\nFC: None\nFS: PASS',summary='None',observation='None'):
        with tempfile.TemporaryDirectory() as d:
            a,b=Path(d)/'a.docx',Path(d)/'b.docx'
            save(a,table([['EN 18031-1:2024']])+table([['6.1.1','[ACM-1] Requirement','','P']]))
            body=table([['Result','Conceptual','Functional Completeness','Functional Sufficiency'],['[ACM-1][D]','PASS',summary,'PASS'],['[ACM-1][E]','FAIL','FAIL','FAIL']])
            body+=p('1.1.D [ACM-1]')+table([['Applicability [D] In scope',header],['1.1.D.1 Requirement']])
            for n,heading,result in [(2,'Conceptual','Verdict is PASS'),(3,'Functional completeness',observation),(4,'Functional sufficiency','Verdict is PASS')]:
                body+=p(f'1.1.D.{n} {heading} assessment')+table([['Assessment observation:\nEvidence document 1\n'+result] if result!='None' else ['Assessment observation:\nNone']])
            save(b,body)
            self.assertEqual(trf_part(a),'D')
            left,right=extract_trf(a,'D'),extract_tds(b,'D')
            self.assertEqual(len(right),1)
            return compare_red(left,right)[0]

    def test_none_and_scope(self):self.assertEqual(self.run_pair()['status'],'same')
    def test_dimension_conflict_not_hidden_by_aggregate(self):
        row=self.run_pair(header='C: PASS\nFC: PASS\nFS: PASS',observation='Verdict is PASS')
        self.assertEqual(row['status'],'internal_conflict')
        self.assertEqual(row['crossStatus'],'same')
    def test_typo_not_silently_accepted(self):
        row=self.run_pair(header='C: PASS\nCC: None\nFS: PASS')
        self.assertEqual(row['status'],'unknown')
        self.assertEqual(row['right']['unrecognizedHeaders'][0]['raw'],'CC: None')
        self.assertEqual(row['right']['assessments'][0]['sources']['header']['values'],['PASS'])
    def test_missing_observation_not_pass(self):self.assertEqual(self.run_pair(observation='Evidence only')['status'],'unknown')
    def test_none_is_not_na(self):self.assertEqual(self.run_pair(summary='N/A')['status'],'internal_conflict')
    def test_remark_is_not_model(self):self.assertEqual(model_items('ABC-xxxxx\n(Remark: x: "Blank", "numbers", "letters")'),['ABC-xxxxx'])

    def test_cck2_cc_alias_preserves_source(self):
        from unittest.mock import patch
        import red_parser
        original=red_parser.root_of
        def renamed(path):
            root=original(path)
            for node in root.iter():
                if node.text:node.text=node.text.replace('ACM-1','CCK-2')
            return root
        with patch('red_parser.root_of',side_effect=renamed):
            row=self.run_pair(header='C: PASS\nCC: PASS\nFS: PASS',summary='PASS',observation='Verdict is PASS')
        self.assertEqual(row['status'],'same')
        fc=row['right']['assessments'][1]['sources']['header']
        self.assertEqual(fc['labelAlias'],'CC')
        self.assertEqual(fc['evidence'][0]['raw'],'CC: PASS')
