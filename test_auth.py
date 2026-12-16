import hashlib
import http.client
import json
import threading
import unittest
from unittest.mock import patch
from http.server import ThreadingHTTPServer
import auth
from server import AppHandler

class LoginTest(unittest.TestCase):
    def test_fallback_vectors(self):
        for password, salt, count in [(b'password', b'salt', 1), (b'password', b'salt', 4096), (b'a\\x00b', b'salt', 600000)]:
            expected = hashlib.pbkdf2_hmac('sha256', password, salt, count)
            with patch.object(hashlib, 'pbkdf2_hmac', None):
                self.assertEqual(auth.password_digest(password, salt, count), expected)

    def test_lifecycle_without_native_pbkdf2(self):
        native = hashlib.pbkdf2_hmac
        # Keep fixture hashing available; force the server's native lookup off.
        original = auth.password_digest
        def fallback(*args, **kwargs):
            with patch.object(hashlib, 'pbkdf2_hmac', None):
                return original(*args, **kwargs)
        with patch.object(auth, 'password_digest', side_effect=fallback):
            self.test_access_lifecycle()

    def test_access_lifecycle(self):
        salt='01'*16
        hashed=hashlib.pbkdf2_hmac('sha256',b'test-only-password',bytes.fromhex(salt),600000).hex()
        with patch.object(auth,'SALT',salt),patch.object(auth,'PASSWORD_HASH',hashed):
            server=ThreadingHTTPServer(('127.0.0.1',0),AppHandler)
            thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
            def request(method,path,body=None,cookie=None,origin=None):
                conn=http.client.HTTPConnection('127.0.0.1',server.server_port)
                headers={'Content-Type':'application/json'}
                if cookie:headers['Cookie']=cookie
                if origin:headers['Origin']=origin
                conn.request(method,path,json.dumps(body) if body is not None else None,headers)
                r=conn.getresponse();data=r.read();result=(r.status,dict(r.getheaders()),data);conn.close();return result
            try:
                for path in ['/','/firmware-worker.js','/packetlens/','/%69ndex.html','/login.html/../index.html']:
                    self.assertEqual(request('GET',path)[0],303)
                    self.assertEqual(request('HEAD',path)[0],303)
                self.assertEqual(request('GET','/api/system-status')[0],401)
                self.assertEqual(request('POST','/api/compare',{})[0],401)
                self.assertEqual(request('GET','/login.html')[0],200)
                self.assertEqual(request('POST','/api/login',{'username':'admin','password':'wrong'})[0],401)
                self.assertEqual(request('POST','/api/login',{'username':'other','password':'test-only-password'})[0],401)
                code,headers,_=request('POST','/api/login',{'username':'admin','password':'test-only-password'})
                self.assertEqual(code,200);cookie=headers['Set-Cookie'].split(';')[0]
                self.assertIn('HttpOnly',headers['Set-Cookie']);self.assertIn('SameSite=Strict',headers['Set-Cookie'])
                self.assertEqual(request('GET','/',cookie=cookie)[0],200)
                self.assertEqual(request('GET','/packetlens/',cookie=cookie)[0],200)
                self.assertEqual(request('POST','/api/logout',{},cookie, 'https://untrusted.example')[0],403)
                self.assertEqual(request('POST','/api/logout',{},cookie)[0],200)
                self.assertEqual(request('GET','/',cookie=cookie)[0],303)
            finally:
                server.shutdown();server.server_close();auth._attempts.clear();auth._sessions.clear()

if __name__=='__main__':unittest.main()
