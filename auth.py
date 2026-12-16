"""Single administrator, hashed credential, bounded in-memory sessions. No database."""
import hashlib
import hmac
import json
import os
import secrets
import threading
import time
from http.cookies import SimpleCookie
from urllib.parse import urlsplit

try:
    from auth_local import SALT, PASSWORD_HASH
except ModuleNotFoundError as exc:
    if exc.name != 'auth_local':
        raise
    SALT = PASSWORD_HASH = ''

TTL = 24 * 60 * 60
_sessions = {}
_attempts = []
_lock = threading.Lock()


def password_digest(password, salt, iterations=600000):
    """PBKDF2-HMAC-SHA256, 32 bytes, including Python builds without OpenSSL."""
    native = getattr(hashlib, 'pbkdf2_hmac', None)
    if native is not None:
        return native('sha256', password, salt, iterations)
    # RFC 8018 PBKDF2, block 1. Same salt, iteration count and output as native.
    template = hmac.new(password, digestmod=hashlib.sha256)
    def prf(value):
        state = template.copy()
        state.update(value)
        return state.digest()
    u = prf(salt + b'\x00\x00\x00\x01')
    accumulated = int.from_bytes(u, 'big')
    for _ in range(1, iterations):
        u = prf(u)
        accumulated ^= int.from_bytes(u, 'big')
    return accumulated.to_bytes(32, 'big')


def session_token(headers):
    try:
        cookie = SimpleCookie(headers.get('Cookie', ''))
        return cookie['toolbox_session'].value if 'toolbox_session' in cookie else ''
    except Exception:
        return ''


def authenticated(headers):
    token = session_token(headers)
    with _lock:
        now = time.time()
        for key in list(_sessions):
            if _sessions[key] <= now:
                del _sessions[key]
        return token in _sessions


class LoginMixin:
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('X-Frame-Options', 'DENY')
        super().end_headers()

    def _redirect_login(self):
        self.send_response(303)
        self.send_header('Location', '/login.html')
        self.send_header('Content-Length', '0')
        self.end_headers()

    def _require_login(self):
        if authenticated(self.headers):
            return True
        if urlsplit(self.path).path.startswith('/api/'):
            self._json(401, {'error': '请先登录', 'login_required': True})
        else:
            self._redirect_login()
        return False

    def send_head(self):
        # Also covers HEAD and encoded paths: only this exact public file is exempt.
        if urlsplit(self.path).path != '/login.html' and not self._require_login():
            return None
        return super().send_head()

    def list_directory(self, path):
        self.send_error(403, 'Directory listing disabled')
        return None

    def _auth_post(self):
        origin = self.headers.get('Origin')
        if (origin and urlsplit(origin).netloc != self.headers.get('Host')) or self.headers.get('Sec-Fetch-Site') == 'cross-site':
            self._json(403, {'error': '请求来源不允许'})
            return True
        path = urlsplit(self.path).path
        if path not in {'/api/login', '/api/logout'}:
            return not self._require_login()
        if self.headers.get_content_type() != 'application/json':
            self._json(415, {'error': '请使用登录页面提交'})
            return True
        if path == '/api/logout':
            with _lock:
                _sessions.pop(session_token(self.headers), None)
            self._auth_response('', 0)
            return True
        try:
            length = int(self.headers.get('Content-Length', '0'))
            if not 0 < length <= 4096:
                raise ValueError()
            data = json.loads(self.rfile.read(length))
            username, password = data.get('username'), data.get('password')
            if not isinstance(username, str) or not isinstance(password, str):
                raise ValueError()
        except (ValueError, AttributeError):
            self._json(400, {'error': '登录信息格式错误'})
            return True
        with _lock:
            now = time.time()
            _attempts[:] = [t for t in _attempts if now - t < 60]
            if len(_attempts) >= 10:
                self._json(429, {'error': '尝试过于频繁，请一分钟后再试'})
                return True
            _attempts.append(now)
        try:
            candidate = password_digest(password.encode(), bytes.fromhex(SALT)).hex()
        except Exception as exc:
            self.log_message('Password verification unavailable: %s', type(exc).__name__)
            self._json(503, {'error': '登录服务暂不可用，请联系管理员查看服务日志'})
            return True
        if not (hmac.compare_digest(candidate, PASSWORD_HASH) and username == 'admin'):
            self._json(401, {'error': '账号或密码错误'})
            return True
        token = secrets.token_urlsafe(32)
        with _lock:
            _sessions.pop(session_token(self.headers), None)
            if len(_sessions) >= 1000:
                _sessions.pop(next(iter(_sessions)))
            _sessions[token] = time.time() + TTL
        self._auth_response(token, TTL)
        return True

    def _auth_response(self, token, age):
        self.send_response(200)
        secure = '; Secure' if os.environ.get('CRA_COOKIE_SECURE') == '1' else ''
        self.send_header('Set-Cookie', f'toolbox_session={token}; Path=/; HttpOnly; SameSite=Strict; Max-Age={age}{secure}')
        body = b'{"ok":true}'
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)
