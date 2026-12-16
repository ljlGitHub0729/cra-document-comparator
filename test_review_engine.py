import unittest
from unittest.mock import patch
from collections import Counter
from review_engine import validate_baseline, review_documents, compare_model_lists, match_field, model_header, load_document, resolve_reference
from pathlib import Path
import tempfile
import zipfile
from verdict_parser import W


class ReviewTests(unittest.TestCase):
    def test_ep_vertical_metadata_and_model_list(self):
        def p(t):return f'<w:p><w:r><w:t>{t}</w:t></w:r></w:p>'
        rows=[['Project no.:','Holder of Certificate:'],['TEST123','Example Holder'],['Product: Coffee Machine'],['Model(s): A, B, C'],['Standards: PPP 17027:2026']]
        xml='<w:tbl>'+''.join('<w:tr>'+''.join('<w:tc>'+p(c)+'</w:tc>' for c in row)+'</w:tr>' for row in rows)+'</w:tbl>'
        with tempfile.TemporaryDirectory() as directory:
            path=Path(directory)/'ep.docx'
            with zipfile.ZipFile(path,'w') as archive:archive.writestr('word/document.xml',f'<w:document xmlns:w="{W[1:-1]}"><w:body>{xml}</w:body></w:document>')
            doc=load_document(path,'ep.docx','EP')
        self.assertEqual(doc['facts']['project_no']['text'],'TEST123')
        self.assertEqual(doc['facts']['client']['text'],'Example Holder')
        self.assertEqual(doc['facts']['model']['text'],'A, B, C')
        self.assertEqual(doc['facts']['standard']['text'],'PPP 17027:2026')
    def test_module_column_only_with_context(self):
        cells=lambda labels:[{'text':v} for v in labels]
        header=model_header([cells(['No.','Module','Communication module','MCU/SOC','Firmware','PCB'])])
        self.assertEqual(header[1], [None,'model','module','soc','firmware','pcb'])
        self.assertIsNone(model_header([cells(['Module','Firmware','PCB'])]))

    def test_field_aliases_are_bounded(self):
        self.assertEqual(match_field('Mainboard PCB No.'),'pcb')
        self.assertEqual(match_field('Device Firmware Version'),'firmware')
        self.assertEqual(match_field('Model Number'),'model')
        self.assertEqual(match_field('MCU / SoC'),'soc')
        self.assertIsNone(match_field('Daughterboard PCB No.'))
        self.assertIsNone(match_field('The firmware is not updated'))

    def test_numbered_table_and_alias_headers(self):
        def p(t):return f'<w:p><w:r><w:t>{t}</w:t></w:r></w:p>'
        def table(rows):return '<w:tbl>'+''.join('<w:tr>'+''.join('<w:tc>'+p(c)+'</w:tc>' for c in row)+'</w:tr>' for row in rows)+'</w:tbl>'
        xml=table([['PCB','Refer to Table 1']])+p('Table 1: Model information')+table([['Model Number','Mainboard PCB No.','Firmware version'],['A','PCB-A','V1'],['B','PCB-B','V2']])
        with tempfile.TemporaryDirectory() as directory:
            path=Path(directory)/'test.docx'
            with zipfile.ZipFile(path,'w') as archive:archive.writestr('word/document.xml',f'<w:document xmlns:w="{W[1:-1]}"><w:body>{xml}</w:body></w:document>')
            doc=load_document(path,'test.docx','TRF')
        self.assertEqual(len(doc['modelTables']),1)
        self.assertEqual(resolve_reference(doc,'pcb',doc['facts']['pcb'],'B')['text'],'PCB-B')
        self.assertIn('Table 1',doc['modelTables'][0]['location'])
        self.assertIn('多个不同值',resolve_reference(doc,'pcb',doc['facts']['pcb'])['note'])
        self.assertIn('未定位',resolve_reference(doc,'pcb',{'text':'Refer to Table 2'})['note'])

    def compare(self,a,b):
        return compare_model_lists([{'name':role,'role':role,'facts':{'model':{'text':v}}} for role,v in [('TRF',a),('TDS',b)]])

    def test_model_lists(self):
        for a,b in [('F200','F200'),('A, B，C','C,A,B'),(', A,','a')]:
            self.assertTrue(self.compare(a,b)['pairs'][0]['same'])
        many=','.join('MODEL-'+str(i) for i in range(60))
        self.assertTrue(self.compare(many,','.join(reversed(many.split(','))))['pairs'][0]['same'])
        diff=self.compare('A,B','A,C')['pairs'][0]
        self.assertEqual(diff['onlyLeft'],['B'])
        self.assertEqual(diff['onlyRight'],['C'])
        self.assertFalse(self.compare('A,A','A')['pairs'][0]['same'])
        self.assertFalse(self.compare('AB','A-B')['pairs'][0]['same'])
        self.assertTrue(self.compare('A,B','A')['pairs'][0]['representativeIncluded'])
        self.assertEqual(self.compare('','A')['pairs'][0]['status'],'missing')

    def test_baseline_type_and_duplicates(self):
        b={'name':'test','reportType':'risk','clauses':[{'id':'RMA-01-RQ-01'}]}
        self.assertEqual(validate_baseline(b,'risk')['clauses'][0]['kind'],'required')
        with self.assertRaises(ValueError):validate_baseline(b,'vulnerability')
        b['clauses']*=2
        with self.assertRaises(ValueError):validate_baseline(b,'risk')

    def empty_doc(self,path,name,role):
        return dict(name=name,role=role,facts={},models={},observations={},bodyCounts=Counter(),paragraphs=[],brokenImages=[])

    @patch('review_engine.load_document')
    def test_bilateral_omission_needs_baseline(self,load):
        load.side_effect=self.empty_doc
        files=[('a','a.docx'),('b','b.docx')]
        result={'reportType':'risk','clauses':[]}
        no=review_documents(files,result)
        self.assertTrue(any(f['rule']=='coverage.no-baseline' for f in no['findings']))
        b={'name':'test','reportType':'risk','clauses':[{'id':'RMA-01-RQ-01','kind':'required'}]}
        yes=review_documents(files,result,{'baseline':b})
        f=next(f for f in yes['findings'] if f['rule']=='coverage.baseline-missing')
        self.assertEqual(f['severity'],'high')
        self.assertFalse(yes['coverage'][0]['trf'])
        self.assertFalse(yes['coverage'][0]['tds'])

    def test_invalid_options(self):
        with self.assertRaises(ValueError):review_documents([],{},['bad'])


if __name__=='__main__':unittest.main()
