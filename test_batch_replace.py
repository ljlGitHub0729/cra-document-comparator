import io
import json
import unittest
import zipfile
from email.message import Message
from server import AppHandler
from test_report_replace import fixture, NEW

class BatchTests(unittest.TestCase):
    def request(self,action,files,fields=None):
        boundary='test-batch-boundary'; chunks=[]
        for i,data in enumerate(files):
            chunks.append(f'--{boundary}\r\nContent-Disposition: form-data; name="documents"; filename="report-{i}.docx"\r\nContent-Type: application/octet-stream\r\n\r\n'.encode()+data+b'\r\n')
        for key,value in (fields or {}).items():
            chunks.append(f'--{boundary}\r\nContent-Disposition: form-data; name="{key}"\r\n\r\n{value}\r\n'.encode())
        body=b''.join(chunks)+f'--{boundary}--\r\n'.encode()
        handler=object.__new__(AppHandler);handler.path='/api/report-replace/'+action
        handler.headers=Message();handler.headers['Content-Length']=str(len(body));handler.headers['Content-Type']='multipart/form-data; boundary='+boundary
        handler.rfile=io.BytesIO(body);handler.wfile=io.BytesIO();statuses=[]
        handler.send_response=statuses.append;handler.send_header=lambda *a:None;handler.end_headers=lambda:None
        handler._report_replace()
        return statuses[0],handler.wfile.getvalue()

    def test_five_reports_preview_and_download(self):
        files=[fixture() for _ in range(5)]
        status,body=self.request('inspect',files);self.assertEqual(status,200)
        docs=json.loads(body)['documents'];self.assertEqual(len(docs),5)
        status,body=self.request('generate',files,{'confirmed':'true','values':json.dumps(NEW),'hashes':json.dumps([d['sha256'] for d in docs])})
        self.assertEqual(status,200)
        with zipfile.ZipFile(io.BytesIO(body)) as z:self.assertEqual(len(z.namelist()),5);self.assertIsNone(z.testzip())
