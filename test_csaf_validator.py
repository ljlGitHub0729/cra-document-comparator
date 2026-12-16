import json
import unittest
from csaf_validator import validate_csaf

class CSAFTests(unittest.TestCase):
    def test_missing_fields(self):
        result=validate_csaf(b'{}')
        self.assertFalse(result['valid'])
        self.assertTrue(result['errors'][0]['suggestion'])
    def test_duplicate(self):
        with self.assertRaises(ValueError):validate_csaf(b'{"document":{},"document":{}}')
    def test_unsupported_version(self):
        with self.assertRaises(ValueError):validate_csaf(b'{"document":{"csaf_version":"2.1"}}')
    def test_minimal_valid_and_invalid_date(self):
        data={'document':{'category':'csaf_base','csaf_version':'2.0','title':'Example','publisher':{'category':'vendor','name':'Example','namespace':'https://example.com'},'tracking':{'id':'EXAMPLE-1','status':'final','version':'1','current_release_date':'2026-01-01T00:00:00Z','initial_release_date':'2026-01-01T00:00:00Z','revision_history':[{'number':'1','date':'2026-01-01T00:00:00Z','summary':'Initial'}]}}}
        self.assertTrue(validate_csaf(json.dumps(data).encode())['valid'])
        data['document']['tracking']['current_release_date']='invalid'
        self.assertFalse(validate_csaf(json.dumps(data).encode())['valid'])
