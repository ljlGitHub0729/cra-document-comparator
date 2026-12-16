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
    def test_confirmation(self):
        with self.assertRaises(ValueError):generate(RAW)
    def test_failed_job_cleanup(self):
        seen=[]
        def fail(*args,**kwargs):
            seen.append(kwargs['cwd'])
            return subprocess.CompletedProcess(args[0],1,b'',b'Test failure')
        with patch('automatic_word_service.subprocess.run',side_effect=fail):
            with self.assertRaises(ValueError):generate(RAW,True)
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
                full=zipfile.ZipFile(io.BytesIO(generate(RAW,True,folder_mode='full')))
                self.assertIn('empty/',full.namelist());self.assertIn('reference.txt',full.namelist())
                minimal=zipfile.ZipFile(io.BytesIO(generate(RAW,True,folder_mode='minimal')))
                self.assertEqual(len(minimal.namelist()),8)
                self.assertTrue(all(n.startswith('TEST123/') for n in minimal.namelist()))
