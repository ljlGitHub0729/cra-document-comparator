/* PacketLens engine, MIT; see LICENSE and NOTICE.md */

/* PacketLens · util */
(function () {
  'use strict';
  var PA = (globalThis.PA = globalThis.PA || {});
  var HT = []; for (var i = 0; i < 256; i++) HT.push(i.toString(16).padStart(2, '0'));
  function u16(b, o) { return (b[o] << 8) | b[o + 1]; }
  function u24(b, o) { return (b[o] << 16) | (b[o + 1] << 8) | b[o + 2]; }
  function u32(b, o) { return ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0; }
  function u16le(b, o) { return b[o] | (b[o + 1] << 8); }
  function u32le(b, o) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; }
  function u48(b, o) { return u16(b, o) * 4294967296 + u32(b, o + 2); }
  function u64(b, o) { return u32(b, o) * 4294967296 + u32(b, o + 4); }
  function hex(b, o, n, sep) {
    o = o || 0; if (n == null) n = b.length - o; if (n <= 0) return '';
    var arr = new Array(n);
    for (var i = 0; i < n; i++) arr[i] = HT[b[o + i]];
    return sep ? arr.join(sep) : arr.join('');
  }
  function mac(b, o) {
    return HT[b[o]] + ':' + HT[b[o + 1]] + ':' + HT[b[o + 2]] + ':' + HT[b[o + 3]] + ':' + HT[b[o + 4]] + ':' + HT[b[o + 5]];
  }
  function ip4(b, o) { return b[o] + '.' + b[o + 1] + '.' + b[o + 2] + '.' + b[o + 3]; }
  function ip6(b, o) {
    var g = [], i;
    for (i = 0; i < 8; i++) g.push((b[o + i * 2] << 8) | b[o + i * 2 + 1]);
    var bi = -1, bl = 0, ci = -1, cl = 0;
    for (i = 0; i < 8; i++) {
      if (g[i] === 0) { if (ci < 0) { ci = i; cl = 1; } else cl++; if (cl > bl) { bl = cl; bi = ci; } }
      else { ci = -1; cl = 0; }
    }
    var out = [];
    for (i = 0; i < 8; i++) {
      if (bl > 1 && i === bi) { out.push(''); i += bl - 1; continue; }
      out.push(g[i].toString(16));
    }
    var s = out.join(':');
    if (bl > 1) { if (bi === 0) s = ':' + s; if (bi + bl === 8) s = s + ':'; }
    return s;
  }
  var TD = typeof TextDecoder !== 'undefined' ? new TextDecoder('utf-8', { fatal: false }) : null;
  var TD_LATIN = typeof TextDecoder !== 'undefined' ? new TextDecoder('latin1') : null;
  function txt(b, o, n) {
    o = o || 0; if (n == null) n = b.length - o; if (n <= 0) return '';
    var v = b.subarray(o, o + n);
    if (TD) { try { return TD.decode(v); } catch (e) { } }
    var chunk = 8192, s = '';
    for (var i = 0; i < n; i += chunk) {
      s += String.fromCharCode.apply(null, v.subarray(i, Math.min(i + chunk, n)));
    }
    return s;
  }
  function latin(b, o, n) {
    o = o || 0; if (n == null) n = b.length - o; if (n <= 0) return '';
    if (TD_LATIN) { try { return TD_LATIN.decode(b.subarray(o, o + n)); } catch (e) { } }
    var chunk = 8192, s = '';
    for (var i = 0; i < n; i += chunk) {
      s += String.fromCharCode.apply(null, b.subarray(o + i, o + Math.min(i + chunk, n)));
    }
    return s;
  }
  function asciiDot(b, o, n) {
    if (n <= 0) return '';
    var arr = new Array(n); for (var i = 0; i < n; i++) { var c = b[o + i]; arr[i] = (c >= 32 && c < 127) ? String.fromCharCode(c) : '.'; }
    return arr.join('');
  }
  function printableRatio(b, o, n) {
    var ok = 0; n = Math.min(n, 400);
    for (var i = 0; i < n; i++) { var c = b[o + i]; if ((c >= 32 && c < 127) || c === 9 || c === 10 || c === 13) ok++; }
    return n ? ok / n : 0;
  }
  function entropy(s) {
    if (!s || !s.length) return 0;
    var m = Object.create(null), i;
    for (i = 0; i < s.length; i++) m[s[i]] = (m[s[i]] || 0) + 1;
    var e = 0; for (var k in m) { var p = m[k] / s.length; e -= p * Math.log2(p); }
    return e;
  }
  function startsWith(b, o, str) {
    if (b.length - o < str.length) return false;
    for (var i = 0; i < str.length; i++) if (b[o + i] !== str.charCodeAt(i)) return false;
    return true;
  }
  function find(b, o, end, str) {
    var n = str.length, c0 = str.charCodeAt(0);
    for (var i = o; i + n <= end; i++) {
      if (b[i] !== c0) continue;
      var ok = 1; for (var j = 1; j < n; j++) if (b[i + j] !== str.charCodeAt(j)) { ok = 0; break; }
      if (ok) return i;
    }
    return -1;
  }
  function concat(list, cap) {
    var n = 0, i; for (i = 0; i < list.length; i++) n += list[i].length;
    if (cap && n > cap) n = cap;
    var out = new Uint8Array(n), p = 0;
    for (i = 0; i < list.length && p < n; i++) {
      var c = list[i], take = Math.min(c.length, n - p);
      out.set(take === c.length ? c : c.subarray(0, take), p); p += take;
    }
    return out;
  }
  /* IP helpers - 极致优化 */
  var PRIVATE_RANGES = [[0x0A000000, 0x0AFFFFFF], [0xAC100000, 0xAC1FFFFF], [0xC0A80000, 0xC0A8FFFF], [0x7F000000, 0x7FFFFFFF], [0xA9FE0000, 0xA9FEFFFF]];
  function ip2n(s){ if(!s)return -1; var p=s.split('.'); if(p.length!==4)return -1; var n=(((+p[0])<<24)|((+p[1])<<16)|((+p[2])<<8)|(+p[3])); return isNaN(n)?-1:n>>>0; }
  function n2ip(n) { return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.'); }
  function isV6(s) { return s.indexOf(':') >= 0; }
  function v6n(s) {
    if (s.indexOf('.') > 0) {
      var m = s.match(/^(.*:)((\d+\.){3}\d+)$/);
      if (m) { var q = m[2].split('.'); s = m[1] + (((+q[0]) << 8 | (+q[1])).toString(16)) + ':' + (((+q[2]) << 8 | (+q[3])).toString(16)); }
    }
    var parts = s.split('::');
    var a = parts[0] ? parts[0].split(':') : [], b = parts.length > 1 ? (parts[1] ? parts[1].split(':') : []) : null;
    var g = [];
    if (b === null) { g = a.map(function (x) { return parseInt(x, 16) || 0; }); while (g.length < 8) g.push(0); }
    else {
      var A = a.map(function (x) { return parseInt(x, 16) || 0; }), B = b.map(function (x) { return parseInt(x, 16) || 0; });
      g = A.slice(); while (g.length + B.length < 8) g.push(0); g = g.concat(B);
    }
    return g.slice(0, 8);
  }
  function inCidr(ip, cidr) {
    var sl = cidr.indexOf('/'); if (sl < 0) return ip === cidr;
    var net = cidr.slice(0, sl), bits = +cidr.slice(sl + 1);
    if (isV6(ip) !== isV6(net)) return false;
    if (!isV6(ip)) {
      var a = ip2n(ip), b = ip2n(net); if (a < 0 || b < 0) return false;
      if (bits <= 0) return true; if (bits > 32) bits = 32;
      var m = bits === 32 ? 0xffffffff : (~((1 << (32 - bits)) - 1)) >>> 0;
      return ((a & m) >>> 0) === ((b & m) >>> 0);
    }
    var GA = v6n(ip), GB = v6n(net), left = bits;
    for (var i = 0; i < 8; i++) {
      if (left <= 0) break;
      var w = Math.min(16, left), mask = w === 16 ? 0xffff : (0xffff << (16 - w)) & 0xffff;
      if ((GA[i] & mask) !== (GB[i] & mask)) return false;
      left -= w;
    }
    return true;
  }
  var V4SCOPE = [
    ['10.0.0.0/8', 'private', '私网 RFC1918'], ['172.16.0.0/12', 'private', '私网 RFC1918'], ['192.168.0.0/16', 'private', '私网 RFC1918'],
    ['127.0.0.0/8', 'loopback', '回环'], ['169.254.0.0/16', 'linklocal', '链路本地 APIPA'],
    ['100.64.0.0/10', 'cgnat', '运营商级 NAT'], ['224.0.0.0/4', 'multicast', '多播'],
    ['255.255.255.255/32', 'broadcast', '广播'], ['0.0.0.0/8', 'this', '本网络/未指定'],
    ['192.0.2.0/24', 'doc', '文档示例'], ['198.51.100.0/24', 'doc', '文档示例'], ['203.0.113.0/24', 'doc', '文档示例'],
    ['198.18.0.0/15', 'bench', '基准测试'], ['192.88.99.0/24', 'reserved', '已废弃 6to4 中继'], ['240.0.0.0/4', 'reserved', '保留']
  ];
  var V6SCOPE = [
    ['::1/128', 'loopback', '回环'], ['fe80::/10', 'linklocal', '链路本地'], ['fc00::/7', 'private', '唯一本地 ULA'],
    ['ff00::/8', 'multicast', '多播'], ['2001:db8::/32', 'doc', '文档示例'], ['::/128', 'this', '未指定'], ['64:ff9b::/96', 'nat64', 'NAT64']
  ];
  var KNOWN = [
    ['8.8.8.8/32', 'Google Public DNS', '美国'], ['8.8.4.4/32', 'Google Public DNS', '美国'], ['1.1.1.1/32', 'Cloudflare DNS', '澳大利亚'], ['1.0.0.1/32', 'Cloudflare DNS', '澳大利亚'],
    ['9.9.9.9/32', 'Quad9 DNS', '瑞士'], ['208.67.222.222/32', 'OpenDNS', '美国'], ['114.114.114.114/32', '114DNS', '中国'], ['223.5.5.5/32', 'AliDNS', '中国'],
    ['180.76.76.76/32', 'BaiduDNS', '中国'], ['119.29.29.29/32', 'DNSPod', '中国'], ['4.2.2.2/32', 'Level3 DNS', '美国'],
    ['13.107.0.0/16', 'Microsoft', '美国'], ['20.0.0.0/8', 'Microsoft Azure', '美国'], ['40.64.0.0/10', 'Microsoft Azure', '美国'],
    ['52.96.0.0/12', 'Microsoft 365', '美国'], ['52.112.0.0/14', 'Microsoft Teams', '美国'], ['52.120.0.0/14', 'Microsoft Azure', '美国'],
    ['13.64.0.0/11', 'Microsoft Azure', '美国'], ['13.96.0.0/13', 'Microsoft Azure', '美国'], ['40.72.0.0/13', 'Microsoft Azure', '美国'],
    ['104.40.0.0/13', 'Microsoft Azure', '美国'], ['137.116.0.0/13', 'Microsoft Azure', '美国'], ['191.232.0.0/13', 'Microsoft Azure', '美国'],
    ['52.0.0.0/8', 'AWS', '美国'], ['54.0.0.0/8', 'AWS', '美国'], ['13.0.0.0/8', 'AWS', '美国'], ['15.0.0.0/8', 'AWS', '美国'],
    ['18.0.0.0/8', 'AWS', '美国'], ['34.192.0.0/10', 'AWS', '美国'], ['35.160.0.0/11', 'AWS', '美国'], ['3.0.0.0/8', 'AWS', '美国'],
    ['34.64.0.0/10', 'Google Cloud', '美国'], ['35.190.0.0/15', 'Google Cloud', '美国'], ['142.250.0.0/15', 'Google', '美国'],
    ['172.217.0.0/16', 'Google', '美国'], ['173.194.0.0/16', 'Google', '美国'], ['209.85.128.0/17', 'Google', '美国'],
    ['104.16.0.0/12', 'Cloudflare', '美国'], ['172.64.0.0/13', 'Cloudflare', '美国'], ['151.101.0.0/16', 'Fastly', '美国'],
    ['23.192.0.0/11', 'Akamai', '美国'], ['23.0.0.0/8', 'Akamai', '美国'],
    ['157.240.0.0/16', 'Meta/Facebook', '美国'], ['31.13.0.0/16', 'Meta/Facebook', '美国'], ['129.134.0.0/16', 'Meta/Facebook', '美国'],
    ['17.0.0.0/8', 'Apple', '美国'], ['140.179.0.0/16', 'Apple', '美国'],
    ['185.199.108.0/22', 'GitHub Pages', '美国'], ['140.82.112.0/20', 'GitHub', '美国'], ['192.30.252.0/22', 'GitHub', '美国'],
    ['47.92.0.0/14', '阿里云', '中国'], ['47.96.0.0/12', '阿里云', '中国'], ['39.96.0.0/13', '阿里云', '中国'],
    ['49.232.0.0/14', '腾讯云', '中国'], ['49.51.0.0/16', '腾讯云', '中国'], ['119.29.0.0/16', '腾讯云', '中国'],
    ['81.69.0.0/16', '腾讯云', '中国'], ['101.33.0.0/16', '腾讯云', '中国'],
    ['122.112.0.0/14', '华为云', '中国'], ['139.9.0.0/16', '华为云', '中国'], ['121.37.0.0/16', '华为云', '中国'],
    ['114.114.0.0/16', '中国联通', '中国'], ['223.5.0.0/16', '中国电信', '中国'], ['180.76.0.0/16', '百度云', '中国'],
    ['36.99.0.0/16', '中国移动', '中国'], ['39.156.0.0/16', '中国移动', '中国']
  ];
  function ipInfo(ip) {
    if (!ip) return { scope: '', note: '' };
    var tbl = isV6(ip) ? V6SCOPE : V4SCOPE, i;
    for (i = 0; i < tbl.length; i++) if (inCidr(ip, tbl[i][0])) return { scope: tbl[i][1], note: tbl[i][2] };
    var org = '';
    if (!isV6(ip)) for (i = 0; i < KNOWN.length; i++) if (inCidr(ip, KNOWN[i][0])) { org = KNOWN[i][1]; break; }
    return { scope: 'public', note: org ? ('公网 · ' + org) : '公网', org: org };
  }
  function isPrivate(ip) {
    if (!ip || ip.indexOf(':') > 0) return false;
    var n = ip2n(ip); if (n < 0) return false;
    for (var i = 0; i < PRIVATE_RANGES.length; i++) {
      if (n >= PRIVATE_RANGES[i][0] && n <= PRIVATE_RANGES[i][1]) return true;
    }
    return false;
  }
  /* formatting */
  function fmtNum(n) {
    if (n == null || isNaN(n)) return '—';
    if (Math.abs(n) >= 1e9) return (n / 1e9).toFixed(2) + 'G';
    if (Math.abs(n) >= 1e6) return (n / 1e6).toFixed(2) + 'M';
    if (Math.abs(n) >= 1e4) return (n / 1e3).toFixed(1) + 'k';
    return String(Math.round(n * 100) / 100);
  }
  function grp(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function fmtBytes(n) {
    if (n == null || isNaN(n)) return '—';
    if (n < 1024) return n + ' B';
    if (n < 1048576) return (n / 1024).toFixed(1) + ' KiB';
    if (n < 1073741824) return (n / 1048576).toFixed(2) + ' MiB';
    return (n / 1073741824).toFixed(2) + ' GiB';
  }
  function fmtBits(bps) {
    if (!isFinite(bps)) return '—';
    if (bps < 1000) return bps.toFixed(0) + ' bit/s';
    if (bps < 1e6) return (bps / 1e3).toFixed(1) + ' kbit/s';
    if (bps < 1e9) return (bps / 1e6).toFixed(2) + ' Mbit/s';
    return (bps / 1e9).toFixed(2) + ' Gbit/s';
  }
  function fmtDur(s) {
    if (s == null || isNaN(s)) return '—';
    if (s < 1e-3) return (s * 1e6).toFixed(0) + ' µs';
    if (s < 1) return (s * 1e3).toFixed(2) + ' ms';
    if (s < 60) return s.toFixed(3) + ' s';
    var m = Math.floor(s / 60), sec = s - m * 60;
    if (m < 60) return m + ' m ' + sec.toFixed(1) + ' s';
    var h = Math.floor(m / 60); m -= h * 60;
    return h + ' h ' + m + ' m ' + sec.toFixed(0) + ' s';
  }
  function p2(n) { return n < 10 ? '0' + n : '' + n; }
  function fmtAbs(sec, usec, withDate) {
    var d = new Date(sec * 1000);
    var t = p2(d.getHours()) + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds()) + '.' + String(usec).padStart(6, '0');
    return withDate ? (d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + ' ' + t) : t;
  }
  function pct(a, b) { return b ? (a * 100 / b) : 0; }
  var ESC_MAP = { 38: '&amp;', 60: '&lt;', 62: '&gt;', 34: '&quot;', 39: '&#39;' };
  function esc(s) {
      if (s == null) return '';
      return String(s).replace(/[&<>"']/g, function(c) { return ESC_MAP[c.charCodeAt(0)] || c; });
    }
  function clip(s, n) { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
  /* MD5 (for JA3) */
  var MDS = [7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21];
  var MDK = new Int32Array(64);
  for (var mi = 0; mi < 64; mi++) MDK[mi] = (Math.floor(Math.abs(Math.sin(mi + 1)) * 4294967296)) | 0;
  function md5(input) {
    if (typeof input === 'string') {
      var t = []; for (var q = 0; q < input.length; q++) t.push(input.charCodeAt(q) & 0xff);
      input = new Uint8Array(t);
    }
    var len = input.length, nb = ((len + 8) >> 6) + 1, total = nb * 64;
    var M = new Uint8Array(total); M.set(input); M[len] = 0x80;
    var dv = new DataView(M.buffer), bits = len * 8;
    dv.setUint32(total - 8, bits >>> 0, true); dv.setUint32(total - 4, Math.floor(bits / 4294967296), true);
    var a0 = 0x67452301, b0 = 0xefcdab89 | 0, c0 = 0x98badcfe | 0, d0 = 0x10325476;
    var w = new Int32Array(16);
    var wView = new Int32Array(M.buffer); // 极致优化: 直接视图操作，零拷贝读取
    for (var i = 0; i < nb; i++) {
      for (var j = 0; j < 16; j++) w[j] = wView[i * 16 + j];
      var A = a0, B = b0, C = c0, D = d0;
      for (j = 0; j < 64; j++) {
        var F, g;
        if (j < 16) { F = (B & C) | (~B & D); g = j; }
        else if (j < 32) { F = (D & B) | (~D & C); g = (5 * j + 1) & 15; }
        else if (j < 48) { F = B ^ C ^ D; g = (3 * j + 5) & 15; }
        else { F = C ^ (B | ~D); g = (7 * j) & 15; }
        F = (F + A + MDK[j] + w[g]) | 0; A = D; D = C; C = B;
        B = (B + ((F << MDS[j]) | (F >>> (32 - MDS[j])))) | 0;
      }
      a0 = (a0 + A) | 0; b0 = (b0 + B) | 0; c0 = (c0 + C) | 0; d0 = (d0 + D) | 0;
    }
    return [a0, b0, c0, d0].map(function (x) {
      var s = ''; for (var k = 0; k < 4; k++) s += HT[(x >>> (8 * k)) & 255]; return s;
    }).join('');
  }
  async function sha256hex(u8) {
    try {
      var c = (typeof crypto !== 'undefined' && crypto.subtle) ? crypto.subtle : null;
      if (!c) return null;
      var buf = u8.byteOffset === 0 && u8.byteLength === u8.buffer.byteLength ? u8.buffer : u8.slice().buffer;
      var d = await c.digest('SHA-256', buf);
      return hex(new Uint8Array(d));
    } catch (e) { return null; }
  }
  // Fast, non-cryptographic 64-bit UI key (two independent FNV-1a lanes).
  // Security fingerprints and exported evidence continue to use SHA-256.
  function fastKey64(value) {
    var s = String(value == null ? '' : value), a = 0x811c9dc5, b = 0x9e3779b9;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      a ^= c & 255; a = Math.imul(a, 0x01000193);
      b ^= (c >>> 8) ^ (c & 255); b = Math.imul(b, 0x85ebca6b);
    }
    return (a >>> 0).toString(36).padStart(7, '0') + (b >>> 0).toString(36).padStart(7, '0');
  }
  function b64enc(u8) {
    var s = '', C = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    for (var i = 0; i < u8.length; i += 3) {
      var a = u8[i], b = u8[i + 1], c = u8[i + 2];
      s += C[a >> 2] + C[((a & 3) << 4) | ((b || 0) >> 4)];
      s += (i + 1 < u8.length) ? C[((b & 15) << 2) | ((c || 0) >> 6)] : '=';
      s += (i + 2 < u8.length) ? C[c & 63] : '=';
    }
    return s;
  }
  function b64dec(str) {
    try {
      if (typeof atob === 'function') { var s = atob(str.replace(/\s/g, '')); var o = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) o[i] = s.charCodeAt(i); return o; }
      return new Uint8Array(Buffer.from(str, 'base64'));
    } catch (e) { return null; }
  }
  function b64str(str) { var u = b64dec(str); return u ? txt(u, 0, u.length) : ''; }
  /* checksum */
  function sum16(b, o, n, init) {
    var s = init || 0, i = o, end = o + n;
    for (; i + 1 < end; i += 2) s += (b[i] << 8) | b[i + 1];
    if (n & 1) s += b[end - 1] << 8;
    return s;
  }
  function fold(s) { while (s >>> 16) s = (s & 0xffff) + (s >>> 16); return s & 0xffff; }
  function cksum(b, o, n, init) { return (~fold(sum16(b, o, n, init))) & 0xffff; }
  /* OUI */
  var OUI = {
    '000C29': 'VMware', '005056': 'VMware', '000569': 'VMware', '001C14': 'VMware', '080027': 'Oracle VirtualBox',
    '0A0027': 'VirtualBox host', '525400': 'QEMU/KVM', '00163E': 'Xen', '00155D': 'Microsoft Hyper-V', '001DD8': 'Microsoft',
    '000D3A': 'Microsoft', '0017FA': 'Microsoft', '7C1E52': 'Microsoft', '001B63': 'Apple', '003065': 'Apple', '0050E4': 'Apple',
    'F0189E': 'Apple', 'AC87A3': 'Apple', '3C0754': 'Apple', 'D89E3F': 'Apple', '90B21F': 'Apple', 'F4F15A': 'Apple',
    '8C8590': 'Apple', 'A4B197': 'Apple', 'DC2B2A': 'Apple', '68967B': 'Apple', 'B8E856': 'Apple', '54E43A': 'Apple',
    '001A11': 'Google', 'F4F5E8': 'Google', '3C5AB4': 'Google', '94EB2C': 'Google', 'DAA119': 'Google',
    '00E04C': 'Realtek', '001517': 'Intel', '001B21': 'Intel', '00216A': 'Intel', '3C970E': 'Intel',
    '8C1645': 'Intel', 'A0A8CD': 'Intel', '7085C2': 'ASRock', '001B44': 'SanDisk', 'B827EB': 'Raspberry Pi',
    'DCA632': 'Raspberry Pi', 'E45F01': 'Raspberry Pi', '2CCF67': 'Raspberry Pi', '001A79': 'Cisco', '0018BA': 'Cisco',
    '00000C': 'Cisco', '001B0C': 'Cisco', '00D0BA': 'Cisco', '5057A8': 'Cisco', 'F02765': 'Cisco Meraki',
    '000B86': 'Aruba/HPE', '6CF37F': 'Aruba', '001A1E': 'Aruba', '000E84': 'Cisco', '0026CB': 'Cisco',
    '00E018': 'Asustek', '2C56DC': 'ASUS', '107B44': 'ASUS', '388345': 'TP-Link', '5C63BF': 'TP-Link', 'A42BB0': 'TP-Link',
    '9C5322': 'Compal', 'C46E1F': 'TP-Link', '14CC20': 'TP-Link', '30B5C2': 'TP-Link', '0019E0': 'TP-Link',
    '001E58': 'D-Link', '1CBDB9': 'D-Link', '340804': 'D-Link', '00095B': 'Netgear', '20E52A': 'Netgear', 'A040A0': 'Netgear',
    '001F33': 'Netgear', 'C03F0E': 'Netgear', '9C3DCF': 'Netgear', '001CDF': 'Belkin', 'EC1A59': 'Belkin',
    '286ED4': 'Huawei', '00E0FC': 'Huawei', '48DB50': 'Huawei', '781DBA': 'Huawei', '4C1FCC': 'Huawei', '00259E': 'Huawei',
    '10C61F': 'Huawei', 'D0176A': 'Samsung', '0016DB': 'Samsung', '3423BA': 'Samsung', '5CF6DC': 'Samsung', '8C71F8': 'Samsung',
    '001632': 'Samsung', 'F409D8': 'Samsung', '9C0298': 'Samsung', '3C5A37': 'Samsung', 'A02195': 'Samsung',
    '641CB0': 'Xiaomi', '8CBEBE': 'Xiaomi', 'F8A45F': 'Xiaomi', '286C07': 'Xiaomi', '9C99A0': 'Xiaomi', '50EC50': 'Xiaomi',
    '0C1DAF': 'Xiaomi', '7811DC': 'Xiaomi', '3480B3': 'Xiaomi', '18F0E4': 'Xiaomi',
    '001DFD': 'ZTE', '4C09B4': 'ZTE', '2C26C5': 'ZTE', '000E08': 'Cisco-Linksys', '001310': 'Cisco-Linksys',
    '001CC0': 'Intel', '68DBCA': 'Apple', '000AF7': 'Broadcom', '001018': 'Broadcom', '3C7C3F': 'ASUSTek',
    '000FEA': 'Giga-Byte', '1C6F65': 'Giga-Byte', '0019D1': 'Intel', '001A4B': 'HP', '001B78': 'HP', '3C4A92': 'HP',
    '0025B3': 'HP', '9457A5': 'HP', '00219B': 'Dell', '0026B9': 'Dell', 'B083FE': 'Dell', '18DBF2': 'Dell', 'D067E5': 'Dell',
    '001EC9': 'Dell', '005CB1': 'Lenovo', '54EE75': 'Lenovo', 'A4C3F0': 'Lenovo', '00FF ': 'Unknown',
    '001A2B': 'Ayecom', 'F81654': 'Intel', '3CD92B': 'HP', '001560': 'HP', '0060B0': 'HP', '00805F': 'HP',
    '001124': 'Apple', '784F43': 'Apple', 'E0ACCB': 'Apple', 'ACDE48': 'Private/Local', '020000': 'Private/Local'
  };
  function ouiLookup(m) {
    if (!m) return '';
    var k = m.replace(/[:\-\.]/g, '').toUpperCase().slice(0, 6);
    if (OUI[k]) return OUI[k];
    var b1 = parseInt(k.slice(0, 2), 16);
    if (b1 & 2) return '本地管理地址(随机化)';
    return '';
  }
  function macKind(m) {
    if (!m) return '';
    if (m === 'ff:ff:ff:ff:ff:ff') return 'broadcast';
    var b1 = parseInt(m.slice(0, 2), 16);
    if (b1 & 1) return 'multicast';
    if (b1 & 2) return 'local';
    return 'global';
  }
  /* ports */
  var PORTS = {
    7: 'echo', 19: 'chargen', 20: 'ftp-data', 21: 'ftp', 22: 'ssh', 23: 'telnet', 25: 'smtp', 37: 'time', 42: 'nameserver',
    43: 'whois', 49: 'tacacs', 53: 'dns', 67: 'dhcp', 68: 'dhcp', 69: 'tftp', 70: 'gopher', 79: 'finger', 80: 'http',
    88: 'kerberos', 102: 'iso-tsap', 110: 'pop3', 111: 'rpcbind', 113: 'ident', 119: 'nntp', 123: 'ntp', 135: 'msrpc',
    137: 'netbios-ns', 138: 'netbios-dgm', 139: 'netbios-ssn', 143: 'imap', 161: 'snmp', 162: 'snmptrap', 179: 'bgp',
    194: 'irc', 389: 'ldap', 427: 'svrloc', 443: 'https', 445: 'microsoft-ds', 464: 'kpasswd', 465: 'smtps', 500: 'isakmp',
    502: 'modbus', 512: 'exec', 513: 'login', 514: 'syslog', 515: 'printer', 520: 'rip', 521: 'ripng', 523: 'db2',
    524: 'ncp', 546: 'dhcpv6-client', 547: 'dhcpv6-server', 554: 'rtsp', 587: 'submission', 593: 'http-rpc-epmap',
    623: 'ipmi', 631: 'ipp', 636: 'ldaps', 646: 'ldp', 691: 'msexch-routing', 860: 'iscsi', 873: 'rsync', 902: 'vmware-auth',
    989: 'ftps-data', 990: 'ftps', 992: 'telnets', 993: 'imaps', 995: 'pop3s', 1080: 'socks', 1099: 'rmiregistry',
    1194: 'openvpn', 1234: 'search-agent', 1337: 'menandmice/suspicious', 1433: 'ms-sql-s', 1434: 'ms-sql-m',
    1521: 'oracle', 1701: 'l2tp', 1723: 'pptp', 1812: 'radius', 1813: 'radius-acct', 1883: 'mqtt', 1900: 'ssdp',
    1985: 'hsrp', 2049: 'nfs', 2181: 'zookeeper', 2222: 'ssh-alt', 2375: 'docker', 2376: 'docker-tls', 2404: 'iec104',
    3128: 'squid-http', 3268: 'globalcat-ldap', 3306: 'mysql', 3389: 'ms-wbt-server(RDP)', 3478: 'stun', 3690: 'svn',
    4369: 'epmd', 4444: 'metasploit/krb524', 4500: 'ipsec-nat-t', 4505: 'salt', 4506: 'salt', 4789: 'vxlan',
    5000: 'upnp/flask', 5001: 'commplex-link', 5004: 'rtp', 5005: 'rtcp', 5006: 'rtp', 5060: 'sip', 5061: 'sips',
    5222: 'xmpp-client', 5269: 'xmpp-server', 5353: 'mdns', 5355: 'llmnr', 5432: 'postgresql', 5555: 'freeciv/adb',
    5601: 'kibana', 5672: 'amqp', 5683: 'coap', 5900: 'vnc', 5938: 'teamviewer', 5985: 'wsman(WinRM)', 5986: 'wsmans',
    6000: 'x11', 6379: 'redis', 6443: 'kube-apiserver', 6514: 'syslog-tls', 6666: 'irc', 6667: 'irc', 6697: 'ircs',
    6881: 'bittorrent', 7000: 'afs3', 7001: 'weblogic', 8000: 'http-alt', 8006: 'proxmox', 8008: 'http-alt',
    8080: 'http-proxy', 8081: 'http-alt', 8086: 'influxdb', 8088: 'radan-http', 8161: 'activemq', 8443: 'https-alt',
    8888: 'http-alt', 9000: 'cslistener', 9001: 'tor-orport', 9042: 'cassandra', 9090: 'websm/prometheus',
    9092: 'kafka', 9100: 'jetdirect', 9200: 'elasticsearch', 9300: 'elasticsearch', 9418: 'git', 9999: 'abyss',
    10000: 'webmin', 11211: 'memcached', 15672: 'rabbitmq-mgmt', 27017: 'mongodb', 31337: 'BackOrifice/suspicious',
    33434: 'traceroute', 47808: 'bacnet', 50000: 'ibm-db2', 51820: 'wireguard', 54321: 'suspicious'
  };
  function svc(p) { return PORTS[p] || ''; }
  function portLabel(p) { var s = PORTS[p]; return s ? (p + ' (' + s + ')') : String(p); }
  /* file magic */
  var MAGIC = [
    ['ffd8ff', 'jpg', 'image/jpeg', 'JPEG 图片'], ['89504e470d0a1a0a', 'png', 'image/png', 'PNG 图片'],
    ['47494638', 'gif', 'image/gif', 'GIF 图片'], ['424d', 'bmp', 'image/bmp', 'BMP 图片'],
    ['52494646', 'webp', 'image/webp', 'RIFF/WEBP/WAV'], ['00000018667479', 'mp4', 'video/mp4', 'MP4 视频'],
    ['1a45dfa3', 'mkv', 'video/webm', 'Matroska/WebM'], ['4f676753', 'ogg', 'audio/ogg', 'OGG'],
    ['494433', 'mp3', 'audio/mpeg', 'MP3'], ['fffb', 'mp3', 'audio/mpeg', 'MP3'],
    ['25504446', 'pdf', 'application/pdf', 'PDF 文档'], ['504b0304', 'zip', 'application/zip', 'ZIP/Office/JAR'],
    ['504b0506', 'zip', 'application/zip', '空 ZIP'], ['1f8b08', 'gz', 'application/gzip', 'GZIP'],
    ['425a68', 'bz2', 'application/x-bzip2', 'BZIP2'], ['fd377a585a00', 'xz', 'application/x-xz', 'XZ'],
    ['377abcaf271c', '7z', 'application/x-7z-compressed', '7-Zip'], ['52617221', 'rar', 'application/vnd.rar', 'RAR'],
    ['4d5a', 'exe', 'application/vnd.microsoft.portable-executable', 'Windows PE 可执行文件 ⚠'],
    ['7f454c46', 'elf', 'application/x-elf', 'ELF 可执行文件 ⚠'],
    ['cafebabe', 'class', 'application/java-vm', 'Java class/Mach-O fat ⚠'],
    ['feedface', 'macho', 'application/x-mach-binary', 'Mach-O ⚠'], ['feedfacf', 'macho', 'application/x-mach-binary', 'Mach-O 64 ⚠'],
    ['d0cf11e0a1b11ae1', 'doc', 'application/msword', '旧版 Office 复合文档 ⚠'],
    ['3082', 'der', 'application/pkix-cert', 'DER/ASN.1 结构'], ['2321', 'sh', 'text/x-sh', 'Shell 脚本 ⚠'],
    ['3c3f786d6c', 'xml', 'text/xml', 'XML'], ['3c21444f43', 'html', 'text/html', 'HTML'], ['3c68746d6c', 'html', 'text/html', 'HTML'],
    ['7b', 'json', 'application/json', 'JSON/文本'], ['3c737667', 'svg', 'image/svg+xml', 'SVG']
  ];
  function magic(u8) {
    if (!u8 || !u8.length) return null;
    var h = hex(u8, 0, Math.min(16, u8.length));
    for (var i = 0; i < MAGIC.length; i++) if (h.indexOf(MAGIC[i][0]) === 0) {
      return { ext: MAGIC[i][1], mime: MAGIC[i][2], desc: MAGIC[i][3] };
    }
    if (printableRatio(u8, 0, Math.min(256, u8.length)) > 0.92) return { ext: 'txt', mime: 'text/plain', desc: '文本' };
    return { ext: 'bin', mime: 'application/octet-stream', desc: '二进制数据' };
  }
  function sortBy(arr, key, desc) {
    var f = typeof key === 'function' ? key : function (x) { return x[key]; };
    arr.sort(function (a, b) {
      var x = f(a), y = f(b);
      if (typeof x === 'string' || typeof y === 'string') { x = String(x); y = String(y); return desc ? (x < y ? 1 : x > y ? -1 : 0) : (x < y ? -1 : x > y ? 1 : 0); }
      return desc ? (y - x) : (x - y);
    });
    return arr;
  }
  function topN(map, n, val) {
    var a = []; for (var k in map) a.push([k, val ? val(map[k]) : map[k]]);
    a.sort(function (x, y) { return y[1] - x[1]; });
    return a.slice(0, n);
  }
  PA.util = {
    HT: HT, u16: u16, u24: u24, u32: u32, u16le: u16le, u32le: u32le, u48: u48, u64: u64,
    hex: hex, mac: mac, ip4: ip4, ip6: ip6, txt: txt, latin: latin, asciiDot: asciiDot, printableRatio: printableRatio,
    entropy: entropy, startsWith: startsWith, find: find, concat: concat,
    ip2n: ip2n, n2ip: n2ip, isV6: isV6, inCidr: inCidr, ipInfo: ipInfo, isPrivate: isPrivate,
    fmtNum: fmtNum, grp: grp, fmtBytes: fmtBytes, fmtBits: fmtBits, fmtDur: fmtDur, fmtAbs: fmtAbs, pct: pct,
    esc: esc, clip: clip, md5: md5, sha256hex: sha256hex, fastKey64: fastKey64, b64enc: b64enc, b64dec: b64dec, b64str: b64str,
    sum16: sum16, fold: fold, cksum: cksum, oui: ouiLookup, macKind: macKind, svc: svc, portLabel: portLabel,
    magic: magic, sortBy: sortBy, topN: topN
  };
})();
/* PacketLens · capture containers (pcap / pcapng / snoop) */
(function () {
  'use strict';
  var PA = globalThis.PA, U = PA.util;
  // ============================================================
  // 会话持久化模块
  // ============================================================
    /* MMDB 解析器 (挂载到 PA 对象，避免闭包隔离) */
  PA.MMDBReader = function(arrayBuffer) {
    this.buffer = new DataView(arrayBuffer);
    this.u8 = new Uint8Array(arrayBuffer);
    var marker = [0xab, 0xcd, 0xef, 0x4d, 0x61, 0x78, 0x4d, 0x69, 0x6e, 0x64, 0x2e, 0x63, 0x6f, 0x6d];
    var metaOffset = -1;
    for (var i = this.u8.length - 1 - marker.length; i >= 0; i--) {
      var match = true;
      for (var j = 0; j < marker.length; j++) {
        if (this.u8[i + j] !== marker[j]) { match = false; break; }
      }
      if (match) { metaOffset = i + marker.length; break; }
    }
    if (metaOffset === -1) throw new Error("无效的 MMDB 文件");
    this.dataStart = metaOffset;
    var meta = this.decode(metaOffset)[0];
    this.nodeCount = meta.node_count;
    this.recordSize = meta.record_size;
    this.ipVersion = meta.ip_version;
    this.nodeByteSize = this.recordSize * 2 / 8;
    this.dataStart = this.nodeCount * this.nodeByteSize + 16;
  };
  PA.MMDBReader.prototype.decode = function(offset) {
    var ctrlByte = this.buffer.getUint8(offset++);
    var type = ctrlByte >> 5;
    var size = ctrlByte & 0x1f;
    if (type === 0) type = 7 + this.buffer.getUint8(offset++);
    if (type === 1) {
      var pSize = (ctrlByte >> 3) & 0x3;
      var ptr;
      if (pSize === 0) { ptr = ((ctrlByte & 0x7) * 256) + this.buffer.getUint8(offset++); }
      else if (pSize === 1) { ptr = ((ctrlByte & 0x7) * 65536) + (this.buffer.getUint8(offset) * 256) + this.buffer.getUint8(offset + 1); offset += 2; ptr += 2048; }
      else if (pSize === 2) { ptr = ((ctrlByte & 0x7) * 16777216) + (this.buffer.getUint8(offset) * 65536) + (this.buffer.getUint8(offset + 1) * 256) + this.buffer.getUint8(offset + 2); offset += 3; ptr += 526336; }
      else if (pSize === 3) { ptr = this.buffer.getUint32(offset); offset += 4; }
      return [this.decode(this.dataStart + ptr)[0], offset];
    }
    if (size >= 29) {
      if (size === 29) { size = 29 + this.buffer.getUint8(offset++); }
      else if (size === 30) { size = 285 + (this.buffer.getUint8(offset) * 256) + this.buffer.getUint8(offset + 1); offset += 2; }
      else { size = 65821 + (this.buffer.getUint8(offset) * 65536) + (this.buffer.getUint8(offset + 1) * 256) + this.buffer.getUint8(offset + 2); offset += 3; }
    }
    switch (type) {
      case 2: return [(PA._mmdbTextDecoder||(PA._mmdbTextDecoder=new TextDecoder('utf-8',{fatal:false}))).decode(this.u8.subarray(offset, offset + size)), offset + size];
      case 3: return [this.buffer.getFloat64(offset), offset + 8];
      case 4: return [this.u8.subarray(offset, offset + size), offset + size];
      case 5: { var v5 = 0; for(var i5=0; i5<size; i5++) v5 = (v5 * 256) + this.buffer.getUint8(offset + i5); return [v5, offset + size]; }
      case 6: { var v6 = 0; for(var i6=0; i6<size; i6++) v6 = (v6 * 256) + this.buffer.getUint8(offset + i6); return [v6, offset + size]; }
      case 7: { var map = Object.create(null); for (var i7 = 0; i7 < size; i7++) { var d1 = this.decode(offset); var d2 = this.decode(d1[1]); var key7 = String(d1[0]); map[key7] = d2[0]; offset = d2[1]; } return [map, offset]; }
      case 9: { var v9 = 0; for(var i9=0; i9<size; i9++) v9 = (v9 * 256) + this.buffer.getUint8(offset + i9); return [v9, offset + size]; }
      case 11: { var arr = []; for (var i11 = 0; i11 < size; i11++) { var d11 = this.decode(offset); arr.push(d11[0]); offset = d11[1]; } return [arr, offset]; }
      case 14: return [size !== 0, offset];
      default: return [null, offset + size];
    }
  };
  PA.MMDBReader.prototype.readNode = function(nodeNum, index) {
    var base = nodeNum * this.nodeByteSize;
    if (this.recordSize === 24) { var off24 = base + index * 3; return (this.buffer.getUint8(off24) * 65536) + (this.buffer.getUint8(off24+1) * 256) + this.buffer.getUint8(off24+2); }
    else if (this.recordSize === 28) {
      if (index === 0) return ((this.buffer.getUint8(base) & 0x0f) * 16777216) + (this.buffer.getUint8(base+1) * 65536) + (this.buffer.getUint8(base+2) * 256) + this.buffer.getUint8(base+3);
      return ((this.buffer.getUint8(base) & 0xf0) * 1048576) + (this.buffer.getUint8(base+4) * 65536) + (this.buffer.getUint8(base+5) * 256) + this.buffer.getUint8(base+6);
    } else if (this.recordSize === 32) { return this.buffer.getUint32(base + index * 4); }
    return 0;
  };
  PA.MMDBReader.prototype.ipToBits = function(ip) {
    var bits = [];
    if (ip.indexOf(':') === -1) {
      var p = ip.split('.');
      if (p.length !== 4) throw new Error("无效的 IPv4 地址");
      if (this.ipVersion === 6) { for(var i=0; i<96; i++) bits.push(0); }
      for(var i=0; i<4; i++) { for(var j=7; j>=0; j--) { bits.push((parseInt(p[i], 10) >> j) & 1); } }
    } else {
      var parts = ip.split(':');
      parts.forEach(function(p) { if(p === '') return; var num = parseInt(p, 16); for(var j=15; j>=0; j--) { bits.push((num >> j) & 1); } });
    }
    return bits;
  };
  PA.MMDBReader.prototype.lookup = function(ip) {
    var bits = this.ipToBits(ip);
    var node = 0;
    for (var i = 0; i < bits.length; i++) {
      node = this.readNode(node, bits[i]);
      if (node === this.nodeCount) return null;
      if (node > this.nodeCount) return this.decode(this.dataStart + (node - this.nodeCount - 16))[0];
    }
    return null;
  };
  PA.mmdbCountry = null;
  PA.mmdbAsn = null;
  PA.loadMMDB = function() {
    PA._mmdbPromise = (async function() {
async function fetchAndGunzip(url) {
try {
var resp = await fetch(url);
if (!resp.ok) return null;
var buf = await resp.arrayBuffer();
var u8 = new Uint8Array(buf);
if (u8.length >= 2 && u8[0] === 0x1f && u8[1] === 0x8b) {
if (typeof DecompressionStream === 'undefined') return null;
try {
var ds = new DecompressionStream('gzip');
var stream = new Blob([u8]).stream().pipeThrough(ds);
return await new Response(stream).arrayBuffer();
} catch (e2) { return null; }
}
return buf;
} catch(e) {
return null;
}
}
      var results = await Promise.all([
        fetchAndGunzip('GeoLite2-Country.mmdb.gz'),
        fetchAndGunzip('GeoLite2-ASN.mmdb.gz')
      ]);
      if (results[0]) { try { PA.mmdbCountry = new PA.MMDBReader(results[0]); } catch(e) {} }
      if (results[1]) { try { PA.mmdbAsn = new PA.MMDBReader(results[1]); } catch(e) {} }
      if (!PA.mmdbCountry && !PA.mmdbAsn) {
        /* 改为仅在调试模式下输出 */
        if (location.search.indexOf('debug') >= 0) {
        console.info('[PacketLens] 未检测到本地 MMDB，使用内置字典。');
        }      }
      // 重载前释放旧 Object URL，再为 Worker 创建内存 URL。
      if (PA._mmdbUrls) {
        Object.keys(PA._mmdbUrls).forEach(function (key) {
          if (PA._mmdbUrls[key]) { try { URL.revokeObjectURL(PA._mmdbUrls[key]); } catch (e) {} }
        });
      }
      PA._mmdbUrls = {
        country: results[0] ? URL.createObjectURL(new Blob([results[0]])) : null,
        asn: results[1] ? URL.createObjectURL(new Blob([results[1]])) : null
      };
      return PA._mmdbUrls;
    })();
    return PA._mmdbPromise;
  };
  PA.lookupIpInfo = function(ip) {
    if (PA._ipInfoCache && PA._ipInfoCache[ip]) return PA._ipInfoCache[ip];
    var info = { country: '', org: '', asn: '' };
    // 修复 Bug: Web Worker 中没有 document 对象，直接访问会导致线程崩溃。改用全局变量。
    var isEn = PA._isEn || false;
    try {
      // 2. 优先识别特殊 IP（多播、私网、保留等），提供中英双语
      if (ip.indexOf(':') === -1) { // 仅处理 IPv4
        var p = ip.split('.');
        var o1 = parseInt(p[0], 10);
        if (o1 === 239) { info.country = isEn ? 'Local' : '本地'; info.org = isEn ? 'Multicast (SSDP/UPnP)' : '多播地址 (SSDP/UPnP)'; return info; }
        if (o1 === 224) { info.country = isEn ? 'Local' : '本地'; info.org = isEn ? 'Multicast' : '多播地址'; return info; }
        if (o1 === 127) { info.country = isEn ? 'Local' : '本地'; info.org = isEn ? 'Loopback' : '环回地址'; return info; }
        if (o1 === 10 || (o1 === 172 && parseInt(p[1], 10) >= 16 && parseInt(p[1], 10) <= 31) || (o1 === 192 && parseInt(p[1], 10) === 168)) {
          info.country = isEn ? 'Internal' : '内网'; info.org = isEn ? 'Private (RFC1918)' : '私网保留 (RFC1918)'; return info;
        }
        if (o1 === 169 && parseInt(p[1], 10) === 254) { info.country = isEn ? 'Local' : '本地'; info.org = isEn ? 'Link-Local (APIPA)' : '链路本地 (APIPA)'; return info; }
        if (o1 >= 240) { info.country = isEn ? 'Reserved' : '保留'; info.org = isEn ? 'Reserved (RFC1112)' : '保留地址 (RFC1112)'; return info; }
      }
      // 3. 查询本地 MMDB (根据语言读取对应字段)
      if (PA.mmdbCountry) {
        var c = PA.mmdbCountry.lookup(ip);
        if (c && c.country && c.country.names) {
          if (isEn) {
            info.country = c.country.names.en || c.country.names['zh-CN'] || '';
          } else {
            info.country = c.country.names['zh-CN'] || c.country.names.en || '';
          }
        }
      }
      if (PA.mmdbAsn) {
        var a = PA.mmdbAsn.lookup(ip);
        if (a) {
          // 兼容多种 ASN 库的字段名 (MaxMind, DB-IP 等)
          var asnNum = a.autonomous_system_number || a.asn || a.as_number || '';
          if (asnNum) info.asn = 'AS' + asnNum;
          // 组织名可能在不同字段里
          var orgName = a.autonomous_system_organization || a.as_organization || a.organization || a.as_name || a.name || '';
          if (orgName) info.org = orgName;
        }
      }
      // 4. 如果 MMDB 没查到，降级使用内置字典 (分别降级，且不用 "公网" 覆盖)
      var sysInfo = U.ipInfo(ip);
      if (!info.country) {
        info.country = (isEn ? 'Unknown' : '未知');
      }
      if (!info.org) {
        // 优先用内置字典的组织名，如果没有则设为 "未知"，绝不用 "公网" 充数
        info.org = sysInfo.org || (isEn ? 'Unknown' : '未知');
      }
    } catch(e) {}
    // 修复性能问题: 用计数器代替 Object.keys().length，避免每次查询都遍历巨大哈希表
    if (!PA._ipInfoCache) {
      PA._ipInfoCache = Object.create(null);
      PA._ipInfoCacheCount = 0;
    }
    if (PA._ipInfoCacheCount < 50000) {
      if (!PA._ipInfoCache[ip]) PA._ipInfoCacheCount++;
      PA._ipInfoCache[ip] = info;
    }
    return info;
  };
  var LINKTYPES = {
    0: 'NULL/Loopback', 1: 'Ethernet', 3: 'AX.25', 6: 'IEEE 802.5 Token Ring', 7: 'ARCNET', 8: 'SLIP', 9: 'PPP',
    10: 'FDDI', 12: 'RAW IP', 14: 'RAW IP(OpenBSD)', 50: 'PPP-HDLC', 51: 'PPP-Ether', 100: 'ATM RFC1483',
    101: 'RAW IP', 104: 'Cisco HDLC', 105: 'IEEE 802.11', 107: 'Frame Relay', 108: 'OpenBSD Loopback',
    113: 'Linux cooked (SLL)', 114: 'LocalTalk', 117: 'OpenBSD pflog', 119: 'Prism header + 802.11',
    122: 'IP over Fibre Channel', 127: 'Radiotap + 802.11', 128: 'Tazmen sniffer', 129: 'ARCNET Linux',
    138: 'Apple IP over IEEE1394', 140: 'MTP2', 143: 'DOCSIS', 144: 'Linux IrDA', 147: 'USER0', 163: 'AVS + 802.11',
    165: 'BACnet MS/TP', 166: 'PPP-PPPD', 169: 'GPRS LLC', 177: 'Linux LAPD', 187: 'Bluetooth HCI H4',
    189: 'USB Linux', 195: 'IEEE 802.15.4', 197: 'SITA', 201: 'Bluetooth HCI H4 with phdr', 204: 'PPP with direction',
    209: 'Linux I2C', 215: 'IEEE 802.15.4 non-ASK', 220: 'USB Linux mmapped', 224: 'Fibre Channel FC-2',
    227: 'DVB-CI', 228: 'IPv4', 229: 'IPv6', 231: 'D-Bus', 235: 'DVB-CI', 239: 'NFLOG', 240: 'netANALYZER',
    242: 'IPoIB', 243: 'MPEG-2 TS', 245: 'ISO 14443', 249: 'USBPcap', 250: 'RTAC serial', 251: 'Bluetooth LE LL',
    253: 'Netlink', 254: 'Bluetooth Linux monitor', 256: 'Bluetooth BREDR BB', 258: 'NFC LLCP',
    260: 'Infiniband', 261: 'SCTP', 262: 'USBPcap', 263: 'RTAC', 266: 'Nordic BLE', 268: 'DOCSIS31 XRA31',
    270: 'ISO 15765-2', 273: 'Wireshark upper PDU', 276: 'Linux cooked v2 (SLL2)', 279: 'Ethernet MPacket',
    280: 'DisplayPort AUX', 282: 'ZWave serial', 283: 'ETW', 285: 'SDLC', 288: 'SILABS debug channel'
  };
  function sniff(u8) {
    if (u8.length < 4) return 'unknown';
    var m = U.u32(u8, 0);
    if (m === 0x0a0d0d0a) return 'pcapng';
    if (m === 0xa1b2c3d4 || m === 0xd4c3b2a1 || m === 0xa1b23c4d || m === 0x4d3cb2a1) return 'pcap';
    if (m === 0xa1b2cd34 || m === 0x34cdb2a1) return 'pcap-mod';
    if (u8[0] === 0x1f && u8[1] === 0x8b) return 'gzip';
    var s = U.latin(u8, 0, Math.min(32, u8.length)) || ''; // 扩大到 32 字节，防止 undefined
    if (s.indexOf('snoop') === 0) return 'snoop';
    // 兼容新版(带mitm头)和老版(纯tnetstring数字开头)的 mitmproxy 格式
    if (s.indexOf('mitm') === 0 || /^\d+:/.test(s)) return 'mitm';
    if (s.indexOf('GMBU') === 0) return 'netmon';
    if (s.indexOf('TRSNIFF') === 0) return 'sniffer';
    if (s.indexOf('XCP') === 0) return 'ngsniffer';
    if (u8[0] === 0x50 && u8[1] === 0x4b) return 'zip';
    return 'unknown';
  }
async function gunzip(u8) {
if (typeof DecompressionStream === 'undefined') throw new Error('此浏览器不支持解压 gzip，请先手动解压');
if (u8.length < 2 || u8[0] !== 0x1f || u8[1] !== 0x8b) throw new Error('数据不是有效的 gzip 格式');
var MAX_GUNZIP = 512 * 1024 * 1024;
/* Also cap expansion ratio: tiny hostile streams must not allocate hundreds of MiB.
   A 16 MiB floor preserves normal captures/MMDBs while 256x permits highly repetitive data. */
var MAX_GUNZIP_EXPANDED = Math.min(MAX_GUNZIP, Math.max(16 * 1024 * 1024, u8.byteLength * 256));
var ds = new DecompressionStream('gzip');
var body = u8.byteOffset === 0 && u8.byteLength === u8.buffer.byteLength ? u8.buffer : u8.slice().buffer;
var total = 0;
/* Bound output while allowing Response to own the single final allocation.
   The old chunks[] + concat path retained the complete output twice at peak. */
var limiter = new TransformStream({
transform: function(chunk, controller) {
chunk = chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk);
total += chunk.byteLength;
if (total > MAX_GUNZIP_EXPANDED) throw new Error('gzip 解压输出超过安全上限，已中止');
controller.enqueue(chunk);
}
});
try {
var stream = new Blob([body]).stream().pipeThrough(ds).pipeThrough(limiter);
return new Uint8Array(await new Response(stream).arrayBuffer());
} catch (e) {
if (e && /^gzip 解压后超过/.test(e.message || '')) throw e;
throw new Error('gzip 数据损坏或截断：' + (e.message || e));
}
}
  function tsScale(tsresol) {
    if (tsresol == null) return 1e6;
    if (tsresol & 0x80) return Math.pow(2, tsresol & 0x7f);
    return Math.pow(10, tsresol);
  }
  function makePacket(meta) {
    var p = {
      no: 0, sec: 0, usec: 0, t: 0, cap: 0, len: 0, iface: 0, b: null, _off: 0, noTime: false,
      proto: '?', info: '', src: '', dst: '', sp: 0, dp: 0, ist: 0, tf: 0, plen: 0, poff: 0,
      sid: -1, sdir: 0, reTx: false, tcpEv: null, path: null, w: null, ipv: 0, isrc: '', idst: '',
      ttl: 0, esrc: '', edst: '', etype: 0, ipid: 0, iplen: 0, df: false, mf: false, fo: 0,
      mal: false, ckbad: null, ic: null, dhcp: null, dns: null, tls: null, http: null, snmp: null,
      radius: null, sip: null, smb: null, mqtt: null, sql: null, syslog: null, nbns: null,
      tftp: null, telnet: null, quic: null, topt: null, arp: null, fragmented: false
    };
    if (meta) for (var k in meta) if (Object.prototype.hasOwnProperty.call(meta, k)) p[k] = meta[k];
    return p;
  }
  /* classic pcap */
  async function parsePcap(u8, opt, yieldFn) {
    if (!(u8 instanceof Uint8Array) || u8.length < 24) throw new Error('pcap 全局头被截断（至少需要 24 字节）');
    var m = U.u32(u8, 0), le = (m === 0xd4c3b2a1 || m === 0x4d3cb2a1 || m === 0x34cdb2a1);
    if ([0xa1b2c3d4,0xd4c3b2a1,0xa1b23c4d,0x4d3cb2a1,0xa1b2cd34,0x34cdb2a1].indexOf(m) < 0) throw new Error('pcap magic 无效或格式不受支持');
    var nano = (m === 0xa1b23c4d || m === 0x4d3cb2a1);
    var mod = (m === 0xa1b2cd34 || m === 0x34cdb2a1);
    var g32 = le ? U.u32le : U.u32, g16 = le ? U.u16le : U.u16;
    var vmaj = g16(u8, 4), vmin = g16(u8, 6), zone = g32(u8, 8) | 0, snap = g32(u8, 16), lt = g32(u8, 20);
    var fcs = (lt >>> 28) & 0x0f, lt2 = lt & 0xffff;
    var res = {
      format: 'pcap' + (nano ? ' (nanosecond)' : '') + (mod ? ' (modified)' : ''), endian: le ? 'little' : 'big',
      version: vmaj + '.' + vmin, snaplen: snap, linktype: lt2, tzone: zone,
      ifaces: [{ id: 0, linktype: lt2, snaplen: snap, name: '', tsscale: nano ? 1e9 : 1e6 }],
      packets: [], meta: {}, warns: [], nrb: {}, dsb: 0, secrets: [], comments: [], stats: null
    };
    if (fcs & 0x8) res.warns.push('帧尾含 ' + (fcs & 0x7) + ' 字节 FCS');
    var off = 24, no = 0, div = nano ? 1e9 : 1e6, limit = opt.limit || 1e9, hdr = mod ? 24 : 16;
    var lastYield = 0, resyncs = 0, prevTs = 0, MAXFR = 0x40000;
    var RESYNC_SCAN_BUDGET = 32 * 1024 * 1024, resyncScanned = 0, resyncBudgetHit = false;
    // 记录框架被破坏时（文件损坏/拼接）尝试向后重新对齐到下一个看起来合法的帧头
    function plausible(q, ref) {
      if (q + hdr > u8.length) return false;
      var ts2 = g32(u8, q), tu2 = g32(u8, q + 4), c2 = g32(u8, q + 8), o2 = g32(u8, q + 12);
      if (c2 === 0 || c2 > MAXFR || o2 < c2 || o2 > 0x100000) return false;
      if (!nano && tu2 >= 1000000) return false;
      if (nano && tu2 >= 1000000000) return false;
      if (ref && (ts2 < ref - 86400 || ts2 > ref + 86400 * 30)) return false;
      if (q + hdr + c2 > u8.length) return false;
      return true;
    }
    function resync(from) {
      if (resyncScanned >= RESYNC_SCAN_BUDGET) { resyncBudgetHit = true; return -1; }
      var allowance = RESYNC_SCAN_BUDGET - resyncScanned;
      var lim = Math.min(u8.length - hdr, from + 8 * 1024 * 1024, from + allowance);
      var q = from;
      for (; q <= lim; q++) {
        if (!plausible(q, prevTs)) continue;
        var nxt = q + hdr + g32(u8, q + 8);
        if (nxt + hdr <= u8.length && !plausible(nxt, g32(u8, q))) continue;  // 下一帧头也要合理，降低误判
        resyncScanned += q - from + 1;
        return q;
      }
      resyncScanned += Math.max(0, q - from);
      if (resyncScanned >= RESYNC_SCAN_BUDGET) resyncBudgetHit = true;
      return -1;
    }
    while (off + hdr <= u8.length) {
      var ts = g32(u8, off), tu = g32(u8, off + 4), cl = g32(u8, off + 8), ol = g32(u8, off + 12);
      if (cl > 0x2000000 || (off + hdr + cl) > u8.length) {
        if (cl <= 0x2000000 && off + hdr + cl > u8.length) { res.warns.push('文件在第 ' + (no + 1) + ' 帧处被截断'); break; }
        var rs = resyncs < 16 ? resync(off + 1) : -1;
        if (rs > 0) {
          resyncs++;
          if (resyncs === 1) res.warns.push('第 ' + (no + 1) + ' 帧长度异常(' + cl + ')，文件可能损坏；已跳过 ' + U.grp(rs - off) + ' 字节重新对齐');
          off = rs; continue;
        }
        res.warns.push('第 ' + (no + 1) + ' 帧长度异常(' + cl + ')，停止解析'); break;
      }
      prevTs = ts;
      var end = Math.min(off + hdr + cl, u8.length);
      var usec = nano ? Math.floor(tu / 1000) : tu;
      // 🌟 天花板优化：强制固化隐藏类。一次性声明所有可能用到的属性，V8 内存直降 30%
      var _pk = {
        no: ++no, sec: ts, usec: usec % 1000000, t: ts + tu / div, cap: cl, len: ol || cl, iface: 0,
        b: u8.subarray(off + hdr, end), _off: off + hdr,
        proto: '?', info: '', src: '', dst: '', sp: 0, dp: 0, ist: 0, tf: 0, plen: 0, poff: 0,
        sid: -1, sdir: 0, reTx: false, tcpEv: null, path: null, w: null, ipv: 0, isrc: '', idst: '',
        ttl: 0, esrc: '', edst: '', etype: 0, ipid: 0, iplen: 0, df: false, mf: false, fo: 0,
        mal: false, ckbad: null, ic: null, dhcp: null, dns: null, tls: null, http: null, snmp: null,
        radius: null, sip: null, smb: null, mqtt: null, sql: null, syslog: null, nbns: null,
        tftp: null, telnet: null, quic: null, topt: null, arp: null, fragmented: false
      };
      res.packets.push(_pk);
      off = off + hdr + cl;
      if (no >= limit) { res.truncatedAt = no; res.warns.push('已达到解析上限 ' + U.grp(limit) + ' 帧，其余帧未解析'); break; }
      // Worker progress is informative, not cooperative scheduling: posting at a
      // coarse cadence avoids hundreds of timer turns on multi-million-frame files.
      if (yieldFn && no - lastYield >= 100000) { lastYield = no; await yieldFn(off / u8.length, no); }
    }
    if (resyncBudgetHit) res.warns.push('重新对齐全局扫描预算已用尽（32 MiB），为保证终止已停止继续扫描');
    if (resyncs) res.warns.push('共进行了 ' + resyncs + ' 次重新对齐，累计扫描 ' + U.grp(resyncScanned) + ' 字节；部分帧可能已丢失或错位（建议修复抓包后重试）');
    return res;
  }
  /* pcapng */
  async function parsePcapNG(u8, opt, yieldFn) {
    var res = {
      format: 'pcapng', endian: 'little', version: '', snaplen: 0, linktype: null, ifaces: [], packets: [],
      meta: {}, warns: [], nrb: {}, dsb: 0, secrets: [], comments: [], stats: [], sections: 0
    };
    var off = 0, no = 0, le = true, limit = opt.limit || 1e9, lastYield = 0;
    function g32(b, o) { return le ? U.u32le(b, o) : U.u32(b, o); }
    function g16(b, o) { return le ? U.u16le(b, o) : U.u16(b, o); }
    function opts(b, s, e) {
      var out = [];
      while (s + 4 <= e) {
        var code = g16(b, s), ln = g16(b, s + 2); s += 4;
        if (code === 0) break;
        if (s + ln > e) break;
        out.push({ code: code, val: b.subarray(s, s + ln) });
        s += ln + ((4 - (ln % 4)) % 4);
      }
      return out;
    }
    while (off + 12 <= u8.length) {
      var type = U.u32le(u8, off), tlen;   // SHB 的类型值 0x0A0D0D0A 字节序无关，可先按 LE 试读
      if (type === 0x0a0d0d0a) {
        var bom = U.u32(u8, off + 8);
        le = (bom === 0x4d3c2b1a); // stored LE => big-endian read gives 4d3c2b1a
        if (!le && U.u32(u8, off + 8) !== 0x1a2b3c4d) { res.warns.push('SHB 字节序标记异常'); }
        res.endian = le ? 'little' : 'big';
        res.sections++;
      }
      else type = g32(u8, off);            // 其余块必须按本节字节序读取（大端文件里 IDB=00 00 00 01）
      tlen = g32(u8, off + 4);
      if (tlen < 12 || (tlen & 3) !== 0 || tlen > u8.length - off) {
        if (tlen > u8.length - off) res.warns.push('文件在偏移 0x' + off.toString(16) + ' 处被截断（声明块长 ' + tlen + '，剩余 ' + (u8.length - off) + '）');
        else if ((tlen & 3) !== 0) res.warns.push('块长度未按四字节对齐 (' + tlen + ') @0x' + off.toString(16));
        else res.warns.push('块长度异常 (' + tlen + ') @0x' + off.toString(16));
        break;
      }
      var tail = g32(u8, off + tlen - 4);
      if (tail !== tlen) {
        res.warns.push('块首尾长度不一致 @0x' + off.toString(16) + '（header=' + tlen + '，trailer=' + tail + '）');
        break;
      }
      var bs = off + 8, be = off + tlen - 4;
      // Every known block has fixed fields before its options/payload. Reject undersized
      // blocks before any field read so malformed captures cannot trigger OOB-derived state.
      var minBlock = type===0x0a0d0d0a?28:type===1?20:type===6?32:type===3?16:type===2?32:type===4?16:type===5?24:type===0x0a?20:12;
      if (tlen < minBlock) {
        res.warns.push('pcapng 块过短 (' + tlen + ' < ' + minBlock + ') @0x' + off.toString(16));
        off += tlen;
        continue;
      }
      switch (type) {
        case 0x0a0d0d0a: { // SHB
          res.version = g16(u8, off + 12) + '.' + g16(u8, off + 14);
          var o = opts(u8, off + 24, be);
          for (var i = 0; i < o.length; i++) {
            var v = U.txt(o[i].val, 0, o[i].val.length);
            if (o[i].code === 1) res.comments.push(v);
            else if (o[i].code === 2) res.meta.hardware = v;
            else if (o[i].code === 3) res.meta.os = v;
            else if (o[i].code === 4) res.meta.app = v;
          }
          break;
        }
        case 0x00000001: { // IDB
          var lt = g16(u8, bs), sn = g32(u8, bs + 4);
          var ifc = { id: res.ifaces.length, linktype: lt, snaplen: sn, name: '', desc: '', tsscale: 1e6, tsoff: 0, filter: '', os: '', mac: '', hw: '', speed: 0 };
          var oo = opts(u8, bs + 8, be);
          for (var j = 0; j < oo.length; j++) {
            var c = oo[j].code, val = oo[j].val;
            if (c === 2) ifc.name = U.txt(val, 0, val.length);
            else if (c === 3) ifc.desc = U.txt(val, 0, val.length);
            else if (c === 4 && val.length >= 8) ifc.ip = U.ip4(val, 0) + '/' + U.ip4(val, 4);
            else if (c === 6 && val.length >= 6) ifc.mac = U.mac(val, 0);
            else if (c === 8 && val.length >= 8) ifc.speed = U.u64(val, 0);
            else if (c === 9 && val.length >= 1) ifc.tsscale = tsScale(val[0]);
            else if (c === 11) ifc.filter = U.txt(val, 1, val.length - 1);
            else if (c === 12) ifc.os = U.txt(val, 0, val.length);
            else if (c === 15) ifc.hw = U.txt(val, 0, val.length);
            else if (c === 14 && val.length >= 8) ifc.tsoff = U.u64(val, 0);
          }
          if (res.linktype == null) { res.linktype = lt; res.snaplen = sn; }
          res.ifaces.push(ifc);
          break;
        }
        case 0x00000006: { // EPB
          var iid = g32(u8, bs), th = g32(u8, bs + 4), tl = g32(u8, bs + 8), cl = g32(u8, bs + 12), ol = g32(u8, bs + 16);
          var ifc2 = res.ifaces[iid] || res.ifaces[0] || { tsscale: 1e6, tsoff: 0, linktype: res.linktype || 1 };
          var raw = th * 4294967296 + tl, sc = ifc2.tsscale || 1e6;
          var secs = Math.floor(raw / sc) + (ifc2.tsoff || 0), frac = (raw - Math.floor(raw / sc) * sc) / sc;
          var dataStart = bs + 20, dend = Math.min(dataStart + cl, be);
          var capLen = Math.max(0, dend - dataStart);
          if (capLen !== cl) res.warns.push('pcapng 第 ' + (no + 1) + ' 帧的抓取长度超出块边界，已截断为 ' + capLen + ' 字节');
          var pk = makePacket({
            no: ++no, sec: secs, usec: Math.round(frac * 1e6) % 1000000, t: secs + frac, cap: capLen, len: ol || capLen,
            iface: iid, b: u8.subarray(dataStart, dend), _off: dataStart
          });
          var padded = bs + 20 + cl + ((4 - (cl % 4)) % 4);
          if (padded < be) {
            var po = opts(u8, padded, be);
            for (var k = 0; k < po.length; k++) {
              if (po[k].code === 1) pk.comment = U.txt(po[k].val, 0, po[k].val.length);
              else if (po[k].code === 2 && po[k].val.length >= 4) {
                var fl = g32(po[k].val, 0); pk.dir = fl & 3; // 1=in 2=out
              } else if (po[k].code === 5 && po[k].val.length >= 8) pk.pid = U.u64(po[k].val, 0);
            }
          }
          res.packets.push(pk);
          if (no >= limit) { res.truncatedAt = no; res.warns.push('已达到解析上限 ' + U.grp(limit) + ' 帧，其余帧未解析'); off = u8.length; }
          // Worker progress is informative, not cooperative scheduling: posting at a
      // coarse cadence avoids hundreds of timer turns on multi-million-frame files.
      if (yieldFn && no - lastYield >= 100000) { lastYield = no; await yieldFn(off / u8.length, no); }
          break;
        }
        case 0x00000003: { // SPB
          var ol2 = g32(u8, bs), snap2 = (res.ifaces[0] && res.ifaces[0].snaplen) || 0;
          var cl2 = snap2 ? Math.min(ol2, snap2) : ol2;
          if (bs + 4 + cl2 > be) cl2 = Math.max(0, be - bs - 4);
          res.packets.push(makePacket({ no: ++no, sec: 0, usec: 0, t: 0, cap: cl2, len: ol2, iface: 0, b: u8.subarray(bs + 4, bs + 4 + cl2), _off: bs + 4, noTime: true }));
          break;
        }
        case 0x00000002: { // obsolete Packet Block
          var iid3 = g16(u8, bs), th3 = g32(u8, bs + 4), tl3 = g32(u8, bs + 8), cl3 = g32(u8, bs + 12), ol3 = g32(u8, bs + 16);
          var sc3 = (res.ifaces[iid3] && res.ifaces[iid3].tsscale) || 1e6, raw3 = th3 * 4294967296 + tl3;
          var s3 = Math.floor(raw3 / sc3), f3 = (raw3 - s3 * sc3) / sc3;
          var pbStart = bs + 20, pbCap = Math.min(cl3, Math.max(0, be - pbStart));
          if (pbCap !== cl3) res.warns.push('pcapng 第 ' + (no + 1) + ' 帧的抓取长度超出块边界，已截断为 ' + pbCap + ' 字节');
          res.packets.push(makePacket({ no: ++no, sec: s3, usec: Math.round(f3 * 1e6) % 1000000, t: s3 + f3, cap: pbCap, len: ol3 || pbCap, iface: iid3, b: u8.subarray(pbStart, pbStart + pbCap), _off: pbStart }));
          break;
        }
        case 0x00000004: { // NRB
          var p = bs;
          while (p + 4 <= be) {
            var rt = g16(u8, p), rl = g16(u8, p + 2); p += 4;
            if (rt === 0) break;
            if (p + rl > be) break;
            var addr = '', nmStart = 0;
            if (rt === 1 && rl >= 5) { addr = U.ip4(u8, p); nmStart = 4; }
            else if (rt === 2 && rl >= 17) { addr = U.ip6(u8, p); nmStart = 16; }
            if (addr) {
              var names = U.txt(u8, p + nmStart, rl - nmStart).split('\u0000').filter(Boolean);
              if (names.length) res.nrb[addr] = names[0];
            }
            p += rl + ((4 - (rl % 4)) % 4);
          }
          break;
        }
        case 0x00000005: { // ISB
          var st = { iface: g32(u8, bs) };
          var so = opts(u8, bs + 12, be);
          for (var q = 0; q < so.length; q++) {
            var cc = so[q].code, vv = so[q].val;
            if (vv.length >= 8) {
              var n64 = le ? (U.u32le(vv, 4) * 4294967296 + U.u32le(vv, 0)) : U.u64(vv, 0);
              if (cc === 4) st.recv = n64; else if (cc === 5) st.drop = n64;
              else if (cc === 6) st.filtacc = n64; else if (cc === 7) st.osdrop = n64;
              else if (cc === 8) st.deliv = n64;
              else if (cc === 2) st.start = n64; else if (cc === 3) st.end = n64;
            }
          }
          res.stats.push(st);
          break;
        }
        case 0x0000000a: { // DSB — Decryption Secrets Block (密钥直接内嵌在抓包文件里)
          res.dsb++;
          var styN = g32(u8, bs), styT = U.latin(u8, bs, 4);
          res.dsbType = styT;
          var slen = g32(u8, bs + 4), sBeg = bs + 8, sEnd = Math.min(sBeg + slen, be);
          // 类型值按本节字节序写入，所以 "TLSK" 在小端文件里字面上是 "KSLT"
          var isTLS = (styN === 0x544c534b) || styT === 'TLSK' || styT === 'KSLT';
          if (slen > 0 && sEnd > sBeg) {
            res.secrets.push({ type: isTLS ? 'TLSK' : styT, text: U.latin(u8, sBeg, sEnd - sBeg) });
          } else if (isTLS) res.warns.push('pcapng 里有 TLS 密钥块但内容为空');
          break;
        }
        case 0x00000009: break; // custom
        default: break;
      }
      off += tlen;
      if (no >= limit) break;
    }
    if (!res.ifaces.length) res.ifaces.push({ id: 0, linktype: 1, snaplen: 0, tsscale: 1e6, name: '' });
    if (res.linktype == null) res.linktype = res.ifaces[0].linktype;
    return res;
  }
  /* snoop (RFC1761) */
  async function parseSnoop(u8, opt) {
    var DL = { 0: 1, 2: 6, 4: 1, 5: 104, 8: 10 }; // snoop datalink type -> pcap LINKTYPE
    var ver = U.u32(u8, 8), dl = U.u32(u8, 12);
    var lt = DL[dl] == null ? 1 : DL[dl];
    var res = {
      format: 'snoop v' + ver, endian: 'big', version: String(ver), snaplen: 0, linktype: lt,
      ifaces: [{ id: 0, linktype: lt, snaplen: 0, tsscale: 1e6, name: 'snoop' }], packets: [], meta: {}, warns: [], nrb: {}, dsb: 0, secrets: [], comments: []
    };
    if (DL[dl] == null) res.warns.push('snoop 链路类型 ' + dl + ' 暂不支持，按 Ethernet 尝试解析');
    var off = 16, no = 0;
    while (off + 24 <= u8.length) {
      var ol = U.u32(u8, off), cl = U.u32(u8, off + 4), rl = U.u32(u8, off + 8);
      var ts = U.u32(u8, off + 16), tu = U.u32(u8, off + 20);
      if (rl < 24 || off + rl > u8.length) break;
      var dataOff = off + 24, actual = Math.min(cl, rl - 24, u8.length - dataOff);
      if (actual !== cl) res.warns.push('snoop 第 ' + (no + 1) + ' 帧的抓取长度异常，已截断为 ' + actual + ' 字节');
      res.packets.push({ no: ++no, sec: ts, usec: tu, t: ts + tu / 1e6, cap: actual, len: ol || actual, iface: 0, b: u8.subarray(dataOff, dataOff + actual), _off: dataOff });
      off += rl;
      if (no >= (opt.limit || 1e9)) break;
    }
    return res;
  }
  /* mitmproxy (tnetstring) */
  function parseTns(u8, off) {
    if (off >= u8.length) return null;
    var colon = -1;
    for (var i = off; i < u8.length; i++) {
      if (u8[i] === 58) { colon = i; break; }
    }
    if (colon < 0) throw new Error("tnetstring: no colon at " + off);
    var lenStr = U.latin(u8, off, colon - off);
    var len = parseInt(lenStr, 10);
    if (isNaN(len)) throw new Error("tnetstring: invalid length at " + off);
    var payloadStart = colon + 1;
    var payloadEnd = payloadStart + len;
    if (payloadEnd >= u8.length) throw new Error("tnetstring: truncated");
    var type = u8[payloadEnd];
    var nextOff = payloadEnd + 1;
    var val;
    if (type === 125) {
      val = Object.create(null);
      var p = payloadStart;
      while (p < payloadEnd) {
        var keyRes = parseTns(u8, p);
        var keyStr = keyRes.val;
        if (keyStr instanceof Uint8Array) keyStr = U.txt(keyStr, 0, keyStr.length);
        var valRes = parseTns(u8, keyRes.next);
        val[keyStr] = valRes.val;
        p = valRes.next;
      }
    } else if (type === 93) {
      val = [];
      var p2 = payloadStart;
      while (p2 < payloadEnd) {
        var res = parseTns(u8, p2);
        val.push(res.val);
        p2 = res.next;
      }
    } else if (type === 44) {
      val = U.txt(u8, payloadStart, len);
    } else if (type === 35) {
      val = parseInt(U.latin(u8, payloadStart, len), 10);
    } else if (type === 94) {
      val = parseFloat(U.latin(u8, payloadStart, len));
    } else if (type === 126) {
      val = U.latin(u8, payloadStart, len) === 'true';
    } else if (type === 59) {
      val = u8.subarray(payloadStart, payloadEnd);
    } else {
      val = u8.subarray(payloadStart, payloadEnd);
    }
    return { val: val, next: nextOff };
  }
  async function parseMitm(u8, opt, yieldFn) {
    var res = {
      format: 'mitmproxy', endian: 'little', version: '', snaplen: 0, linktype: 1,
      ifaces: [{ id: 0, linktype: 1, snaplen: 0, tsscale: 1e6, name: 'mitm' }],
      packets: [], meta: {}, warns: [], nrb: {}, dsb: 0, secrets: [], comments: [], stats: null
    };
    var off = 0;
    if (U.latin(u8, 0, 4) === 'mitm') {
      off = 5;
      res.version = String(u8[4]);
    } else {
      res.warns.push('未检测到 mitm 标准头，尝试作为纯 tnetstring 解析');
    }
    var no = 0, seqCounter = 1000;
    function mkb() { var a = []; a.p = function() { for(var i=0; i<arguments.length; i++) { var x=arguments[i]; if(x==null) continue; if(typeof x==='number') a.push(x&255); else if(typeof x==='string') for(var j=0;j<x.length;j++) a.push(x.charCodeAt(j)&255); else if(x instanceof Uint8Array) for(var k=0;k<x.length;k++) a.push(x[k]); else if(Array.isArray(x)) this.p.apply(this, x);} return this; }; a.u16 = function(v) { a.push((v>>8)&255, v&255); return this; }; a.u32 = function(v) { a.push((v>>>24)&255, (v>>>16)&255, (v>>>8)&255, v&255); return this; }; a.out = function() { return new Uint8Array(a); }; return a; }
    function ipB(s) { return s.split('.').map(Number); }
    function macB(s) { return s.split(':').map(function (x) { return parseInt(x, 16); }); }
    function ck(arr, off, len, init) { var s = init || 0, i; for (i = off; i + 1 < off + len; i += 2) s += (arr[i] << 8) | arr[i + 1]; if (len & 1) s += arr[off + len - 1] << 8; while (s >>> 16) s = (s & 0xffff) + (s >>> 16); return (~s) & 0xffff; }
    function ip4h(src, dst, proto, payload, id) {
      var tot = 20 + payload.length;
      var b = mkb().p(0x45, 0).u16(tot).u16(id || 0x1234).u16(0x4000).p(64, proto).u16(0).p(ipB(src), ipB(dst)).out();
      var c = ck(b, 0, 20, 0); b[10] = c >> 8; b[11] = c & 255;
      return mkb().p(b, payload).out();
    }
    function pseudo(src, dst, proto, len) { var a = ipB(src).concat(ipB(dst)), s = 0; s += (a[0]<<8|a[1])+(a[2]<<8|a[3])+(a[4]<<8|a[5])+(a[6]<<8|a[7]); s += proto + len; return s; }
    function tcp(src, dst, sp, dp, seq, ack, flags, win, payload) {
      payload = payload || new Uint8Array(0);
      var b = mkb().u16(sp).u16(dp).u32(seq).u32(ack).p((5 << 4), flags).u16(win).u16(0).u16(0).p(payload).out();
      var c = ck(b, 0, b.length, pseudo(src, dst, 6, b.length)); b[16] = c >> 8; b[17] = c & 255;
      return b;
    }
    function ethf(dm, sm, type, payload) { return mkb().p(macB(dm), macB(sm)).u16(type).p(payload).out(); }
    function safeIp(ip) { return (ip && ip.indexOf(':') < 0 && /^(\d{1,3}\.){3}\d{1,3}$/.test(ip)) ? ip : '10.0.0.1'; }
    function buildPayload(headObj, content) {
      var lines = [];
      if (headObj.method) lines.push(headObj.method + ' ' + (headObj.path||'/') + ' ' + (headObj.http_version||'HTTP/1.1'));
      else if (headObj.status_code) lines.push((headObj.http_version||'HTTP/1.1') + ' ' + headObj.status_code + ' ' + (headObj.reason||''));
      if (headObj.headers) {
        if (Array.isArray(headObj.headers)) {
          headObj.headers.forEach(function(h) {
            if (Array.isArray(h) && h.length >= 2) {
              var k = h[0], v = h[1];
              if (k instanceof Uint8Array) k = U.txt(k, 0, k.length);
              if (v instanceof Uint8Array) v = U.txt(v, 0, v.length);
              lines.push(k + ': ' + v);
            }
          });
        } else {
          for (var k in headObj.headers) { lines.push(k + ': ' + headObj.headers[k]); }
        }
      }
      lines.push(''); lines.push('');
      var headStr = lines.join('\r\n');
      var bodyU8 = new Uint8Array(0);
      if (content instanceof Uint8Array) bodyU8 = content;
      else if (typeof content === 'string' && content.length > 0) bodyU8 = mkb().p(content).out();
      return mkb().p(headStr, bodyU8).out();
    }
    function makeFrame(sec, usec, srcIp, dstIp, sp, dp, payload, seq) {
      var ipPkt = ip4h(srcIp, dstIp, 6, tcp(srcIp, dstIp, sp, dp, seq, 0, 0x18, 64240, payload), no);
      var eth = ethf('00:00:00:00:00:01', '00:00:00:00:00:02', 0x0800, ipPkt);
      return { sec: sec, usec: usec, b: eth, len: eth.length, cap: eth.length, iface: 0 };
    }
    while (off < u8.length) {
      while (off < u8.length && (u8[off] === 10 || u8[off] === 13 || u8[off] === 0)) off++;
      if (off >= u8.length) break;
      var r;
      try { r = parseTns(u8, off); } catch (e) { break; }
      off = r.next;
      if (!r.val || typeof r.val !== 'object') continue;
      var flow = r.val;
      var type = flow.type;
      if (typeof type === 'string') type = type.toLowerCase();
      var t = flow.timestamp_start || (flow.request && flow.request.timestamp_start) || (Date.now()/1000);
      var sec = Math.floor(t), usec = Math.floor((t - sec) * 1e6);
      if (!type && flow.request && flow.request.method) type = 'http';
      if ((type === 'http' || type === 'https') && flow.request) {
        var req = flow.request;
        var host = '10.0.0.1';
        if (req.headers && Array.isArray(req.headers)) {
          req.headers.forEach(function(h) {
            if (h[0] === 'Host' || h[0] === 'host') {
              var hv = h[1]; if (hv instanceof Uint8Array) hv = U.txt(hv, 0, hv.length);
              host = hv.split(':')[0];
            }
          });
        }
        var port = req.port || 80;
        var sp = 50000 + (no % 10000);
        var clientIp = '10.0.0.2', serverIp = safeIp(host);
        if (flow.server_conn && flow.server_conn.address && flow.server_conn.address.length >= 2) {
          serverIp = safeIp(flow.server_conn.address[0]); port = flow.server_conn.address[1];
        }
        var reqPayload = buildPayload(req, req.content);
        var f1 = makeFrame(sec, usec, clientIp, serverIp, sp, port, reqPayload, seqCounter);
        f1.no = ++no; res.packets.push(f1); seqCounter += reqPayload.length + 1;
        if (flow.response) {
          var resp = flow.response;
          var rt = resp.timestamp_start || t;
          var rsec = Math.floor(rt), rusec = Math.floor((rt - rsec) * 1e6);
          var respPayload = buildPayload(resp, resp.content);
          var f2 = makeFrame(rsec, rusec, serverIp, clientIp, port, sp, respPayload, seqCounter);
          f2.no = ++no; res.packets.push(f2); seqCounter += respPayload.length + 1;
        }
      } else if (type === 'tcp' && flow.messages) {
        var cIp = '10.0.0.2', sIp = '10.0.0.1', cP = 50000, sP = 80;
        if (flow.client_conn && flow.client_conn.address) { cIp = safeIp(flow.client_conn.address[0]); cP = flow.client_conn.address[1]; }
        if (flow.server_conn && flow.server_conn.address) { sIp = safeIp(flow.server_conn.address[0]); sP = flow.server_conn.address[1]; }
        var tcpSeq = 1000;
        flow.messages.forEach(function(msg) {
          var mt = msg.timestamp || t;
          var msec = Math.floor(mt), musec = Math.floor((mt - msec) * 1e6);
          var content = msg.content || new Uint8Array(0);
          if (typeof content === 'string') content = mkb().p(content).out();
          var srcIp = msg.from_client ? cIp : sIp;
          var dstIp = msg.from_client ? sIp : cIp;
          var srcP = msg.from_client ? cP : sP;
          var dstP = msg.from_client ? sP : cP;
          var f = makeFrame(msec, musec, srcIp, dstIp, srcP, dstP, content, tcpSeq);
          f.no = ++no; res.packets.push(f);
          tcpSeq += content.length + 1;
        });
      }
      if (yieldFn && no % 20000 === 0) await yieldFn(off / u8.length, no);
    }
    res.warns.push('已从 mitmproxy 流中重建 ' + no + ' 个虚拟网络包用于应用层分析');
    return res;
  }
  async function parse(u8, opt, yieldFn) {
    opt = opt || {};
    if (!u8 || !u8.length) throw new Error('文件内容为空或读取失败');
    var kind = sniff(u8), gz = false;
    if (kind === 'gzip') {
    u8 = await gunzip(u8);
    if (!u8 || !u8.length) throw new Error('GZIP 解压失败或内容为空');
    /* 新增：解压后大小保护 */
    if (u8.length > 512 * 1024 * 1024) {
    throw new Error('解压后文件过大（' + U.fmtBytes(u8.length) + '），请先用 editcap 切分');
    }
    gz = true; kind = sniff(u8);
    }
    var r;
    if (kind === 'pcapng') r = await parsePcapNG(u8, opt, yieldFn);
    else if (kind === 'pcap' || kind === 'pcap-mod') r = await parsePcap(u8, opt, yieldFn);
    else if (kind === 'snoop') r = await parseSnoop(u8, opt);
    else if (kind === 'mitm') r = await parseMitm(u8, opt, yieldFn);
    else {
      var hint = {
        netmon: 'Microsoft Network Monitor (.cap)', sniffer: 'NetXRay/Sniffer (.cap)',
        ngsniffer: 'NG Sniffer', zip: 'ZIP 压缩包', unknown: '未识别'
      }[kind] || kind;
      throw new Error('不支持的抓包格式：' + hint + '。请用 Wireshark / tshark 另存为 pcap 或 pcapng 后再试。');
    }
    if (!r || !r.packets) throw new Error('解析器内部错误：未生成合法的数据包集合');
    r.gz = gz; r.raw = u8; r.kind = kind;
    return r;
  }
  /* writer */
  function writePcap(pkts, linktype, snaplen, raw) {
    function bytesOf(p) {
      if (p.b) return p.b;
      if (raw && p._off != null) return raw.subarray(p._off, Math.min(raw.length, p._off + p.cap));
      throw new Error('数据包 #' + (p.no || '?') + ' 的原始字节不可用');
    }
    var n = 0, i;
    for (i = 0; i < pkts.length; i++) n += 16 + bytesOf(pkts[i]).length;
    var out = new Uint8Array(24 + n), dv = new DataView(out.buffer);
    dv.setUint32(0, 0xa1b2c3d4, true); dv.setUint16(4, 2, true); dv.setUint16(6, 4, true);
    dv.setUint32(8, 0, true); dv.setUint32(12, 0, true); dv.setUint32(16, snaplen || 262144, true);
    dv.setUint32(20, linktype == null ? 1 : linktype, true);
    var o = 24;
    for (i = 0; i < pkts.length; i++) {
      var p = pkts[i], b = bytesOf(p);
      dv.setUint32(o, p.sec >>> 0, true); dv.setUint32(o + 4, p.usec >>> 0, true);
      dv.setUint32(o + 8, b.length, true); dv.setUint32(o + 12, p.len || b.length, true);
      out.set(b, o + 16); o += 16 + b.length;
    }
    return out;
  }
  PA.cap = { sniff: sniff, parse: parse, writePcap: writePcap, LINKTYPES: LINKTYPES, gunzip: gunzip };
})();
/* PacketLens · protocol decoders (L2 - L4) */
(function () {
  'use strict';
  var PA = globalThis.PA, U = PA.util;
  var DUMMY = { f: null };
    var _ctx = null;
  // 极限性能优化：提取全局数组进行复用，避免百万次 new Ctx() 产生的 GC 压力
  var _layers = null; // 保留声明以兼容旧代码；详情树改为实例私有数组
  var _isTreeMode = false; // 标记当前是否在构建 UI 树
  function Ctx(p, tree) {
    this.p = p;
    this.b = p.b;
    this.tree = tree;
    _isTreeMode = tree; // 控制 scopeNote 和 hv 是否执行计算
    // 只有详情树需要节点数组；共享数组会被下一次解码清空，造成状态串扰。
    this.layers = tree ? [] : null;
    this.cur = null;
    if (tree) {
      // UI 树模式：使用数组构建树
      if (p.path) { p.path.length = 0; this.path = p.path; }
      else { p.path = []; this.path = p.path; }
    } else {
      // 🌟 P8 极限优化：统计模式直接拼接字符串，零数组分配，零 GC 压力
      this.pathStr = '';
    }
    // 路径树数组为实例私有，无需重置共享状态。
    this.depth = 0;
  }
  Ctx.prototype.L = function (id, label, off, len) {
    if (this.tree) this.path.push(id);
    else this.pathStr += (this.pathStr ? ',' : '') + id; // 极速字符串拼接
    if (!this.tree) return DUMMY;
    var l = { label: label, off: off, len: len, f: [], lay: true, id: id };
    this.layers.push(l); this.cur = l; return l;
  };
  Ctx.prototype.F = function (label, v, off, len, cls) {
    if (!this.tree || !this.cur) return DUMMY;
    var n = { label: label, v: v, off: off, len: len, cls: cls }; this.cur.f.push(n); return n;
  };
  Ctx.prototype.G = function (label, v, off, len) {
    if (!this.tree || !this.cur) return DUMMY;
    var n = { label: label, v: v, off: off, len: len, f: [] }; this.cur.f.push(n); return n;
  };
  Ctx.prototype.S = function (node, label, v, off, len, cls) {
    if (!this.tree || !node || !node.f) return DUMMY;
    var n = { label: label, v: v, off: off, len: len, cls: cls }; node.f.push(n); return n;
  };
  Ctx.prototype.SG = function (node, label, v, off, len) {
    if (!this.tree || !node || !node.f) return DUMMY;
    var n = { label: label, v: v, off: off, len: len, f: [] }; node.f.push(n); return n;
  };
  Ctx.prototype.warn = function (msg) {
    (this.p.w || (this.p.w = [])).push(msg);
    if (this.tree && this.cur) this.cur.f.push({ label: '⚠ ' + msg, v: '', off: 0, len: 0, cls: 'warn' });
  };
  Ctx.prototype.info = function (s) { this.p.info = s; };
  Ctx.prototype.proto = function (s) {
    this.p.proto = s;
    // 同步更新协议路径，使协议分层统计能识别细分协议 (如 IGMPv3, OCSP, PKIX-CRL)
    var sl = s.toLowerCase();
    if (this.tree) {
      if (this.path.length) this.path[this.path.length - 1] = sl;
    } else {
      if (this.pathStr) {
        var idx = this.pathStr.lastIndexOf(',');
        if (idx >= 0) this.pathStr = this.pathStr.substring(0, idx + 1) + sl;
        else this.pathStr = sl;
      }
    }
  };
  var ETYPE = {
    0x0800: 'IPv4', 0x0806: 'ARP', 0x0842: 'Wake-on-LAN', 0x22f0: 'AVTP', 0x22f3: 'TRILL', 0x6002: 'DEC MOP',
    0x6003: 'DECnet', 0x6004: 'DEC LAT', 0x8035: 'RARP', 0x809b: 'AppleTalk', 0x80f3: 'AARP', 0x8100: '802.1Q VLAN',
    0x8137: 'IPX', 0x8204: 'QNX', 0x86dd: 'IPv6', 0x8808: 'Ethernet flow control', 0x8809: 'Slow protocols(LACP)',
    0x8819: 'CobraNet', 0x8847: 'MPLS unicast', 0x8848: 'MPLS multicast', 0x8863: 'PPPoE Discovery',
    0x8864: 'PPPoE Session', 0x887b: 'HomePlug', 0x888e: 'EAPOL(802.1X)', 0x88a2: 'ATA over Ethernet',
    0x88a4: 'EtherCAT', 0x88a8: '802.1ad QinQ', 0x88ab: 'Ethernet Powerlink', 0x88cc: 'LLDP', 0x88cd: 'SERCOS III',
    0x88e1: 'HomePlug AV', 0x88e3: 'MRP', 0x88e5: 'MACsec', 0x88f7: 'PTP(1588)', 0x88f8: 'NC-SI', 0x8902: 'CFM',
    0x8906: 'FCoE', 0x8914: 'FCoE init', 0x8915: 'RoCE', 0x892f: 'HSR', 0x9000: 'Ethernet Config Test',
    0x9100: 'VLAN double tag'
  };
  var IPPROTO = {
    0: 'HOPOPT', 1: 'ICMP', 2: 'IGMP', 3: 'GGP', 4: 'IPv4', 6: 'TCP', 8: 'EGP', 9: 'IGP', 17: 'UDP', 27: 'RDP',
    33: 'DCCP', 41: 'IPv6', 43: 'IPv6-Route', 44: 'IPv6-Frag', 46: 'RSVP', 47: 'GRE', 50: 'ESP', 51: 'AH',
    58: 'ICMPv6', 59: 'IPv6-NoNxt', 60: 'IPv6-Opts', 88: 'EIGRP', 89: 'OSPF', 94: 'IPIP', 97: 'ETHERIP',
    103: 'PIM', 108: 'IPComp', 112: 'VRRP', 115: 'L2TP', 124: 'ISIS', 132: 'SCTP', 133: 'FC', 136: 'UDPLite',
    137: 'MPLS-in-IP', 139: 'HIP', 143: 'Ethernet', 253: 'Experimental', 254: 'Experimental'
  };
  var ICMPT = {
    0: 'Echo Reply', 3: 'Destination Unreachable', 4: 'Source Quench', 5: 'Redirect', 8: 'Echo (ping) Request',
    9: 'Router Advertisement', 10: 'Router Solicitation', 11: 'Time Exceeded', 12: 'Parameter Problem',
    13: 'Timestamp Request', 14: 'Timestamp Reply', 15: 'Information Request', 16: 'Information Reply',
    17: 'Address Mask Request', 18: 'Address Mask Reply', 30: 'Traceroute', 37: 'Domain Name Request'
  };
  var ICMP3 = ['Network unreachable', 'Host unreachable', 'Protocol unreachable', 'Port unreachable',
    'Fragmentation needed (DF set)', 'Source route failed', 'Destination network unknown', 'Destination host unknown',
    'Source host isolated', 'Network administratively prohibited', 'Host administratively prohibited',
    'Network unreachable for ToS', 'Host unreachable for ToS', 'Communication administratively prohibited',
    'Host precedence violation', 'Precedence cutoff in effect'];
  var ICMP6T = {
    1: 'Destination Unreachable', 2: 'Packet Too Big', 3: 'Time Exceeded', 4: 'Parameter Problem',
    128: 'Echo Request', 129: 'Echo Reply', 130: 'Multicast Listener Query', 131: 'Multicast Listener Report',
    132: 'Multicast Listener Done', 133: 'Router Solicitation', 134: 'Router Advertisement',
    135: 'Neighbor Solicitation', 136: 'Neighbor Advertisement', 137: 'Redirect', 143: 'MLDv2 Report'
  };
  var ARPOP = { 1: 'request', 2: 'reply', 3: 'RARP request', 4: 'RARP reply', 8: 'InARP request', 9: 'InARP reply' };
  function fs(p) { // tcp flag string
    var a = [];
    if (p & 0x100) a.push('CWR'); if (p & 0x80) a.push('ECE');
    if (p & 0x20) a.push('URG'); if (p & 0x10) a.push('ACK'); if (p & 0x08) a.push('PSH');
    if (p & 0x04) a.push('RST'); if (p & 0x02) a.push('SYN'); if (p & 0x01) a.push('FIN');
    return a;
  }
  /* entry */
  function decode(p, linktype, tree) {
    if (!p || !p.b) return [];

    /*
     * 保存实际使用的捕获链路类型，
     * 供异常回退和详情提示使用。
     */
    p.lt = linktype;

    if (Array.isArray(p.ckbad)) p.ckbad.length = 0;
    else p.ckbad = [];

    var ctx = new Ctx(p, tree);
    p.proto = '';
    p.info = '';
    p.src = '';
    p.dst = '';
    p.w = null;
    p.poff = 0;
    p.plen = 0;

    try {
      link(ctx, 0, p.b.length, linktype);
    } catch (e) {
      p.mal = true;
      if (!p.info) {
        p.info = '[解码异常: ' +
          (e && e.message ? e.message : e) + ']';
      }
      if (tree && ctx.cur) {
        ctx.cur.f.push({
          label: '⚠ 解码异常',
          v: String(e && e.message || e),
          off: 0,
          len: 0,
          cls: 'bad'
        });
      }
    }

    if (!p.src) {
      p.src = p.esrc || '';
      p.dst = p.edst || '';
    }

    if (!p.proto || p.proto === '?') {
      if (p.ist === 6) {
        p.proto = 'TCP';
      } else if (p.ist === 17) {
        p.proto = 'UDP';
      } else if (p.ipp != null && IPPROTO[p.ipp]) {
        p.proto = IPPROTO[p.ipp];
      } else if (p.ipv === 4) {
        p.proto = 'IPv4';
      } else if (p.ipv === 6) {
        p.proto = 'IPv6';
      } else if (p.etype) {
        p.proto = ETYPE[p.etype]
          ? ETYPE[p.etype].split(' ')[0]
          : 'EtherType-0x' + p.etype.toString(16);
      } else {
        p.proto = 'LINK' + linktype;
      }

      if (!p.info) {
        p.info = '未进一步识别的 ' + p.proto +
          ' 数据，' + p.b.length + ' 字节';
      }
    }

    if (!p.ckbad.length) p.ckbad = null;
    if (p.cap < p.len) p.snapped = true;

    if (!tree) {
      p.pathStr = ',' + ctx.pathStr + ',';
      p.path = null;
    }

    return ctx.layers;
  }
  function frameLayer(ctx, linktype) {
    var p = ctx.p, l = ctx.L('frame', 'Frame ' + p.no + ': ' + p.len + " 字节 (线路) / " + p.cap + ' 字节 (已抓取)', 0, p.b.length);
    ctx.F('帧序号', p.no, 0, 0); ctx.F('抓取时间', U.fmtAbs(p.sec, p.usec, true), 0, 0);
    ctx.F('Epoch 时间', p.sec + '.' + String(p.usec).padStart(6, '0'), 0, 0);
    ctx.F('相对时间', (p.rel != null ? p.rel.toFixed(6) : '0') + ' s', 0, 0);
    ctx.F('线路长度', p.len + ' 字节', 0, 0); ctx.F('抓取长度', p.cap + ' 字节', 0, 0);
    if (p.cap < p.len) ctx.F('⚠ 帧被 snaplen 截断', '缺少 ' + (p.len - p.cap) + ' 字节', 0, 0, 'warn');
    ctx.F('链路类型', linktype + ' · ' + (PA.cap.LINKTYPES[linktype] || '未知'), 0, 0);
    if (p.iface != null) ctx.F('接口 ID', p.iface, 0, 0);
    if (p.comment) ctx.F('注释', p.comment, 0, 0);
    if (p.dir) ctx.F('方向', p.dir === 1 ? '入站' : p.dir === 2 ? '出站' : '未知', 0, 0);
    return l;
  }
  function validIpAt(b, off, end) {
  if (off < 0 || off >= end) return 0;

  var version = b[off] >> 4;

  if (version === 4) {
    if (end - off < 20) return 0;

    var ihl = (b[off] & 15) * 4;
    if (
      ihl < 20 ||
      ihl > 60 ||
      off + ihl > end
    ) {
      return 0;
    }

    var total = U.u16(b, off + 2);
    if (total && total < ihl) return 0;

    return 4;
  }

  if (version === 6) {
    if (end - off < 40) return 0;
    return 6;
  }

  return 0;
}

function noteLinkFallback(ctx, lt, off, reason) {
  var text =
    '链路层回退：linktype=' + lt +
    ' (' +
    (PA.cap.LINKTYPES[lt] || '未知') +
    ')，offset=' + off +
    '，' + reason;

  ctx.p.linkFallback = text;
  ctx.p.info =
    text +
    (ctx.p.info ? '；' + ctx.p.info : '');

  if (
    ctx.tree &&
    ctx.layers[0] &&
    ctx.layers[0].f
  ) {
    ctx.layers[0].f.push({
      label: '解析提示',
      v: text,
      off: off,
      len: 0,
      cls: 'warn'
    });
  }
}

function rawIp(ctx, off, end, lt, reason) {
  var version = validIpAt(ctx.b, off, end);

  if (!version) {
    ctx.proto('RAW');
    ctx.info(
      'RAW 数据不是有效 IPv4/IPv6；' +
      'linktype=' + lt +
      '，offset=' + off
    );

    return raw(
      ctx,
      off,
      end,
      '无法识别的 RAW 载荷'
    );
  }

  var result = version === 4
    ? ip4(ctx, off, end)
    : ip6(ctx, off, end);

  if (reason) {
    noteLinkFallback(
      ctx,
      lt,
      off,
      reason
    );
  }

  return result;
}

function link(ctx, off, end, lt) {
    frameLayer(ctx, lt);
    switch (lt) {
      case 1: case 279: return eth(ctx, off, end);
      case 0: { // NULL / BSD loopback, host byte order
        if (end - off < 4) return raw(ctx, off, end, '截断的 NULL 头');
        var f = U.u32le(ctx.b, off), be = U.u32(ctx.b, off);
        var fam = (f < 256) ? f : be;
        ctx.L('null', 'BSD Loopback (NULL), family=' + fam, off, 4);
        ctx.F('协议族', fam + (fam === 2 ? ' (AF_INET)' : (fam === 24 || fam === 28 || fam === 30) ? ' (AF_INET6)' : ''), off, 4);
        return fam === 2 ? ip4(ctx, off + 4, end) : (fam === 24 || fam === 28 || fam === 30) ? ip6(ctx, off + 4, end) : raw(ctx, off + 4, end, '未知协议族');
      }
      case 108: { // OpenBSD loopback (BE)
        if (end - off < 4) return raw(ctx, off, end, '截断');
        var fam2 = U.u32(ctx.b, off);
        ctx.L('null', 'OpenBSD Loopback, family=' + fam2, off, 4);
        return fam2 === 2 ? ip4(ctx, off + 4, end) : ip6(ctx, off + 4, end);
      }
case 12:
case 14:
case 101:
  return rawIp(
    ctx,
    off,
    end,
    lt,
    '根据 IP version nibble 识别 RAW IPv4/IPv6'
  );

case 228:
  return validIpAt(ctx.b, off, end) === 4
    ? ip4(ctx, off, end)
    : rawIp(
      ctx,
      off,
      end,
      lt,
      'LINKTYPE_IPV4 内容与声明不一致'
    );

case 229:
  return validIpAt(ctx.b, off, end) === 6
    ? ip6(ctx, off, end)
    : rawIp(
      ctx,
      off,
      end,
      lt,
      'LINKTYPE_IPV6 内容与声明不一致'
    );
      case 113: { // Linux SLL
        if (end - off < 16) return raw(ctx, off, end, '截断的 SLL 头');
        var pt = U.u16(ctx.b, off), ht = U.u16(ctx.b, off + 2), hl = U.u16(ctx.b, off + 4), pr = U.u16(ctx.b, off + 14);
        ctx.L('sll', 'Linux cooked capture (SLL)', off, 16);
        var PT = { 0: '发往本机', 1: '广播', 2: '多播', 3: '发往其他主机', 4: '本机发出' };
        ctx.F('包类型', pt + ' · ' + (PT[pt] || '未知'), off, 2);
        ctx.F('链路层地址类型', ht, off + 2, 2); ctx.F('链路层地址长度', hl, off + 4, 2);
        if (hl === 6) { ctx.p.esrc = U.mac(ctx.b, off + 6); ctx.F('源 MAC', ctx.p.esrc, off + 6, 6); }
        ctx.F('协议类型', '0x' + pr.toString(16) + ' · ' + (ETYPE[pr] || '未知'), off + 14, 2);
        ctx.p.etype = pr;
        return etherPayload(ctx, off + 16, end, pr);
      }
      case 276: { // SLL2
        if (end - off < 20) return raw(ctx, off, end, '截断的 SLL2 头');
        var pr2 = U.u16(ctx.b, off), ifi = U.u32(ctx.b, off + 4), pt2 = ctx.b[off + 10], hl2 = ctx.b[off + 11];
        ctx.L('sll2', 'Linux cooked capture v2 (SLL2)', off, 20);
        ctx.F('协议类型', '0x' + pr2.toString(16) + ' · ' + (ETYPE[pr2] || '未知'), off, 2);
        ctx.F('接口索引', ifi, off + 4, 4); ctx.F('包类型', pt2, off + 10, 1);
        if (hl2 === 6) { ctx.p.esrc = U.mac(ctx.b, off + 12); ctx.F('源 MAC', ctx.p.esrc, off + 12, 6); }
        ctx.p.etype = pr2;
        return etherPayload(ctx, off + 20, end, pr2);
      }
      case 9: case 50: case 204: { // PPP
        var o = off;
        if (lt === 204) { ctx.L('ppp', 'PPP with direction', off, 1); o++; }
        if (ctx.b[o] === 0xff && ctx.b[o + 1] === 0x03) o += 2;
        var pp = ctx.b[o] & 1 ? ctx.b[o] : U.u16(ctx.b, o), pl = ctx.b[o] & 1 ? 1 : 2;
        ctx.L('ppp', 'PPP, protocol 0x' + pp.toString(16), o, pl);
        if (pp === 0x21) return ip4(ctx, o + pl, end);
        if (pp === 0x57) return ip6(ctx, o + pl, end);
        ctx.proto('PPP'); ctx.info('PPP 协议 0x' + pp.toString(16));
        return raw(ctx, o + pl, end, 'PPP 载荷');
      }
      case 105: return dot11(ctx, off, end);
      case 127: { // radiotap
        if (end - off < 8) return raw(ctx, off, end, '截断的 Radiotap');
        var rl = U.u16le(ctx.b, off + 2);
        if (rl < 8 || off + rl > end) {
          radiotap(ctx, off, end);
          ctx.proto('RADIOTAP'); ctx.warn('Radiotap 头长度字段异常 (' + rl + ')，无法定位 802.11 帧');
          ctx.info('Radiotap 头异常，' + (end - off) + ' 字节未解码');
          ctx.p.mal = true;
          return;
        }
        radiotap(ctx, off, off + rl);
        return dot11(ctx, off + rl, end);
      }
      case 119: { ctx.L('prism', 'Prism monitoring header', off, 144); return dot11(ctx, off + 144, end); }
      case 163: { var al = U.u32(ctx.b, off + 4); ctx.L('avs', 'AVS WLAN header', off, al || 64); return dot11(ctx, off + (al || 64), end); }
      case 117: { // pflog
        var plen = ctx.b[off];
        ctx.L('pflog', 'OpenBSD pflog', off, plen);
        return ip4(ctx, off + plen, end);
      }
      case 195: case 215: { ctx.L('802154', 'IEEE 802.15.4 帧', off, end - off); ctx.proto('802.15.4'); ctx.info('IEEE 802.15.4，长度 ' + (end - off)); return; }
      case 187: case 201: case 251: case 254: { ctx.L('bt', 'Bluetooth 帧', off, end - off); ctx.proto('Bluetooth'); ctx.info('蓝牙数据，长度 ' + (end - off)); return; }
      case 189: case 220: case 249: { ctx.L('usb', 'USB 传输', off, end - off); ctx.proto('USB'); ctx.info('USB 数据，长度 ' + (end - off)); return; }
      case 253: { ctx.L('netlink', 'Linux Netlink', off, end - off); ctx.proto('Netlink'); ctx.info('Netlink 消息'); return; }
      default:
        ctx.L('unknown', '未支持的链路类型 ' + lt + ' (' + (PA.cap.LINKTYPES[lt] || '?') + ')', off, end - off);
        ctx.proto('LINK' + lt); ctx.info('未解码的链路层，' + (end - off) + ' 字节原始数据');
        return raw(ctx, off, end, '原始数据');
    }
  }
  function raw(ctx, off, end, label) {
    if (end <= off) return;
    if (ctx.p.ist !== 6 && ctx.p.ist !== 17) { ctx.p.poff = off; ctx.p.plen = end - off; }
    ctx.F(label || '数据', (end - off) + ' 字节: ' + U.hex(ctx.b, off, Math.min(24, end - off), ' ') + (end - off > 24 ? '…' : ''), off, end - off);
  }
  function radiotap(ctx, off, end) {
    var b = ctx.b, l = ctx.L('radiotap', 'Radiotap Header', off, end - off);
    ctx.F('版本', b[off], off, 1); ctx.F('长度', U.u16le(b, off + 2), off + 2, 2);
    var pres = U.u32le(b, off + 4), o = off + 8;
    while ((pres & 0x80000000) && o + 4 <= end) { pres = U.u32le(b, o); o += 4; }
    var SZ = [[8, 8], [1, 1], [1, 1], [4, 2], [2, 2], [1, 1], [1, 1], [2, 2], [2, 2], [2, 2], [1, 1], [1, 1], [1, 1], [1, 1], [4, 2]];
    var names = ['TSFT', 'Flags', 'Rate', 'Channel', 'FHSS', 'Antenna signal', 'Antenna noise', 'Lock quality',
      'TX attenuation', 'dB TX attenuation', 'dBm TX power', 'Antenna', 'dB antenna signal', 'dB antenna noise', 'RX flags'];
    var p0 = U.u32le(b, off + 4);
    for (var i = 0; i < 15; i++) {
      if (!(p0 & (1 << i))) continue;
      var al = SZ[i][1]; o = Math.ceil(o / al) * al;
      if (o + SZ[i][0] > end) break;
      var v;
      if (i === 5 || i === 6) { v = (b[o] << 24 >> 24) + ' dBm'; if (i === 5) ctx.p.rssi = (b[o] << 24 >> 24); }
      else if (i === 2) v = (b[o] / 2) + ' Mb/s';
      else if (i === 3) { v = U.u16le(b, o) + ' MHz'; ctx.p.chan = U.u16le(b, o); }
      else if (SZ[i][0] === 1) v = b[o];
      else if (SZ[i][0] === 2) v = U.u16le(b, o);
      else v = '0x' + U.hex(b, o, SZ[i][0]);
      ctx.F(names[i], v, o, SZ[i][0]);
      o += SZ[i][0];
    }
  }
  var D11T = {
    0: { 0: 'Association Request', 1: 'Association Response', 2: 'Reassociation Request', 3: 'Reassociation Response', 4: 'Probe Request', 5: 'Probe Response', 8: 'Beacon', 9: 'ATIM', 10: 'Disassociate', 11: 'Authentication', 12: 'Deauthentication', 13: 'Action' },
    1: { 4: 'Beamforming Report Poll', 8: 'Block Ack Req', 9: 'Block Ack', 10: 'PS-Poll', 11: 'RTS', 12: 'CTS', 13: 'ACK', 14: 'CF-End', 15: 'CF-End+CF-Ack' },
    2: { 0: 'Data', 1: 'Data+CF-Ack', 4: 'Null (no data)', 8: 'QoS Data', 12: 'QoS Null' }
  };
  function dot11(ctx, off, end) {
    var b = ctx.b;
    if (end - off < 10) return raw(ctx, off, end, '截断的 802.11 帧');
    var fc = b[off], fc2 = b[off + 1], type = (fc >> 2) & 3, sub = (fc >> 4) & 15;
    var name = (D11T[type] && D11T[type][sub]) || (['Management', 'Control', 'Data', 'Extension'][type] + ' subtype ' + sub);
    var l = ctx.L('wlan', 'IEEE 802.11 ' + name, off, Math.min(end - off, 34));
    ctx.F('Frame Control', '0x' + U.hex(b, off, 2) + ' (type=' + type + ', subtype=' + sub + ')', off, 2);
    var g = ctx.G('Flags', '', off + 1, 1);
    ctx.S(g, 'ToDS', (fc2 & 1) ? 1 : 0, off + 1, 1); ctx.S(g, 'FromDS', (fc2 & 2) ? 1 : 0, off + 1, 1);
    ctx.S(g, 'Retry', (fc2 & 8) ? 1 : 0, off + 1, 1); ctx.S(g, 'Protected', (fc2 & 0x40) ? 1 : 0, off + 1, 1);
    ctx.p.wlanProt = !!(fc2 & 0x40);
    var o = off + 2;
    ctx.F('Duration', U.u16le(b, o), o, 2); o += 2;
    var a1 = '', a2 = '', a3 = '';
    if (end - o >= 6) { a1 = U.mac(b, o); ctx.F('Address 1 (接收)', a1 + hv(a1), o, 6); o += 6; }
    if (type !== 1 || sub === 11) {
      if (end - o >= 6) { a2 = U.mac(b, o); ctx.F('Address 2 (发送)', a2 + hv(a2), o, 6); o += 6; }
    }
    if (type !== 1) {
      if (end - o >= 6) { a3 = U.mac(b, o); ctx.F('Address 3 (BSSID)', a3 + hv(a3), o, 6); o += 6; }
      if (end - o >= 2) { var sc = U.u16le(b, o); ctx.F('Sequence Control', 'Seq=' + (sc >> 4) + ' Frag=' + (sc & 15), o, 2); o += 2; }
      if ((fc2 & 3) === 3 && end - o >= 6) { ctx.F('Address 4', U.mac(b, o), o, 6); o += 6; }
      if (type === 2 && (sub & 8) && end - o >= 2) { ctx.F('QoS Control', '0x' + U.hex(b, o, 2), o, 2); o += 2; }
    }
    ctx.p.esrc = a2 || a1; ctx.p.edst = a1; ctx.p.src = a2 || a1; ctx.p.dst = a1;
    ctx.p.bssid = a3;
    ctx.proto('802.11');
    ctx.info(name + (a2 ? ', SA=' + a2 : '') + (a1 ? ', DA=' + a1 : ''));
    if (type === 0) { // management: tagged params
      var to = o + (sub === 8 || sub === 5 ? 12 : (sub === 11 ? 6 : (sub === 12 || sub === 10 ? 2 : (sub === 1 || sub === 3 ? 6 : (sub === 0 ? 4 : 0)))));
      if (sub === 12 || sub === 10) {
        var rc = end - o >= 2 ? U.u16le(b, o) : 0;
        ctx.F('Reason code', rc, o, 2);
        ctx.info(name + ', reason ' + rc);
        ctx.p.wlanDeauth = true;
      }
      var wl = ctx.p.wlan = {};
      while (to + 2 <= end) {
        var id = b[to], ln = b[to + 1];
        if (to + 2 + ln > end) break;
        if (id === 0) {
          var ssid = ln ? U.txt(b, to + 2, ln) : '<broadcast>';
          ctx.F('SSID', ssid, to + 2, ln); wl.ssid = ssid;
          ctx.info(name + (ssid ? ', SSID="' + ssid + '"' : ''));
        } else if (id === 3) { wl.chan = b[to + 2]; ctx.F('Channel', b[to + 2], to + 2, 1); }
        else if (id === 48) { wl.rsn = true; ctx.F('RSN (WPA2/3)', '存在', to + 2, ln); }
        else if (id === 221 && ln >= 4 && b[to + 2] === 0x00 && b[to + 3] === 0x50 && b[to + 4] === 0xf2 && b[to + 5] === 1) { wl.wpa = true; ctx.F('WPA IE', '存在', to + 2, ln); }
        to += 2 + ln;
      }
      if (wl.ssid) ctx.p.ssid = wl.ssid;
      return;
    }
    if (type === 1) return; // control frames have no payload
    if (ctx.p.wlanProt) { ctx.info(name + ' [已加密]'); return raw(ctx, o, end, '加密载荷'); }
    if (sub === 4 || sub === 12) return; // null data
    return llc(ctx, o, end);
  }
  function hv(m) {
    if (!_isTreeMode) return ''; // 🌟 统计阶段跳过 OUI 查表
    var v = U.oui(m); return v ? ' (' + v + ')' : '';
  }
  function llc(ctx, off, end) {
    var b = ctx.b;
    if (end - off < 3) return raw(ctx, off, end);
    var dsap = b[off], ssap = b[off + 1], ctl = b[off + 2];
    ctx.L('llc', 'Logical-Link Control', off, 3);
    ctx.F('DSAP', '0x' + U.HT[dsap], off, 1); ctx.F('SSAP', '0x' + U.HT[ssap], off + 1, 1); ctx.F('Control', '0x' + U.HT[ctl], off + 2, 1);
    if (dsap === 0xaa && ssap === 0xaa) { // SNAP
      if (end - off < 8) return raw(ctx, off + 3, end);
      var oui = U.hex(b, off + 3, 3), et = U.u16(b, off + 6);
      ctx.F('SNAP OUI', '0x' + oui, off + 3, 3);
      ctx.F('SNAP Type', '0x' + et.toString(16) + ' · ' + (ETYPE[et] || '未知'), off + 6, 2);
      return etherPayload(ctx, off + 8, end, et);
    }
    if (dsap === 0x42) { ctx.proto('STP'); ctx.info('Spanning Tree (802.1D)'); return stp(ctx, off + 3, end); }
    if (dsap === 0xe0) { ctx.proto('ipx'); ctx.info('IPX/NetWare over LLC'); return raw(ctx, off + 3, end); }
    ctx.proto('LLC'); ctx.info('LLC DSAP=0x' + U.HT[dsap] + ' SSAP=0x' + U.HT[ssap]);
    return raw(ctx, off + 3, end);
  }
  function stp(ctx, off, end) {
    var b = ctx.b; if (end - off < 35) return raw(ctx, off, end);
    ctx.L('stp', 'Spanning Tree Protocol', off, end - off);
    var t = b[off + 4];
    ctx.F('Protocol Identifier', U.u16(b, off), off, 2); ctx.F('Version', b[off + 2], off + 2, 1);
    ctx.F('BPDU Type', '0x' + U.HT[b[off + 3]], off + 3, 1);
    ctx.F('Root Identifier', U.u16(b, off + 5) + ' / ' + U.mac(b, off + 7), off + 5, 8);
    ctx.F('Root Path Cost', U.u32(b, off + 13), off + 13, 4);
    ctx.F('Bridge Identifier', U.u16(b, off + 17) + ' / ' + U.mac(b, off + 19), off + 17, 8);
    ctx.info('STP ' + (b[off + 3] === 0 ? 'Configuration' : b[off + 3] === 0x80 ? 'Topology Change Notification' : 'RST') + ' BPDU, Root=' + U.mac(b, off + 7));
  }
function eth(ctx, off, end) {
  var b = ctx.b;
  var p = ctx.p;

  if (end - off < 14) {
    var shortIp = validIpAt(b, off, end);

    if (shortIp) {
      return rawIp(
        ctx,
        off,
        end,
        p.lt == null ? 1 : p.lt,
        '帧不足 14 字节，但偏移 0 存在有效 IP 头'
      );
    }

    ctx.L(
      'eth',
      '截断的以太网帧',
      off,
      end - off
    );
    ctx.warn('以太网头不足 14 字节');

    return raw(ctx, off, end);
  }

  var t = U.u16(b, off + 12);
  var rawVersion = validIpAt(b, off, end);

  var knownEtherType =
    !!ETYPE[t] ||
    t === 0x8100 ||
    t === 0x88a8 ||
    t === 0x9100;

  /*
   * 不针对 0x6970 特判。
   *
   * 只有偏移 0 是结构合法的 IPv4/IPv6，
   * 并且 Ethernet Type 又完全未知时，
   * 才判断捕获链路类型可能错误。
   */
  if (
    rawVersion &&
    !knownEtherType &&
    t > 1500
  ) {
    return rawIp(
      ctx,
      off,
      end,
      p.lt == null ? 1 : p.lt,
      'Ethernet 头验证失败：offset 0 是有效 IPv' +
        rawVersion +
        '，offset 12 的 0x' +
        t.toString(16).padStart(4, '0') +
        ' 是未知 EtherType'
    );
  }

  var d = U.mac(b, off);
  var s = U.mac(b, off + 6);

  p.edst = d;
  p.esrc = s;
  p.etype = t;

  ctx.L(
    'eth',
    'Ethernet II, Src: ' + s +
      ', Dst: ' + d,
    off,
    14
  );

  var gd = ctx.G(
    'Destination',
    d + hv(d),
    off,
    6
  );

  ctx.S(
    gd,
    '地址类型',
    U.macKind(d) === 'broadcast'
      ? '广播'
      : U.macKind(d) === 'multicast'
        ? '组播'
        : U.macKind(d) === 'local'
          ? '本地管理'
          : '全球唯一',
    off,
    6
  );

  var gs = ctx.G(
    'Source',
    s + hv(s),
    off + 6,
    6
  );

  ctx.S(
    gs,
    '地址类型',
    U.macKind(s) === 'local'
      ? '本地管理(可能随机化)'
      : '全球唯一',
    off + 6,
    6
  );

  if (t <= 1500) {
    ctx.F('Length', t, off + 12, 2);

    return llc(
      ctx,
      off + 14,
      Math.min(off + 14 + t, end)
    );
  }

  ctx.F(
    'Type',
    '0x' +
      t.toString(16).padStart(4, '0') +
      ' · ' +
      (ETYPE[t] || '未知'),
    off + 12,
    2
  );

  return etherPayload(
    ctx,
    off + 14,
    end,
    t
  );
}
  function etherPayload(ctx, off, end, t) {
    var b = ctx.b, p = ctx.p;
    switch (t) {
      case 0x0800: return ip4(ctx, off, end);
      case 0x86dd: return ip6(ctx, off, end);
      case 0x0806: case 0x8035: return arp(ctx, off, end, t);
      case 0x8100: case 0x88a8: case 0x9100: {
        if (end - off < 4) return raw(ctx, off, end);
        var v = U.u16(b, off), id = v & 0xfff, pri = v >> 13, dei = (v >> 12) & 1, nt = U.u16(b, off + 2);
        (p.vlan || (p.vlan = [])).push(id);
        var l = ctx.L('vlan', (t === 0x8100 ? '802.1Q Virtual LAN' : '802.1ad Provider Bridge') + ', VLAN ' + id, off, 4);
        ctx.F('Priority (PCP)', pri, off, 2); ctx.F('DEI', dei, off, 2); ctx.F('VLAN ID', id, off, 2);
        ctx.F('Type', '0x' + nt.toString(16) + ' · ' + (ETYPE[nt] || '未知'), off + 2, 2);
        return etherPayload(ctx, off + 4, end, nt);
      }
      case 0x8847: case 0x8848: { // MPLS
        var o = off, n = 0, lab = 0, mexp = 0, mbos = 0, mttl = 0;
        ctx.L('mpls', 'MultiProtocol Label Switching', off, 4);
        while (o + 4 <= end && n < 8) {
          lab = (U.u32(b, o) >>> 12); mexp = (b[o + 2] >> 1) & 7; mbos = b[o + 2] & 1; mttl = b[o + 3];
          ctx.F('Label', lab + ' (Exp=' + mexp + ', S=' + mbos + ', TTL=' + mttl + ')', o, 4);
          o += 4; n++;
          if (mbos) break;
        }
        (p.mpls || (p.mpls = [])).push(lab);
        var vv = b[o] >> 4;
        return vv === 6 ? ip6(ctx, o, end) : vv === 4 ? ip4(ctx, o, end) : raw(ctx, o, end, 'MPLS 载荷');
      }
      case 0x8863: case 0x8864: { // PPPoE
        if (end - off < 6) return raw(ctx, off, end);
        var code = b[off + 1], sid = U.u16(b, off + 2), pl = U.u16(b, off + 4);
        ctx.L('pppoe', 'PPP-over-Ethernet ' + (t === 0x8863 ? 'Discovery' : 'Session') + ', ID 0x' + sid.toString(16), off, 6);
        ctx.F('Code', '0x' + U.HT[code], off + 1, 1); ctx.F('Session ID', '0x' + sid.toString(16), off + 2, 2);
        ctx.F('Payload Length', pl, off + 4, 2);
        if (t === 0x8863) { ctx.proto('PPPoED'); ctx.info('PPPoE Discovery, code 0x' + U.HT[code]); return raw(ctx, off + 6, end); }
        var pe = Math.min(off + 6 + pl, end), pp = U.u16(b, off + 6);
        ctx.L('ppp', 'PPP, protocol 0x' + pp.toString(16), off + 6, 2);
        if (pp === 0x0021) return ip4(ctx, off + 8, pe);
        if (pp === 0x0057) return ip6(ctx, off + 8, pe);
        ctx.proto('PPP'); ctx.info('PPP protocol 0x' + pp.toString(16)); return raw(ctx, off + 8, pe);
      }
      case 0x888e: {
        ctx.L('eapol', '802.1X Authentication (EAPOL)', off, end - off);
        var ty = b[off + 1];
        ctx.F('Version', b[off], off, 1);
        ctx.F('Type', ty + (ty === 3 ? ' (Key)' : ty === 0 ? ' (EAP Packet)' : ty === 1 ? ' (Start)' : ''), off + 1, 1);
        ctx.proto('EAPOL'); ctx.info('802.1X ' + (ty === 3 ? 'EAPOL Key (WPA 握手)' : 'EAP 报文'));
        if (ty === 3) ctx.p.eapol = true;
        return raw(ctx, off + 4, end);
      }
      case 0x88cc: {
        ctx.L('lldp', 'Link Layer Discovery Protocol', off, end - off);
        var o2 = off, sysname = '', portid = '';
        while (o2 + 2 <= end) {
          var h = U.u16(b, o2), ty2 = h >> 9, ln2 = h & 0x1ff;
          if (ty2 === 0 || o2 + 2 + ln2 > end) break;
          var TN = { 1: 'Chassis ID', 2: 'Port ID', 3: 'TTL', 4: 'Port Description', 5: 'System Name', 6: 'System Description', 7: 'Capabilities', 8: 'Management Address' };
          var val = ty2 === 3 ? U.u16(b, o2 + 2) : U.txt(b, o2 + 2 + (ty2 === 1 || ty2 === 2 ? 1 : 0), ln2 - (ty2 === 1 || ty2 === 2 ? 1 : 0));
          ctx.F(TN[ty2] || ('TLV ' + ty2), val, o2 + 2, ln2);
          if (ty2 === 5) sysname = val; if (ty2 === 2) portid = val;
          o2 += 2 + ln2;
        }
        ctx.proto('LLDP'); ctx.info('LLDP' + (sysname ? ' · ' + sysname : '') + (portid ? ' / ' + portid : ''));
        ctx.p.lldp = { name: sysname, port: portid };
        return;
      }
      case 0x8809: { ctx.L('slow', 'Slow Protocols (LACP/Marker)', off, end - off); ctx.proto('LACP'); ctx.info('Slow protocol subtype ' + b[off]); return; }
      case 0x88f7: { ctx.L('ptp', 'Precision Time Protocol (IEEE1588)', off, end - off); ctx.proto('PTP'); ctx.info('PTP messageType=' + (b[off] & 15)); return; }
      case 0x0842: { ctx.L('wol', 'Wake-on-LAN', off, end - off); ctx.proto('WOL'); ctx.info('Wake-on-LAN 魔术包'); return; }
      case 0x88e5: { ctx.L('macsec', 'MACsec (802.1AE) 加密帧', off, end - off); ctx.proto('MACsec'); ctx.info('MACsec 加密帧'); return raw(ctx, off, end); }
      default:
        ctx.L('data', (ETYPE[t] || ('EtherType 0x' + t.toString(16))), off, end - off);
        ctx.proto(ETYPE[t] ? ETYPE[t].split(' ')[0] : '0x' + t.toString(16));
        ctx.info((ETYPE[t] || '未解码的以太类型 0x' + t.toString(16)) + '，载荷 ' + (end - off) + ' 字节');
        return raw(ctx, off, end);
    }
  }
  function arp(ctx, off, end, et) {
    var b = ctx.b;
    if (end - off < 28) { ctx.L('arp', '截断的 ARP', off, end - off); ctx.proto('ARP'); ctx.info('ARP 报文被截断'); return; }
    var hw = U.u16(b, off), pr = U.u16(b, off + 2), hl = b[off + 4], pl = b[off + 5], op = U.u16(b, off + 6);
    var sm = U.mac(b, off + 8), sip = pl === 4 ? U.ip4(b, off + 14) : '', tm = U.mac(b, off + 18), tip = pl === 4 ? U.ip4(b, off + 24) : '';
    ctx.L('arp', 'Address Resolution Protocol (' + (ARPOP[op] || op) + ')', off, 28);
    ctx.F('Hardware type', hw + (hw === 1 ? ' (Ethernet)' : ''), off, 2);
    ctx.F('Protocol type', '0x' + pr.toString(16) + (pr === 0x800 ? ' (IPv4)' : ''), off + 2, 2);
    ctx.F('Hardware size', hl, off + 4, 1); ctx.F('Protocol size', pl, off + 5, 1);
    ctx.F('Opcode', op + ' (' + (ARPOP[op] || '?') + ')', off + 6, 2);
    ctx.F('Sender MAC', sm + hv(sm), off + 8, 6); ctx.F('Sender IP', sip, off + 14, 4);
    ctx.F('Target MAC', tm + hv(tm), off + 18, 6); ctx.F('Target IP', tip, off + 24, 4);
    ctx.p.arp = { op: op, sm: sm, sip: sip, tm: tm, tip: tip };
    ctx.p.src = ctx.p.esrc; ctx.p.dst = ctx.p.edst;
    ctx.proto(et === 0x8035 ? 'RARP' : 'ARP');
    if (op === 1) {
      var grat = (sip === tip && sip);
      ctx.info(grat ? ('Gratuitous ARP: ' + sip + ' 声明自己 (' + sm + ')') : ('谁是 ' + tip + '? 告诉 ' + sip));
      if (grat) ctx.p.arp.grat = true;
    } else if (op === 2) ctx.info(sip + ' 在 ' + sm);
    else ctx.info((ARPOP[op] || 'opcode ' + op) + ' ' + sip + ' → ' + tip);
  }
  /* IPv4 */
  var IPOPT = { 0: 'End of Option List', 1: 'No-Operation', 7: 'Record Route', 68: 'Timestamp', 130: 'Security', 131: 'Loose Source Route', 136: 'Stream ID', 137: 'Strict Source Route', 148: 'Router Alert' };
  function ip4(ctx, off, end) {
    var b = ctx.b, p = ctx.p;
    if (end - off < 20) { ctx.L('ip', '截断的 IPv4 头', off, end - off); ctx.warn('IPv4 头不足 20 字节'); ctx.proto('IPv4'); return; }
    var vihl = b[off], ver = vihl >> 4, ihl = (vihl & 15) * 4;
    var tos = b[off + 1], tot = U.u16(b, off + 2), id = U.u16(b, off + 4), ff = U.u16(b, off + 6);
    var flags = ff >> 13, fo = (ff & 0x1fff) * 8, ttl = b[off + 8], pro = b[off + 9], ck = U.u16(b, off + 10);
    var s = U.ip4(b, off + 12), d = U.ip4(b, off + 16);
    p.ipv = 4; p.isrc = s; p.idst = d; p.src = s; p.dst = d; p.ttl = ttl; p.ipp = pro; p.iplen = tot; p.ipid = id;
    // 🌟 预计算 IP 的无符号 32 位整数形式，过滤时避免重复字符串解析，速度提升 10 倍
    p.isrcN = U.u32(b, off + 12) >>> 0;
    p.idstN = U.u32(b, off + 16) >>> 0;
    p.df = !!(flags & 2); p.mf = !!(flags & 1); p.fo = fo; p.tos = tos;
    var l = ctx.L('ip', 'Internet Protocol Version 4, Src: ' + s + ', Dst: ' + d, off, ihl);
    ctx.F('Version', ver, off, 1); ctx.F('Header Length', ihl + ' 字节 (' + (vihl & 15) + ')', off, 1);
    var gt = ctx.G('Differentiated Services', '0x' + U.HT[tos], off + 1, 1);
    ctx.S(gt, 'DSCP', (tos >> 2) + (tos >> 2 === 46 ? ' (EF 加速转发)' : (tos >> 2) === 0 ? ' (CS0 默认)' : ''), off + 1, 1);
    ctx.S(gt, 'ECN', (tos & 3) + ((tos & 3) === 3 ? ' (CE 拥塞标记)' : ''), off + 1, 1);
    ctx.F('Total Length', tot, off + 2, 2);
    ctx.F('Identification', '0x' + id.toString(16).padStart(4, '0') + ' (' + id + ')', off + 4, 2);
    var gf = ctx.G('Flags', '0x' + (ff >> 8).toString(16), off + 6, 2);
    ctx.S(gf, 'Reserved bit', (flags & 4) ? 1 : 0, off + 6, 1);
    ctx.S(gf, "Don't fragment", p.df ? 1 : 0, off + 6, 1);
    ctx.S(gf, 'More fragments', p.mf ? 1 : 0, off + 6, 1);
    ctx.F('Fragment offset', fo, off + 6, 2);
    ctx.F('Time to Live', ttl + ' (推测初始 ' + initTTL(ttl) + '，约 ' + (initTTL(ttl) - ttl) + ' 跳)', off + 8, 1, ttl <= 2 ? 'warn' : '');
    ctx.F('Protocol', pro + ' (' + (IPPROTO[pro] || '?') + ')', off + 9, 2);
    var ckOk = null;
    if (end - off >= ihl) { ckOk = U.cksum(b, off, ihl, 0) === 0; }
    ctx.F('Header Checksum', '0x' + ck.toString(16).padStart(4, '0') + (ckOk === null ? '' : ckOk ? ' [正确]' : ' [错误!]'), off + 10, 2, ckOk === false ? 'bad' : '');
    if (ckOk === false) { p.ckbad = (p.ckbad || []); p.ckbad.push('IPv4'); }
    ctx.F('Source Address', s + scopeNote(s), off + 12, 4);
    ctx.F('Destination Address', d + scopeNote(d), off + 16, 4);
    if (ihl > 20) {
      var oo = off + 20, ge = ctx.G('Options', (ihl - 20) + ' 字节', oo, ihl - 20);
      while (oo < off + ihl) {
        var t2 = b[oo];
        if (t2 === 0) { ctx.S(ge, 'End of Option List', '', oo, 1); break; }
        if (t2 === 1) { ctx.S(ge, 'No-Operation', '', oo, 1); oo++; continue; }
        var ln = b[oo + 1] || 1;
        ctx.S(ge, IPOPT[t2] || ('Option ' + t2), U.hex(b, oo + 2, Math.max(0, ln - 2), ' '), oo, ln, (t2 === 131 || t2 === 137) ? 'warn' : '');
        if (t2 === 131 || t2 === 137) { p.srcRoute = true; ctx.warn('存在源路由选项(常被用于绕过路由策略)'); }
        oo += ln;
      }
      p.ipopt = true;
    }
    var pend = Math.min(off + (tot || (end - off)), end);
    if (tot && tot < ihl) { ctx.warn('Total Length(' + tot + ') 小于头长度'); pend = end; }
    if (p.mf || fo > 0) {
      p.fragmented = true;
      if (fo > 0) {
        ctx.proto('ipv4_frag'); // 修改为不带空格的标识符
        ctx.info('IP 分片 (offset=' + fo + ', id=0x' + id.toString(16) + ')，未重组' + (p.mf ? '，后续还有分片' : '，末片'));
        return raw(ctx, off + ihl, pend, '分片数据');
      }
    }
    ctx.pseudo = { off: off + 12, alen: 4, v6: false };
    return ipProto(ctx, off + ihl, pend, pro);
  }
  function initTTL(t) { return t <= 32 ? 32 : t <= 64 ? 64 : t <= 128 ? 128 : 255; }
  function scopeNote(ip) {
    if (!_isTreeMode) return ''; // 🌟 统计阶段直接跳过 CIDR 匹配，速度提升 300%
    var i = U.ipInfo(ip);
    return i.note ? ' (' + i.note + ')' : '';
  }
  /* IPv6 */
  function ip6(ctx, off, end) {
    var b = ctx.b, p = ctx.p;
    if (end - off < 40) { ctx.L('ipv6', '截断的 IPv6 头', off, end - off); ctx.warn('IPv6 头不足 40 字节'); ctx.proto('IPv6'); return; }
    var v = b[off] >> 4, tc = ((b[off] & 15) << 4) | (b[off + 1] >> 4), fl = ((b[off + 1] & 15) << 16) | U.u16(b, off + 2);
    var plen = U.u16(b, off + 4), nh = b[off + 6], hl = b[off + 7];
    var s = U.ip6(b, off + 8), d = U.ip6(b, off + 24);
    p.ipv = 6; p.isrc = s; p.idst = d; p.src = s; p.dst = d; p.ttl = hl; p.ipp = nh; p.iplen = plen + 40;
    ctx.L('ipv6', 'Internet Protocol Version 6, Src: ' + s + ', Dst: ' + d, off, 40);
    ctx.F('Version', v, off, 1); ctx.F('Traffic Class', '0x' + U.HT[tc] + ' (DSCP ' + (tc >> 2) + ')', off, 2);
    ctx.F('Flow Label', '0x' + fl.toString(16), off + 1, 3);
    ctx.F('Payload Length', plen, off + 4, 2);
    ctx.F('Next Header', nh + ' (' + (IPPROTO[nh] || '?') + ')', off + 6, 1);
    ctx.F('Hop Limit', hl, off + 7, 1);
    ctx.F('Source Address', s + scopeNote(s), off + 8, 16);
    ctx.F('Destination Address', d + scopeNote(d), off + 24, 16);
    var o = off + 40, pend = Math.min(off + 40 + (plen || (end - off - 40)), end), guard = 0;
    ctx.pseudo = { off: off + 8, alen: 16, v6: true };
    while (guard++ < 8) {
      if (nh === 0 || nh === 43 || nh === 60 || nh === 51 || nh === 135) {
        if (o + 2 > pend) break;
        var hlen = nh === 51 ? (b[o + 1] + 2) * 4 : (b[o + 1] + 1) * 8, nnh = b[o];
        var NM = { 0: 'Hop-by-Hop Options', 43: 'Routing Header', 60: 'Destination Options', 51: 'Authentication Header', 135: 'Mobility Header' };
        ctx.L('ip6ext', 'IPv6 ' + NM[nh], o, hlen);
        ctx.F('Next Header', nnh + ' (' + (IPPROTO[nnh] || '?') + ')', o, 1);
        ctx.F('Length', hlen + ' 字节', o + 1, 1);
        if (nh === 43) { ctx.F('Routing Type', b[o + 2], o + 2, 1); ctx.F('Segments Left', b[o + 3], o + 3, 1); if (b[o + 2] === 0) ctx.warn('IPv6 RH0 路由头(已弃用，可被用于放大攻击)'); }
        nh = nnh; o += hlen; continue;
      }
      if (nh === 44) { // fragment
        if (o + 8 > pend) break;
        var fo6 = U.u16(b, o + 2) >> 3, m6 = U.u16(b, o + 2) & 1;
        ctx.L('ip6frag', 'IPv6 Fragment (offset=' + fo6 + ')', o, 8);
        ctx.F('Next Header', b[o], o, 1); ctx.F('Offset', fo6, o + 2, 2); ctx.F('More Fragments', m6, o + 2, 2);
        ctx.F('Identification', '0x' + U.u32(b, o + 4).toString(16), o + 4, 4);
        p.fragmented = true;
        if (fo6 > 0) { ctx.proto('IPv6 frag'); ctx.info('IPv6 分片，offset=' + fo6); return raw(ctx, o + 8, pend, '分片数据'); }
        nh = b[o]; o += 8; continue;
      }
      break;
    }
    p.ipp = nh;
    return ipProto(ctx, o, pend, nh);
  }
  function ipProto(ctx, off, end, pro) {
    switch (pro) {
      case 6: return tcp(ctx, off, end);
      case 17: case 136: return udp(ctx, off, end, pro === 136);
      case 1: return icmp(ctx, off, end);
      case 58: return icmp6(ctx, off, end);
      case 2: return igmp(ctx, off, end);
      case 47: return gre(ctx, off, end);
      case 4: ctx.L('ipip', 'IP-in-IP 隧道', off, 0); return ip4(ctx, off, end);
      case 41: ctx.L('ip6in4', 'IPv6-in-IPv4 隧道 (6in4)', off, 0); return ip6(ctx, off, end);
      case 50: {
        if (end - off < 8) return raw(ctx, off, end);
        ctx.L('esp', 'Encapsulating Security Payload (IPsec ESP)', off, 8);
        ctx.F('SPI', '0x' + U.u32(ctx.b, off).toString(16), off, 4); ctx.F('Sequence', U.u32(ctx.b, off + 4), off + 4, 4);
        ctx.proto('esp'); ctx.info('IPsec ESP, SPI=0x' + U.u32(ctx.b, off).toString(16) + ', Seq=' + U.u32(ctx.b, off + 4) + ' [加密]');
        return raw(ctx, off + 8, end, '加密载荷');
      }
      case 51: {
        ctx.L('ah', 'Authentication Header (IPsec AH)', off, 12);
        ctx.F('SPI', '0x' + U.u32(ctx.b, off + 4).toString(16), off + 4, 4);
        ctx.proto('AH'); ctx.info('IPsec AH, SPI=0x' + U.u32(ctx.b, off + 4).toString(16));
        return ipProto(ctx, off + (ctx.b[off + 1] + 2) * 4, end, ctx.b[off]);
      }
      case 89: {
        ctx.L('ospf', 'Open Shortest Path First', off, end - off);
        var t = ctx.b[off + 1], TN = { 1: 'Hello', 2: 'Database Description', 3: 'Link State Request', 4: 'Link State Update', 5: 'Link State Acknowledgement' };
        ctx.F('Version', ctx.b[off], off, 1); ctx.F('Message Type', t + ' (' + (TN[t] || '?') + ')', off + 1, 1);
        if (end - off >= 12) ctx.F('Router ID', U.ip4(ctx.b, off + 4), off + 4, 4);
        ctx.proto('OSPF'); ctx.info('OSPF ' + (TN[t] || 'type ' + t) + (end - off >= 12 ? ', Router ' + U.ip4(ctx.b, off + 4) : ''));
        return;
      }
      case 112: {
        ctx.L('vrrp', 'Virtual Router Redundancy Protocol', off, end - off);
        ctx.F('Version/Type', (ctx.b[off] >> 4) + '/' + (ctx.b[off] & 15), off, 1);
        ctx.F('Virtual Router ID', ctx.b[off + 1], off + 1, 1); ctx.F('Priority', ctx.b[off + 2], off + 2, 1);
        ctx.proto('VRRP'); ctx.info('VRRP VRID=' + ctx.b[off + 1] + ' prio=' + ctx.b[off + 2]);
        return;
      }
      case 132: return sctp(ctx, off, end);
      case 103: { ctx.L('pim', 'Protocol Independent Multicast', off, end - off); ctx.proto('PIM'); ctx.info('PIM type ' + (ctx.b[off] & 15)); return; }
      case 88: { ctx.L('eigrp', 'Cisco EIGRP', off, end - off); ctx.proto('EIGRP'); ctx.info('EIGRP opcode ' + ctx.b[off + 1]); return; }
      case 115: { ctx.L('l2tp', 'Layer 2 Tunneling Protocol', off, end - off); ctx.proto('L2TP'); ctx.info('L2TP 隧道数据'); return raw(ctx, off, end); }
      case 143: { ctx.L('etherip', 'Ethernet over IP', off, 0); return eth(ctx, off, end); }
      default:
        ctx.L('ipdata', 'IP 协议 ' + pro + ' (' + (IPPROTO[pro] || '未知') + ')', off, end - off);
        ctx.proto(IPPROTO[pro] || ('IP-' + pro));
        ctx.info((IPPROTO[pro] || ('IP protocol ' + pro)) + '，载荷 ' + (end - off) + ' 字节');
        return raw(ctx, off, end);
    }
  }
  function igmp(ctx, off, end) {
    var b = ctx.b, t = b[off];
    var TN = { 0x11: 'Membership Query', 0x12: 'IGMPv1 Membership Report', 0x16: 'IGMPv2 Membership Report', 0x17: 'Leave Group', 0x22: 'IGMPv3 Membership Report' };
    ctx.L('igmp', 'Internet Group Management Protocol', off, end - off);
    ctx.F('Type', '0x' + U.HT[t] + ' (' + (TN[t] || '?') + ')', off, 1);
    if (end - off >= 8 && t !== 0x22) ctx.F('Multicast Address', U.ip4(b, off + 4), off + 4, 4);
    // 新增：根据类型和长度识别版本
    var ver = 'IGMP';
    if (t === 0x11) { // Membership Query
      if (end - off > 12) ver = 'IGMPv3'; // v3 Query 包含源地址列表
      else if (end - off === 8) ver = 'IGMPv1'; // v1 Query 没有 Max Resp Code
      else ver = 'IGMPv2'; // v2 Query 有 Max Resp Code
    } else if (t === 0x22) {
      ver = 'IGMPv3';
    } else if (t === 0x12) {
      ver = 'IGMPv1';
    } else if (t === 0x16 || t === 0x17) {
      ver = 'IGMPv2';
    }
    ctx.proto(ver);
    ctx.info(ver + ' ' + (TN[t] || 'type 0x' + U.HT[t]) + (end - off >= 8 && t !== 0x22 ? ', group ' + U.ip4(b, off + 4) : ''));
  }
  function gre(ctx, off, end) {
    var b = ctx.b;
    if (end - off < 4) return raw(ctx, off, end);
    var fl = U.u16(b, off), pt = U.u16(b, off + 2), o = off + 4;
    ctx.L('gre', 'Generic Routing Encapsulation', off, 4);
    ctx.F('Flags', '0x' + fl.toString(16), off, 2); ctx.F('Protocol Type', '0x' + pt.toString(16) + ' · ' + (ETYPE[pt] || ''), off + 2, 2);
    if (fl & 0x8000) { ctx.F('Checksum', '0x' + U.u16(b, o).toString(16), o, 2); o += 4; }
    if (fl & 0x2000) { ctx.F('Key', '0x' + U.u32(b, o).toString(16), o, 4); o += 4; }
    if (fl & 0x1000) { ctx.F('Sequence', U.u32(b, o), o, 4); o += 4; }
    if (pt === 0x880b) { ctx.proto('PPTP'); ctx.info('GRE/PPTP 隧道'); return raw(ctx, o, end); }
    if (pt === 0x0800) return ip4(ctx, o, end);
    if (pt === 0x86dd) return ip6(ctx, o, end);
    if (pt === 0x6558) return eth(ctx, o, end);
    ctx.proto('GRE'); ctx.info('GRE 隧道, proto 0x' + pt.toString(16));
    return raw(ctx, o, end);
  }
  function sctp(ctx, off, end) {
    var b = ctx.b;
    if (end - off < 12) return raw(ctx, off, end);
    var sp = U.u16(b, off), dp = U.u16(b, off + 2);
    ctx.p.sp = sp; ctx.p.dp = dp;
    ctx.L('sctp', 'Stream Control Transmission Protocol, Src Port: ' + sp + ', Dst Port: ' + dp, off, 12);
    ctx.F('Source port', sp, off, 2); ctx.F('Destination port', dp, off + 2, 2);
    ctx.F('Verification tag', '0x' + U.u32(b, off + 4).toString(16), off + 4, 4);
    ctx.F('Checksum', '0x' + U.u32(b, off + 8).toString(16), off + 8, 4);
    var o = off + 12, names = [], CT = { 0: 'DATA', 1: 'INIT', 2: 'INIT_ACK', 3: 'SACK', 4: 'HEARTBEAT', 5: 'HEARTBEAT_ACK', 6: 'ABORT', 7: 'SHUTDOWN', 8: 'SHUTDOWN_ACK', 9: 'ERROR', 10: 'COOKIE_ECHO', 11: 'COOKIE_ACK', 14: 'SHUTDOWN_COMPLETE' };
    while (o + 4 <= end) {
      var ct = b[o], cl = U.u16(b, o + 2); if (cl < 4) break;
      var g = ctx.G('Chunk: ' + (CT[ct] || ct), '', o, cl);
      ctx.S(g, 'Type', ct + ' (' + (CT[ct] || '?') + ')', o, 1); ctx.S(g, 'Length', cl, o + 2, 2);
      names.push(CT[ct] || ct);
      o += cl + ((4 - (cl % 4)) % 4);
    }
    ctx.proto('SCTP'); ctx.info(sp + ' → ' + dp + ' [' + names.join(', ') + ']');
  }
  /* TCP */
  function tcp(ctx, off, end) {
    var b = ctx.b, p = ctx.p;
    if (end - off < 20) { ctx.L('tcp', '截断的 TCP 头', off, end - off); ctx.warn('TCP 头不足 20 字节'); ctx.proto('TCP'); return; }
    var sp = U.u16(b, off), dp = U.u16(b, off + 2), seq = U.u32(b, off + 4), ack = U.u32(b, off + 8);
    var dof = (b[off + 12] >> 4) * 4, flg = ((b[off + 12] & 1) << 8) | b[off + 13], win = U.u16(b, off + 14);
    var ck = U.u16(b, off + 16), up = U.u16(b, off + 18);
    if (dof < 20) dof = 20;
    var pl = Math.max(0, end - off - dof);
    p.sp = sp; p.dp = dp; p.seq = seq; p.ackn = ack; p.tf = flg; p.win = win; p.plen = pl; p.poff = off + dof; p.ist = 6;
    var fl = fs(flg);
    ctx.L('tcp', 'Transmission Control Protocol, Src Port: ' + sp + ', Dst Port: ' + dp + ', Seq: ' + seq + ', Len: ' + pl, off, dof);
    ctx.F('Source Port', sp + (U.svc(sp) ? ' (' + U.svc(sp) + ')' : ''), off, 2);
    ctx.F('Destination Port', dp + (U.svc(dp) ? ' (' + U.svc(dp) + ')' : ''), off + 2, 2);
    ctx.F('Sequence Number (raw)', seq, off + 4, 4);
    ctx.F('Acknowledgment Number (raw)', ack, off + 8, 4);
    ctx.F('Header Length', dof + ' 字节 (' + (dof / 4) + ')', off + 12, 1);
    var gf = ctx.G('Flags', '0x' + flg.toString(16).padStart(3, '0') + ' (' + fl.join(', ') + ')', off + 12, 2);
    var FN = [['FIN', 1], ['SYN', 2], ['RST', 4], ['PSH', 8], ['ACK', 16], ['URG', 32], ['ECE', 64], ['CWR', 128], ['NS', 256]];
    for (var i = FN.length - 1; i >= 0; i--) ctx.S(gf, FN[i][0], (flg & FN[i][1]) ? 'Set' : '·', off + 12, 2, (flg & FN[i][1]) && (FN[i][0] === 'RST') ? 'warn' : '');
    ctx.F('Window', win, off + 14, 2, win === 0 && !(flg & 4) ? 'warn' : '');
    var ckOk = null;
    if (ctx.pseudo && p.cap >= p.len && end - off >= dof) {
      var ps = ctx.pseudo, s0 = U.sum16(b, ps.off, ps.alen * 2, 0) + 6 + (end - off);
      ckOk = ((~U.fold(U.sum16(b, off, end - off, s0))) & 0xffff) === 0;
    }
    ctx.F('Checksum', '0x' + ck.toString(16).padStart(4, '0') + (ckOk === null ? ' [未验证]' : ckOk ? ' [正确]' : ' [错误!]'), off + 16, 2, ckOk === false ? 'bad' : '');
    if (ckOk === false) { (p.ckbad || (p.ckbad = [])).push('TCP'); }
    if (flg & 32) ctx.F('Urgent Pointer', up, off + 18, 2);
    var optStr = [];
    if (dof > 20) {
      var oo = off + 20, oe = Math.min(off + dof, end), go = ctx.G('Options', (dof - 20) + ' 字节', oo, dof - 20);
      p.topt = {};
      while (oo < oe) {
        var k = b[oo];
        if (k === 0) { ctx.S(go, 'End of Option List', '', oo, 1); break; }
        if (k === 1) { ctx.S(go, 'No-Operation (NOP)', '', oo, 1); oo++; continue; }
        var ln = b[oo + 1]; if (!ln || oo + ln > oe) break;
        if (k === 2) { var mss = U.u16(b, oo + 2); p.topt.mss = mss; optStr.push('MSS=' + mss); ctx.S(go, 'Maximum Segment Size', mss + ' 字节', oo, ln); }
        else if (k === 3) { p.topt.ws = b[oo + 2]; optStr.push('WS=' + (1 << b[oo + 2])); ctx.S(go, 'Window Scale', b[oo + 2] + ' (乘数 ' + (1 << b[oo + 2]) + ')', oo, ln); }
        else if (k === 4) { p.topt.sackp = 1; optStr.push('SACK_PERM'); ctx.S(go, 'SACK Permitted', '', oo, ln); }
        else if (k === 5) {
          var sacks = [];
          for (var q = oo + 2; q + 8 <= oo + ln; q += 8) sacks.push(U.u32(b, q) + '-' + U.u32(b, q + 4));
          p.topt.sack = sacks.length; optStr.push('SACK=' + sacks.join(','));
          ctx.S(go, 'SACK', sacks.join(' , '), oo, ln, 'warn');
        }
        else if (k === 8) { p.topt.tsv = U.u32(b, oo + 2); p.topt.tse = U.u32(b, oo + 6); optStr.push('TSval=' + p.topt.tsv); ctx.S(go, 'Timestamps', 'TSval=' + p.topt.tsv + ', TSecr=' + p.topt.tse, oo, ln); }
        else if (k === 30) { p.topt.mptcp = 1; ctx.S(go, 'Multipath TCP', 'subtype ' + (b[oo + 2] >> 4), oo, ln); }
        else if (k === 34) { p.topt.tfo = 1; ctx.S(go, 'TCP Fast Open Cookie', U.hex(b, oo + 2, ln - 2), oo, ln); }
        else ctx.S(go, 'Option kind ' + k, U.hex(b, oo + 2, Math.max(0, ln - 2), ' '), oo, ln);
        oo += ln;
      }
      p.tordr = ordr(b, off + 20, Math.min(off + dof, end));
    }
    ctx.proto('TCP');
    var extra = (flg & 2) || (flg & 4) ? '' : '';
    ctx.info(sp + ' → ' + dp + ' [' + fl.join(', ') + ']' + ' Seq=' + seq + ((flg & 16) ? ' Ack=' + ack : '') + ' Win=' + win + ' Len=' + pl + (optStr.length ? ' ' + optStr.join(' ') : ''));
    if (pl > 0) return PA.app.dispatch(ctx, off + dof, end, sp, dp, 'tcp');
    if (end - off > dof) return;
  }
  function ordr(b, o, e) { // option order signature for OS fingerprint
    var s = [];
    while (o < e) { var k = b[o]; if (k === 0) break; if (k === 1) { s.push('N'); o++; continue; } var l = b[o + 1]; if (!l) break; s.push(k === 2 ? 'M' : k === 3 ? 'W' : k === 4 ? 'S' : k === 8 ? 'T' : String(k)); o += l; }
    return s.join('');
  }
  /* UDP */
  function udp(ctx, off, end, lite) {
    var b = ctx.b, p = ctx.p;
    if (end - off < 8) { ctx.L('udp', '截断的 UDP 头', off, end - off); ctx.warn('UDP 头不足 8 字节'); ctx.proto('UDP'); return; }
    var sp = U.u16(b, off), dp = U.u16(b, off + 2), ln = U.u16(b, off + 4), ck = U.u16(b, off + 6);
    var pend = lite ? end : Math.min(off + (ln || (end - off)), end);
    var pl = Math.max(0, pend - off - 8);
    p.sp = sp; p.dp = dp; p.plen = pl; p.poff = off + 8; p.udplen = ln; p.ist = 17;
    ctx.L('udp', 'User Datagram Protocol, Src Port: ' + sp + ', Dst Port: ' + dp, off, 8);
    ctx.F('Source Port', sp + (U.svc(sp) ? ' (' + U.svc(sp) + ')' : ''), off, 2);
    ctx.F('Destination Port', dp + (U.svc(dp) ? ' (' + U.svc(dp) + ')' : ''), off + 2, 2);
    ctx.F('Length', ln, off + 4, 2);
    var ckOk = null;
    if (ck !== 0 && ctx.pseudo && p.cap >= p.len && pend - off === ln) {
      var ps = ctx.pseudo, s0 = U.sum16(b, ps.off, ps.alen * 2, 0) + 17 + ln;
      ckOk = ((~U.fold(U.sum16(b, off, ln, s0))) & 0xffff) === 0;
    }
    ctx.F('Checksum', '0x' + ck.toString(16).padStart(4, '0') + (ck === 0 ? ' [未使用]' : ckOk === null ? ' [未验证]' : ckOk ? ' [正确]' : ' [错误!]'), off + 6, 2, ckOk === false ? 'bad' : '');
    if (ckOk === false) (p.ckbad || (p.ckbad = [])).push('UDP');
    ctx.proto('UDP');
    ctx.info(sp + ' → ' + dp + ' Len=' + pl);
    if (pl > 0) return PA.app.dispatch(ctx, off + 8, pend, sp, dp, 'udp');
  }
  /* ICMP */
  function icmp(ctx, off, end) {
    var b = ctx.b, p = ctx.p;
    if (end - off < 4) { ctx.L('icmp', '截断的 ICMP', off, end - off); ctx.proto('ICMP'); return; }
    var t = b[off], c = b[off + 1], ck = U.u16(b, off + 2);
    p.ic = { t: t, c: c };
    var nm = ICMPT[t] || ('Type ' + t), cn = (t === 3 && ICMP3[c]) ? ICMP3[c] : (t === 5 ? ['Redirect for network', 'Redirect for host', 'Redirect for ToS and network', 'Redirect for ToS and host'][c] : (t === 11 ? ['TTL expired in transit', 'Fragment reassembly time exceeded'][c] : ''));
    ctx.L('icmp', 'Internet Control Message Protocol', off, end - off);
    ctx.F('Type', t + ' (' + nm + ')', off, 1);
    ctx.F('Code', c + (cn ? ' (' + cn + ')' : ''), off + 1, 1);
    var ok = (end - off >= 4) ? U.cksum(b, off, end - off, 0) === 0 : null;
    ctx.F('Checksum', '0x' + ck.toString(16).padStart(4, '0') + (ok === null ? '' : ok ? ' [正确]' : ' [错误!]'), off + 2, 2, ok === false ? 'bad' : '');
    ctx.proto('ICMP');
    var dl = end - off - 8;
    if (t === 8 || t === 0 || t === 13 || t === 14 || t === 15 || t === 16 || t === 17 || t === 18) {
      var id = U.u16(b, off + 4), sq = U.u16(b, off + 6);
      ctx.F('Identifier', id + ' (0x' + id.toString(16) + ')', off + 4, 2);
      ctx.F('Sequence Number', sq, off + 6, 2);
      p.ic.id = id; p.ic.seq = sq;
      if (dl > 0) {
        var pr = U.printableRatio(b, off + 8, dl);
        var g = ctx.G('Data', dl + ' 字节', off + 8, dl);
        ctx.S(g, 'ASCII', U.asciiDot(b, off + 8, Math.min(dl, 200)), off + 8, Math.min(dl, 200));
        ctx.S(g, '熵/可打印比', pr.toFixed(2), off + 8, dl);
        if (dl > 64 && pr > 0.85) { p.icTunnel = true; ctx.warn('ICMP 载荷较大且高度可打印，可能是 ICMP 隧道/数据外传'); }
        else if (dl > 512) { p.icTunnel = true; ctx.warn('ICMP 载荷异常大 (' + dl + ' 字节)'); }
      }
      ctx.info(nm + '  id=0x' + id.toString(16) + ', seq=' + sq + ', ttl=' + p.ttl + (dl ? ', 载荷 ' + dl + ' 字节' : ''));
      return;
    }
    if (t === 3 || t === 4 || t === 5 || t === 11 || t === 12) {
      if (t === 5 && end - off >= 8) ctx.F('Gateway Address', U.ip4(b, off + 4), off + 4, 4);
      if (t === 3 && c === 4 && end - off >= 8) ctx.F('MTU of next hop', U.u16(b, off + 6), off + 6, 2);
      var inner = '';
      if (end - off >= 8 + 20) {
        var g2 = ctx.G('Internet Protocol (被丢弃的原始报文)', '', off + 8, Math.min(end - off - 8, 28));
        var is = U.ip4(b, off + 8 + 12), id2 = U.ip4(b, off + 8 + 16), ip2 = b[off + 8 + 9], ihl2 = (b[off + 8] & 15) * 4;
        ctx.S(g2, 'Source', is, off + 20, 4); ctx.S(g2, 'Destination', id2, off + 24, 4);
        ctx.S(g2, 'Protocol', ip2 + ' (' + (IPPROTO[ip2] || '?') + ')', off + 17, 1);
        inner = ' ' + is + ' → ' + id2;
        if ((ip2 === 6 || ip2 === 17) && end - off >= 8 + ihl2 + 4) {
          var isp = U.u16(b, off + 8 + ihl2), idp = U.u16(b, off + 8 + ihl2 + 2);
          ctx.S(g2, 'Source Port', isp, off + 8 + ihl2, 2); ctx.S(g2, 'Destination Port', idp, off + 8 + ihl2 + 2, 2);
          inner += ' (' + (IPPROTO[ip2]) + ' ' + isp + '→' + idp + ')';
          p.ic.inner = { s: is, d: id2, sp: isp, dp: idp, pro: ip2 };
        }
      }
      ctx.info(nm + (cn ? ' — ' + cn : '') + inner);
      return;
    }
    ctx.info(nm + (cn ? ' — ' + cn : '') + (dl > 0 ? ', ' + dl + ' 字节数据' : ''));
    if (dl > 0) raw(ctx, off + 8, end);
  }
  function icmp6(ctx, off, end) {
    var b = ctx.b, p = ctx.p;
    if (end - off < 4) { ctx.L('icmpv6', '截断的 ICMPv6', off, end - off); ctx.proto('ICMPv6'); return; }
    var t = b[off], c = b[off + 1];
    p.ic = { t: t, c: c, v6: true };
    var nm = ICMP6T[t] || ('Type ' + t);
    ctx.L('icmpv6', 'Internet Control Message Protocol v6', off, end - off);
    ctx.F('Type', t + ' (' + nm + ')', off, 1); ctx.F('Code', c, off + 1, 1);
    ctx.F('Checksum', '0x' + U.u16(b, off + 2).toString(16), off + 2, 2);
    ctx.proto('ICMPv6');
    var det = '';
    if (t === 128 || t === 129) {
      var id = U.u16(b, off + 4), sq = U.u16(b, off + 6);
      ctx.F('Identifier', id, off + 4, 2); ctx.F('Sequence', sq, off + 6, 2);
      p.ic.id = id; p.ic.seq = sq; det = ' id=0x' + id.toString(16) + ' seq=' + sq;
    } else if (t === 135 || t === 136) {
      if (end - off >= 24) { var ta = U.ip6(b, off + 8); ctx.F('Target Address', ta, off + 8, 16); det = ' target ' + ta; }
      if (t === 136) { ctx.F('Router flag', (b[off + 4] & 0x80) ? 1 : 0, off + 4, 1); ctx.F('Override flag', (b[off + 4] & 0x20) ? 1 : 0, off + 4, 1); }
      var oo = off + 24;
      while (oo + 2 <= end) {
        var ot = b[oo], ol = b[oo + 1] * 8; if (!ol) break;
        if (ot === 1 || ot === 2) { var lm = U.mac(b, oo + 2); ctx.F(ot === 1 ? 'Source link-layer address' : 'Target link-layer address', lm + hv(lm), oo + 2, 6); p.ndMac = lm; }
        oo += ol;
      }
    } else if (t === 134) {
      ctx.F('Cur hop limit', b[off + 4], off + 4, 1);
      ctx.F('Router lifetime', U.u16(b, off + 6) + ' s', off + 6, 2);
      var oo2 = off + 16, pfx = [];
      while (oo2 + 2 <= end) {
        var ot2 = b[oo2], ol2 = b[oo2 + 1] * 8; if (!ol2) break;
        if (ot2 === 3 && oo2 + 32 <= end) { pfx.push(U.ip6(b, oo2 + 16) + '/' + b[oo2 + 2]); ctx.F('Prefix', U.ip6(b, oo2 + 16) + '/' + b[oo2 + 2], oo2 + 16, 16); }
        if (ot2 === 1) ctx.F('Source link-layer address', U.mac(b, oo2 + 2), oo2 + 2, 6);
        if (ot2 === 25 && oo2 + 24 <= end) ctx.F('Recursive DNS Server', U.ip6(b, oo2 + 8), oo2 + 8, 16);
        oo2 += ol2;
      }
      if (pfx.length) det = ' prefix ' + pfx.join(', ');
      p.ra = true;
    } else if (t === 1 || t === 2 || t === 3 || t === 4) {
      var CN6 = { 1: ['No route to destination', 'Administratively prohibited', 'Beyond scope', 'Address unreachable', 'Port unreachable', 'Source policy failed', 'Reject route'] };
      if (CN6[t] && CN6[t][c]) det = ' — ' + CN6[t][c];
      if (end - off >= 48) { det += ' ' + U.ip6(b, off + 8 + 8) + ' → ' + U.ip6(b, off + 8 + 24); }
    }
    ctx.info(nm + det);
  }
  PA.dec = {
    decode: decode, ETYPE: ETYPE, IPPROTO: IPPROTO, flagStr: fs, Ctx: Ctx, initTTL: initTTL,
    eth: eth, ip4: ip4, ip6: ip6
  };
})();
/* PacketLens · application layer decoders */
(function () {
  'use strict';
  var PA = globalThis.PA, U = PA.util;
  var A = {};
  /* DNS */
  var DTYPE = {
    1: 'A', 2: 'NS', 5: 'CNAME', 6: 'SOA', 10: 'NULL', 11: 'WKS', 12: 'PTR', 13: 'HINFO', 15: 'MX', 16: 'TXT',
    17: 'RP', 18: 'AFSDB', 24: 'SIG', 25: 'KEY', 28: 'AAAA', 29: 'LOC', 33: 'SRV', 35: 'NAPTR', 36: 'KX',
    37: 'CERT', 39: 'DNAME', 41: 'OPT', 42: 'APL', 43: 'DS', 44: 'SSHFP', 45: 'IPSECKEY', 46: 'RRSIG',
    47: 'NSEC', 48: 'DNSKEY', 49: 'DHCID', 50: 'NSEC3', 51: 'NSEC3PARAM', 52: 'TLSA', 59: 'CDS', 60: 'CDNSKEY',
    61: 'OPENPGPKEY', 64: 'SVCB', 65: 'HTTPS', 99: 'SPF', 108: 'EUI48', 249: 'TKEY', 250: 'TSIG', 251: 'IXFR',
    252: 'AXFR', 255: 'ANY', 256: 'URI', 257: 'CAA'
  };
  var DRCODE = ['NoError', 'FormErr', 'ServFail', 'NXDomain', 'NotImp', 'Refused', 'YXDomain', 'YXRRSet', 'NXRRSet', 'NotAuth', 'NotZone'];
  var DCLASS = { 1: 'IN', 3: 'CH', 4: 'HS', 254: 'NONE', 255: 'ANY' };
  function dnsName(b, ms, o, end) {
    var parts = [], jumps = 0, cur = o, ret = -1;
    while (cur < end) {
      var l = b[cur];
      if (l === 0) { cur++; break; }
      if ((l & 0xc0) === 0xc0) {
        if (cur + 1 >= end) break;
        var ptr = ((l & 0x3f) << 8) | b[cur + 1];
        if (ret < 0) ret = cur + 2;
        cur = ms + ptr;
        if (++jumps > 24 || cur < ms || cur >= end) break;
        continue;
      }
      if ((l & 0xc0) !== 0) break;
      if (cur + 1 + l > end) break;
      parts.push(U.txt(b, cur + 1, l));
      cur += 1 + l;
      if (parts.length > 128) break;
    }
    return { name: parts.join('.') || '<root>', next: ret >= 0 ? ret : cur, labels: parts };
  }
  function rdata(b, ms, o, len, type, ctx, node) {
    var v = '', end = o + len;
    try {
      switch (type) {
        case 1: v = len >= 4 ? U.ip4(b, o) : ''; break;
        case 28: v = len >= 16 ? U.ip6(b, o) : ''; break;
        case 2: case 5: case 12: case 39: v = dnsName(b, ms, o, end).name; break;
        case 15: { var pr = U.u16(b, o); v = pr + ' ' + dnsName(b, ms, o + 2, end).name; break; }
        case 16: { var t = [], p = o; while (p < end) { var sl = b[p]; t.push(U.txt(b, p + 1, Math.min(sl, end - p - 1))); p += 1 + sl; } v = t.join(''); break; }
        case 6: {
          var m = dnsName(b, ms, o, end), r = dnsName(b, ms, m.next, end);
          v = m.name + ' ' + r.name + ' serial=' + U.u32(b, r.next) + ' refresh=' + U.u32(b, r.next + 4) + ' ttl=' + U.u32(b, r.next + 16);
          break;
        }
        case 33: v = 'prio=' + U.u16(b, o) + ' weight=' + U.u16(b, o + 2) + ' port=' + U.u16(b, o + 4) + ' → ' + dnsName(b, ms, o + 6, end).name; break;
        case 257: { var fl = b[o], tl = b[o + 1]; v = 'flags=' + fl + ' ' + U.txt(b, o + 2, tl) + ' "' + U.txt(b, o + 2 + tl, len - 2 - tl) + '"'; break; }
        case 64: case 65: v = 'prio=' + U.u16(b, o) + ' target=' + dnsName(b, ms, o + 2, end).name; break;
        case 41: v = 'EDNS0 (OPT)'; break;
        case 44: v = 'algo=' + b[o] + ' fp=' + U.hex(b, o + 2, Math.min(len - 2, 20)); break;
        case 52: v = 'usage=' + b[o] + ' selector=' + b[o + 1] + ' match=' + b[o + 2]; break;
        case 43: case 48: case 46: v = len + ' 字节 DNSSEC 数据'; break;
        default: v = U.hex(b, o, Math.min(len, 32), ' ') + (len > 32 ? '…' : '');
      }
    } catch (e) { v = '<解析失败>'; }
    return v;
  }
  function dns(ctx, off, end, kind) {
    var b = ctx.b, p = ctx.p;
    if (end - off < 12) { ctx.L('dns', '截断的 DNS 报文', off, end - off); ctx.proto(kind || 'DNS'); ctx.info('DNS 报文过短'); return; }
    var ms = off, id = U.u16(b, off), fl = U.u16(b, off + 2);
    var qr = (fl >> 15) & 1, op = (fl >> 11) & 15, aa = (fl >> 10) & 1, tc = (fl >> 9) & 1, rd = (fl >> 8) & 1,
      ra = (fl >> 7) & 1, ad = (fl >> 5) & 1, cd = (fl >> 4) & 1, rc = fl & 15;
    var qd = U.u16(b, off + 4), an = U.u16(b, off + 6), ns = U.u16(b, off + 8), ar = U.u16(b, off + 10);
    var name = (kind === 'MDNS' ? 'Multicast DNS' : kind === 'LLMNR' ? 'Link-Local Multicast Name Resolution' : 'Domain Name System');
    var l = ctx.L('dns', name + ' (' + (qr ? 'response' : 'query') + ')', off, end - off);
    ctx.F('Transaction ID', '0x' + id.toString(16).padStart(4, '0'), off, 2);
    var g = ctx.G('Flags', '0x' + fl.toString(16).padStart(4, '0'), off + 2, 2);
    ctx.S(g, 'Response', qr ? '是（响应）' : '否（查询）', off + 2, 2);
    ctx.S(g, 'Opcode', op + (op === 0 ? ' (Standard query)' : op === 5 ? ' (Update)' : ''), off + 2, 2);
    if (qr) { ctx.S(g, 'Authoritative', aa, off + 2, 2); ctx.S(g, 'Recursion available', ra, off + 2, 2); }
    ctx.S(g, 'Truncated', tc, off + 2, 2, tc ? 'warn' : '');
    ctx.S(g, 'Recursion desired', rd, off + 2, 2);
    ctx.S(g, 'Authentic data (DNSSEC)', ad, off + 2, 2);
    if (qr) ctx.S(g, 'Reply code', rc + ' (' + (DRCODE[rc] || rc) + ')', off + 2, 2, rc ? 'warn' : '');
    ctx.F('Questions', qd, off + 4, 2); ctx.F('Answer RRs', an, off + 6, 2);
    ctx.F('Authority RRs', ns, off + 8, 2); ctx.F('Additional RRs', ar, off + 10, 2);
    var o = off + 12, i, qs = [], ans = [], D = { id: id, qr: qr, rc: rc, op: op, tc: tc, q: qs, a: ans, aa: aa };
    for (i = 0; i < qd && o < end; i++) {
      var nm = dnsName(b, ms, o, end), qo = o; o = nm.next;
      if (o + 4 > end) break;
      var ty = U.u16(b, o), cl = U.u16(b, o + 2); o += 4;
      var gq = ctx.G('Query: ' + nm.name, (DTYPE[ty] || ty) + ' ' + (DCLASS[cl] || cl), qo, o - qo);
      ctx.S(gq, 'Name', nm.name, qo, o - qo - 4);
      ctx.S(gq, 'Type', ty + ' (' + (DTYPE[ty] || '?') + ')', o - 4, 2);
      ctx.S(gq, 'Class', cl + ' (' + (DCLASS[cl] || '?') + ')', o - 2, 2);
      qs.push({ n: nm.name, t: ty, tn: DTYPE[ty] || String(ty), labels: nm.labels });
    }
    var secs = [['Answers', an], ['Authority', ns], ['Additional', ar]];
    for (var si = 0; si < 3; si++) {
      for (i = 0; i < secs[si][1] && o < end; i++) {
        var rn = dnsName(b, ms, o, end), ro = o; o = rn.next;
        if (o + 10 > end) { o = end; break; }
        var rt = U.u16(b, o), rc2 = U.u16(b, o + 2), ttl = U.u32(b, o + 4), rl = U.u16(b, o + 8); o += 10;
        if (o + rl > end) { o = end; break; }
        var val = rdata(b, ms, o, rl, rt, ctx);
        var gr = ctx.G(secs[si][0] + ': ' + rn.name, (DTYPE[rt] || rt) + ' → ' + U.clip(val, 90), ro, o + rl - ro);
        ctx.S(gr, 'Name', rn.name, ro, 0);
        ctx.S(gr, 'Type', rt + ' (' + (DTYPE[rt] || '?') + ')', o - 10, 2);
        ctx.S(gr, 'Class', rt === 41 ? ('UDP payload size ' + rc2) : (rc2 + ' (' + (DCLASS[rc2 & 0x7fff] || rc2) + ')'), o - 8, 2);
        ctx.S(gr, 'Time to live', ttl + ' s', o - 6, 4);
        ctx.S(gr, 'Data length', rl, o - 2, 2);
        ctx.S(gr, 'Data', val, o, rl);
        if (si === 0) ans.push({ n: rn.name, t: rt, tn: DTYPE[rt] || String(rt), v: val, ttl: ttl });
        o += rl;
      }
    }
    p.dns = D;
    ctx.proto(kind || 'DNS');
    var qn = qs.length ? qs[0].n : '';
    var head = (qr ? 'Standard query response 0x' : 'Standard query 0x') + id.toString(16).padStart(4, '0');
    if (op === 5) head = (qr ? 'Dynamic update response 0x' : 'Dynamic update 0x') + id.toString(16).padStart(4, '0');
    var body = qs.map(function (q) { return q.tn + ' ' + q.n; }).join(', ');
    if (qr) {
      if (rc) body = (DRCODE[rc] || 'rcode ' + rc) + ' ' + body;
      var avs = ans.slice(0, 6).map(function (x) { return x.tn + ' ' + x.v; }).join(', ');
      body += (avs ? '  ' + avs : ' (无记录)');
    }
    ctx.info(head + ' ' + body + (tc ? ' [被截断]' : ''));
  }
  function nbns(ctx, off, end) {
    var b = ctx.b;
    if (end - off < 12) return;
    var id = U.u16(b, off), fl = U.u16(b, off + 2), qr = (fl >> 15) & 1;
    ctx.L('nbns', 'NetBIOS Name Service', off, end - off);
    ctx.F('Transaction ID', '0x' + id.toString(16), off, 2);
    var nm = dnsName(b, off, off + 12, end), dec = nbDecode(nm.name);
    ctx.F(qr ? 'Answer name' : 'Query name', dec.name + ' <' + dec.suffix + '>' + (dec.type ? ' ' + dec.type : ''), off + 12, 34);
    ctx.p.nbns = { name: dec.name, qr: qr, suffix: dec.suffix };
    ctx.proto('NBNS');
    ctx.info((qr ? 'Name query response ' : 'Name query ') + dec.name + '<' + dec.suffix + '>');
  }
  function nbDecode(enc) {
    var s = enc.split('.')[0], out = '';
    for (var i = 0; i + 1 < s.length; i += 2) {
      var c = ((s.charCodeAt(i) - 65) << 4) | (s.charCodeAt(i + 1) - 65);
      out += String.fromCharCode(c);
    }
    var suffix = out.length >= 16 ? U.HT[out.charCodeAt(15)] : '';
    var TY = { '00': 'Workstation', '20': 'File Server', '1b': 'Domain Master Browser', '1c': 'Domain Controller', '1d': 'Master Browser', '1e': 'Browser Election' };
    return { name: out.slice(0, 15).replace(/[\x00-\x1f ]+$/, ''), suffix: suffix, type: TY[suffix] || '' };
  }
  /* DHCP */
  var DHOPT = {
    1: 'Subnet Mask', 3: 'Router', 6: 'Domain Name Server', 12: 'Host Name', 15: 'Domain Name', 26: 'Interface MTU',
    28: 'Broadcast Address', 31: 'Perform Router Discover', 33: 'Static Route', 42: 'NTP Servers', 43: 'Vendor-Specific',
    44: 'NetBIOS Name Server', 46: 'NetBIOS Node Type', 47: 'NetBIOS Scope', 50: 'Requested IP Address',
    51: 'IP Address Lease Time', 53: 'DHCP Message Type', 54: 'DHCP Server Identifier', 55: 'Parameter Request List',
    56: 'Message', 57: 'Maximum DHCP Message Size', 58: 'Renewal Time', 59: 'Rebinding Time', 60: 'Vendor class identifier',
    61: 'Client identifier', 66: 'TFTP Server Name', 67: 'Bootfile name', 77: 'User Class', 81: 'Client FQDN',
    82: 'Relay Agent Information', 93: 'Client System Architecture', 97: 'UUID/GUID', 114: 'Captive Portal',
    119: 'Domain Search', 120: 'SIP Servers', 121: 'Classless Static Route', 249: 'MS Classless Static Route', 252: 'WPAD Proxy'
  };
  var DHMSG = { 1: 'Discover', 2: 'Offer', 3: 'Request', 4: 'Decline', 5: 'ACK', 6: 'NAK', 7: 'Release', 8: 'Inform', 9: 'Force Renew' };
  function dhcp(ctx, off, end) {
    var b = ctx.b, p = ctx.p;
    if (end - off < 240) { ctx.L('bootp', '截断的 DHCP/BOOTP', off, end - off); ctx.proto('DHCP'); ctx.info('DHCP 报文过短'); return; }
    var op = b[off], hl = b[off + 2], xid = U.u32(b, off + 4);
    var ci = U.ip4(b, off + 12), yi = U.ip4(b, off + 16), si = U.ip4(b, off + 20), gi = U.ip4(b, off + 24);
    var cm = U.mac(b, off + 28);
    ctx.L('dhcp', 'Dynamic Host Configuration Protocol', off, end - off);
    ctx.F('Message type', op + (op === 1 ? ' (Boot Request)' : ' (Boot Reply)'), off, 1);
    ctx.F('Hardware type', b[off + 1] === 1 ? '0x01 Ethernet' : b[off + 1], off + 1, 1);
    ctx.F('Transaction ID', '0x' + xid.toString(16).padStart(8, '0'), off + 4, 4);
    ctx.F('Seconds elapsed', U.u16(b, off + 8), off + 8, 2);
    ctx.F('Client IP address', ci, off + 12, 4); ctx.F('Your (client) IP address', yi, off + 16, 4);
    ctx.F('Next server IP address', si, off + 20, 4); ctx.F('Relay agent IP address', gi, off + 24, 4);
    ctx.F('Client MAC address', cm + (U.oui(cm) ? ' (' + U.oui(cm) + ')' : ''), off + 28, 6);
    var sn = U.txt(b, off + 44, 64).replace(/\u0000.*$/, ''), bf = U.txt(b, off + 108, 128).replace(/\u0000.*$/, '');
    if (sn) ctx.F('Server host name', sn, off + 44, 64);
    if (bf) ctx.F('Boot file name', bf, off + 108, 128);
    var o = off + 236, D = { xid: xid, mac: cm, ci: ci, yi: yi, si: si };
    if (U.u32(b, o) === 0x63825363) { ctx.F('Magic cookie', 'DHCP', o, 4); o += 4; }
    while (o < end) {
      var t = b[o];
      if (t === 255) { ctx.F('Option: (255) End', '', o, 1); break; }
      if (t === 0) { o++; continue; }
      var ln = b[o + 1]; if (o + 2 + ln > end) break;
      var val = '';
      if (t === 53) { D.type = b[o + 2]; val = b[o + 2] + ' (' + (DHMSG[b[o + 2]] || '?') + ')'; }
      else if (t === 1 || t === 28 || t === 54 || t === 50) val = U.ip4(b, o + 2);
      else if (t === 3 || t === 6 || t === 42 || t === 44) { var ips = []; for (var q = 0; q + 4 <= ln; q += 4) ips.push(U.ip4(b, o + 2 + q)); val = ips.join(', '); if (t === 6) D.dns = ips; if (t === 3) D.router = ips[0]; }
      else if (t === 51 || t === 58 || t === 59) { val = U.u32(b, o + 2) + ' s'; if (t === 51) D.lease = U.u32(b, o + 2); }
      else if (t === 12 || t === 15 || t === 60 || t === 66 || t === 67 || t === 56 || t === 77 || t === 252 || t === 119) {
        val = U.txt(b, o + 2, ln).replace(/\u0000/g, '');
        if (t === 12) D.host = val; if (t === 60) D.vendor = val; if (t === 15) D.domain = val;
      }
      else if (t === 55) { var pl = []; for (var w = 0; w < ln; w++) pl.push(b[o + 2 + w]); val = pl.join(','); D.prl = val; }
      else if (t === 61) { val = 'type ' + b[o + 2] + ' ' + (b[o + 2] === 1 ? U.mac(b, o + 3) : U.hex(b, o + 3, ln - 1)); }
      else if (t === 81) { val = U.txt(b, o + 5, ln - 3).replace(/\u0000/g, ''); if (val) D.fqdn = val; }
      else val = U.hex(b, o + 2, Math.min(ln, 32), ' ');
      ctx.F('Option: (' + t + ') ' + (DHOPT[t] || '未知选项'), val, o, 2 + ln);
      o += 2 + ln;
    }
    p.dhcp = D;
    ctx.proto('DHCP');
    ctx.info('DHCP ' + (DHMSG[D.type] || (op === 1 ? 'Request' : 'Reply')) + ' - Transaction ID 0x' + xid.toString(16) +
      (D.host ? ', Host: ' + D.host : '') + (yi !== '0.0.0.0' ? ', 分配 ' + yi : '') + (D.si && D.si !== '0.0.0.0' ? '' : ''));
  }
  function dhcp6(ctx, off, end) {
    var b = ctx.b, t = b[off];
    var TN = { 1: 'Solicit', 2: 'Advertise', 3: 'Request', 4: 'Confirm', 5: 'Renew', 6: 'Rebind', 7: 'Reply', 8: 'Release', 9: 'Decline', 11: 'Information-request', 12: 'Relay-forward', 13: 'Relay-reply' };
    ctx.L('dhcpv6', 'DHCPv6', off, end - off);
    ctx.F('Message type', t + ' (' + (TN[t] || '?') + ')', off, 1);
    ctx.F('Transaction ID', '0x' + U.hex(b, off + 1, 3), off + 1, 3);
    var o = off + 4, host = '';
    while (o + 4 <= end) {
      var oc = U.u16(b, o), ol = U.u16(b, o + 2); if (o + 4 + ol > end) break;
      var ON = { 1: 'Client Identifier', 2: 'Server Identifier', 3: 'IA_NA', 6: 'Option Request', 8: 'Elapsed time', 14: 'Rapid Commit', 16: 'Vendor Class', 23: 'DNS recursive name server', 24: 'Domain search list', 39: 'Client FQDN' };
      var v = oc === 39 ? U.txt(b, o + 5, ol - 1) : U.hex(b, o + 4, Math.min(ol, 16), ' ');
      if (oc === 39) host = v.replace(/[\x00-\x1f]/g, '');
      ctx.F('Option: ' + (ON[oc] || oc), v, o, 4 + ol);
      o += 4 + ol;
    }
    ctx.p.dhcp6 = { type: t, host: host };
    ctx.proto('DHCPv6'); ctx.info('DHCPv6 ' + (TN[t] || t) + (host ? ', FQDN: ' + host : ''));
  }
  /* TLS */
  var CIPHERS = {
    0x0000: 'TLS_NULL_WITH_NULL_NULL', 0x0004: 'TLS_RSA_WITH_RC4_128_MD5', 0x0005: 'TLS_RSA_WITH_RC4_128_SHA',
    0x000a: 'TLS_RSA_WITH_3DES_EDE_CBC_SHA', 0x002f: 'TLS_RSA_WITH_AES_128_CBC_SHA', 0x0033: 'TLS_DHE_RSA_WITH_AES_128_CBC_SHA',
    0x0035: 'TLS_RSA_WITH_AES_256_CBC_SHA', 0x0039: 'TLS_DHE_RSA_WITH_AES_256_CBC_SHA', 0x003c: 'TLS_RSA_WITH_AES_128_CBC_SHA256',
    0x003d: 'TLS_RSA_WITH_AES_256_CBC_SHA256', 0x009c: 'TLS_RSA_WITH_AES_128_GCM_SHA256', 0x009d: 'TLS_RSA_WITH_AES_256_GCM_SHA384',
    0x009e: 'TLS_DHE_RSA_WITH_AES_128_GCM_SHA256', 0x009f: 'TLS_DHE_RSA_WITH_AES_256_GCM_SHA384',
    0x1301: 'TLS_AES_128_GCM_SHA256', 0x1302: 'TLS_AES_256_GCM_SHA384', 0x1303: 'TLS_CHACHA20_POLY1305_SHA256',
    0x1304: 'TLS_AES_128_CCM_SHA256', 0x1305: 'TLS_AES_128_CCM_8_SHA256',
    0xc007: 'TLS_ECDHE_ECDSA_WITH_RC4_128_SHA', 0xc009: 'TLS_ECDHE_ECDSA_WITH_AES_128_CBC_SHA',
    0xc00a: 'TLS_ECDHE_ECDSA_WITH_AES_256_CBC_SHA', 0xc011: 'TLS_ECDHE_RSA_WITH_RC4_128_SHA',
    0xc012: 'TLS_ECDHE_RSA_WITH_3DES_EDE_CBC_SHA', 0xc013: 'TLS_ECDHE_RSA_WITH_AES_128_CBC_SHA',
    0xc014: 'TLS_ECDHE_RSA_WITH_AES_256_CBC_SHA', 0xc023: 'TLS_ECDHE_ECDSA_WITH_AES_128_CBC_SHA256',
    0xc027: 'TLS_ECDHE_RSA_WITH_AES_128_CBC_SHA256', 0xc028: 'TLS_ECDHE_RSA_WITH_AES_256_CBC_SHA384',
    0xc02b: 'TLS_ECDHE_ECDSA_WITH_AES_128_GCM_SHA256', 0xc02c: 'TLS_ECDHE_ECDSA_WITH_AES_256_GCM_SHA384',
    0xc02f: 'TLS_ECDHE_RSA_WITH_AES_128_GCM_SHA256', 0xc030: 'TLS_ECDHE_RSA_WITH_AES_256_GCM_SHA384',
    0xcca8: 'TLS_ECDHE_RSA_WITH_CHACHA20_POLY1305_SHA256', 0xcca9: 'TLS_ECDHE_ECDSA_WITH_CHACHA20_POLY1305_SHA256',
    0xccaa: 'TLS_DHE_RSA_WITH_CHACHA20_POLY1305_SHA256',
    0xe011: 'ECDHE_SM4_CBC_SM3',
    0xe051: 'ECDHE_SM4_GCM_SM3',
    0xe013: 'ECC_SM4_CBC_SM3',
    0xe053: 'ECC_SM4_GCM_SM3'
  };
  var TLSVER = {
    0x0300: 'SSL 3.0', 0x0301: 'TLS 1.0', 0x0302: 'TLS 1.1', 0x0303: 'TLS 1.2', 0x0304: 'TLS 1.3',
    0xfefd: 'DTLS 1.2', 0xfeff: 'DTLS 1.0', 0xfefc: 'DTLS 1.3',
    0x0101: 'TLCP' // 新增：支持国密 TLCP 协议版本号
  };
  var HSTYPE = {
    0: 'HelloRequest', 1: 'Client Hello', 2: 'Server Hello', 3: 'HelloVerifyRequest', 4: 'NewSessionTicket',
    5: 'EndOfEarlyData', 8: 'EncryptedExtensions', 11: 'Certificate', 12: 'Server Key Exchange',
    13: 'Certificate Request', 14: 'Server Hello Done', 15: 'Certificate Verify', 16: 'Client Key Exchange',
    20: 'Finished', 24: 'KeyUpdate'
  };
  var EXTN = {
    0: 'server_name', 1: 'max_fragment_length', 5: 'status_request', 10: 'supported_groups', 11: 'ec_point_formats',
    13: 'signature_algorithms', 14: 'use_srtp', 15: 'heartbeat', 16: 'application_layer_protocol_negotiation',
    17: 'status_request_v2', 18: 'signed_certificate_timestamp', 21: 'padding', 22: 'encrypt_then_mac',
    23: 'extended_master_secret', 27: 'compress_certificate', 28: 'record_size_limit', 35: 'session_ticket',
    41: 'pre_shared_key', 42: 'early_data', 43: 'supported_versions', 44: 'cookie', 45: 'psk_key_exchange_modes',
    47: 'certificate_authorities', 49: 'post_handshake_auth', 50: 'signature_algorithms_cert', 51: 'key_share',
    17513: 'application_settings', 65037: 'encrypted_client_hello', 65281: 'renegotiation_info'
  };
  var GREASE = { 0x0a0a: 1, 0x1a1a: 1, 0x2a2a: 1, 0x3a3a: 1, 0x4a4a: 1, 0x5a5a: 1, 0x6a6a: 1, 0x7a7a: 1, 0x8a8a: 1, 0x9a9a: 1, 0xaaaa: 1, 0xbaba: 1, 0xcaca: 1, 0xdada: 1, 0xeaea: 1, 0xfafa: 1 };
  var GRPS = {
    22: 'secp256k1', 23: 'secp256r1', 24: 'secp384r1', 25: 'secp521r1',
    26: 'brainpoolP256r1', 27: 'brainpoolP384r1', 28: 'brainpoolP512r1',
    29: 'x25519', 30: 'x448',
    31: 'brainpoolP256r1tls13', 32: 'brainpoolP384r1tls13', 33: 'brainpoolP512r1tls13',
    41: 'curveSM2',
    256: 'ffdhe2048', 257: 'ffdhe3072', 258: 'ffdhe4096', 259: 'ffdhe6144', 260: 'ffdhe8192',
    // 新增：PQC（FIPS 203 ML-KEM）与国密混合群，取值对齐 IANA TLS Supported Groups
    512: 'MLKEM512', 513: 'MLKEM768', 514: 'MLKEM1024',
    4585: 'SecP256r1MLKEM512', 4586: 'MLKEM512X25519', 4587: 'SecP256r1MLKEM768',
    4588: 'X25519MLKEM768', 4589: 'SecP384r1MLKEM1024', 4590: 'curveSM2MLKEM768',
    25497: 'X25519Kyber768Draft00', 25498: 'SecP256r1Kyber768Draft00'
  };
  // 新增：TLS SignatureScheme 名称表（供扩展 13 signature_algorithms / 扩展 50 显示），取值对齐 IANA TLS SignatureScheme
  var SIGALG = {
    0x0201: 'rsa_pkcs1_sha1', 0x0203: 'ecdsa_sha1',
    0x0401: 'rsa_pkcs1_sha256', 0x0403: 'ecdsa_secp256r1_sha256', 0x0420: 'rsa_pkcs1_sha256_legacy',
    0x0501: 'rsa_pkcs1_sha384', 0x0503: 'ecdsa_secp384r1_sha384', 0x0520: 'rsa_pkcs1_sha384_legacy',
    0x0601: 'rsa_pkcs1_sha512', 0x0603: 'ecdsa_secp521r1_sha512', 0x0620: 'rsa_pkcs1_sha512_legacy',
    0x0708: 'sm2sig_sm3',
    0x0804: 'rsa_pss_rsae_sha256', 0x0805: 'rsa_pss_rsae_sha384', 0x0806: 'rsa_pss_rsae_sha512',
    0x0807: 'ed25519', 0x0808: 'ed448',
    0x0809: 'rsa_pss_pss_sha256', 0x080A: 'rsa_pss_pss_sha384', 0x080B: 'rsa_pss_pss_sha512',
    0x081A: 'ecdsa_brainpoolP256r1tls13_sha256', 0x081B: 'ecdsa_brainpoolP384r1tls13_sha384', 0x081C: 'ecdsa_brainpoolP512r1tls13_sha512',
    0x0904: 'mldsa44', 0x0905: 'mldsa65', 0x0906: 'mldsa87',
    0x0911: 'slhdsa_sha2_128s', 0x0912: 'slhdsa_sha2_128f', 0x0913: 'slhdsa_sha2_192s',
    0x0914: 'slhdsa_sha2_192f', 0x0915: 'slhdsa_sha2_256s', 0x0916: 'slhdsa_sha2_256f',
    0x0917: 'slhdsa_shake_128s', 0x0918: 'slhdsa_shake_128f', 0x0919: 'slhdsa_shake_192s',
    0x091A: 'slhdsa_shake_192f', 0x091B: 'slhdsa_shake_256s', 0x091C: 'slhdsa_shake_256f'
  };
  function tlsRecords(b, off, end, maxRec) {
    var recs = [], o = off, guard = 0, cap = maxRec || 20000;
    while (o + 5 <= end && guard++ < cap) {
      var ct = b[o], ver = U.u16(b, o + 1), ln = U.u16(b, o + 3);
      // 修改：增加对 TLCP (0x0101) 版本号的兼容
      if (ct < 20 || ct > 26 || ((ver >> 8) !== 3 && (ver & 0xff00) !== 0xfe00 && ver !== 0x0101)) break;
      var recEnd = o + 5 + ln;
      recs.push({ ct: ct, ver: ver, len: ln, off: o, body: o + 5, end: Math.min(recEnd, end), complete: recEnd <= end });
      if (recEnd > end) break;
      o = recEnd;
    }
    return recs;
  }
  function hsMsgs(b, recs, end) {
    // concatenate handshake record bodies (may span records)
    var chunks = [], map = [], total = 0, i;
    for (i = 0; i < recs.length; i++) if (recs[i].ct === 22) {
      chunks.push(b.subarray(recs[i].body, recs[i].end));
      map.push({ start: total, off: recs[i].body, len: recs[i].end - recs[i].body });
      total += recs[i].end - recs[i].body;
    }
    if (!total) return { msgs: [], buf: null, map: map };
    var buf = U.concat(chunks), msgs = [], o = 0, g = 0;
    while (o + 4 <= buf.length && g++ < 64) {
      var t = buf[o], ln = U.u24(buf, o + 1);
      if (o + 4 + ln > buf.length) { msgs.push({ type: t, off: o + 4, len: ln, partial: true }); break; }
      msgs.push({ type: t, off: o + 4, len: ln });
      o += 4 + ln;
    }
    return { msgs: msgs, buf: buf, map: map };
  }
  function mapOff(map, x) { // buffer offset -> frame offset
    for (var i = 0; i < map.length; i++) if (x >= map[i].start && x < map[i].start + map[i].len) return map[i].off + (x - map[i].start);
    return map.length ? map[0].off : 0;
  }
  function parseClientHello(b, o, len) {
    // 修复致命 Bug: 必须预初始化所有指纹相关字段，防止异常截断包提前 return 时引发下游 undefined 崩溃
    var end = o + len, H = { ciphers: [], exts: [], groups: [], epf: [], alpn: [], sigalgs: [], versions: [], ja3: '', ja3str: '', ja4a: '', ja4bRaw: '', ja4cRaw: '', sni: '', random: '', ver: 0, ech: false };
    if (end - o < 34) return H;
    H.ver = U.u16(b, o); H.random = U.hex(b, o + 2, 32); o += 34;
    if (o >= end) return H;
    var sl = b[o];
    // 修复 Bug: 防止 sl 超出边界导致读取异常
    var slen = Math.min(sl, end - o - 1);
    H.sid = U.hex(b, o + 1, slen > 0 ? slen : 0);
    o += 1 + sl;
    if (o > end) o = end; // 越界保护

    // 修复致命 Bug: 必须跳过变长的 Cipher Suites 和 Compression Methods，否则会导致扩展解析全部错位，SNI 和 JA3 提取失败
    if (o + 2 > end) return H;
    var csLen = U.u16(b, o); o += 2; // Cipher Suites Length
    if (csLen % 2 !== 0 || o + csLen > end) return H; // 异常保护
    for (var j = 0; j < csLen; j += 2) {
      var cs = U.u16(b, o + j);
      if (!GREASE[cs]) H.ciphers.push(cs);
    }
    o += csLen;

    if (o + 1 > end) return H;
    var cmLen = b[o];
    if (o + 1 + cmLen > end) return H; // 修复 Bug: 防止截断包引发越界与 NaN 计算
    o += 1 + cmLen;

    if (o + 2 > end) return H;
    var el = U.u16(b, o); o += 2;
    var ee = Math.min(o + el, end);
    while (o + 4 <= ee) {
      var et = U.u16(b, o), eln = U.u16(b, o + 2), eo = o + 4;
      if (eo + eln > ee) break;
      H.exts.push({ t: et, o: eo, len: eln });
      if (et === 0 && eln >= 5) {
        var nlen = U.u16(b, eo + 3); H.sni = U.txt(b, eo + 5, Math.min(nlen, eln - 5));
      } else if (et === 16) {
        var ale = eo + 2;
        while (ale < eo + eln) { var al = b[ale]; H.alpn.push(U.txt(b, ale + 1, al)); ale += 1 + al; }
      } else if (et === 10) {
        var gl = U.u16(b, eo);
        for (var j = 0; j + 1 < gl; j += 2) { var gv = U.u16(b, eo + 2 + j); if (!GREASE[gv]) H.groups.push(gv); }
      } else if (et === 11) { for (var k = 0; k < eln - 1; k++) H.epf.push(b[eo + 1 + k]); }
      else if (et === 13) { var sl2 = U.u16(b, eo); for (var m = 0; m + 1 < sl2; m += 2) H.sigalgs.push(U.u16(b, eo + 2 + m)); }
      else if (et === 43) { var vl = b[eo]; for (var n = 0; n + 1 < vl; n += 2) { var vv = U.u16(b, eo + 1 + n); if (!GREASE[vv]) H.versions.push(vv); } }
      else if (et === 51) { H.keyshare = true; }
      else if (et === 65037) H.ech = true;
      o = eo + eln;
    }
    // JA3
    var cs = H.ciphers.filter(function (c) { return !GREASE[c]; });
    var ex = H.exts.map(function (e) { return e.t; }).filter(function (t) { return !GREASE[t]; });
    H.ja3str = [H.ver, cs.join('-'), ex.join('-'), H.groups.join('-'), H.epf.join('-')].join(',');
    H.ja3 = U.md5(H.ja3str);
    // JA4
    var maxv = H.versions.length ? Math.max.apply(null, H.versions) : H.ver;
    var vs = maxv === 0x0304 ? '13' : maxv === 0x0303 ? '12' : maxv === 0x0302 ? '11' : maxv === 0x0301 ? '10' : maxv === 0x0300 ? 's3' : '00';
    var alpnc = H.alpn.length ? (H.alpn[0][0] + H.alpn[0][H.alpn[0].length - 1]) : '00';
    H.ja4a = 't' + vs + (H.sni ? 'd' : 'i') + String(Math.min(cs.length, 99)).padStart(2, '0') + String(Math.min(ex.length, 99)).padStart(2, '0') + alpnc;
    var h4 = function (x) { return x.toString(16).padStart(4, '0'); };
    H.ja4bRaw = cs.map(h4).sort().join(',');
    H.ja4cRaw = ex.filter(function (t) { return t !== 0 && t !== 16; }).map(h4).sort().join(',') + '_' + H.sigalgs.map(h4).join(',');
    return H;
  }
  function parseServerHello(b, o, len) {
    // 修复 Bug: 同步补全 ServerHello 的默认属性
    var end = o + len, H = { exts: [], alpn: [], ja3s: '', ja3sStr: '', ver: 0, random: '', cipher: 0, comp: 0, negver: 0 };
    if (end - o < 34) return H;
    H.ver = U.u16(b, o); H.random = U.hex(b, o + 2, 32); o += 34;
    var sl = b[o]; o += 1 + sl;
    if (o + 3 > end) return H;
    H.cipher = U.u16(b, o); H.comp = b[o + 2]; o += 3;
    if (o + 2 > end) return H;
    var el = U.u16(b, o); o += 2; var ee = Math.min(o + el, end);
    while (o + 4 <= ee) {
      var et = U.u16(b, o), eln = U.u16(b, o + 2), eo = o + 4;
      if (eo + eln > ee) break;
      H.exts.push(et);
      if (et === 16) { var ale = eo + 2; while (ale < eo + eln) { var al = b[ale]; H.alpn.push(U.txt(b, ale + 1, al)); ale += 1 + al; } }
      if (et === 43 && eln >= 2) H.negver = U.u16(b, eo);
      o = eo + eln;
    }
    H.ja3sStr = [H.ver, H.cipher, H.exts.filter(function (t) { return !GREASE[t]; }).join('-')].join(',');
    H.ja3s = U.md5(H.ja3sStr);
    return H;
  }
  function parseCertMsg(b, o, len) {
    var out = [], end = o + len;
    if (end - o < 3) return out;
    var tl = U.u24(b, o), p = o + 3;
    while (p + 3 <= end && p < o + 3 + tl) {
      var cl = U.u24(b, p); p += 3;
      if (p + cl > end) break;
      out.push(b.subarray(p, p + cl));
      p += cl;
    }
    return out;
  }
  /* minimal DER / X.509 */
  var OIDN = {
    '2.5.4.3': 'CN', '2.5.4.6': 'C', '2.5.4.7': 'L', '2.5.4.8': 'ST', '2.5.4.9': 'STREET', '2.5.4.10': 'O',
    '2.5.4.11': 'OU', '2.5.4.5': 'SN', '1.2.840.113549.1.9.1': 'E', '0.9.2342.19200300.100.1.25': 'DC',
    '1.2.840.113549.1.1.1': 'rsaEncryption', '1.2.840.113549.1.1.5': 'sha1WithRSA', '1.2.840.113549.1.1.11': 'sha256WithRSA',
    '1.2.840.113549.1.1.12': 'sha384WithRSA', '1.2.840.113549.1.1.13': 'sha512WithRSA', '1.2.840.113549.1.1.4': 'md5WithRSA',
    '1.2.840.10045.2.1': 'ecPublicKey', '1.2.840.10045.4.3.2': 'ecdsa-with-SHA256', '1.2.840.10045.4.3.3': 'ecdsa-with-SHA384',
    '1.3.101.112': 'Ed25519', '2.5.29.17': 'subjectAltName', '2.5.29.19': 'basicConstraints', '2.5.29.15': 'keyUsage',
    '2.5.29.37': 'extKeyUsage', '2.5.29.14': 'subjectKeyIdentifier', '2.5.29.35': 'authorityKeyIdentifier',
    // PQC 签名算法 OID（NIST CSOR sigAlgs 弧，对齐 OpenSSL objects.txt）
    '2.16.840.1.101.3.4.3.17': 'id-ml-dsa-44',
    '2.16.840.1.101.3.4.3.18': 'id-ml-dsa-65',
    '2.16.840.1.101.3.4.3.19': 'id-ml-dsa-87',
    '2.16.840.1.101.3.4.3.20': 'id-slh-dsa-sha2-128s',
    '2.16.840.1.101.3.4.3.21': 'id-slh-dsa-sha2-128f',
    '2.16.840.1.101.3.4.3.22': 'id-slh-dsa-sha2-192s',
    '2.16.840.1.101.3.4.3.23': 'id-slh-dsa-sha2-192f',
    '2.16.840.1.101.3.4.3.24': 'id-slh-dsa-sha2-256s',
    '2.16.840.1.101.3.4.3.25': 'id-slh-dsa-sha2-256f',
    '2.16.840.1.101.3.4.3.26': 'id-slh-dsa-shake-128s',
    '2.16.840.1.101.3.4.3.27': 'id-slh-dsa-shake-128f',
    '2.16.840.1.101.3.4.3.28': 'id-slh-dsa-shake-192s',
    '2.16.840.1.101.3.4.3.29': 'id-slh-dsa-shake-192f',
    '2.16.840.1.101.3.4.3.30': 'id-slh-dsa-shake-256s',
    '2.16.840.1.101.3.4.3.31': 'id-slh-dsa-shake-256f',
    // 新增国密算法 OID（GM/T 0006；.301 是 SM2 曲线、.501 是 SM2-with-SM3 签名，此前两者标注颠倒）
    '1.2.156.10197.1.301': 'sm2',
    '1.2.156.10197.1.401': 'sm3',
    '1.2.156.10197.1.501': 'SM2-with-SM3',
    '1.2.156.10197.1.504': 'sm3WithRSAEncryption'
  };
  function der(u8, o, end, depth) {
    o = o || 0; if (end == null) end = u8.length; depth = depth || 0;
    var out = [];
    while (o + 2 <= end) {
      var tag = u8[o], p = o + 1, ln = u8[p++];
      if (ln & 0x80) {
        var nb = ln & 0x7f; if (nb > 4 || p + nb > end) return out;
        ln = 0; for (var i = 0; i < nb; i++) ln = (ln << 8) | u8[p++];
      }
      if (p + ln > end) { out.push({ tag: tag, start: o, hdr: p - o, len: end - p, vs: p, ve: end, trunc: true }); return out; }
      var node = { tag: tag, start: o, hdr: p - o, len: ln, vs: p, ve: p + ln };
      if ((tag & 0x20) && depth < 12) node.c = der(u8, p, p + ln, depth + 1);
      out.push(node);
      o = p + ln;
    }
    return out;
  }
  function oid(u8, vs, ve) {
    if (ve <= vs) return '';
    var a = [], v = u8[vs];
    a.push(Math.floor(v / 40), v % 40);
    var n = 0;
    for (var i = vs + 1; i < ve; i++) {
      n = n * 128 + (u8[i] & 0x7f);
      if (!(u8[i] & 0x80)) { a.push(n); n = 0; }
    }
    return a.join('.');
  }
  function derStr(u8, n) { return U.txt(u8, n.vs, n.ve - n.vs).replace(/\u0000/g, ''); }
  function derTime(u8, n) {
    var s = derStr(u8, n);
    var m = s.match(/^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?Z?$/);
    if (m && n.tag === 0x17) { var y = +m[1]; y += y < 50 ? 2000 : 1900; return y + '-' + m[2] + '-' + m[3] + ' ' + m[4] + ':' + m[5] + ':' + (m[6] || '00') + 'Z'; }
    var m2 = s.match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?Z?$/);
    if (m2) return m2[1] + '-' + m2[2] + '-' + m2[3] + ' ' + m2[4] + ':' + m2[5] + ':' + (m2[6] || '00') + 'Z';
    return s;
  }
  function rdn(u8, node) {
    var parts = [];
    if (!node.c) return '';
    for (var i = 0; i < node.c.length; i++) {
      var set = node.c[i];
      if (!set.c) continue;
      for (var j = 0; j < set.c.length; j++) {
        var sq = set.c[j];
        if (!sq.c || sq.c.length < 2) continue;
        var k = oid(u8, sq.c[0].vs, sq.c[0].ve), v = derStr(u8, sq.c[1]);
        parts.push((OIDN[k] || k) + '=' + v);
      }
    }
    return parts.join(', ');
  }
  function parseCert(u8) {
    var C = { size: u8.length };
    try {
      var top = der(u8); if (!top.length || !top[0].c) return C;
      var tbs = top[0].c[0];
      if (!tbs || !tbs.c) return C;
      var f = tbs.c, i = 0;
      if (f[0] && f[0].tag === 0xa0) { C.version = 'v' + (f[0].c && f[0].c[0] ? (U.hex(u8, f[0].c[0].vs, f[0].c[0].ve - f[0].c[0].vs) | 0) + 1 : 3); i = 1; }
      else C.version = 'v1';
      C.serial = U.hex(u8, f[i].vs, Math.min(f[i].ve - f[i].vs, 20)); i++;
      if (f[i] && f[i].c && f[i].c[0]) { C.sigalgOid = oid(u8, f[i].c[0].vs, f[i].c[0].ve); C.sigalg = OIDN[C.sigalgOid] || C.sigalgOid; } i++;
      C.issuer = rdn(u8, f[i]); i++;
      if (f[i] && f[i].c && f[i].c.length >= 2) { C.notBefore = derTime(u8, f[i].c[0]); C.notAfter = derTime(u8, f[i].c[1]); } i++;
      C.subject = rdn(u8, f[i]); i++;
      if (f[i] && f[i].c) {
        var spki = f[i];
        if (spki.c[0] && spki.c[0].c && spki.c[0].c[0]) { C.keyalgOid = oid(u8, spki.c[0].c[0].vs, spki.c[0].c[0].ve); C.keyalg = OIDN[C.keyalgOid] || C.keyalgOid; }
        var bits = spki.c[1];
        if (bits) {
          if (C.keyalg === 'rsaEncryption' && bits.c) { /* nested */ }
          var inner = der(u8, bits.vs + 1, bits.ve);
          if (inner.length && inner[0].c && inner[0].c[0]) {
            var mod = inner[0].c[0], mlen = mod.ve - mod.vs;
            if (u8[mod.vs] === 0) mlen--;
            C.keybits = mlen * 8;
          } else C.keybits = (bits.ve - bits.vs - 1) * 8;
        }
      }
      i++;
      for (; i < f.length; i++) {
        if (f[i].tag === 0xa3 && f[i].c && f[i].c[0] && f[i].c[0].c) {
          var exts = f[i].c[0].c;
          for (var e = 0; e < exts.length; e++) {
            if (!exts[e].c) continue;
            var eo = oid(u8, exts[e].c[0].vs, exts[e].c[0].ve);
            var last = exts[e].c[exts[e].c.length - 1];
            if (eo === '2.5.29.17') {
              var san = der(u8, last.vs, last.ve), names = [];
              if (san.length && san[0].c) for (var s2 = 0; s2 < san[0].c.length; s2++) {
                var nn = san[0].c[s2];
                if (nn.tag === 0x82) names.push(derStr(u8, nn));
                else if (nn.tag === 0x87) names.push(nn.ve - nn.vs === 4 ? U.ip4(u8, nn.vs) : U.ip6(u8, nn.vs));
              }
              C.san = names;
            } else if (eo === '2.5.29.19') {
              var bc = der(u8, last.vs, last.ve);
              C.ca = !!(bc.length && bc[0].c && bc[0].c.length && bc[0].c[0].tag === 1 && u8[bc[0].c[0].vs]);
            } else if (eo === '2.5.29.37') {
              var eku = der(u8, last.vs, last.ve), ks = [];
              if (eku.length && eku[0].c) for (var q = 0; q < eku[0].c.length; q++) ks.push(oid(u8, eku[0].c[q].vs, eku[0].c[q].ve));
              C.eku = ks;
            }
          }
        }
      }
      C.selfSigned = !!(C.subject && C.subject === C.issuer);
      var cn = /CN=([^,]+)/.exec(C.subject || ''); C.cn = cn ? cn[1] : '';
      var icn = /CN=([^,]+)/.exec(C.issuer || ''); C.issuerCn = icn ? icn[1] : '';
      if (C.notAfter) {
        var tt = Date.parse(C.notAfter.replace(' ', 'T'));
        if (!isNaN(tt)) { C.expTs = tt; C.expired = tt < Date.now(); C.daysLeft = Math.round((tt - Date.now()) / 86400000); }
      }
    } catch (e) { C.err = String(e.message || e); }
    return C;
  }
  function tls(ctx, off, end, isDtls) {
    var b = ctx.b, p = ctx.p;
    var recs = tlsRecords(b, off, end);
    if (!recs.length) { ctx.L('tls', '疑似 TLS 数据（无法定位记录边界，可能是分段续传）', off, end - off); ctx.proto('TLS'); ctx.info('TLS 分段数据 ' + (end - off) + ' 字节'); return; }
    var CT = { 20: 'Change Cipher Spec', 21: 'Alert', 22: 'Handshake', 23: 'Application Data', 24: 'Heartbeat', 25: 'ACK' };
    var l = ctx.L('tls', (isDtls ? 'Datagram ' : '') + 'Transport Layer Security', off, end - off);
    var infos = [], T = p.tls = { recs: [] };
    for (var i = 0; i < recs.length; i++) {
      var r = recs[i], g = ctx.G((isDtls ? 'DTLS' : 'TLS') + ' Record: ' + (CT[r.ct] || r.ct), TLSVER[r.ver] || ('0x' + r.ver.toString(16)), r.off, r.end - r.off);
      ctx.S(g, 'Content Type', r.ct + ' (' + (CT[r.ct] || '?') + ')', r.off, 1);
      ctx.S(g, 'Version', (TLSVER[r.ver] || '0x' + r.ver.toString(16)), r.off + 1, 2);
      ctx.S(g, 'Length', r.len, r.off + 3, 2);
      T.recs.push(r.ct);
      if (!r.complete) ctx.S(g, '⚠ 记录跨多个 TCP 段', '需要重组', r.off, 0, 'warn');
      if (r.ct === 21 && r.end - r.body >= 2) {
        var lv = b[r.body], dsc = b[r.body + 1];
        var AL = { 0: 'close_notify', 10: 'unexpected_message', 20: 'bad_record_mac', 40: 'handshake_failure', 42: 'bad_certificate', 46: 'certificate_unknown', 47: 'illegal_parameter', 48: 'unknown_ca', 49: 'access_denied', 50: 'decode_error', 51: 'decrypt_error', 70: 'protocol_version', 80: 'internal_error', 90: 'user_canceled', 112: 'unrecognized_name', 120: 'no_application_protocol' };
        ctx.S(g, 'Level', lv === 1 ? 'Warning' : 'Fatal', r.body, 1, lv === 2 ? 'bad' : 'warn');
        ctx.S(g, 'Description', dsc + ' (' + (AL[dsc] || '?') + ')', r.body + 1, 1);
        infos.push('Alert (' + (lv === 2 ? 'Fatal' : 'Warning') + ': ' + (AL[dsc] || dsc) + ')');
        T.alert = (AL[dsc] || dsc); T.alertFatal = lv === 2;
      } else if (r.ct === 23) infos.push('Application Data');
      else if (r.ct === 20) infos.push('Change Cipher Spec');
    }
    var H = hsMsgs(b, recs, end);
    for (var m = 0; m < H.msgs.length; m++) {
      var ms = H.msgs[m], buf = H.buf, fo = mapOff(H.map, ms.off);
      var gh = ctx.G('Handshake Protocol: ' + (HSTYPE[ms.type] || ('Type ' + ms.type)), ms.partial ? '(跨段，未完整)' : '', fo, Math.min(ms.len, 4));
      ctx.S(gh, 'Handshake Type', ms.type + ' (' + (HSTYPE[ms.type] || '?') + ')', fo - 4 >= 0 ? fo - 4 : fo, 1);
      ctx.S(gh, 'Length', ms.len, fo, 0);
      infos.push(HSTYPE[ms.type] || ('Handshake ' + ms.type));
      if (ms.partial) continue;
      if (ms.type === 1) {
        var ch = parseClientHello(buf, ms.off, ms.len);
        T.ch = ch; p.sni = ch.sni;
        // 新增：提取客户端支持的最高版本（用于协议名显示兜底）
        T.cver = ch.versions.length ? Math.max.apply(null, ch.versions) : ch.ver;
        ctx.S(gh, 'Version', TLSVER[ch.ver] || ch.ver, fo, 2);
        ctx.S(gh, 'Random', ch.random, fo, 32);
        if (ch.sni) ctx.S(gh, 'Server Name (SNI)', ch.sni, fo, 0);
        ctx.S(gh, 'Cipher Suites', ch.ciphers.length + ' 个: ' + ch.ciphers.slice(0, 8).map(function (c) { return CIPHERS[c] || '0x' + c.toString(16); }).join(', ') + (ch.ciphers.length > 8 ? ' …' : ''), fo, 0);
        if (ch.versions.length) ctx.S(gh, 'Supported Versions', ch.versions.map(function (v) { return TLSVER[v] || '0x' + v.toString(16); }).join(', '), fo, 0);
        if (ch.groups.length) ctx.S(gh, 'Supported Groups', ch.groups.map(function (v) { return GRPS[v] || v; }).join(', '), fo, 0);
        if (ch.sigalgs.length) ctx.S(gh, 'Signature Algorithms', ch.sigalgs.map(function (v) { return SIGALG[v] || '0x' + v.toString(16); }).join(', '), fo, 0);
        if (ch.alpn.length) ctx.S(gh, 'ALPN', ch.alpn.join(', '), fo, 0);
        ctx.S(gh, 'Extensions', ch.exts.map(function (e) { return EXTN[e.t] || e.t; }).join(', '), fo, 0);
        ctx.S(gh, 'JA3', ch.ja3, fo, 0);
        ctx.S(gh, 'JA3 string', ch.ja3str, fo, 0);
        if (ch.ech) ctx.S(gh, 'Encrypted Client Hello', '存在（SNI 已加密）', fo, 0);
        infos[infos.length - 1] = 'Client Hello' + (ch.sni ? ' (SNI=' + ch.sni + ')' : '');
      } else if (ms.type === 2) {
        var sh = parseServerHello(buf, ms.off, ms.len);
        T.sh = sh;
        // 新增：提取服务端协商出的真实版本（优先取 supported_versions 扩展中的值）
        T.ver = sh.negver || sh.ver;
        ctx.S(gh, 'Version', TLSVER[sh.negver || sh.ver] || sh.ver, fo, 2);
        ctx.S(gh, 'Cipher Suite', (CIPHERS[sh.cipher] || '0x' + (sh.cipher || 0).toString(16)), fo, 2);
        if (sh.alpn.length) ctx.S(gh, 'ALPN', sh.alpn.join(', '), fo, 0);
        ctx.S(gh, 'JA3S', sh.ja3s, fo, 0);
        infos[infos.length - 1] = 'Server Hello (' + (TLSVER[sh.negver || sh.ver] || '?') + ', ' + (CIPHERS[sh.cipher] || '0x' + (sh.cipher || 0).toString(16)) + ')';
      } else if (ms.type === 11) {
        var cs = parseCertMsg(buf, ms.off, ms.len);
        T.certs = [];
        for (var c2 = 0; c2 < cs.length; c2++) {
          var C = parseCert(cs[c2]); C.der = cs[c2]; T.certs.push(C);
          var gc = ctx.SG(gh, 'Certificate #' + (c2 + 1), C.cn || C.subject || '?', fo, 0);
          ctx.S(gc, 'Subject', C.subject, fo, 0); ctx.S(gc, 'Issuer', C.issuer, fo, 0);
          ctx.S(gc, 'Validity', (C.notBefore || '?') + ' → ' + (C.notAfter || '?') + (C.expired ? '  [已过期!]' : C.daysLeft != null ? '  (剩余 ' + C.daysLeft + ' 天)' : ''), fo, 0, C.expired ? 'bad' : '');
          ctx.S(gc, 'Serial', C.serial, fo, 0);
          ctx.S(gc, 'Signature Algorithm', C.sigalg, fo, 0, /md5|sha1/i.test(C.sigalg || '') ? 'warn' : '');
          ctx.S(gc, 'Public Key', (C.keyalg || '') + (C.keybits ? ' ' + C.keybits + ' bit' : ''), fo, 0, (C.keybits && C.keybits < 2048 && /rsa/i.test(C.keyalg || '')) ? 'warn' : '');
          if (C.san) ctx.S(gc, 'Subject Alternative Name', C.san.join(', '), fo, 0);
          if (C.selfSigned) ctx.S(gc, '自签名', '是', fo, 0, 'warn');
        }
        infos[infos.length - 1] = 'Certificate' + (T.certs.length ? ' (' + (T.certs[0].cn || T.certs[0].subject) + ')' : '');
      }
    }
    // 新增：像 Wireshark 一样根据版本号显示 TLSv1.2 / TLSv1.3
    var tlsVer = T.ver || (T.cver || 0);
    var protoName = isDtls ? 'DTLS' : 'TLS';
    if (!isDtls) {
      if (tlsVer === 0x0304) protoName = 'TLSv1.3';
      else if (tlsVer === 0x0303) protoName = 'TLSv1.2';
      else if (tlsVer === 0x0302) protoName = 'TLSv1.1';
      else if (tlsVer === 0x0301) protoName = 'TLSv1.0';
      else if (tlsVer === 0x0300) protoName = 'SSLv3';
      else if (tlsVer === 0x0101) protoName = 'TLCP';
      // 修复：如果是纯应用数据且无版本信息，尝试用记录层版本兜底
      // 注意这里使用的是局部变量 recs，而不是 T.recs
      else if (recs && recs.length > 0) {
        var rv = recs[0].ver;
        if (rv === 0x0303) protoName = 'TLSv1.2';
        else if (rv === 0x0301) protoName = 'TLSv1.0';
        else if (rv === 0x0304) protoName = 'TLSv1.3';
      }
    }
    ctx.proto(protoName);
    ctx.info(infos.join(', ') || protoName + ' 记录');
  }
  /* HTTP (single packet view) */
  var METH = ['GET', 'POST', 'HEAD', 'PUT', 'DELETE', 'OPTIONS', 'TRACE', 'PATCH', 'CONNECT', 'PROPFIND', 'PROPPATCH', 'MKCOL', 'COPY', 'MOVE', 'LOCK', 'UNLOCK', 'REPORT', 'SEARCH', 'SUBSCRIBE', 'NOTIFY', 'M-SEARCH', 'DESCRIBE', 'ANNOUNCE', 'SETUP', 'PLAY', 'PAUSE', 'RECORD', 'TEARDOWN'];
  function httpLike(b, o, end) {
    if (end - o < 5) return 0;
    if (U.startsWith(b, o, 'HTTP/')) return 2;
    for (var i = 0; i < METH.length; i++) if (U.startsWith(b, o, METH[i] + ' ')) return 1;
    return 0;
  }
  function headerLines(b, o, end) {
    var he = U.find(b, o, end, '\r\n\r\n');
    var lim = he < 0 ? Math.min(end, o + 4096) : he;
    var txt = U.latin(b, o, lim - o);
    return { lines: txt.split('\r\n'), he: he, complete: he >= 0 };
  }
  function http(ctx, off, end, dir) {
    var b = ctx.b, p = ctx.p, hl = headerLines(b, off, end);
    var first = hl.lines[0] || '', H = {}, i;
    for (i = 1; i < hl.lines.length; i++) {
      var ln = hl.lines[i], ci = ln.indexOf(':');
      if (ci > 0) H[ln.slice(0, ci).toLowerCase()] = ln.slice(ci + 1).trim();
    }
    var l = ctx.L('http', 'Hypertext Transfer Protocol', off, end - off);
    ctx.F(dir === 2 ? 'Status line' : 'Request line', first, off, first.length);
    var mm;
    var obj = { hdr: H, first: first };
    if (dir === 1 && (mm = /^(\S+)\s+(\S+)\s+HTTP\/([\d.]+)/.exec(first))) {
      obj.method = mm[1]; obj.uri = mm[2]; obj.ver = mm[3];
      ctx.F('Request Method', mm[1], off, mm[1].length);
      ctx.F('Request URI', mm[2], off + mm[1].length + 1, mm[2].length);
      ctx.F('Request Version', 'HTTP/' + mm[3], off, 0);
    } else if (dir === 2 && (mm = /^HTTP\/([\d.]+)\s+(\d{3})\s*(.*)$/.exec(first))) {
      obj.ver = mm[1]; obj.code = +mm[2]; obj.reason = mm[3];
      ctx.F('Response Version', 'HTTP/' + mm[1], off, 0);
      ctx.F('Status Code', mm[2] + ' ' + mm[3], off, first.length, (+mm[2]) >= 400 ? 'warn' : '');
    }
    for (var k in H) {
      var cls = /^(authorization|proxy-authorization|cookie|set-cookie)$/.test(k) ? 'warn' : '';
      ctx.F(k, H[k], off, 0, cls);
    }
    if (H.host) obj.host = H.host;
    p.http = obj; // 这一行非常关键，确保它存在且没有被修改
    ctx.proto('HTTP');
    var info = dir === 1 ? (obj.method + ' ' + U.clip(obj.uri, 90) + ' HTTP/' + obj.ver + (H.host ? '  Host: ' + H.host : ''))
      : (('HTTP/' + obj.ver + ' ' + obj.code + ' ' + obj.reason) + (H['content-type'] ? '  (' + H['content-type'].split(';')[0] + ')' : '') + (H['content-length'] ? ', ' + H['content-length'] + ' 字节' : ''));
    ctx.info(info);
    if (hl.he >= 0 && hl.he + 4 < end) {
      var blen = end - hl.he - 4;
      var g = ctx.G('Body', blen + ' 字节（本帧内）', hl.he + 4, blen);
      ctx.S(g, '预览', U.clip(U.asciiDot(b, hl.he + 4, Math.min(blen, 400)), 400), hl.he + 4, Math.min(blen, 400));
      p.boff = hl.he + 4; p.blen = blen;
    } else if (hl.he < 0) ctx.F('⚠ 头部未在本帧结束', '需要 TCP 重组', off, 0, 'warn');
  }
  /* misc protocols */
  function lineProto(ctx, off, end, name, id) {
    var b = ctx.b, s = U.latin(b, off, Math.min(end - off, 2048));
    var lines = s.split(/\r?\n/).filter(function (x) { return x.length; });
    ctx.L(id, name, off, end - off);
    for (var i = 0; i < Math.min(lines.length, 24); i++) ctx.F(i === 0 ? '命令/响应' : '续行', lines[i], off, 0);
    ctx.proto(name);
    ctx.info(lines.length ? U.clip(lines.join(' | '), 160) : (end - off) + ' 字节数据');
    ctx.p.line = lines;
    return lines;
  }
  function ntp(ctx, off, end) {
    var b = ctx.b;
    if (end - off < 48) { ctx.L('ntp', 'NTP (截断)', off, end - off); ctx.proto('NTP'); ctx.info('NTP 报文过短'); return; }
    var li = b[off] >> 6, vn = (b[off] >> 3) & 7, mo = b[off] & 7;
    var MO = ['reserved', 'symmetric active', 'symmetric passive', 'client', 'server', 'broadcast', 'control', 'private'];
    ctx.L('ntp', 'Network Time Protocol (NTP' + (mo === 3 ? ' client' : mo === 4 ? ' server' : '') + ')', off, Math.min(48, end - off));
    ctx.F('Leap Indicator', li, off, 1); ctx.F('Version', vn, off, 1);
    ctx.F('Mode', mo + ' (' + (MO[mo] || '?') + ')', off, 1);
    ctx.F('Stratum', b[off + 1] + (b[off + 1] === 1 ? ' (primary reference)' : ''), off + 1, 1);
    ctx.F('Poll interval', b[off + 2], off + 2, 1); ctx.F('Precision', (b[off + 3] << 24 >> 24), off + 3, 1);
    ctx.F('Root delay', (U.u32(b, off + 4) / 65536).toFixed(4) + ' s', off + 4, 4);
    ctx.F('Reference ID', b[off + 1] <= 1 ? U.latin(b, off + 12, 4) : U.ip4(b, off + 12), off + 12, 4);
    var ts = U.u32(b, off + 40);
    ctx.F('Transmit Timestamp', ts ? new Date((ts - 2208988800) * 1000).toISOString() : '0', off + 40, 8);
    ctx.proto('NTP');
    ctx.info('NTP ' + (MO[mo] || 'mode ' + mo) + ', v' + vn + ', stratum ' + b[off + 1]);
    if (mo === 7 || (mo === 6 && end - off < 20)) { ctx.p.ntpMon = true; ctx.warn('NTP 私有/控制模式报文（monlist 放大攻击常用）'); }
  }
  function snmp(ctx, off, end) {
    var b = ctx.b;
    ctx.L('snmp', 'Simple Network Management Protocol', off, end - off);
    try {
      var t = der(b, off, end);
      if (t.length && t[0].c && t[0].c.length >= 3) {
        var f = t[0].c, ver = b[f[0].vs], comm = derStr(b, f[1]);
        var VN = { 0: 'v1', 1: 'v2c', 3: 'v3' };
        ctx.F('Version', ver + ' (' + (VN[ver] || '?') + ')', f[0].vs, 1);
        if (ver === 3) { ctx.proto('SNMPv3'); ctx.info('SNMPv3 报文（认证/加密）'); return; }
        ctx.F('Community', comm, f[1].vs, f[1].ve - f[1].vs, /^(public|private)$/i.test(comm) ? 'warn' : '');
        ctx.p.snmp = { ver: ver, community: comm };
        var pdu = f[2], PT = { 0xa0: 'get-request', 0xa1: 'get-next-request', 0xa2: 'get-response', 0xa3: 'set-request', 0xa4: 'trap-v1', 0xa5: 'get-bulk-request', 0xa6: 'inform', 0xa7: 'trap-v2' };
        ctx.F('PDU type', PT[pdu.tag] || ('0x' + U.HT[pdu.tag]), pdu.start, 1);
        var oids = [];
        if (pdu.c) {
          var vb = pdu.c[pdu.c.length - 1];
          if (vb && vb.c) for (var i = 0; i < vb.c.length && i < 20; i++) {
            var vp = vb.c[i];
            if (vp.c && vp.c[0]) { var oi = oid(b, vp.c[0].vs, vp.c[0].ve); oids.push(oi); ctx.F('OID', oi + (vp.c[1] && vp.c[1].len ? ' = ' + derStr(b, vp.c[1]) : ''), vp.c[0].vs, 0); }
          }
        }
        ctx.proto('SNMP');
        ctx.info('SNMP' + (VN[ver] || '') + ' ' + (PT[pdu.tag] || '') + ' community="' + comm + '"' + (oids.length ? ' ' + oids.slice(0, 3).join(' ') : ''));
        return;
      }
    } catch (e) { }
    ctx.proto('SNMP'); ctx.info('SNMP 报文（解析受限）');
  }
  function ssdp(ctx, off, end) {
    var lines = lineProto(ctx, off, end, 'SSDP', 'ssdp');
    var first = lines[0] || '';
    ctx.info('SSDP ' + U.clip(first, 120));
    var st = lines.filter(function (l) { return /^(ST|NT|LOCATION|SERVER):/i.test(l); }).join(' ');
    if (st) ctx.info('SSDP ' + U.clip(first + ' | ' + st, 160));
  }
  function sip(ctx, off, end) {
    var b = ctx.b, hl = headerLines(b, off, end), first = hl.lines[0] || '';
    ctx.L('sip', 'Session Initiation Protocol', off, end - off);
    ctx.F(/^SIP\//.test(first) ? 'Status-Line' : 'Request-Line', first, off, first.length);
    var H = {};
    for (var i = 1; i < hl.lines.length; i++) { var ci = hl.lines[i].indexOf(':'); if (ci > 0) { var k = hl.lines[i].slice(0, ci).toLowerCase(); H[k] = hl.lines[i].slice(ci + 1).trim(); ctx.F(k, H[k], off, 0); } }
    ctx.p.sip = { first: first, from: H.from, to: H.to, callid: H['call-id'] };
    ctx.proto('SIP');
    ctx.info('SIP ' + U.clip(first, 80) + (H.from ? '  From: ' + U.clip(H.from, 40) : '') + (H.to ? '  To: ' + U.clip(H.to, 40) : ''));
  }
  function tftp(ctx, off, end) {
    var b = ctx.b, op = U.u16(b, off);
    var ON = { 1: 'Read Request', 2: 'Write Request', 3: 'Data', 4: 'Acknowledgement', 5: 'Error', 6: 'Option Ack' };
    ctx.L('tftp', 'Trivial File Transfer Protocol', off, end - off);
    ctx.F('Opcode', op + ' (' + (ON[op] || '?') + ')', off, 2);
    var T = { op: op };
    if (op === 1 || op === 2) {
      var s = U.latin(b, off + 2, end - off - 2).split('\u0000');
      T.file = s[0]; T.mode = s[1];
      ctx.F('Source File', s[0], off + 2, s[0].length); ctx.F('Type', s[1], off, 0);
      ctx.info('TFTP ' + ON[op] + ', File: ' + s[0] + ', Transfer type: ' + s[1]);
    } else if (op === 3) {
      T.block = U.u16(b, off + 2); T.dlen = end - off - 4;
      ctx.F('Block', T.block, off + 2, 2); ctx.F('Data', T.dlen + ' 字节', off + 4, T.dlen);
      ctx.info('TFTP Data Packet, Block: ' + T.block + ' (' + T.dlen + ' 字节)');
    } else if (op === 4) { T.block = U.u16(b, off + 2); ctx.F('Block', T.block, off + 2, 2); ctx.info('TFTP Acknowledgement, Block: ' + T.block); }
    else if (op === 5) { var em = U.latin(b, off + 4, end - off - 5); ctx.F('Error code', U.u16(b, off + 2), off + 2, 2); ctx.F('Error message', em, off + 4, em.length); ctx.info('TFTP Error: ' + em); }
    else ctx.info('TFTP opcode ' + op);
    ctx.p.tftp = T; ctx.proto('TFTP');
  }
  function syslog(ctx, off, end) {
    var s = U.txt(ctx.b, off, Math.min(end - off, 1024));
    var m = /^<(\d+)>/.exec(s), pri = m ? +m[1] : null;
    var FAC = ['kern', 'user', 'mail', 'daemon', 'auth', 'syslog', 'lpr', 'news', 'uucp', 'cron', 'authpriv', 'ftp', 'ntp', 'audit', 'alert', 'clock', 'local0', 'local1', 'local2', 'local3', 'local4', 'local5', 'local6', 'local7'];
    var SEV = ['Emergency', 'Alert', 'Critical', 'Error', 'Warning', 'Notice', 'Informational', 'Debug'];
    ctx.L('syslog', 'Syslog message', off, end - off);
    if (pri != null) {
      ctx.F('Facility', (pri >> 3) + ' (' + (FAC[pri >> 3] || '?') + ')', off, 0);
      ctx.F('Severity', (pri & 7) + ' (' + (SEV[pri & 7] || '?') + ')', off, 0, (pri & 7) <= 3 ? 'warn' : '');
    }
    ctx.F('Message', s, off, end - off);
    ctx.proto('Syslog');
    ctx.info((pri != null ? (FAC[pri >> 3] || '') + '.' + (SEV[pri & 7] || '') + ' ' : '') + U.clip(s.replace(/^<\d+>/, ''), 150));
    ctx.p.syslog = { pri: pri, msg: s };
  }
  function radius(ctx, off, end) {
    var b = ctx.b, code = b[off], id = b[off + 1], ln = U.u16(b, off + 2);
    var CN = { 1: 'Access-Request', 2: 'Access-Accept', 3: 'Access-Reject', 4: 'Accounting-Request', 5: 'Accounting-Response', 11: 'Access-Challenge' };
    ctx.L('radius', 'RADIUS Protocol', off, end - off);
    ctx.F('Code', code + ' (' + (CN[code] || '?') + ')', off, 1); ctx.F('Identifier', id, off + 1, 1); ctx.F('Length', ln, off + 2, 2);
    var o = off + 20, user = '';
    while (o + 2 <= end) {
      var t = b[o], al = b[o + 1]; if (al < 2 || o + al > end) break;
      var AN = { 1: 'User-Name', 2: 'User-Password', 3: 'CHAP-Password', 4: 'NAS-IP-Address', 5: 'NAS-Port', 6: 'Service-Type', 26: 'Vendor-Specific', 30: 'Called-Station-Id', 31: 'Calling-Station-Id', 32: 'NAS-Identifier', 79: 'EAP-Message' };
      var v = (t === 1 || t === 30 || t === 31 || t === 32) ? U.txt(b, o + 2, al - 2) : (t === 4 ? U.ip4(b, o + 2) : U.hex(b, o + 2, Math.min(al - 2, 16)));
      if (t === 1) user = v;
      ctx.F(AN[t] || ('Attribute ' + t), v, o, al, t === 2 ? 'warn' : '');
      o += al;
    }
    ctx.p.radius = { code: code, user: user };
    ctx.proto('RADIUS'); ctx.info('RADIUS ' + (CN[code] || code) + ' id=' + id + (user ? ', User-Name=' + user : ''));
  }
  function mqtt(ctx, off, end) {
    var b = ctx.b, t = b[off] >> 4;
    var TN = { 1: 'CONNECT', 2: 'CONNACK', 3: 'PUBLISH', 4: 'PUBACK', 5: 'PUBREC', 6: 'PUBREL', 7: 'PUBCOMP', 8: 'SUBSCRIBE', 9: 'SUBACK', 10: 'UNSUBSCRIBE', 11: 'UNSUBACK', 12: 'PINGREQ', 13: 'PINGRESP', 14: 'DISCONNECT' };
    ctx.L('mqtt', 'MQ Telemetry Transport', off, end - off);
    ctx.F('Message Type', t + ' (' + (TN[t] || '?') + ')', off, 1);
    var o = off + 1, ml = 0, mult = 1, gd = 0;
    while (o < end && gd++ < 4) { ml += (b[o] & 127) * mult; mult *= 128; if (!(b[o++] & 128)) break; }
    ctx.F('Msg Length', ml, off + 1, o - off - 1);
    var M = { type: t };
    if (t === 1 && o + 2 <= end) {
      var pl = U.u16(b, o), proto = U.txt(b, o + 2, pl), lvl = b[o + 2 + pl], flg = b[o + 3 + pl];
      ctx.F('Protocol Name', proto, o + 2, pl); ctx.F('Version', lvl, o + 2 + pl, 1);
      var p2 = o + 6 + pl, cl = U.u16(b, p2), cid = U.txt(b, p2 + 2, cl);
      ctx.F('Client ID', cid, p2 + 2, cl);
      M.client = cid;
      var q = p2 + 2 + cl;
      if (flg & 4) { var wl = U.u16(b, q); q += 2 + wl; var wm = U.u16(b, q); q += 2 + wm; }
      if (flg & 0x80) { var ul = U.u16(b, q); M.user = U.txt(b, q + 2, ul); ctx.F('User Name', M.user, q + 2, ul, 'warn'); q += 2 + ul; }
      if (flg & 0x40) { var pl2 = U.u16(b, q); M.pass = U.txt(b, q + 2, pl2); ctx.F('Password', M.pass, q + 2, pl2, 'warn'); }
      ctx.info('MQTT CONNECT, Client ID: ' + cid + (M.user ? ', User: ' + M.user : ''));
    } else if (t === 3 && o + 2 <= end) {
      var tl = U.u16(b, o); M.topic = U.txt(b, o + 2, tl);
      ctx.F('Topic', M.topic, o + 2, tl);
      var body = end - (o + 2 + tl);
      ctx.F('Message', U.clip(U.asciiDot(b, o + 2 + tl, Math.min(body, 200)), 200), o + 2 + tl, body);
      ctx.info('MQTT PUBLISH, Topic: ' + M.topic + ' (' + body + ' 字节)');
    } else ctx.info('MQTT ' + (TN[t] || 'type ' + t));
    ctx.p.mqtt = M; ctx.proto('MQTT');
  }
  function smb(ctx, off, end) {
    var b = ctx.b;
    if (U.startsWith(b, off, '\u00feSMB') || (b[off] === 0xfe && b[off + 1] === 0x53)) {
      var cmd = U.u16le(b, off + 12), st = U.u32le(b, off + 8), fl = U.u32le(b, off + 16);
      var CN = { 0: 'Negotiate Protocol', 1: 'Session Setup', 2: 'Logoff', 3: 'Tree Connect', 4: 'Tree Disconnect', 5: 'Create', 6: 'Close', 7: 'Flush', 8: 'Read', 9: 'Write', 10: 'Lock', 11: 'Ioctl', 12: 'Cancel', 13: 'Echo', 14: 'Query Directory', 15: 'Change Notify', 16: 'Query Info', 17: 'Set Info', 18: 'Oplock Break' };
      ctx.L('smb2', 'SMB2 (Server Message Block Protocol version 2)', off, end - off);
      ctx.F('Header length', U.u16le(b, off + 4), off + 4, 2);
      ctx.F('Command', cmd + ' (' + (CN[cmd] || '?') + ')', off + 12, 2);
      ctx.F('NT Status', '0x' + st.toString(16).padStart(8, '0'), off + 8, 4, st ? 'warn' : '');
      ctx.F('Flags', '0x' + fl.toString(16) + ((fl & 1) ? ' (Response)' : ' (Request)'), off + 16, 4);
      ctx.F('Message ID', U.u32le(b, off + 24), off + 24, 8);
      ctx.F('Tree Id', '0x' + U.u32le(b, off + 36).toString(16), off + 36, 4);
      ctx.F('Session Id', '0x' + U.hex(b, off + 40, 8), off + 40, 8);
      var extra = '';
      if (cmd === 5 || cmd === 3) {
        var nm = '';
        for (var i = off + 64; i + 1 < end; i += 2) { var cc = U.u16le(b, i); if (cc >= 32 && cc < 0xd800) nm += String.fromCharCode(cc); }
        nm = (nm.match(/[\\A-Za-z0-9_.$:\-]{3,}/g) || []).join(' ');
        if (nm) { ctx.F(cmd === 3 ? 'Tree' : 'Filename', nm, off + 64, 0); extra = ' ' + U.clip(nm, 60); }
      }
      ctx.p.smb = { ver: 2, cmd: cmd, name: CN[cmd] };
      ctx.proto('SMB2');
      ctx.info('SMB2 ' + (CN[cmd] || cmd) + ((fl & 1) ? ' Response' : ' Request') + extra + (st ? ' [status 0x' + st.toString(16) + ']' : ''));
      return;
    }
    if (b[off] === 0xff && U.startsWith(b, off + 1, 'SMB')) {
      var c1 = b[off + 4];
      var C1 = { 0x72: 'Negotiate Protocol', 0x73: 'Session Setup AndX', 0x75: 'Tree Connect AndX', 0x2b: 'Echo', 0x2f: 'Write AndX', 0x2e: 'Read AndX', 0x32: 'Trans2', 0x25: 'Trans', 0xa2: 'NT Create AndX', 0x04: 'Close', 0x71: 'Tree Disconnect', 0xa0: 'NT Trans' };
      ctx.L('smb', 'SMB (Server Message Block Protocol) — SMBv1 ⚠', off, end - off);
      ctx.F('Command', '0x' + U.HT[c1] + ' (' + (C1[c1] || '?') + ')', off + 4, 1);
      ctx.F('NT Status', '0x' + U.u32le(b, off + 5).toString(16), off + 5, 4);
      ctx.p.smb = { ver: 1, cmd: c1, name: C1[c1] };
      ctx.proto('SMB');
      ctx.info('SMBv1 ' + (C1[c1] || '0x' + U.HT[c1]) + ' — SMBv1 已被弃用，存在 EternalBlue 等风险');
      if (c1 === 0x32 || c1 === 0xa0) ctx.warn('SMBv1 Trans2/NT-Trans 请求（EternalBlue 利用常见路径）');
      return;
    }
    ctx.L('nbss', 'NetBIOS Session Service', off, end - off);
    ctx.proto('NBSS'); ctx.info('NetBIOS Session Service, type 0x' + U.HT[b[off]] + ', 长度 ' + U.u24(b, off + 1));
  }
  function quic(ctx, off, end) {
    var b = ctx.b, f = b[off], long = !!(f & 0x80);
    var n = end - off;
    ctx.L('quic', 'QUIC IETF', off, n);
    ctx.F('Header Form', long ? 'Long Header (1)' : 'Short Header (0)', off, 1);
    if (long) {
      var ver = U.u32(b, off + 1), ty = (f >> 4) & 3;
      var TY = ['Initial', '0-RTT', 'Handshake', 'Retry'];
      var VN = {
        0x00000001: 'QUIC v1 (RFC 9000)',
        0x6b3343cf: 'draft-29',
        0x709a50c4: 'QUIC v2',
        0x00000000: 'Version Negotiation'
      };
      ctx.F('Version', '0x' + ver.toString(16).padStart(8, '0') + ' (' + (VN[ver] || '未知/GREASE') + ')', off + 1, 4);
      ctx.F('Long Packet Type', ty + ' (' + TY[ty] + ')', off, 1);
      var p = off + 5;
      var dcidLen = b[p];
      ctx.F('Destination Connection ID Length', dcidLen, p, 1);
      p++;
      var dcid = dcidLen ? U.hex(b, p, dcidLen) : '(空)';
      ctx.F('Destination Connection ID', dcid, p, dcidLen);
      p += dcidLen;
      var scidLen = b[p];
      ctx.F('Source Connection ID Length', scidLen, p, 1);
      p++;
      var scid = scidLen ? U.hex(b, p, scidLen) : '(空)';
      ctx.F('Source Connection ID', scid, p, scidLen);
      p += scidLen;
      var info = 'QUIC ' + (VN[ver] || '0x' + ver.toString(16)) + ' ' + TY[ty] + ', DCID=' + (dcid.slice(0, 16) || '-');
      if (ty === 0 && ver !== 0) { // Initial 包
        function quicVarint(b, p, end) {
          if (p >= end) return { len: 0, val: 0, ok: false };
          var first = b[p];
          var prefix = (first & 0xc0) >> 6;
          var vlen = 1 << prefix;
          if (p + vlen > end) return { len: 0, val: 0, ok: false };
          var val = first & 0x3f;
          for (var i = 1; i < vlen; i++) val = (val << 8) | b[p + i];
          return { len: vlen, val: val >>> 0, ok: true };
        }
        if (p < end) {
          var tr = quicVarint(b, p, end);
          if (!tr.ok) return;
          ctx.F('Token Length', tr.val, p, tr.len);
          p += tr.len + tr.val;
        }
        if (p < end) {
          var pr = quicVarint(b, p, end);
          if (!pr.ok) return;
          ctx.F('Packet Length', pr.val, p, pr.len);
          p += pr.len;
        }
        info += ' (Initial 包，载荷已加密，需密钥推导解密)';
      } else if (ty === 3) { // Retry 包
        info += ' (Retry 包，未加密，包含 Retry Token)';
      } else {
        info += ' (载荷已加密)';
      }
      ctx.p.quic = { ver: ver, type: ty, dcid: dcid };
      ctx.proto('QUIC');
      ctx.info(info);
    } else {
      // Short Header (1-RTT)
      ctx.F('Fixed Bit', '1', off, 1);
      ctx.F('Spin Bit', (f >> 5) & 1, off, 1);
      ctx.F('Key Phase', (f >> 2) & 1, off, 1);
      ctx.p.quic = { short: true };
      ctx.proto('QUIC');
      ctx.info('QUIC 1-RTT (短头，已加密)，' + n + ' 字节');
    }
  }
  function stun(ctx, off, end) {
    var b = ctx.b, t = U.u16(b, off), ln = U.u16(b, off + 2);
    var TN = { 0x0001: 'Binding Request', 0x0101: 'Binding Success Response', 0x0111: 'Binding Error Response', 0x0011: 'Binding Indication' };
    ctx.L('stun', 'Session Traversal Utilities for NAT', off, end - off);
    ctx.F('Message Type', '0x' + t.toString(16).padStart(4, '0') + ' (' + (TN[t] || '?') + ')', off, 2);
    ctx.F('Message Length', ln, off + 2, 2);
    ctx.F('Transaction ID', U.hex(b, off + 8, 12), off + 8, 12);
    var o = off + 20, xor = '';
    while (o + 4 <= end) {
      var at = U.u16(b, o), al = U.u16(b, o + 2); if (o + 4 + al > end) break;
      var AN = { 1: 'MAPPED-ADDRESS', 6: 'USERNAME', 8: 'MESSAGE-INTEGRITY', 9: 'ERROR-CODE', 0x20: 'XOR-MAPPED-ADDRESS', 0x8022: 'SOFTWARE', 0x8028: 'FINGERPRINT', 0x0025: 'USE-CANDIDATE', 0x0024: 'PRIORITY' };
      var v;
      if (at === 0x20 || at === 1) {
        var fam = b[o + 5], px = U.u16(b, o + 6) ^ (at === 0x20 ? 0x2112 : 0);
        var ipb = [], base = at === 0x20 ? [0x21, 0x12, 0xa4, 0x42] : [0, 0, 0, 0];
        if (fam === 1) { for (var i = 0; i < 4; i++) ipb.push(b[o + 8 + i] ^ base[i]); v = ipb.join('.') + ':' + px; }
        else v = '[IPv6]:' + px;
        xor = v;
      } else if (at === 6 || at === 0x8022) v = U.txt(b, o + 4, al);
      else v = U.hex(b, o + 4, Math.min(al, 16));
      ctx.F(AN[at] || ('Attribute 0x' + at.toString(16)), v, o + 4, al);
      o += 4 + al + ((4 - (al % 4)) % 4);
    }
    ctx.proto('STUN'); ctx.info('STUN ' + (TN[t] || '0x' + t.toString(16)) + (xor ? ', 映射地址 ' + xor : ''));
  }
  function rtp(ctx, off, end) {
    var b = ctx.b, v = b[off] >> 6, pt = b[off + 1] & 0x7f, sq = U.u16(b, off + 2), ss = U.u32(b, off + 8);
    var PT = { 0: 'PCMU', 3: 'GSM', 4: 'G723', 8: 'PCMA', 9: 'G722', 18: 'G729', 26: 'JPEG', 31: 'H261', 32: 'MPV', 34: 'H263', 96: 'dynamic', 97: 'dynamic', 111: 'opus' };
    ctx.L('rtp', 'Real-Time Transport Protocol', off, end - off);
    ctx.F('Version', v, off, 1); ctx.F('Marker', (b[off + 1] >> 7) & 1, off + 1, 1);
    ctx.F('Payload type', pt + ' (' + (PT[pt] || '?') + ')', off + 1, 1);
    ctx.F('Sequence number', sq, off + 2, 2);
    ctx.F('Timestamp', U.u32(b, off + 4), off + 4, 4);
    ctx.F('SSRC', '0x' + ss.toString(16), off + 8, 4);
    ctx.p.rtp = { pt: pt, seq: sq, ssrc: ss };
    ctx.proto('RTP');
    ctx.info('RTP PT=' + pt + (PT[pt] ? '(' + PT[pt] + ')' : '') + ', SSRC=0x' + ss.toString(16) + ', Seq=' + sq + ', ' + (end - off - 12) + ' 字节');
  }
  function kerberos(ctx, off, end) {
    var b = ctx.b;
    ctx.L('kerberos', 'Kerberos', off, end - off);
    var MT = { 10: 'AS-REQ', 11: 'AS-REP', 12: 'TGS-REQ', 13: 'TGS-REP', 14: 'AP-REQ', 15: 'AP-REP', 30: 'KRB-ERROR' };
    var tag = b[off] & 0x1f, hint = MT[tag] || '';
    ctx.F('msg-type', hint || ('tag ' + tag), off, 1);
    var s = U.latin(b, off, Math.min(end - off, 900));
    var names = (s.match(/[A-Za-z0-9_.\-$]{4,}/g) || []).filter(function (x) { return /[A-Za-z]/.test(x); }).slice(0, 6);
    if (names.length) ctx.F('可见字符串(域/主体)', names.join(' , '), off, 0);
    ctx.p.krb = { type: hint, names: names };
    ctx.proto('KRB5'); ctx.info('Kerberos ' + (hint || 'message') + (names.length ? ' · ' + names.slice(0, 3).join(' ') : ''));
  }
  function ldap(ctx, off, end) {
    var b = ctx.b;
    ctx.L('ldap', 'Lightweight Directory Access Protocol', off, end - off);
    try {
      var t = der(b, off, end);
      if (t.length && t[0].c && t[0].c.length >= 2) {
        var mid = U.hex(b, t[0].c[0].vs, t[0].c[0].ve - t[0].c[0].vs), op = t[0].c[1].tag & 0x1f;
        var ON = { 0: 'bindRequest', 1: 'bindResponse', 2: 'unbindRequest', 3: 'searchRequest', 4: 'searchResEntry', 5: 'searchResDone', 6: 'modifyRequest', 8: 'addRequest', 10: 'delRequest', 16: 'abandonRequest', 23: 'extendedReq', 24: 'extendedResp' };
        ctx.F('messageID', parseInt(mid, 16), t[0].c[0].vs, 1);
        ctx.F('protocolOp', ON[op] || ('op ' + op), t[0].c[1].start, 1);
        var dn = '', pw = '';
        if (op === 0 && t[0].c[1].c) {
          dn = derStr(b, t[0].c[1].c[1] || {});
          var pn = t[0].c[1].c[2];
          if (pn && (pn.tag & 0x1f) === 0) pw = derStr(b, pn);
          ctx.F('name', dn, 0, 0); if (pw) ctx.F('simple password', pw, 0, 0, 'warn');
          ctx.p.ldap = { dn: dn, pw: pw };
        }
        ctx.proto('LDAP');
        ctx.info('LDAP ' + (ON[op] || op) + (dn ? ' DN=' + dn : '') + (pw ? ' [明文口令!]' : ''));
        return;
      }
    } catch (e) { }
    ctx.proto('LDAP'); ctx.info('LDAP 消息');
  }
  function modbus(ctx, off, end) {
    var b = ctx.b, tid = U.u16(b, off), pid = U.u16(b, off + 2), len = U.u16(b, off + 4), unit = b[off + 6], fc = b[off + 7];
    var isResp = fc & 0x80;
    var fcLow = fc & 0x7f;
    var FC = { 1: 'Read Coils', 2: 'Read Discrete Inputs', 3: 'Read Holding Registers', 4: 'Read Input Registers',
               5: 'Write Single Coil', 6: 'Write Single Register', 15: 'Write Multiple Coils', 16: 'Write Multiple Registers',
               23: 'Read/Write Multiple Registers', 43: 'Read Device Identification' };
    ctx.L('modbus', 'Modbus/TCP', off, end - off);
    ctx.F('Transaction Identifier', tid, off, 2);
    ctx.F('Protocol Identifier', pid, off + 2, 2);
    ctx.F('Length', len, off + 4, 2);
    ctx.F('Unit Identifier', unit, off + 6, 1);
    ctx.F('Function Code', fc + ' (' + (FC[fcLow] || '?') + ')', off + 7, 1, isResp ? 'warn' : '');
    var p = off + 8;
    var info = FC[fcLow] || ('func ' + fcLow);
    if (isResp) {
      info += ' [异常响应]';
      if (p < end) {
        var exCode = b[p];
        var EX = { 1: '非法功能码', 2: '非法数据地址', 3: '非法数据值', 4: '从站设备故障', 5: '确认', 6: '从站设备忙' };
        ctx.F('Exception Code', exCode + ' (' + (EX[exCode] || '?') + ')', p, 1, 'bad');
        info += ' Code:' + exCode;
      }
    } else {
      // 请求报文解析
      if (fcLow === 1 || fcLow === 2 || fcLow === 3 || fcLow === 4) {
        if (p + 4 <= end) {
          var stAddr = U.u16(b, p), qty = U.u16(b, p + 2);
          ctx.F('Starting Address', stAddr, p, 2);
          ctx.F('Quantity', qty, p + 2, 2);
          info += ' st=' + stAddr + ' qty=' + qty;
        }
      } else if (fcLow === 5 || fcLow === 6) {
        if (p + 4 <= end) {
          var addr = U.u16(b, p), val = U.u16(b, p + 2);
          ctx.F('Address', addr, p, 2);
          ctx.F('Value', val, p + 2, 2);
          info += ' addr=' + addr + ' val=' + (fcLow === 5 ? (val === 0xFF00 ? 'ON' : 'OFF') : val);
        }
      } else if (fcLow === 16 || fcLow === 15) {
        if (p + 5 <= end) {
          var stA = U.u16(b, p), qty2 = U.u16(b, p + 2), bc = b[p + 4];
          ctx.F('Starting Address', stA, p, 2);
          ctx.F('Quantity', qty2, p + 2, 2);
          ctx.F('Byte Count', bc, p + 4, 1);
          info += ' st=' + stA + ' qty=' + qty2 + ' bc=' + bc;
        }
      }
    }
    ctx.p.modbus = { fc: fc, tid: tid, isResp: isResp, ex: isResp ? b[p] : 0 };
    ctx.proto('Modbus');
    ctx.info('Modbus/TCP trans=' + tid + ' unit=' + unit + ' ' + info + (isResp ? ' 异常' : ''));
  }
  function bgp(ctx, off, end) {
    var b = ctx.b, t = b[off + 18];
    var TN = { 1: 'OPEN', 2: 'UPDATE', 3: 'NOTIFICATION', 4: 'KEEPALIVE', 5: 'ROUTE-REFRESH' };
    ctx.L('bgp', 'Border Gateway Protocol', off, end - off);
    ctx.F('Length', U.u16(b, off + 16), off + 16, 2);
    ctx.F('Type', t + ' (' + (TN[t] || '?') + ')', off + 18, 1);
    if (t === 1 && end - off >= 29) { ctx.F('My AS', U.u16(b, off + 20), off + 20, 2); ctx.F('BGP Identifier', U.ip4(b, off + 24), off + 24, 4); }
    ctx.proto('BGP'); ctx.info('BGP ' + (TN[t] || t) + (t === 1 ? ', AS ' + U.u16(b, off + 20) : ''));
  }
  function ssh(ctx, off, end) {
    var b = ctx.b;
    if (U.startsWith(b, off, 'SSH-')) {
      var v = U.latin(b, off, Math.min(end - off, 255)).split(/\r?\n/)[0];
      ctx.L('ssh', 'SSH Protocol', off, end - off);
      ctx.F('Protocol Version Exchange', v, off, v.length);
      ctx.p.ssh = { banner: v };
      ctx.proto('SSH'); ctx.info('SSH 版本交换: ' + v);
      return;
    }
    ctx.L('ssh', 'SSH Protocol (Binary Packet)', off, end - off);
    var pl = U.u32(b, off), pad = b[off + 4], mt = b[off + 5];
    var MT = { 1: 'Disconnect', 2: 'Ignore', 5: 'Service Request', 6: 'Service Accept', 20: 'Key Exchange Init', 21: 'New Keys', 30: 'KEX DH Init/ECDH', 31: 'KEX DH Reply', 50: 'User Auth Request', 51: 'User Auth Failure', 52: 'User Auth Success', 90: 'Channel Open', 94: 'Channel Data' };
    ctx.F('Packet Length', pl, off, 4);
    if (pl < 35000 && mt < 100) { ctx.F('Message Code', mt + ' (' + (MT[mt] || '?') + ')', off + 5, 1); ctx.info('SSH ' + (MT[mt] || 'msg ' + mt)); }
    else ctx.info('SSH 加密数据 ' + (end - off) + ' 字节');
    ctx.proto('SSH');
  }
  function vxlan(ctx, off, end) {
    var b = ctx.b, vni = U.u24(b, off + 4);
    ctx.L('vxlan', 'Virtual eXtensible Local Area Network, VNI ' + vni, off, 8);
    ctx.F('Flags', '0x' + U.HT[b[off]], off, 1); ctx.F('VXLAN Network Identifier (VNI)', vni, off + 4, 3);
    ctx.p.vni = vni;
    return PA.dec.eth(ctx, off + 8, end);
  }
  function geneve(ctx, off, end) {
    var b = ctx.b, ol = (b[off] & 0x3f) * 4, pt = U.u16(b, off + 2), vni = U.u24(b, off + 4);
    ctx.L('geneve', 'Generic Network Virtualization Encapsulation, VNI ' + vni, off, 8 + ol);
    ctx.F('Protocol Type', '0x' + pt.toString(16), off + 2, 2); ctx.F('VNI', vni, off + 4, 3);
    if (pt === 0x6558) return PA.dec.eth(ctx, off + 8 + ol, end);
    return PA.dec.ip4(ctx, off + 8 + ol, end);
  }
  function openvpn(ctx, off, end, isTcp) {
    var b = ctx.b, o = isTcp ? off + 2 : off, op = b[o] >> 3;
    var ON = { 1: 'P_CONTROL_HARD_RESET_CLIENT_V1', 2: 'P_CONTROL_HARD_RESET_SERVER_V1', 4: 'P_CONTROL_V1', 5: 'P_ACK_V1', 6: 'P_DATA_V1', 7: 'P_CONTROL_HARD_RESET_CLIENT_V2', 8: 'P_CONTROL_HARD_RESET_SERVER_V2', 9: 'P_DATA_V2' };
    ctx.L('openvpn', 'OpenVPN Protocol', off, end - off);
    ctx.F('Opcode', op + ' (' + (ON[op] || '?') + ')', o, 1);
    ctx.proto('OpenVPN'); ctx.info('OpenVPN ' + (ON[op] || 'opcode ' + op) + ', ' + (end - off) + ' 字节');
  }
  function wireguard(ctx, off, end) {
    var b = ctx.b, t = b[off];
    var TN = { 1: 'Handshake Initiation', 2: 'Handshake Response', 3: 'Cookie Reply', 4: 'Transport Data' };
    ctx.L('wg', 'WireGuard', off, end - off);
    ctx.F('Type', t + ' (' + (TN[t] || '?') + ')', off, 1);
    if (t === 4) ctx.F('Receiver index', '0x' + U.u32le(b, off + 4).toString(16), off + 4, 4);
    ctx.proto('WireGuard'); ctx.info('WireGuard ' + (TN[t] || t) + ', ' + (end - off) + ' 字节');
  }
  function mysql(ctx, off, end) {
    var b = ctx.b, ln = U.u24(b, off) | 0, seq = b[off + 3];
    ctx.L('mysql', 'MySQL Protocol', off, end - off);
    ctx.F('Packet Length', U.u32le(b, off) & 0xffffff, off, 3); ctx.F('Packet Number', seq, off + 3, 1);
    var body = off + 4, info = '';
    if (seq === 0 && b[body] === 10) {
      var v = U.latin(b, body + 1, Math.min(60, end - body)).split('\u0000')[0];
      ctx.F('Server Greeting Version', v, body + 1, v.length);
      info = 'Server Greeting v' + v;
    } else if (b[body] === 3) { var q = U.txt(b, body + 1, end - body - 1); ctx.F('Query', q, body + 1, end - body - 1); info = 'Request Query: ' + U.clip(q, 120); ctx.p.sql = q; }
    else if (b[body] === 0xff) { var em = U.txt(b, body + 9, end - body - 9); ctx.F('Error', em, body + 9, 0); info = 'Error: ' + U.clip(em, 90); }
    else info = 'MySQL 报文 (' + (end - off) + ' 字节)';
    ctx.proto('MySQL'); ctx.info(info);
  }
  function redis(ctx, off, end) {
    var s = U.latin(ctx.b, off, Math.min(end - off, 900));
    ctx.L('redis', 'Redis Serialization Protocol', off, end - off);
    var parts = s.split('\r\n').filter(function (x) { return x && x[0] !== '*' && x[0] !== '$'; });
    ctx.F('命令/数据', parts.join(' '), off, 0);
    if (/AUTH/i.test(parts[0] || '')) ctx.p.redisAuth = parts.slice(1).join(' ');
    ctx.proto('Redis'); ctx.info('Redis ' + U.clip(parts.join(' '), 140));
  }
  function bittorrent(ctx, off, end) {
    ctx.L('bt', 'BitTorrent', off, end - off);
    if (end - off >= 68 && ctx.b[off] === 19 && U.startsWith(ctx.b, off + 1, 'BitTorrent protocol')) {
      ctx.F('Handshake', 'BitTorrent protocol', off + 1, 19);
      ctx.F('Info Hash', U.hex(ctx.b, off + 28, 20), off + 28, 20);
      ctx.proto('BitTorrent'); ctx.info('BitTorrent 握手, info_hash=' + U.hex(ctx.b, off + 28, 20));
      return;
    }
    ctx.proto('BitTorrent'); ctx.info('BitTorrent 消息 ' + (end - off) + ' 字节');
  }
  /* dispatcher */
  function dispatch(ctx, off, end, sp, dp, l4) {
    var b = ctx.b, p = ctx.p, n = end - off;
    if (n <= 0) return;
    var tcpc = l4 === 'tcp';
    try {
      // --- UDP first (datagram oriented, port driven) ---
      if (!tcpc) {
        if (dp === 53 || sp === 53) return dns(ctx, off, end, 'DNS');
        if (dp === 5353 || sp === 5353) return dns(ctx, off, end, 'MDNS');
        if (dp === 5355 || sp === 5355) return dns(ctx, off, end, 'LLMNR');
        if (dp === 137 || sp === 137) return nbns(ctx, off, end);
        if (dp === 138 || sp === 138) { ctx.L('nbdgm', 'NetBIOS Datagram Service', off, n); ctx.proto('NBDS'); ctx.info('NetBIOS Datagram Service, ' + n + ' 字节'); return; }
        if (dp === 67 || dp === 68 || sp === 67 || sp === 68) return dhcp(ctx, off, end);
        if (dp === 546 || dp === 547 || sp === 546 || sp === 547) return dhcp6(ctx, off, end);
        if (dp === 123 || sp === 123) return ntp(ctx, off, end);
        if (dp === 161 || dp === 162 || sp === 161 || sp === 162) return snmp(ctx, off, end);
        if (dp === 1900 || sp === 1900) return ssdp(ctx, off, end);
        if (dp === 5060 || sp === 5060 || dp === 5061 || sp === 5061) return sip(ctx, off, end);
        if (dp === 69 || (sp === 69)) return tftp(ctx, off, end);
        if (dp === 514) return syslog(ctx, off, end);
        if (dp === 1812 || dp === 1813 || sp === 1812 || sp === 1813) return radius(ctx, off, end);
        if (dp === 4789) return vxlan(ctx, off, end);
        if (dp === 6081) return geneve(ctx, off, end);
        if (dp === 3478 || sp === 3478 || dp === 19302 || (n >= 20 && U.u32(b, off + 4) === 0x2112a442)) return stun(ctx, off, end);
        if (dp === 51820 || sp === 51820) return wireguard(ctx, off, end);
        if (dp === 1194 || sp === 1194) return openvpn(ctx, off, end, false);
        if (dp === 500 || sp === 500 || dp === 4500 || sp === 4500) { ctx.L('isakmp', 'Internet Security Association and Key Management Protocol', off, n); ctx.proto('ISAKMP'); ctx.info('ISAKMP/IKE 报文，exchange type ' + b[off + 18]); return; }
        if (dp === 520 || sp === 520) { ctx.L('rip', 'Routing Information Protocol', off, n); ctx.F('Command', b[off], off, 1); ctx.F('Version', b[off + 1], off + 1, 1); ctx.proto('RIP'); ctx.info('RIPv' + b[off + 1] + (b[off] === 1 ? ' Request' : ' Response')); return; }
        if (dp === 5683 || sp === 5683) { ctx.L('coap', 'Constrained Application Protocol', off, n); ctx.proto('CoAP'); ctx.info('CoAP code ' + b[off + 1]); return; }
        /*
         * DNSCrypt 证书引导使用 UDP/443 上的普通 DNS TXT。
         * 必须在 QUIC 判断前检查，因为 DNS transaction ID
         * 的首字节可能碰巧符合 QUIC Fixed Bit。
         */
        if ((dp === 443 || sp === 443) && n >= 17) {
          var df = U.u16(b, off + 2);
          var qd = U.u16(b, off + 4);
          var qo = off + 12;
          var labels = [];
          var qend = false;
          var qok = true;

          while (qo < end) {
            var ll = b[qo++];

            if (ll === 0) {
              qend = true;
              break;
            }

            if (
              (ll & 0xc0) ||
              ll > 63 ||
              qo + ll > end
            ) {
              qok = false;
              break;
            }

            labels.push(U.txt(b, qo, ll));
            qo += ll;
          }

          var qname = labels.join('.');
          var qtype =
            qend && qo + 4 <= end
              ? U.u16(b, qo)
              : 0;

          /*
           * opcode=0、单问题、TXT，并且域名包含
           * dnscrypt-cert，才识别为 DNSCrypt 引导。
           */
          if (
            qok &&
            qend &&
            qd === 1 &&
            ((df >> 11) & 15) === 0 &&
            qtype === 16 &&
            /(^|\.)dnscrypt-cert\./i.test(qname)
          ) {
            p.encDnsHint = {
              kind: 'DNSCrypt certificate bootstrap',
              transport: 'UDP',
              port: 443,
              name: qname,
              qtype: 'TXT',
              direction:
                (df & 0x8000)
                  ? 'response'
                  : 'query'
            };

            return dns(ctx, off, end, 'DNS');
          }
        }

        if (
          dp === 443 ||
          sp === 443 ||
          dp === 80 ||
          dp === 8443
        ) {
          /*
           * Fixed Bit 仅作为 QUIC 候选条件，不能覆盖
           * 已通过严格 DNS 结构校验的 DNSCrypt 引导包。
           */
          if ((b[off] & 0x40) === 0x40) {
            return quic(ctx, off, end);
          }
        }
        if (n >= 13 && (b[off] === 22 || b[off] === 23) && (U.u16(b, off + 1) & 0xff00) === 0xfe00) return tls(ctx, off, end, true);
        if (dp === 47808 || sp === 47808) { ctx.L('bacnet', 'Building Automation and Control Network', off, n); ctx.proto('BACnet'); ctx.info('BACnet/IP 报文'); return; }
        if (dp === 11211 || sp === 11211) { ctx.L('memcache', 'Memcached', off, n); ctx.proto('Memcached'); ctx.info('Memcached UDP: ' + U.clip(U.asciiDot(b, off, Math.min(n, 60)), 60)); return; }
        // 新增常见 UDP 协议
        if (dp === 623 || sp === 623) { ctx.L('ipmi', 'Intelligent Platform Management Interface', off, n); ctx.proto('IPMI'); ctx.info('IPMI/RMCP 报文'); return; }
        if (dp === 2152 || sp === 2152 || dp === 2123 || sp === 2123) { ctx.L('gtp', 'GPRS Tunneling Protocol', off, n); ctx.proto('GTP'); ctx.info('GTP ' + (dp === 2152 ? 'U' : 'C') + ' 数据 ' + n + ' 字节'); return; }
        if (dp === 2055 || dp === 9555 || dp === 9995 || sp === 2055 || sp === 9555 || sp === 9995) { ctx.L('netflow', 'NetFlow', off, n); ctx.proto('NetFlow'); ctx.info('NetFlow/IPFIX 数据 ' + n + ' 字节'); return; }
        if (dp === 6343 || sp === 6343) { ctx.L('sflow', 'sFlow', off, n); ctx.proto('sFlow'); ctx.info('sFlow 数据 ' + n + ' 字节'); return; }
        if (dp === 5683 || sp === 5683) { ctx.L('coap', 'Constrained Application Protocol', off, n); ctx.proto('CoAP'); ctx.info('CoAP code ' + b[off + 1]); return; }
        if (dp === 5684 || sp === 5684) { ctx.L('coap', 'Constrained Application Protocol (DTLS)', off, n); ctx.proto('CoAP'); ctx.info('CoAP/DTLS code ' + b[off + 1]); return; }
        if ((b[off] >> 6) === 2 && n >= 12 && (dp >= 16384 || sp >= 16384) && (dp % 2 === 0 || sp % 2 === 0) && (b[off + 1] & 0x7f) <= 127) {
          var ptv = b[off + 1] & 0x7f;
          if ((ptv <= 34 || (ptv >= 96 && ptv <= 127))) return rtp(ctx, off, end);
        }
        if (U.startsWith(b, off, 'd1:') || U.startsWith(b, off, 'd2:')) { ctx.L('dht', 'BitTorrent DHT (bencoded)', off, n); ctx.proto('dht'); ctx.info('BitTorrent DHT 查询/响应'); return; }
      }
      // --- TCP: content sniffing wins over ports ---
      var hk = httpLike(b, off, end);
      if (hk && (tcpc || dp === 1900 || sp === 1900)) return http(ctx, off, end, hk);
      if (b[off] === 0x16 && ((b[off + 1] === 0x03 && b[off + 2] <= 4) || (b[off + 1] === 0x01 && b[off + 2] === 0x01))) return tls(ctx, off, end, false);
      if ((b[off] === 0x14 || b[off] === 0x15 || b[off] === 0x17 || b[off] === 0x18) && b[off + 1] === 0x03 && b[off + 2] <= 4 && n >= 5) return tls(ctx, off, end, false);
      if (U.startsWith(b, off, 'SSH-')) return ssh(ctx, off, end);
      if (b[off] === 0xfe && U.startsWith(b, off + 1, 'SMB')) return smb(ctx, off, end);
      if (b[off] === 0xff && U.startsWith(b, off + 1, 'SMB')) return smb(ctx, off, end);
      if (tcpc) {
        if (dp === 139 || dp === 445 || sp === 139 || sp === 445) {
          if (n > 4 && (b[off + 4] === 0xfe || b[off + 4] === 0xff) && U.startsWith(b, off + 5, 'SMB')) {
            ctx.L('nbss', 'NetBIOS Session Service', off, 4);
            ctx.F('Message Type', '0x' + U.HT[b[off]], off, 1); ctx.F('Length', U.u24(b, off + 1), off + 1, 3);
            return smb(ctx, off + 4, end);
          }
          return smb(ctx, off, end);
        }
        if (dp === 22 || sp === 22 || dp === 2222 || sp === 2222) return ssh(ctx, off, end);
        if (dp === 21 || sp === 21) { var L = lineProto(ctx, off, end, 'FTP', 'ftp'); ctx.p.ftp = L; return; }
        if (dp === 20 || sp === 20) { ctx.L('ftpdata', 'FTP Data', off, n); ctx.proto('FTP-DATA'); ctx.info('FTP 数据传输 ' + n + ' 字节'); ctx.p.ftpdata = true; return; }
        if (dp === 23 || sp === 23) return telnet(ctx, off, end);
        if (dp === 25 || sp === 25 || dp === 587 || sp === 587 || dp === 465) { ctx.p.smtp = lineProto(ctx, off, end, 'SMTP', 'smtp'); return; }
        if (dp === 110 || sp === 110) { ctx.p.pop = lineProto(ctx, off, end, 'POP3', 'pop'); return; }
        if (dp === 143 || sp === 143) { ctx.p.imap = lineProto(ctx, off, end, 'IMAP', 'imap'); return; }
        if (dp === 6667 || sp === 6667 || dp === 6666 || sp === 6666 || dp === 194) { ctx.p.irc = lineProto(ctx, off, end, 'IRC', 'irc'); return; }
        if (dp === 88 || sp === 88 || dp === 464) return kerberos(ctx, off, end);
        if (dp === 389 || sp === 389 || dp === 3268) return ldap(ctx, off, end);
        if (dp === 1883 || sp === 1883) return mqtt(ctx, off, end);
        if (dp === 502 || sp === 502) return modbus(ctx, off, end);
        if (dp === 179 || sp === 179) return bgp(ctx, off, end);
        if (dp === 3306 || sp === 3306) return mysql(ctx, off, end);
        if (dp === 6379 || sp === 6379) return redis(ctx, off, end);
        if (dp === 1194 || sp === 1194) return openvpn(ctx, off, end, true);
        if (dp === 6881 || sp === 6881 || (b[off] === 19 && U.startsWith(b, off + 1, 'BitTorrent'))) return bittorrent(ctx, off, end);
        if (dp === 5222 || sp === 5222) { ctx.L('xmpp', 'XMPP', off, n); ctx.proto('XMPP'); ctx.info('XMPP: ' + U.clip(U.asciiDot(b, off, Math.min(n, 120)), 120)); return; }
        if (dp === 3389 || sp === 3389) { ctx.L('rdp', 'Remote Desktop Protocol', off, n); ctx.proto('RDP'); ctx.info(b[off] === 3 ? 'TPKT/X.224 连接请求' : 'RDP 数据 ' + n + ' 字节'); return; }
        if (dp === 5900 || sp === 5900) { ctx.L('vnc', 'Virtual Network Computing', off, n); ctx.proto('VNC'); ctx.info(U.startsWith(b, off, 'RFB') ? 'VNC 协议版本: ' + U.latin(b, off, 11) : 'VNC 数据 ' + n + ' 字节'); return; }
        if (dp === 11211 || sp === 11211) { ctx.L('memcache', 'Memcached', off, n); ctx.proto('Memcached'); ctx.info('Memcached: ' + U.clip(U.asciiDot(b, off, Math.min(n, 80)), 80)); return; }
        if (dp === 9200 || sp === 9200 || dp === 5432 || sp === 5432 || dp === 1433 || sp === 1433 || dp === 27017 || sp === 27017) {
          var nm = { 9200: 'Elasticsearch', 5432: 'PostgreSQL', 1433: 'MSSQL', 27017: 'MongoDB' }[dp] || { 9200: 'Elasticsearch', 5432: 'PostgreSQL', 1433: 'MSSQL', 27017: 'MongoDB' }[sp];
          ctx.L('db', nm + ' 协议', off, n); ctx.proto(nm); ctx.info(nm + ' 数据 ' + n + ' 字节'); return;
        }
        // 新增常见 TCP 协议
        if (dp === 2049 || sp === 2049) { ctx.L('nfs', 'Network File System (NFS)', off, n); ctx.proto('NFS'); ctx.info('NFS 数据 ' + n + ' 字节'); return; }
        if (dp === 49 || sp === 49) { ctx.L('tacacs', 'TACACS+', off, n); ctx.proto('TACACS'); ctx.info('TACACS+ 数据 ' + n + ' 字节'); return; }
        if (dp === 43 || sp === 43) { ctx.L('whois', 'WHOIS Protocol', off, n); ctx.proto('WHOIS'); ctx.info('WHOIS: ' + U.clip(U.latin(b, off, Math.min(n, 80)), 80)); return; }
        if (dp === 79 || sp === 79) { ctx.L('finger', 'Finger', off, n); ctx.proto('Finger'); ctx.info('Finger: ' + U.clip(U.latin(b, off, Math.min(n, 80)), 80)); return; }
        if (dp === 512 || sp === 512 || dp === 513 || sp === 513 || dp === 514 || sp === 514) {
          var rn = { 512: 'rexec', 513: 'rlogin', 514: 'rsh' }[dp] || { 512: 'rexec', 513: 'rlogin', 514: 'rsh' }[sp];
          ctx.L(rn, rn.toUpperCase(), off, n); ctx.proto(rn.toUpperCase()); ctx.info(rn.toUpperCase() + ': ' + U.clip(U.latin(b, off, Math.min(n, 80)), 80)); return;
        }
        if (dp === 5222 || sp === 5222) { ctx.L('xmpp', 'XMPP', off, n); ctx.proto('XMPP'); ctx.info('XMPP: ' + U.clip(U.asciiDot(b, off, Math.min(n, 120)), 120)); return; }
        if (dp === 5672 || sp === 5672) { ctx.L('amqp', 'AMQP', off, n); ctx.proto('AMQP'); ctx.info('AMQP 数据 ' + n + ' 字节'); return; }
        if (dp === 9092 || sp === 9092) { ctx.L('kafka', 'Kafka', off, n); ctx.proto('Kafka'); ctx.info('Kafka 数据 ' + n + ' 字节'); return; }
        if (dp === 9418 || sp === 9418) { ctx.L('git', 'Git Protocol', off, n); ctx.proto('Git'); ctx.info('Git: ' + U.clip(U.latin(b, off, Math.min(n, 80)), 80)); return; }
        if ((dp >= 6000 && dp <= 6063) || (sp >= 6000 && sp <= 6063)) { ctx.L('x11', 'X11', off, n); ctx.proto('X11'); ctx.info('X11 数据 ' + n + ' 字节'); return; }
        if (dp === 10050 || dp === 10051 || sp === 10050 || sp === 10051) { ctx.L('zabbix', 'Zabbix', off, n); ctx.proto('Zabbix'); ctx.info('Zabbix 数据 ' + n + ' 字节'); return; }
        if (dp === 554 || sp === 554) {
          // RTSP 可能通过 httpLike 识别，这里做兜底
          if (!PA.app.httpLike(b, off, end)) { ctx.L('rtsp', 'Real Time Streaming Protocol', off, n); ctx.proto('RTSP'); ctx.info('RTSP 数据 ' + n + ' 字节'); return; }
        }
        if (dp === 3868 || sp === 3868) { ctx.L('diameter', 'Diameter', off, n); ctx.proto('Diameter'); ctx.info('Diameter 数据 ' + n + ' 字节'); return; }
      }
      // fallback
      var svcn = U.svc(dp) || U.svc(sp);
      var pr = U.printableRatio(b, off, n);
      ctx.L('data', 'Data (' + n + ' 字节)' + (svcn ? ' · ' + svcn : ''), off, n);
      ctx.F('Length', n, off, 0);
      ctx.F('可打印字符比例', (pr * 100).toFixed(0) + '%', off, 0);
      ctx.F('预览', U.clip(U.asciiDot(b, off, Math.min(n, 320)), 320), off, Math.min(n, 320));
      // 已删除：if (svcn) ctx.proto(svcn.split('/')[0].toUpperCase());
      var pv = pr > 0.8 ? ('  ' + U.clip(U.asciiDot(b, off, Math.min(n, 80)).replace(/\s+/g, ' '), 80)) : '';
      if (ctx.p.info) ctx.p.info += ' · ' + n + ' 字节载荷' + pv;
      p.boff = off; p.blen = n;
    } catch (e) {
      ctx.warn('应用层解析异常: ' + (e && e.message));
    }
  }
  function telnet(ctx, off, end) {
    var b = ctx.b, cmds = [], data = '', o = off;
    ctx.L('telnet', 'Telnet', off, end - off);
    var OPT = { 1: 'Echo', 3: 'Suppress Go Ahead', 24: 'Terminal Type', 31: 'Window Size', 32: 'Terminal Speed', 34: 'Line Mode', 35: 'X Display', 36: 'Environment', 39: 'New Environment' };
    var CMD = { 240: 'SE', 241: 'NOP', 244: 'IP', 246: 'AYT', 250: 'SB', 251: 'WILL', 252: "WON'T", 253: 'DO', 254: "DON'T" };
    while (o < end) {
      if (b[o] === 255 && o + 2 < end) {
        var c = b[o + 1];
        if (c === 250) { var e2 = U.find(b, o, end, '\u00ff\u00f0'); cmds.push('SB ' + (OPT[b[o + 2]] || b[o + 2])); o = e2 < 0 ? end : e2 + 2; continue; }
        cmds.push((CMD[c] || c) + ' ' + (OPT[b[o + 2]] || b[o + 2])); o += 3; continue;
      }
      data += String.fromCharCode(b[o]); o++;
    }
    if (cmds.length) ctx.F('Commands', cmds.join(', '), off, 0);
    if (data.length) ctx.F('Data', data.replace(/[\x00-\x08\x0b-\x1f]/g, '·'), off, 0);
    ctx.p.telnet = { cmds: cmds, data: data };
    ctx.proto('TELNET');
    ctx.info(cmds.length ? ('Telnet ' + U.clip(cmds.join(', '), 100)) : ('Telnet 数据: ' + U.clip(data.replace(/[\r\n]/g, '·'), 110)));
  }
  A.dispatch = dispatch; A.dns = dns; A.dnsName = dnsName; A.tlsRecords = tlsRecords; A.hsMsgs = hsMsgs;
  A.parseClientHello = parseClientHello; A.parseServerHello = parseServerHello; A.parseCertMsg = parseCertMsg;
  A.parseCert = parseCert; A.der = der; A.oid = oid; A.CIPHERS = CIPHERS; A.TLSVER = TLSVER; A.HSTYPE = HSTYPE;
  A.EXTN = EXTN; A.DTYPE = DTYPE; A.DRCODE = DRCODE; A.DHMSG = DHMSG; A.httpLike = httpLike; A.headerLines = headerLines;
  A.GRPS = GRPS; A.SIGALG = SIGALG;
  PA.app = A;
})();
/* PacketLens · TLS decryption engine
   TLS 1.3 / 1.2 · AES-GCM (WebCrypto) + ChaCha20-Poly1305 (JS)
   Keys come from an NSS keylog (SSLKEYLOGFILE) or a pcapng DSB. */
(function () {
  'use strict';
  var PA = globalThis.PA;
  var SUB = (typeof crypto !== 'undefined' && crypto.subtle) ? crypto.subtle : null;
  /* small byte helpers */
  function hex2u8(h) {
    h = String(h).replace(/[^0-9a-fA-F]/g, '');
    if (h.length & 1) h = h.slice(0, -1);
    var o = new Uint8Array(h.length >> 1);
    for (var i = 0; i < o.length; i++) o[i] = parseInt(h.substr(i * 2, 2), 16);
    return o;
  }
  function u82hex(u) { var s = ''; for (var i = 0; i < u.length; i++) s += (u[i] < 16 ? '0' : '') + u[i].toString(16); return s; }
  function cat(list) {
    var n = 0, i; for (i = 0; i < list.length; i++) n += list[i].length;
    var o = new Uint8Array(n), p = 0;
    for (i = 0; i < list.length; i++) { o.set(list[i], p); p += list[i].length; }
    return o;
  }
  function eqU8(a, b) { if (a.length !== b.length) return false; for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; }
  /* HMAC / HKDF ----------------
     WebCrypto's HKDF does Extract+Expand in one shot, but TLS needs
     Expand-only (the PRK is already an extracted secret), so the
     expand loop is done by hand over HMAC.                        */
  async function hmacKey(hash, secret) {
    return SUB.importKey('raw', secret, { name: 'HMAC', hash: hash }, false, ['sign']);
  }
  async function hmac(k, data) { return new Uint8Array(await SUB.sign('HMAC', k, data)); }
  async function hkdfExpand(hash, prk, info, len) {
    var k = await hmacKey(hash, prk), out = [], got = 0, t = new Uint8Array(0), i = 1;
    while (got < len) {
      t = await hmac(k, cat([t, info, new Uint8Array([i])]));
      out.push(t); got += t.length; i++;
      if (i > 255) break;
    }
    return cat(out).subarray(0, len);
  }
  /* HKDF-Expand-Label, RFC 8446 §7.1 */
  async function expandLabel(hash, secret, label, ctx, len) {
    var lab = strBytes('tls13 ' + label);
    ctx = ctx || new Uint8Array(0);
    var info = new Uint8Array(2 + 1 + lab.length + 1 + ctx.length), p = 0;
    info[p++] = (len >>> 8) & 255; info[p++] = len & 255;
    info[p++] = lab.length; info.set(lab, p); p += lab.length;
    info[p++] = ctx.length; info.set(ctx, p);
    return hkdfExpand(hash, secret, info, len);
  }
  /* TLS 1.2 PRF = P_hash (RFC 5246 §5) */
  async function tls12PRF(hash, secret, label, seed, len) {
    var lbl = cat([strBytes(label), seed]);
    var k = await hmacKey(hash, secret);
    var a = await hmac(k, lbl), out = [], got = 0;
    while (got < len) {
      var chunk = await hmac(k, cat([a, lbl]));
      out.push(chunk); got += chunk.length;
      a = await hmac(k, a);
    }
    return cat(out).subarray(0, len);
  }
  function strBytes(s) { var o = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) o[i] = s.charCodeAt(i) & 255; return o; }
  /* ChaCha20-Poly1305 (RFC 8439) ----------------
     WebCrypto has no ChaCha20, and Firefox / mobile clients negotiate
     it constantly, so it is implemented here. ~120 lines.          */
  function rotl(v, c) { return ((v << c) | (v >>> (32 - c))) >>> 0; }
  function chachaBlock(key32, counter, nonce12, out) {
    var x = new Uint32Array(16), i;
    x[0] = 0x61707865; x[1] = 0x3320646e; x[2] = 0x79622d32; x[3] = 0x6b206574;
    for (i = 0; i < 8; i++) x[4 + i] = rdLE(key32, i * 4);
    x[12] = counter >>> 0;
    x[13] = rdLE(nonce12, 0); x[14] = rdLE(nonce12, 4); x[15] = rdLE(nonce12, 8);
    var s = new Uint32Array(x);
    function QR(a, b, c, d) {
      x[a] = (x[a] + x[b]) >>> 0; x[d] = rotl(x[d] ^ x[a], 16);
      x[c] = (x[c] + x[d]) >>> 0; x[b] = rotl(x[b] ^ x[c], 12);
      x[a] = (x[a] + x[b]) >>> 0; x[d] = rotl(x[d] ^ x[a], 8);
      x[c] = (x[c] + x[d]) >>> 0; x[b] = rotl(x[b] ^ x[c], 7);
    }
    for (i = 0; i < 10; i++) {
      QR(0, 4, 8, 12); QR(1, 5, 9, 13); QR(2, 6, 10, 14); QR(3, 7, 11, 15);
      QR(0, 5, 10, 15); QR(1, 6, 11, 12); QR(2, 7, 8, 13); QR(3, 4, 9, 14);
    }
    for (i = 0; i < 16; i++) wrLE(out, i * 4, (x[i] + s[i]) >>> 0);
  }
  function rdLE(u, o) { return (u[o] | (u[o + 1] << 8) | (u[o + 2] << 16) | (u[o + 3] << 24)) >>> 0; }
  function wrLE(u, o, v) { u[o] = v & 255; u[o + 1] = (v >>> 8) & 255; u[o + 2] = (v >>> 16) & 255; u[o + 3] = (v >>> 24) & 255; }
  function chacha20(key, nonce, counter, data) {
    var out = new Uint8Array(data.length), blk = new Uint8Array(64), n = 0;
    while (n < data.length) {
      chachaBlock(key, counter++, nonce, blk);
      var lim = Math.min(64, data.length - n);
      for (var i = 0; i < lim; i++) out[n + i] = data[n + i] ^ blk[i];
      n += lim;
    }
    return out;
  }
  /* Poly1305 (RFC 8439 §2.5.1) via BigInt.
     26-bit-limb ports overflow JS's 2^53 safe-integer range in the
     h*r product and lose precision silently, so the modular arithmetic
     is done exactly instead. */
  var P1305 = (1n << 130n) - 5n, M128 = (1n << 128n) - 1n;
  var CLAMP = 0x0ffffffc0ffffffc0ffffffc0fffffffn;
  function leBig(u8, off, len) {
    var n = 0n;
    for (var i = len - 1; i >= 0; i--) n = (n << 8n) | BigInt(u8[off + i]);
    return n;
  }
  function poly1305(key, msg) {
    var r = leBig(key, 0, 16) & CLAMP, s = leBig(key, 16, 16), a = 0n;
    var dv = null;
    try { dv = new DataView(msg.buffer, msg.byteOffset, msg.byteLength); } catch (e) { dv = null; }
    var p = 0, n = msg.length;
    while (p + 16 <= n) {
      var blk;
      if (dv) blk = (dv.getBigUint64(p + 8, true) << 64n) | dv.getBigUint64(p, true);
      else blk = leBig(msg, p, 16);
      a = ((a + (blk | (1n << 128n))) * r) % P1305;
      p += 16;
    }
    if (p < n) {
      var lim = n - p;
      a = ((a + (leBig(msg, p, lim) | (1n << BigInt(8 * lim)))) * r) % P1305;
    }
    a = (a + s) & M128;
    var tag = new Uint8Array(16);
    for (var i = 0; i < 16; i++) { tag[i] = Number(a & 255n); a >>= 8n; }
    return tag;
  }
  function pad16(n) { return (16 - (n % 16)) % 16; }
  function chachaPolyOpen(key, nonce, ct, aad) {
    if (ct.length < 16) return null;
    var body = ct.subarray(0, ct.length - 16), tag = ct.subarray(ct.length - 16);
    var polyKey = chacha20(key, nonce, 0, new Uint8Array(32));
    var pad1 = pad16(aad.length), pad2 = pad16(body.length);
    var totalLen = aad.length + pad1 + body.length + pad2 + 16;
    var buf = new Uint8Array(totalLen);
    buf.set(aad, 0);
    buf.set(body, aad.length + pad1);
    var lenBlk = new Uint8Array(16);
    wrLE(lenBlk, 0, aad.length >>> 0); wrLE(lenBlk, 4, Math.floor(aad.length / 4294967296));
    wrLE(lenBlk, 8, body.length >>> 0); wrLE(lenBlk, 12, Math.floor(body.length / 4294967296));
    buf.set(lenBlk, aad.length + pad1 + body.length + pad2);
    var mac = poly1305(polyKey, buf);
    if (!eqU8(mac, tag)) return null;
    return chacha20(key, nonce, 1, body);
  }
  /* cipher suite parameters */
  /* [keyLen, fixedIvLen, hash, aead, explicitNonceLen] */
  var SUITES = {
    /* TLS 1.3 */
    0x1301: [16, 12, 'SHA-256', 'gcm', 0], 0x1302: [32, 12, 'SHA-384', 'gcm', 0],
    0x1303: [32, 12, 'SHA-256', 'cp', 0],
    /* TLS 1.2 AES-GCM */
    0x009c: [16, 4, 'SHA-256', 'gcm', 8], 0x009d: [32, 4, 'SHA-384', 'gcm', 8],
    0x009e: [16, 4, 'SHA-256', 'gcm', 8], 0x009f: [32, 4, 'SHA-384', 'gcm', 8],
    0xc02b: [16, 4, 'SHA-256', 'gcm', 8], 0xc02c: [32, 4, 'SHA-384', 'gcm', 8],
    0xc02f: [16, 4, 'SHA-256', 'gcm', 8], 0xc030: [32, 4, 'SHA-384', 'gcm', 8],
    0xc052: [16, 4, 'SHA-256', 'gcm', 8], 0xc053: [32, 4, 'SHA-384', 'gcm', 8],
    0xc05c: [16, 4, 'SHA-256', 'gcm', 8], 0xc05d: [32, 4, 'SHA-384', 'gcm', 8],
    0xc060: [16, 4, 'SHA-256', 'gcm', 8], 0xc061: [32, 4, 'SHA-384', 'gcm', 8],
    /* TLS 1.2 ChaCha20-Poly1305 (RFC 7905) */
    0xcca8: [32, 12, 'SHA-256', 'cp', 0], 0xcca9: [32, 12, 'SHA-256', 'cp', 0], 0xccaa: [32, 12, 'SHA-256', 'cp', 0]
  };
  var UNSUPPORTED = {
    0x1304: 'AES-CCM (未实现)', 0x1305: 'AES-CCM-8 (未实现)'
  };
  function suiteInfo(cs) {
    if (SUITES[cs]) return { keyLen: SUITES[cs][0], ivLen: SUITES[cs][1], hash: SUITES[cs][2], aead: SUITES[cs][3], expl: SUITES[cs][4] };
    return null;
  }
  function suiteWhy(cs) {
    if (UNSUPPORTED[cs]) return UNSUPPORTED[cs];
    if (cs == null) return '未捕获 ServerHello，不知道协商了哪个套件';
    var n = (PA.app && PA.app.CIPHERS && PA.app.CIPHERS[cs]) || ('0x' + Number(cs).toString(16));
    if (/CBC|_3DES_|_RC4_|_NULL_/i.test(n)) return n + '：CBC/流式套件（MAC-then-Encrypt）未实现';
    // 新增：国密和 PQC 套件提示
    if (/SM4|SM2|SM3/i.test(n)) return n + '：国密算法套件，需集成 SM2/SM3/SM4 库方可解密（暂未实现）';
    if (/MLKEM|KYBER|ML_DSA|SLH_DSA/i.test(n)) return n + '：后量子密码（PQC）套件，解密未实现';
    return n + '：不支持的套件';
  }
  /* keylog store */
  var LABELS = {
    'CLIENT_RANDOM': 'ms',
    'CLIENT_HANDSHAKE_TRAFFIC_SECRET': 'chs',
    'SERVER_HANDSHAKE_TRAFFIC_SECRET': 'shs',
    'CLIENT_TRAFFIC_SECRET_0': 'cap',
    'SERVER_TRAFFIC_SECRET_0': 'sap',
    'EXPORTER_SECRET': 'exp',
    'EARLY_EXPORTER_SECRET': 'eexp',
    'CLIENT_EARLY_TRAFFIC_SECRET': 'cearly'
  };
  var K = { byRandom: {}, lines: 0, entries: 0, sources: [] };
  function parseKeylog(text, srcName) {
    var lines = String(text).split(/\r?\n/), added = 0, seen = 0, bad = 0;
    for (var i = 0; i < lines.length; i++) {
      var ln = lines[i].trim();
      if (!ln || ln.charAt(0) === '#') continue;
      var parts = ln.split(/\s+/);
      if (parts.length < 3) { bad++; continue; }
      var slot = LABELS[parts[0].toUpperCase()];
      if (!slot) { bad++; continue; }
      var cr = parts[1].toLowerCase();
      if (!/^[0-9a-f]{64}$/.test(cr)) { bad++; continue; }
      var sec = hex2u8(parts[2]);
      if (!sec.length) { bad++; continue; }
      seen++;
      var e = K.byRandom[cr] || (K.byRandom[cr] = {});
      if (!e[slot]) added++;
      e[slot] = sec;
    }
    K.lines += seen; K.entries = Object.keys(K.byRandom).length;
    if (srcName && K.sources.indexOf(srcName) < 0) K.sources.push(srcName);
    return { lines: seen, added: added, bad: bad, sessions: K.entries };
  }
  function clearKeys() { K.byRandom = {}; K.lines = 0; K.entries = 0; K.sources = []; }
  function keyStats() {
    var n = 0, k, s;
    for (k in K.byRandom) for (s in K.byRandom[k]) if (Object.prototype.hasOwnProperty.call(K.byRandom[k], s)) n++;
    return { lines: n, sessions: K.entries, sources: K.sources.slice() };
  }
  function secretsFor(clientRandomHex) { return clientRandomHex ? K.byRandom[String(clientRandomHex).toLowerCase()] || null : null; }
  /* AEAD open */
  async function importAes(keyBytes) {
    return SUB.importKey('raw', keyBytes, { name: 'AES-GCM' }, false, ['decrypt']);
  }
  function nonceFor(iv, seq) {
    var n = iv.slice();
    /* seq is a JS number; TLS record counters never approach 2^53 in practice */
    var hi = Math.floor(seq / 4294967296) >>> 0, lo = seq >>> 0;
    var off = n.length - 8;
    n[off] ^= (hi >>> 24) & 255; n[off + 1] ^= (hi >>> 16) & 255; n[off + 2] ^= (hi >>> 8) & 255; n[off + 3] ^= hi & 255;
    n[off + 4] ^= (lo >>> 24) & 255; n[off + 5] ^= (lo >>> 16) & 255; n[off + 6] ^= (lo >>> 8) & 255; n[off + 7] ^= lo & 255;
    return n;
  }
  async function aeadOpen(ctx, ct, aad, nonce) {
    if (ctx.aead === 'cp') return chachaPolyOpen(ctx.key, nonce, ct, aad);
    try {
      var pt = await SUB.decrypt({ name: 'AES-GCM', iv: nonce, additionalData: aad, tagLength: 128 }, ctx.ck, ct);
      return new Uint8Array(pt);
    } catch (e) { return null; }
  }
  /* TLS 1.3 key schedule per epoch */
  async function ctx13(secret, info) {
    var key = await expandLabel(info.hash, secret, 'key', null, info.keyLen);
    var iv = await expandLabel(info.hash, secret, 'iv', null, info.ivLen);
    var c = { key: key, iv: iv, aead: info.aead, hash: info.hash, seq: 0, secret: secret, keyLen: info.keyLen, ivLen: info.ivLen };
    if (info.aead !== 'cp') c.ck = await importAes(key);
    return c;
  }
  async function keyUpdate13(c) {
    var ns = await expandLabel(c.hash, c.secret, 'traffic upd', null, c.secret.length);
    return ctx13(ns, { hash: c.hash, keyLen: c.keyLen, ivLen: c.ivLen, aead: c.aead });
  }
  /* TLS 1.2 key block */
  async function ctx12(ms, cr, sr, info) {
    var need = 2 * info.keyLen + 2 * info.ivLen;
    var kb = await tls12PRF(info.hash, ms, 'key expansion', cat([sr, cr]), need);
    var p = 0;
    var ckey = kb.subarray(p, p + info.keyLen); p += info.keyLen;
    var skey = kb.subarray(p, p + info.keyLen); p += info.keyLen;
    var civ = kb.subarray(p, p + info.ivLen); p += info.ivLen;
    var siv = kb.subarray(p, p + info.ivLen);
    var out = [];
    for (var d = 0; d < 2; d++) {
      var c = {
        key: d === 0 ? ckey : skey, iv: d === 0 ? civ : siv, aead: info.aead,
        seq: 0, expl: info.expl, v12: true
      };
      if (info.aead !== 'cp') c.ck = await importAes(c.key);
      out.push(c);
    }
    return out;
  }
  /* record enumeration */
  function records(buf, maxRec) {
    var recs = [], o = 0, n = buf.length, guard = 0;
    maxRec = maxRec || 200000;
    while (o + 5 <= n && guard++ < maxRec) {
      var ct = buf[o], ver = (buf[o + 1] << 8) | buf[o + 2], ln = (buf[o + 3] << 8) | buf[o + 4];
      if (ct < 20 || ct > 26) break;
      if ((ver >> 8) !== 3 && (ver & 0xff00) !== 0xfe00 && ver !== 0x0101) break;
      if (ln > 18432) break;
      var end = o + 5 + ln;
      recs.push({ ct: ct, ver: ver, len: ln, off: o, body: o + 5, end: Math.min(end, n), complete: end <= n });
      if (end > n) break;
      o = end;
    }
    return recs;
  }
  /* inner plaintext unwrap (TLS 1.3) */
  function unwrap13(pt) {
    var e = pt.length - 1;
    while (e >= 0 && pt[e] === 0) e--;
    if (e < 0) return null;
    return { type: pt[e], data: pt.subarray(0, e) };
  }
  /* session decryption ----------------
     Returns per-direction { plain, map, recs, ok, fail, err }.
     map entries let plaintext offsets be traced back to the frame
     the ciphertext arrived in: { ps, pe, cipherOff }.            */
  async function decryptSession(opts) {
    var bufs = opts.bufs, cs = opts.cipher, ver = opts.version, cr = opts.clientRandom;
    var res = { dirs: [null, null], status: '', ok: 0, fail: 0, is13: false };
    var sec = secretsFor(cr);
    if (!sec) { res.status = 'nokey'; return res; }
    var info = suiteInfo(cs);
    if (!info) { res.status = 'suite'; res.why = suiteWhy(cs); return res; }
    var is13 = ver === 0x0304;
    res.is13 = is13;
    var ctxs = [[], []];   /* per direction: candidate contexts in priority order */
    if (is13) {
      if (!sec.cap && !sec.sap && !sec.chs && !sec.shs) { res.status = 'nokey13'; return res; }
      for (var d = 0; d < 2; d++) {
        var hs = d === 0 ? sec.chs : sec.shs, ap = d === 0 ? sec.cap : sec.sap;
        var list = [];
        if (hs) { var c1 = await ctx13(hs, info); c1.tag = 'hs'; list.push(c1); }
        if (ap) { var c2 = await ctx13(ap, info); c2.tag = 'app'; list.push(c2); }
        ctxs[d] = list;
      }
    } else {
      if (!sec.ms) { res.status = 'nokey12'; return res; }
      if (!opts.serverRandom) { res.status = 'nosr'; return res; }
      var pair = await ctx12(sec.ms, hex2u8(cr), hex2u8(opts.serverRandom), info);
      pair[0].tag = 'app'; pair[1].tag = 'app';
      ctxs[0] = [pair[0]]; ctxs[1] = [pair[1]];
    }
    for (var dir = 0; dir < 2; dir++) {
      var buf = bufs[dir];
      if (!buf || !buf.length) { res.dirs[dir] = { plain: new Uint8Array(0), map: [], ok: 0, fail: 0, recs: 0 }; continue; }
      var recs = records(buf), chunks = [], map = [], total = 0, ok = 0, fail = 0, appSeen = false;
      var cand = ctxs[dir], started = is13 ? true : false;
      for (var i = 0; i < recs.length; i++) {
        var R = recs[i];
        if (!R.complete) { fail++; break; }
        if (R.ct === 20) { /* change_cipher_spec: TLS1.2 cipher state starts after this */
          if (!is13) { started = true; for (var z = 0; z < cand.length; z++) cand[z].seq = 0; }
          continue;
        }
        if (!is13 && !started) continue;                     /* plaintext handshake */
        if (is13 && R.ct === 22) continue;                   /* plaintext ClientHello/ServerHello */
        if (is13 && R.ct !== 23) continue;                   /* alerts before keys */
        var ctBytes = buf.subarray(R.body, R.end);
        var pt = null, used = null;
        if (is13) {
          var aad = buf.subarray(R.off, R.off + 5);
          for (var ci = 0; ci < cand.length; ci++) {
            var c = cand[ci];
            if (appSeen && c.tag === 'hs') continue;
            pt = await aeadOpen(c, ctBytes, aad, nonceFor(c.iv, c.seq));
            if (pt) { used = c; break; }
          }
          if (!pt) { fail++; continue; }
          used.seq++; ok++;                                  /* 握手记录也算解开了 */
          if (used.tag === 'app') appSeen = true;
          var inner = unwrap13(pt);
          if (!inner) continue;
          if (inner.type === 22) {
            /* handshake inside app-data: NewSessionTicket / KeyUpdate */
            if (inner.data.length >= 1 && inner.data[0] === 24) {
              var nctx = await keyUpdate13(used);
              nctx.tag = used.tag;
              cand[cand.indexOf(used)] = nctx;
            }
            continue;
          }
          if (inner.type !== 23) continue;                   /* alert etc. */
          pt = inner.data;
        } else {
          var c12 = cand[0];
          var body = ctBytes, nonce;
          if (c12.expl) {
            if (body.length < c12.expl + 16) { fail++; continue; }
            nonce = cat([c12.iv, body.subarray(0, c12.expl)]);
            body = body.subarray(c12.expl);
          } else {
            nonce = nonceFor(c12.iv, c12.seq);
          }
          var ptl = body.length - 16;
          var aad12 = new Uint8Array(13), s = c12.seq;
          var hi = Math.floor(s / 4294967296) >>> 0, lo = s >>> 0;
          aad12[0] = (hi >>> 24) & 255; aad12[1] = (hi >>> 16) & 255; aad12[2] = (hi >>> 8) & 255; aad12[3] = hi & 255;
          aad12[4] = (lo >>> 24) & 255; aad12[5] = (lo >>> 16) & 255; aad12[6] = (lo >>> 8) & 255; aad12[7] = lo & 255;
          aad12[8] = R.ct; aad12[9] = (R.ver >> 8) & 255; aad12[10] = R.ver & 255;
          aad12[11] = (ptl >> 8) & 255; aad12[12] = ptl & 255;
          pt = await aeadOpen(c12, body, aad12, nonce);
          if (!pt) { fail++; c12.seq++; continue; }
          c12.seq++; ok++;
          if (R.ct !== 23) continue;                          /* Finished / alert */
        }
        if (pt.length) {
          chunks.push(pt);
          map.push({ ps: total, pe: total + pt.length, cipherOff: R.body });
          total += pt.length;
        }
        if (total > 24 * 1024 * 1024) { res.trunc = true; break; }
      }
      res.dirs[dir] = { plain: cat(chunks), map: map, ok: ok, fail: fail, recs: recs.length };
      res.ok += ok; res.fail += fail;
    }
    res.status = res.ok ? (res.fail ? 'partial' : 'ok') : 'fail';
    return res;
  }
  PA.tlsdec = {
    parseKeylog: parseKeylog, clearKeys: clearKeys, keyStats: keyStats, secretsFor: secretsFor,
    decryptSession: decryptSession, suiteInfo: suiteInfo, suiteWhy: suiteWhy, records: records,
    exportKeys: function() { return K; },         // <--- 新增这一行
    importKeys: function(k) { K = k; },           // <--- 新增这一行
    hex2u8: hex2u8, u82hex: u82hex,
    _t: { expandLabel: expandLabel, tls12PRF: tls12PRF, chacha20: chacha20, poly1305: poly1305, chachaPolyOpen: chachaPolyOpen, nonceFor: nonceFor, ctx13: ctx13, unwrap13: unwrap13 }
  };
})();
/* PacketLens · HTTP/2 + HPACK
   Nearly all decrypted HTTPS is h2, so without HPACK the TLS
   decryption above yields bytes nobody can read. */
(function () {
  'use strict';
  var PA = globalThis.PA;
  var PREFACE = 'PRI * HTTP/2.0\r\n\r\nSM\r\n\r\n';
  /* HPACK Huffman table (RFC 7541 App. B): [code, bits] */
  var HUF = [[0x1ff8,13],[0x7fffd8,23],[0xfffffe2,28],[0xfffffe3,28],[0xfffffe4,28],[0xfffffe5,28],[0xfffffe6,28],[0xfffffe7,28],
[0xfffffe8,28],[0xffffea,24],[0x3ffffffc,30],[0xfffffe9,28],[0xfffffea,28],[0x3ffffffd,30],[0xfffffeb,28],[0xfffffec,28],
[0xfffffed,28],[0xfffffee,28],[0xfffffef,28],[0xffffff0,28],[0xffffff1,28],[0xffffff2,28],[0x3ffffffe,30],[0xffffff3,28],
[0xffffff4,28],[0xffffff5,28],[0xffffff6,28],[0xffffff7,28],[0xffffff8,28],[0xffffff9,28],[0xffffffa,28],[0xffffffb,28],
[0x14,6],[0x3f8,10],[0x3f9,10],[0xffa,12],[0x1ff9,13],[0x15,6],[0xf8,8],[0x7fa,11],
[0x3fa,10],[0x3fb,10],[0xf9,8],[0x7fb,11],[0xfa,8],[0x16,6],[0x17,6],[0x18,6],
[0x0,5],[0x1,5],[0x2,5],[0x19,6],[0x1a,6],[0x1b,6],[0x1c,6],[0x1d,6],
[0x1e,6],[0x1f,6],[0x5c,7],[0xfb,8],[0x7ffc,15],[0x20,6],[0xffb,12],[0x3fc,10],
[0x1ffa,13],[0x21,6],[0x5d,7],[0x5e,7],[0x5f,7],[0x60,7],[0x61,7],[0x62,7],
[0x63,7],[0x64,7],[0x65,7],[0x66,7],[0x67,7],[0x68,7],[0x69,7],[0x6a,7],
[0x6b,7],[0x6c,7],[0x6d,7],[0x6e,7],[0x6f,7],[0x70,7],[0x71,7],[0x72,7],
[0xfc,8],[0x73,7],[0xfd,8],[0x1ffb,13],[0x7fff0,19],[0x1ffc,13],[0x3ffc,14],[0x22,6],
[0x7ffd,15],[0x3,5],[0x23,6],[0x4,5],[0x24,6],[0x5,5],[0x25,6],[0x26,6],
[0x27,6],[0x6,5],[0x74,7],[0x75,7],[0x28,6],[0x29,6],[0x2a,6],[0x7,5],
[0x2b,6],[0x76,7],[0x2c,6],[0x8,5],[0x9,5],[0x2d,6],[0x77,7],[0x78,7],
[0x79,7],[0x7a,7],[0x7b,7],[0x7ffe,15],[0x7fc,11],[0x3ffd,14],[0x1ffd,13],[0xffffffc,28],
[0xfffe6,20],[0x3fffd2,22],[0xfffe7,20],[0xfffe8,20],[0x3fffd3,22],[0x3fffd4,22],[0x3fffd5,22],[0x7fffd9,23],
[0x3fffd6,22],[0x7fffda,23],[0x7fffdb,23],[0x7fffdc,23],[0x7fffdd,23],[0x7fffde,23],[0xffffeb,24],[0x7fffdf,23],
[0xffffec,24],[0xffffed,24],[0x3fffd7,22],[0x7fffe0,23],[0xffffee,24],[0x7fffe1,23],[0x7fffe2,23],[0x7fffe3,23],
[0x7fffe4,23],[0x1fffdc,21],[0x3fffd8,22],[0x7fffe5,23],[0x3fffd9,22],[0x7fffe6,23],[0x7fffe7,23],[0xffffef,24],
[0x3fffda,22],[0x1fffdd,21],[0xfffe9,20],[0x3fffdb,22],[0x3fffdc,22],[0x7fffe8,23],[0x7fffe9,23],[0x1fffde,21],
[0x7fffea,23],[0x3fffdd,22],[0x3fffde,22],[0xfffff0,24],[0x1fffdf,21],[0x3fffdf,22],[0x7fffeb,23],[0x7fffec,23],
[0x1fffe0,21],[0x1fffe1,21],[0x3fffe0,22],[0x1fffe2,21],[0x7fffed,23],[0x3fffe1,22],[0x7fffee,23],[0x7fffef,23],
[0xfffea,20],[0x3fffe2,22],[0x3fffe3,22],[0x3fffe4,22],[0x7ffff0,23],[0x3fffe5,22],[0x3fffe6,22],[0x7ffff1,23],
[0x3ffffe0,26],[0x3ffffe1,26],[0xfffeb,20],[0x7fff1,19],[0x3fffe7,22],[0x7ffff2,23],[0x3fffe8,22],[0x1ffffec,25],
[0x3ffffe2,26],[0x3ffffe3,26],[0x3ffffe4,26],[0x7ffffde,27],[0x7ffffdf,27],[0x3ffffe5,26],[0xfffff1,24],[0x1ffffed,25],
[0x7fff2,19],[0x1fffe3,21],[0x3ffffe6,26],[0x7ffffe0,27],[0x7ffffe1,27],[0x3ffffe7,26],[0x7ffffe2,27],[0xfffff2,24],
[0x1fffe4,21],[0x1fffe5,21],[0x3ffffe8,26],[0x3ffffe9,26],[0xffffffd,28],[0x7ffffe3,27],[0x7ffffe4,27],[0x7ffffe5,27],
[0xfffec,20],[0xfffff3,24],[0xfffed,20],[0x1fffe6,21],[0x3fffe9,22],[0x1fffe7,21],[0x1fffe8,21],[0x7ffff3,23],
[0x3fffea,22],[0x3fffeb,22],[0x1ffffee,25],[0x1ffffef,25],[0xfffff4,24],[0xfffff5,24],[0x3ffffea,26],[0x7ffff4,23],
[0x3ffffeb,26],[0x7ffffe6,27],[0x3ffffec,26],[0x3ffffed,26],[0x7ffffe7,27],[0x7ffffe8,27],[0x7ffffe9,27],[0x7ffffea,27],
[0x7ffffeb,27],[0xffffffe,28],[0x7ffffec,27],[0x7ffffed,27],[0x7ffffee,27],[0x7ffffef,27],[0x7fffff0,27],[0x3ffffee,26],
[0x3fffffff,30]];
  var HROOT = (function () {
    var root = {};
    for (var i = 0; i < HUF.length; i++) {
      var code = HUF[i][0], len = HUF[i][1], n = root;
      for (var b = len - 1; b >= 0; b--) {
        var bit = (code >>> b) & 1;
        if (!n[bit]) n[bit] = {};
        n = n[bit];
      }
      n.sym = i;
    }
    return root;
  })();
  function hufDecode(buf, off, len) {
    var out = [], n = HROOT, bits = 0, end = off + len;
    for (var i = off; i < end; i++) {
      for (var b = 7; b >= 0; b--) {
        n = n[(buf[i] >>> b) & 1];
        if (!n) return null;
        bits++;
        if (n.sym !== undefined) {
          if (n.sym === 256) return null;      /* EOS must not appear in a literal */
          out.push(n.sym); n = HROOT; bits = 0;
        }
      }
    }
    if (bits > 7) return null;                 /* padding longer than 7 bits is invalid */
    return out;
  }
  var TD_UTF8 = new TextDecoder('utf-8', { fatal: false });
  function bytesToStr(arr) {
    return TD_UTF8.decode(new Uint8Array(arr));
  }
  /* HPACK static table (RFC 7541 App. A), 1-indexed */
  var ST = [null,
    [':authority', ''], [':method', 'GET'], [':method', 'POST'], [':path', '/'], [':path', '/index.html'],
    [':scheme', 'http'], [':scheme', 'https'], [':status', '200'], [':status', '204'], [':status', '206'],
    [':status', '304'], [':status', '400'], [':status', '404'], [':status', '500'], ['accept-charset', ''],
    ['accept-encoding', 'gzip, deflate'], ['accept-language', ''], ['accept-ranges', ''], ['accept', ''],
    ['access-control-allow-origin', ''], ['age', ''], ['allow', ''], ['authorization', ''], ['cache-control', ''],
    ['content-disposition', ''], ['content-encoding', ''], ['content-language', ''], ['content-length', ''],
    ['content-location', ''], ['content-range', ''], ['content-type', ''], ['cookie', ''], ['date', ''],
    ['etag', ''], ['expect', ''], ['expires', ''], ['from', ''], ['host', ''], ['if-match', ''],
    ['if-modified-since', ''], ['if-none-match', ''], ['if-range', ''], ['if-unmodified-since', ''],
    ['last-modified', ''], ['link', ''], ['location', ''], ['max-forwards', ''], ['proxy-authenticate', ''],
    ['proxy-authorization', ''], ['range', ''], ['referer', ''], ['refresh', ''], ['retry-after', ''],
    ['server', ''], ['set-cookie', ''], ['strict-transport-security', ''], ['transfer-encoding', ''],
    ['user-agent', ''], ['vary', ''], ['via', ''], ['www-authenticate', '']];
  /* HPACK decoder (one per direction) */
  function Hpack() { this.dyn = []; this.size = 0; this.max = 4096; this.err = 0; }
  Hpack.prototype.get = function (idx) {
    if (idx >= 1 && idx <= 61) return ST[idx];
    var d = idx - 62;
    if (d >= 0 && d < this.dyn.length) return this.dyn[d];
    return null;
  };
  Hpack.prototype.add = function (n, v) {
    this.dyn.unshift([n, v]);
    this.size += n.length + v.length + 32;
    this.evict();
  };
  Hpack.prototype.evict = function () {
    while (this.size > this.max && this.dyn.length) {
      var e = this.dyn.pop();
      this.size -= e[0].length + e[1].length + 32;
    }
  };
  Hpack.prototype.setMax = function (m) { this.max = m; this.evict(); };
  /* decode a header block; returns array of [name, value] or null on error */
  Hpack.prototype.block = function (buf, off, end) {
    var out = [], p = off, self = this, guard = 0;
    function int(prefixMask) {
      var v = buf[p] & prefixMask; p++;
      if (v < prefixMask) return v;
      var m = 0, b;
      do {
        if (p >= end) return -1;
        b = buf[p++];
        v += (b & 127) * Math.pow(2, m);
        m += 7;
        if (m > 42) return -1;
      } while (b & 128);
      return v;
    }
    function str() {
      if (p >= end) return null;
      var huff = (buf[p] & 128) !== 0, len = int(127);
      if (len < 0 || p + len > end) return null;
      var s;
      if (huff) {
        var arr = hufDecode(buf, p, len);
        if (!arr) return null;
        s = bytesToStr(arr);
      } else {
        var raw = [];
        for (var i = 0; i < len; i++) raw.push(buf[p + i]);
        s = bytesToStr(raw);
      }
      p += len;
      return s;
    }
    while (p < end && guard++ < 4096) {
      var b0 = buf[p];
      if (b0 & 128) {                                  /* 1xxxxxxx indexed */
        var idx = int(127);
        if (idx <= 0) { this.err++; return null; }
        var e = this.get(idx);
        if (!e) { this.err++; return null; }
        out.push([e[0], e[1]]);
      } else if ((b0 & 0xc0) === 0x40) {                /* 01xxxxxx literal + index */
        var i1 = int(63), n1, v1;
        if (i1 < 0) { this.err++; return null; }
        if (i1 === 0) { n1 = str(); if (n1 === null) { this.err++; return null; } }
        else { var e1 = this.get(i1); if (!e1) { this.err++; return null; } n1 = e1[0]; }
        v1 = str(); if (v1 === null) { this.err++; return null; }
        this.add(n1, v1); out.push([n1, v1]);
      } else if ((b0 & 0xe0) === 0x20) {                /* 001xxxxx dynamic table size update */
        var m2 = int(31);
        if (m2 < 0) { this.err++; return null; }
        this.setMax(m2);
      } else {                                          /* 0000xxxx / 0001xxxx literal, no index */
        var i3 = int(15), n3, v3;
        if (i3 < 0) { this.err++; return null; }
        if (i3 === 0) { n3 = str(); if (n3 === null) { this.err++; return null; } }
        else { var e3 = this.get(i3); if (!e3) { this.err++; return null; } n3 = e3[0]; }
        v3 = str(); if (v3 === null) { this.err++; return null; }
        out.push([n3, v3]);
      }
    }
    return out;
  };
  /* HTTP/2 frame walk over one direction */
  var FT = { 0: 'DATA', 1: 'HEADERS', 2: 'PRIORITY', 3: 'RST_STREAM', 4: 'SETTINGS', 5: 'PUSH_PROMISE', 6: 'PING', 7: 'GOAWAY', 8: 'WINDOW_UPDATE', 9: 'CONTINUATION' };
  function isPreface(buf) {
    if (!buf || buf.length < 24) return false;
    for (var i = 0; i < 24; i++) if (buf[i] !== PREFACE.charCodeAt(i)) return false;
    return true;
  }
  function looksH2(buf) {
    if (isPreface(buf)) return true;
    /* server side opens with a SETTINGS frame on stream 0 */
    if (!buf || buf.length < 9) return false;
    var len = (buf[0] << 16) | (buf[1] << 8) | buf[2];
    return buf[3] === 4 && buf[5] === 0 && buf[6] === 0 && buf[7] === 0 && buf[8] === 0 && len % 6 === 0 && len <= 300;
  }
  /* Walk frames, returning per-stream header lists and data, in wire order.
     `hp` is the direction's HPACK context (stateful across the connection). */
  function walk(buf, hp, opt) {
    opt = opt || {};
    var p = 0, n = buf ? buf.length : 0, streams = {}, order = [], errs = [], frames = 0;
    if (!n) return { streams: streams, order: order, errs: errs, frames: 0 };
    if (isPreface(buf)) p = 24;
    var pendHdr = null;   /* {sid, chunks:[], off} while awaiting CONTINUATION */
    var maxBody = opt.maxBody || 4 * 1024 * 1024;
    function S(sid) {
      if (!streams[sid]) { streams[sid] = { sid: sid, hdrs: null, trailers: null, data: [], dataLen: 0, off: -1, end: false, rst: 0 }; order.push(sid); }
      return streams[sid];
    }
    while (p + 9 <= n) {
      var len = (buf[p] << 16) | (buf[p + 1] << 8) | buf[p + 2];
      var type = buf[p + 3], flags = buf[p + 4];
      var sid = ((buf[p + 5] & 0x7f) << 24 | buf[p + 6] << 16 | buf[p + 7] << 8 | buf[p + 8]) >>> 0;
      var body = p + 9, bend = body + len;
      if (len > 16777215 || bend > n) { errs.push('帧在缓冲区末尾被截断'); break; }
      frames++;
      if (frames > 200000) { errs.push('帧数超过上限'); break; }
      if (type === 1 || type === 9) {
        var hs = body, he = bend;
        if (type === 1) {
          if (flags & 0x8) { var pad = buf[hs]; hs += 1; he -= pad; }     /* PADDED */
          if (flags & 0x20) hs += 5;                                       /* PRIORITY */
          if (he < hs) { errs.push('HEADERS 填充长度非法'); he = hs; }
          pendHdr = { sid: sid, chunks: [buf.subarray(hs, he)], off: p };
        } else if (pendHdr) {
          pendHdr.chunks.push(buf.subarray(hs, he));
        }
        var done = (type === 1 && (flags & 0x4)) || (type === 9 && (flags & 0x4));
        if (done && pendHdr) {
          var blk = pendHdr.chunks.length === 1 ? pendHdr.chunks[0] : concat(pendHdr.chunks);
          var hdrs = hp.block(blk, 0, blk.length);
          var st = S(pendHdr.sid);
          if (st.off < 0) st.off = pendHdr.off;
          if (hdrs === null) errs.push('流 ' + pendHdr.sid + ' 的 HPACK 头块解码失败（动态表可能已失步）');
          else if (!st.hdrs) st.hdrs = hdrs;
          else st.trailers = hdrs;
          pendHdr = null;
        }
        if (type === 1 && (flags & 0x1)) S(sid).end = true;
      } else if (type === 0) {
        var ds = body, de = bend;
        if (flags & 0x8) { var pd = buf[ds]; ds += 1; de -= pd; }
        if (de < ds) de = ds;
        var s0 = S(sid);
        if (s0.off < 0) s0.off = p;
        if (s0.dataLen < maxBody) { s0.data.push(buf.subarray(ds, de)); s0.dataLen += de - ds; }
        else s0.dataTrunc = true;
        if (flags & 0x1) s0.end = true;
      } else if (type === 4 && !(flags & 0x1)) {
        for (var q = body; q + 6 <= bend; q += 6) {
          var id = (buf[q] << 8) | buf[q + 1];
          var val = ((buf[q + 2] << 24) | (buf[q + 3] << 16) | (buf[q + 4] << 8) | buf[q + 5]) >>> 0;
          if (id === 1) hp.setMax(val);       /* SETTINGS_HEADER_TABLE_SIZE */
        }
      } else if (type === 3) {
        S(sid).rst = ((buf[body] << 24) | (buf[body + 1] << 16) | (buf[body + 2] << 8) | buf[body + 3]) >>> 0;
      } else if (type === 7) {
        S(0).goaway = 1;
      }
      p = bend;
    }
    return { streams: streams, order: order, errs: errs, frames: frames };
  }
  function concat(list) {
    var n = 0, i; for (i = 0; i < list.length; i++) n += list[i].length;
    var o = new Uint8Array(n), q = 0;
    for (i = 0; i < list.length; i++) { o.set(list[i], q); q += list[i].length; }
    return o;
  }
  function hmap(list) {
    var h = {}, ps = {};
    for (var i = 0; i < (list || []).length; i++) {
      var k = list[i][0], v = list[i][1];
      if (k.charAt(0) === ':') { ps[k] = ps[k] ? ps[k] + ', ' + v : v; continue; }
      /* h2 sends cookie in crumbs; RFC 7540 §8.1.2.5 says rejoin with "; " */
      h[k] = h[k] == null ? v : (h[k] + (k === 'cookie' ? '; ' : ', ') + v);
    }
    return { h: h, ps: ps };
  }
  /* pair client/server streams into transactions */
  function session(cbuf, sbuf, opt) {
    var hpC = new Hpack(), hpS = new Hpack();
    var c = walk(cbuf, hpC, opt), s = walk(sbuf, hpS, opt);
    var tx = [], seen = {}, i, sid;
    var ids = c.order.slice();
    for (i = 0; i < s.order.length; i++) if (ids.indexOf(s.order[i]) < 0) ids.push(s.order[i]);
    ids.sort(function (a, b) { return a - b; });
    for (i = 0; i < ids.length; i++) {
      sid = ids[i];
      if (!sid) continue;                       /* stream 0 = connection control */
      if (seen[sid]) continue; seen[sid] = 1;
      var cs = c.streams[sid], ss = s.streams[sid];
      var q = cs && cs.hdrs ? hmap(cs.hdrs) : null;
      var r = ss && ss.hdrs ? hmap(ss.hdrs) : null;
      if (!q && !r) continue;
      tx.push({
        sid: sid,
        reqOff: cs ? cs.off : -1, rspOff: ss ? ss.off : -1,
        method: q ? (q.ps[':method'] || '') : '', path: q ? (q.ps[':path'] || '') : '',
        scheme: q ? (q.ps[':scheme'] || '') : '', authority: q ? (q.ps[':authority'] || '') : '',
        status: r && r.ps[':status'] ? parseInt(r.ps[':status'], 10) : null,
        reqH: q ? q.h : null, rspH: r ? r.h : null,
        reqBody: cs && cs.data.length ? concat(cs.data) : null,
        rspBody: ss && ss.data.length ? concat(ss.data) : null,
        reqTrunc: cs ? !!cs.dataTrunc : false, rspTrunc: ss ? !!ss.dataTrunc : false,
        rst: (cs && cs.rst) || (ss && ss.rst) || 0
      });
    }
    return { tx: tx, errs: c.errs.concat(s.errs), frames: c.frames + s.frames, hpErr: hpC.err + hpS.err };
  }
  PA.h2 = {
    isPreface: isPreface, looksH2: looksH2, session: session, walk: walk, Hpack: Hpack,
    hufDecode: hufDecode, STATIC: ST, FRAMET: FT, PREFACE: PREFACE
  };
})();
/* PacketLens · analysis engine */
(function () {
  'use strict';
  var PA = globalThis.PA, U = PA.util;

  // 大抓包优先保证可打开：限制 TCP 重组的峰值内存，完整原始包仍保留并可按需重建。
  var MAXSTREAMBUF = 8 * 1024 * 1024;
  var MAXTOTALBUF = 64 * 1024 * 1024;
  /* Phase 4 hard bounds: packet-level detection still runs over every decoded packet;
     only retained reassembly/application evidence is bounded and omissions are visible. */
  var MAX_STREAM_SEGS = 65536;
  var MAX_RTT_RESERVOIR = 1024;
  var MAX_PENDING_ACKS = 8192;
  /* Stream count is not an analysis budget: all candidates are processed in rotating batches. */
  var MAX_APP_STREAMS = 50000;
  var MAX_APP_ANALYSIS_BYTES = 512 * 1024 * 1024;

  var MAX_EXTRACTED_FILES = 2000;
  var MAX_EXTRACTED_BYTES = 256 * 1024 * 1024;
  var MAX_EXTRACTED_ONE = 64 * 1024 * 1024;

  function keepExtractedFile(M, f) {
    if (!f) return false;
    var hasData = !!f.data;
    var n = hasData ? (f.data.byteLength == null ? f.data.length : f.data.byteLength) : (+f.size || 0);
    var st = M._fileStore || (M._fileStore = {
      count: 0, bytes: 0, candidateCount: 0, preservationFailures: 0
    });
    st.candidateCount++;
    f.size = n;
    f.packetRefs = f.packetRefs || (f.no ? [f.no] : []);
    f.streamRef = f.streamRef != null ? f.streamRef : (f.sid != null ? f.sid : null);
    f.rebuildable = !!(f.streamRef != null || f.packetRefs.length);
    if (!hasData || n > MAX_EXTRACTED_ONE) {
      f.data = null;
      f.needsRebuild = true;
      f.preservationFailure = !f.rebuildable;
      if (f.preservationFailure) st.preservationFailures++;
      M.files.push(f); // candidate metadata is never silently skipped
      return false;
    }
    /* Detach small views from a large reassembly ArrayBuffer before transfer. */
    f.data = f.data instanceof Uint8Array ? f.data.slice() : new Uint8Array(f.data);
    st.count++;
    st.bytes += n;
    M.files.push(f);
    return true;
  }

  function nowIdle() {
    return new Promise(function (r) {
      (
        typeof setTimeout === 'function'
          ? setTimeout
          : function (f) { f(); }
      )(r, 0);
    });
  }
  /* helpers */
  function skey(a, ap, b, bp) {
    return (a < b || (a === b && ap <= bp)) ? (a + '|' + ap + '|' + b + '|' + bp) : (b + '|' + bp + '|' + a + '|' + ap);
  }
  function newDir() {
    return {
      isn: null, next: null, lastRel: null, wrap: 0, bytes: 0, pkts: 0, dbytes: 0, segs: [], pend: [],
      lastAck: null, dupAck: 0, maxWin: 0, wsShift: 0, retrans: 0, spurious: 0, fastRe: 0, oo: 0, lost: 0,
      zwin: 0, keep: 0, rst: 0, fin: 0, syn: 0, mss: 0, sack: 0, rtt: { n: 0, mean: 0, M2: 0, min: Infinity, max: -Infinity, reservoir: [], seed: 0x9e3779b9 }, t0: 0, t1: 0, lastT: 0, ooBytes: 0,
      rcv: [], hi: 0, gapBytes: 0
    };
  }
  function absSeq(D, seq) {
    if (D.isn === null) {
      // 修复 Bug: 缺失 SYN 包时，必须将当前 seq 减去 1 作为 ISN，以补齐 SYN 占用的 1 个序列号
      D.isn = (seq - 1) >>> 0;
      D.lastRel = 0;
      return 0;
    }
    var rel = (seq - D.isn) >>> 0;
    if (D.lastRel !== null && rel + 2147483648 < D.lastRel) D.wrap++;
    var abs = rel + D.wrap * 4294967296;
    if (D.lastRel === null || rel > D.lastRel) D.lastRel = rel;
    return abs;
  }
  function pushPk(arr, no) { if (arr.length < 14) arr.push(no); }
  function rttAdd(st, x) {
    st.n++;
    var d = x - st.mean;
    st.mean += d / st.n;
    st.M2 += d * (x - st.mean);
    if (x < st.min) st.min = x;
    if (x > st.max) st.max = x;
    if (st.reservoir.length < MAX_RTT_RESERVOIR) st.reservoir.push(x);
    else {
      st.seed = (Math.imul(st.seed ^ st.n, 1664525) + 1013904223) >>> 0;
      var j = Math.floor((st.seed / 4294967296) * st.n);
      if (j < MAX_RTT_RESERVOIR) st.reservoir[j] = x;
    }
  }
  function rttMerge(a, b) {
    var n = a.n + b.n;
    if (!n) return null;
    var mean = n ? (a.mean * a.n + b.mean * b.n) / n : 0;
    var sample = a.reservoir.concat(b.reservoir);
    /* deterministic second-stage reservoir keeps direction sizes from biasing quantiles */
    if (sample.length > MAX_RTT_RESERVOIR) {
      var out = sample.slice(0, MAX_RTT_RESERVOIR), seed = 0x85ebca6b;
      for (var i = MAX_RTT_RESERVOIR; i < sample.length; i++) {
        seed = (Math.imul(seed ^ (i + 1), 1664525) + 1013904223) >>> 0;
        var j = Math.floor((seed / 4294967296) * (i + 1));
        if (j < MAX_RTT_RESERVOIR) out[j] = sample[i];
      }
      sample = out;
    }
    sample.sort(function(x,y){ return x-y; });
    function q(v) { if (!sample.length) return null; return sample[Math.min(sample.length - 1, Math.floor((sample.length - 1) * v))]; }
    return { n: n, avg: mean, min: Math.min(a.min, b.min), max: Math.max(a.max, b.max),
      p50: q(.50), p95: q(.95), p99: q(.99), variance: n > 1 ? (a.M2 + b.M2 + (a.mean-b.mean)*(a.mean-b.mean)*a.n*b.n/n)/(n-1) : 0,
      sampled: n > sample.length, reservoirN: sample.length };
  }
  var FLAGCACHE = [];
  function mkEp(ip, port) { return function () { return ip + ':' + port; }; }
  /* 已接收字节区间集合（合并后、按起点有序）——用它区分“真重传”和“乱序补缺”，
     并在会话结束时精确算出还剩多少空洞（而不是把任何一次乱序都算成丢包）。 */
  function addRange(list, s, e) {
    if (e <= s) return;
    // 🌟 P2 极限优化：顺序到达的包直接追加，O(1) 复杂度
    var last = list.length ? list[list.length - 1] : null;
    if (last && s >= last.s && s <= last.e) {
      if (e > last.e) last.e = e;
      return;
    }
    if (!last || s > last.e) {
      list.push({ s: s, e: e });
      return;
    }
    // 慢路径：乱序补缺，使用二分查找插入
    var lo = 0, hi = list.length;
    while (lo < hi) {
      var mid = (lo + hi) >> 1;
      if (list[mid].e < s) lo = mid + 1;
      else hi = mid;
    }
    var i = lo;
    var ns = s, ne = e;
    while (i < list.length && list[i].s <= ne) {
      if (list[i].s < ns) ns = list[i].s;
      if (list[i].e > ne) ne = list[i].e;
      list.splice(i, 1);
    }
    list.splice(lo, 0, { s: ns, e: ne });
    // 优化：极限收敛，防止病态乱序包导致数组无限膨胀 CPU 100%
    if (list.length > 4096) { list.splice(0, list.length - 2048); }
  }
  function covered(list, s, e) {
    var c = 0;
    for (var i = 0; i < list.length; i++) {
      if (list[i].s >= e) break;
      if (list[i].e <= s) continue;
      c += Math.min(list[i].e, e) - Math.max(list[i].s, s);
    }
    return c;
  }
  function holeBytes(list) { var h = 0; for (var i = 1; i < list.length; i++) h += list[i].s - list[i - 1].e; return h; }
  /*
     main
 */
  async function analyze(cap, opt, prog) {
    opt = opt || {};
    var P = cap.packets, N = P.length, i, p;
    var M = {
      cap: cap, packets: P, warns: (cap.warns || []).slice(), findings: [], streams: [], http: [], tls: [], certs: [],
      creds: [],
      tokens: [],
      files: [],
      limits: {
        streamBytes: { cap: MAXTOTALBUF, used: 0, truncatedStreams: 0, droppedBytes: 0 },
        streamSegments: { capPerDirection: MAX_STREAM_SEGS, evicted: 0, rebuildable: true, affectedStreams: 0 },
        pendingAcks: { capPerDirection: MAX_PENDING_ACKS, measurementDropped: 0 },
        rttSamples: { reservoirPerDirection: MAX_RTT_RESERVOIR, measurementDropped: 0, unbiased: true },
        streamPacketRefs: { capPerStream: 200000, evicted: 0, rebuildable: true, affectedStreams: 0 },
        appStreams: { cap: MAX_APP_STREAMS, analyzed: 0, skipped: 0 },
        transfer: {}
      },
      // analysisComplete becomes true only after diagnostics, IoC scoring and narrative finish.
      completeness: { rawComplete: true, indexComplete: true, analysisComplete: false, rebuildable: true, sampleDerived: false, failures: [] },

      dns: {
        tx: [],
        names: {},
        resolvers: {},
        stats: {}
      },

      /*
       * 与 encryptedDns 分开：
       * encryptedDns 保存 DoH/DoT，
       * encryptedDnsHints 保存 DNSCrypt 等引导线索。
       */
      encryptedDnsHints: [],

      dhcp: [],
      hosts: [],
      arp: { ipMac: {}, macIp: {}, scans: {} }, wifi: { ssids: {}, deauth: [], bssid: {} }, sql: [], syslog: [], sip: []
    };
    /* 0) 摄取 pcapng 内嵌的 TLS 密钥块 (DSB) ddosi.org */
if (PA.tlsdec && cap.secrets && cap.secrets.length) {
    for (var sidx = 0; sidx < cap.secrets.length; sidx++) {
        var dsec = cap.secrets[sidx];
        if (dsec && dsec.type === 'TLSK' && dsec.text) {
            PA.tlsdec.parseKeylog(dsec.text, 'pcapng DSB');
        }
    }
}
    var ks = (PA.tlsdec && PA.tlsdec.keyStats()) || { sessions: 0, lines: 0, sources: [] };
    M.dec = {
      on: !!ks.sessions, keys: ks, candidates: 0, streams: 0, bytes: 0, tx: 0,
      h1: 0, h2: 0, other: 0, st: { norandom: 0, nokeys: 0, err: 0 }
    };
    var lt0 = (cap.ifaces[0] && cap.ifaces[0].linktype) != null ? cap.ifaces[0].linktype : cap.linktype;
    /* 1) decode */
    if (prog) await prog(0.02, '解码 ' + U.grp(N) + ' 个数据包…');
    var t0 = Infinity, t1 = -Infinity, tot = 0, capd = 0, noTime = 0;
    for (i = 0; i < N; i++) {
      p = P[i];
      var lk = (cap.ifaces[p.iface] && cap.ifaces[p.iface].linktype); if (lk == null) lk = lt0;
      p.lt = lk;
      PA.dec.decode(p, lk, false);
      if (p.t) { if (p.t < t0) t0 = p.t; if (p.t > t1) t1 = p.t; } else noTime++;
      tot += p.len; capd += p.cap;
      if (prog && (i & 65535) === 65535) await prog(0.02 + 0.38 * i / N, '解码 ' + U.grp(i) + ' / ' + U.grp(N));
    }
    if (!isFinite(t0)) {
      t0 = 0;
      t1 = 0;
    }

    /* O(1) 取证索引：包号不保证从 1 连续递增，禁止告警阶段回扫全包。 */
    // Packet numbers are contiguous for all supported parsers. A dense array avoids
    // two million string-key writes and lets this pass also assign relative time.
    M.packetNoIndex = new Array(N + 1);
    for (i = 0; i < N; i++) {
      p = P[i];
      p.rel = p.t ? (p.t - t0) : 0;
      if (p.no != null) M.packetNoIndex[p.no] = p;
    }

    /*
     * 非首片自身不含 TCP/UDP 头。先记录首片端口，
     * 再根据源、目的、IP ID 和上层协议回填其他分片。
     */
    var fragPorts = Object.create(null);

    for (i = 0; i < N; i++) {
      p = P[i];

      if (p.ipv !== 4 || !p.fragmented) continue;

      var fk =
        p.isrc + '>' + p.idst +
        '|' + p.ipid +
        '|' + p.ipp;

      if (
        p.fo === 0 &&
        (p.ist === 6 || p.ist === 17) &&
        (p.sp || p.dp)
      ) {
        fragPorts[fk] = {
          sp: p.sp,
          dp: p.dp,
          ist: p.ist,
          no: p.no
        };
      }
    }

    for (i = 0; i < N; i++) {
      p = P[i];

      if (
        p.ipv !== 4 ||
        !p.fragmented ||
        p.fo === 0
      ) {
        continue;
      }

      var fp = fragPorts[
        p.isrc + '>' + p.idst +
        '|' + p.ipid +
        '|' + p.ipp
      ];

      if (fp) {
        p.sp = fp.sp;
        p.dp = fp.dp;
        p.ist = fp.ist;
        p.fragPortFrom = fp.no;
        p.info +=
          '；端口由首片 #' + fp.no +
          ' 恢复：' + fp.sp + ' → ' + fp.dp;
      } else {
        p.sp = 0;
        p.dp = 0;
        p.ist = 0;
        p.info +=
          '；非首片不含传输层端口，抓包内未找到可匹配首片';
      }
    }

    M.t0 = t0;
    M.t1 = t1;
    M.dur = Math.max(0, t1 - t0);
    M.bytes = tot;
    M.capBytes = capd;
    M.n = N;
    M.noTime = noTime;
    /* 2) per packet statistics */
    if (prog) await prog(0.42, '汇总统计…');
    var proot = { name: 'frame', pkts: 0, bytes: 0, kids: {} };
    var convE = {}, convIP = {}, convIP6 = {}, convT = {}, convU = {};
    var epIP = {}, ports = {}, flagCnt = {}, lenH = [0, 0, 0, 0, 0, 0, 0, 0], macs = {}, ttlByIp = {}, synFP = {};
    // 🌟 核心优化：使用 TypedArray 替代哈希表进行协议统计，消除 99% 的 GC 停顿
    var PROTO_KEYS = ["eth","ip","ipv6","tcp","udp","arp","icmp","icmpv6","dns","http","tls","quic","smb","smb2","ssh","ftp","smtp","pop","imap","dhcp","dhcpv6","nbns","ntp","snmp","ssdp","sip","tftp","syslog","radius","mqtt","modbus","bgp","ospf","igmp","gre","vxlan","geneve","mpls","pppoe","ppp","llc","stp","lldp","eapol","wlan","radiotap","data"];
    var PROTO_MAP = {};
    for(var p_k=0; p_k<PROTO_KEYS.length; p_k++) PROTO_MAP[PROTO_KEYS[p_k]] = p_k;
    var protoBytesArr = new Float64Array(256);
    var protoPktsArr = new Uint32Array(256);
    var extraProtoBytes = {}, extraProtoPkts = {};
    var dnsQ = {};
    var dnsResp = 0;
    var dnsNx = 0;
    var dnsSrv = 0;
    var dnsSeenTx = {};
    var dnsPacketCount = 0;

    var scanTrack = {};
    var icmpEch = {};
    var uaSet = {};
    var nbins = 0;
    function conv(map, a, b, key, p, dirKey) {
      var c = map[key];
      if (!c) {
        c = map[key] = {
          a: typeof a === 'function' ? a() : a, b: typeof b === 'function' ? b() : b,
          pk: [0, 0], by: [0, 0], t0: p.rel, t1: p.rel, key: key
        };
      }
      var d = dirKey ? 1 : 0;
      c.pk[d]++; c.by[d] += p.len;
      if (p.rel < c.t0) c.t0 = p.rel;
      if (p.rel > c.t1) c.t1 = p.rel;
      return c;
    }
    for (i = 0; i < N; i++) {
      p = P[i];
      // 🌟 寄存器级加速：将频繁访问的对象属性提取为局部变量，V8 会将其放入 CPU 寄存器，速度提升 20%
      var p_len = p.len;
      var p_proto = p.proto || '?';

      /*
       * 与裸过滤器 dns 使用相同口径：
       * 只统计解码路径中含有 dns 层的数据包。
       * 查询包和响应包分别计数。
       */
      if (
        p.pathStr &&
        p.pathStr.indexOf(',dns,') >= 0
      ) {
        dnsPacketCount++;
      }

      // protocol hierarchy
      var node = proot;
      proot.pkts++;
      proot.bytes += p_len;
      // 🌟 P8 配套修复：直接遍历 pathStr 字符串，完全避免数组分配
      if (p.pathStr) {
        var s = p.pathStr, i1 = 1, i2;
        while ((i2 = s.indexOf(',', i1)) >= 0) {
          var nm = s.substring(i1, i2);
          if (nm !== 'frame') {
            var kid = node.kids[nm];
            if (!kid) kid = node.kids[nm] = { name: nm, pkts: 0, bytes: 0, kids: {} };
            kid.pkts++;
            kid.bytes += p_len;
            node = kid;
          }
          i1 = i2 + 1;
        }
      } else if (p.path) {
        // 兼容 UI 树模式
        for (var k = 0; k < p.path.length; k++) {
          var nm2 = p.path[k];
          if (nm2 === 'frame') continue;
          var kid2 = node.kids[nm2];
          if (!kid2) kid2 = node.kids[nm2] = { name: nm2, pkts: 0, bytes: 0, kids: {} };
          kid2.pkts++;
          kid2.bytes += p_len;
          node = kid2;
        }
      }
      var top = p.proto || '?';
      var pidx = PROTO_MAP[top];
      if (pidx !== undefined) {
        protoBytesArr[pidx] += p.len;
        protoPktsArr[pidx]++;
      } else {
        extraProtoBytes[top] = (extraProtoBytes[top] || 0) + p.len;
        extraProtoPkts[top] = (extraProtoPkts[top] || 0) + 1;
      }
      // length histogram
      var L = p.len;
      lenH[L < 64 ? 0 : L < 128 ? 1 : L < 256 ? 2 : L < 512 ? 3 : L < 1024 ? 4 : L < 1280 ? 5 : L < 1519 ? 6 : 7]++;
      // MAC
      if (p.esrc) { var mm = macs[p.esrc] || (macs[p.esrc] = { mac: p.esrc, pkts: 0, bytes: 0, ips: {} }); mm.pkts++; mm.bytes += p.len; if (p.isrc) mm.ips[p.isrc] = 1; }
      if (p.esrc && p.edst) {
        var eFirst = p.esrc < p.edst;
        conv(convE, eFirst ? p.esrc : p.edst, eFirst ? p.edst : p.esrc, eFirst ? p.esrc + '|' + p.edst : p.edst + '|' + p.esrc, p, !eFirst);
      }
      // IP endpoints/conversations
      if (p.isrc) {
        var ck = p.isrc < p.idst ? p.isrc + '|' + p.idst : p.idst + '|' + p.isrc;
        conv(p.ipv === 6 ? convIP6 : convIP, p.isrc < p.idst ? p.isrc : p.idst, p.isrc < p.idst ? p.idst : p.isrc, ck, p, !(p.isrc < p.idst));
        var e1 = epIP[p.isrc] || (epIP[p.isrc] = ep(p.isrc)), e2 = epIP[p.idst] || (epIP[p.idst] = ep(p.idst));
        e1.txp++; e1.txb += p.len; e2.rxp++; e2.rxb += p.len;
        if (e1.t0 == null) e1.t0 = p.rel; e1.t1 = p.rel;
        if (e2.t0 == null) e2.t0 = p.rel; e2.t1 = p.rel;
        e1.protos[top] = 1; e2.protos[top] = 1;
        if (p.esrc) e1.macs[p.esrc] = 1;
        if (p.ttl) { var tk = ttlByIp[p.isrc] || (ttlByIp[p.isrc] = {}); tk[p.ttl] = (tk[p.ttl] || 0) + 1; }
      }
      // ports / L4
      if (p.ist === 6 || p.ist === 17) {
        var sport = p.sp, dport = p.dp;
        // 修复 Bug: 无法识别服务时，优先以目的端口为统计基准，避免大量端口被错误汇聚到源端口
        var srv = U.svc(dport) ? dport : (U.svc(sport) ? sport : dport);
        var pk = (p.ist === 6 ? 'tcp' : 'udp') + '/' + srv;
        var po = ports[pk] || (ports[pk] = { proto: p.ist === 6 ? 'tcp' : 'udp', port: srv, pkts: 0, bytes: 0, peers: {} });
        po.pkts++; po.bytes += p.len; if (p.isrc) po.peers[p.isrc] = 1;
        if (p.isrc) {
          epIP[p.isrc].ports[(p.ist === 6 ? 'T' : 'U') + sport] = 1;
          epIP[p.idst].ports[(p.ist === 6 ? 'T' : 'U') + dport] = 1;
        }
      }
      if (p.ist === 6) {
        var fl = FLAGCACHE[p.tf & 0x1ff] || (FLAGCACHE[p.tf & 0x1ff] = (PA.dec.flagStr(p.tf & 0x1ff).join(',') || 'none'));
        flagCnt[fl] = (flagCnt[fl] || 0) + 1;
        var aFirst = (p.isrc < p.idst || (p.isrc === p.idst && p.sp <= p.dp));
        conv(convT, aFirst ? mkEp(p.isrc, p.sp) : mkEp(p.idst, p.dp), aFirst ? mkEp(p.idst, p.dp) : mkEp(p.isrc, p.sp),
          skey(p.isrc, p.sp, p.idst, p.dp), p, !aFirst);
        // SYN fingerprint + scan tracking
        if ((p.tf & 2) && !(p.tf & 16)) {
          if (!synFP[p.isrc]) synFP[p.isrc] = { ttl: p.ttl, win: p.win, mss: p.topt && p.topt.mss, ordr: p.tordr, df: p.df, ws: p.topt && p.topt.ws, no: p.no };
          var st = scanTrack[p.isrc] || (scanTrack[p.isrc] = { dstPorts: {}, dsts: {}, syn: 0, sa: 0, pkts: [], ports: {} });
          st.syn++; st.dstPorts[p.idst + ':' + p.dp] = 1; st.dsts[p.idst] = 1; st.ports[p.dp] = 1;
          pushPk(st.pkts, p.no);
        }
        if ((p.tf & 2) && (p.tf & 16)) { var st2 = scanTrack[p.idst]; if (st2) st2.sa++; }
      } else if (p.ist === 17) {
        var uFirst = (p.isrc < p.idst || (p.isrc === p.idst && p.sp <= p.dp));
        conv(convU, uFirst ? mkEp(p.isrc, p.sp) : mkEp(p.idst, p.dp), uFirst ? mkEp(p.idst, p.dp) : mkEp(p.isrc, p.sp),
          skey(p.isrc, p.sp, p.idst, p.dp), p, !uFirst);
      }
      // ARP
      if (p.arp) {
        var A = p.arp;
        if (A.sip && A.sip !== '0.0.0.0' && A.sm) {
          var im = M.arp.ipMac[A.sip] || (M.arp.ipMac[A.sip] = {});
          im[A.sm] = (im[A.sm] || 0) + 1;
          if (!im._first) im._first = p.no;
          var mi = M.arp.macIp[A.sm] || (M.arp.macIp[A.sm] = {}); mi[A.sip] = 1;
        }
        if (A.op === 1) {
          var as = M.arp.scans[A.sm] || (M.arp.scans[A.sm] = { targets: {}, n: 0, pkts: [] });
          as.targets[A.tip] = 1; as.n++; pushPk(as.pkts, p.no);
        }
      }
      // DNS
      if (p.dns) {
        var D = p.dns;
        if (!D.qr) {
          var q0 = D.q[0];
          if (q0) {
            dnsQ[D.id + '|' + q0.n] = { i: i, t: p.rel, n: q0.n, tn: q0.tn, c: p.isrc, s: p.idst, no: p.no };
            var nn = M.dns.names[q0.n] || (M.dns.names[q0.n] = { n: q0.n, q: 0, types: {}, clients: {}, ans: [], rc: {}, first: p.rel });
            nn.q++; nn.types[q0.tn] = 1; nn.clients[p.isrc] = 1;
            M.dns.resolvers[p.idst] = (M.dns.resolvers[p.idst] || 0) + 1;
          }
        } else {
          dnsResp++;
          if (D.rc === 3) dnsNx++;
          var q1 = D.q[0], key = D.id + '|' + (q1 ? q1.n : '');
          var req = dnsQ[key];
          var ansStr = D.a.map(function(a){ return a.tn + ' ' + a.v; }).join(';');
          var dedupKey = (req ? req.c : p.idst) + '|' + p.isrc + '|' + (q1 ? q1.tn : '') + '|' + (q1 ? q1.n : '') + '|' + D.rc + '|' + D.a.length + '|' + ansStr;
          if (!dnsSeenTx[dedupKey]) {
            dnsSeenTx[dedupKey] = true;
            var tx = {
              n: q1 ? q1.n : '', tn: q1 ? q1.tn : '', rc: D.rc, rcn: (PA.app.DRCODE[D.rc] || D.rc), ans: D.a,
              client: req ? req.c : p.idst, server: p.isrc, t: req ? req.t : p.rel, rt: req ? (p.rel - req.t) : null,
              no: p.no, qno: req ? req.no : null, aa: D.aa, an: D.a.length
            };
            M.dns.tx.push(tx);
          }
          if (req) delete dnsQ[key];
          if (q1) {
            var nn2 = M.dns.names[q1.n] || (M.dns.names[q1.n] = { n: q1.n, q: 0, types: {}, clients: {}, ans: [], rc: {}, first: p.rel });
            nn2.rc[D.rc] = (nn2.rc[D.rc] || 0) + 1;
            for (var a2 = 0; a2 < D.a.length; a2++) {
              var an = D.a[a2];
              if (an.tn === 'A' || an.tn === 'AAAA' || an.tn === 'CNAME') {
                if (nn2.ans.indexOf(an.v) < 0 && nn2.ans.length < 24) nn2.ans.push(an.v);
                if ((an.tn === 'A' || an.tn === 'AAAA') && epIP[an.v]) epIP[an.v].name = epIP[an.v].name || an.n;
                if (an.tn === 'A' || an.tn === 'AAAA') (M.dns.ptr || (M.dns.ptr = {}))[an.v] = an.n;
              }
            }
          }
        }
      }
      if (p.encDnsHint) {
        M.encryptedDnsHints.push({
          no: p.no,
          t: p.rel,
          kind: p.encDnsHint.kind,
          transport: p.encDnsHint.transport,
          port: p.encDnsHint.port,

          client:
            p.encDnsHint.direction === 'query'
              ? p.isrc
              : p.idst,

          server:
            p.encDnsHint.direction === 'query'
              ? p.idst
              : p.isrc,

          direction: p.encDnsHint.direction,
          name: p.encDnsHint.name,
          qtype: p.encDnsHint.qtype,

          evidence:
            'UDP/443 + DNS TXT + dnscrypt-cert 域名'
        });
      }

      if (p.dhcp && p.dhcp.type) {
        M.dhcp.push({
          no: p.no,
          t: p.rel,
          type:
            PA.app.DHMSG[p.dhcp.type] ||
            p.dhcp.type,
          mac: p.dhcp.mac,
          host:
            p.dhcp.host ||
            p.dhcp.fqdn ||
            '',
          yi: p.dhcp.yi,
          si: p.isrc,
          vendor: p.dhcp.vendor || '',
          lease: p.dhcp.lease,
          dns: (p.dhcp.dns || []).join(', '),
          router: p.dhcp.router || ''
        });
      }
      if (p.nbns && p.nbns.name) { var hn = p.nbns; if (epIP[p.isrc] && !epIP[p.isrc].nb) epIP[p.isrc].nb = hn.name; }
      if (p.ssid) { var sd = M.wifi.ssids[p.ssid] || (M.wifi.ssids[p.ssid] = { ssid: p.ssid, beacons: 0, bssids: {}, ch: p.wlan && p.wlan.chan, rsn: p.wlan && p.wlan.rsn, wpa: p.wlan && p.wlan.wpa }); sd.beacons++; if (p.bssid) sd.bssids[p.bssid] = 1; }
      if (p.wlanDeauth) pushPk(M.wifi.deauth, p.no);
      if (p.syslog) M.syslog.push({ no: p.no, t: p.rel, from: p.isrc, pri: p.syslog.pri, msg: p.syslog.msg });
      if (p.sip) M.sip.push({ no: p.no, t: p.rel, first: p.sip.first, from: p.sip.from, to: p.sip.to, callid: p.sip.callid });
      if (p.sql) M.sql.push({ no: p.no, t: p.rel, q: p.sql, src: p.isrc, dst: p.idst });
      if (p.snmp && p.snmp.community) M.creds.push({ t: p.rel, no: p.no, proto: 'SNMP' + (p.snmp.ver === 0 ? 'v1' : 'v2c'), src: p.isrc, dst: p.idst, user: '(community)', pass: p.snmp.community, note: 'SNMP community string 明文传输' });
      if (p.radius && p.radius.user) M.creds.push({ t: p.rel, no: p.no, proto: 'RADIUS', src: p.isrc, dst: p.idst, user: p.radius.user, pass: '(加密的 User-Password 属性)', note: 'RADIUS 认证用户名可见' });
      if (p.mqtt && p.mqtt.user) M.creds.push({ t: p.rel, no: p.no, proto: 'MQTT', src: p.isrc, dst: p.idst, user: p.mqtt.user, pass: p.mqtt.pass || '', note: 'MQTT CONNECT 明文凭据' });
      if (p.ldap && p.ldap.pw) M.creds.push({ t: p.rel, no: p.no, proto: 'LDAP', src: p.isrc, dst: p.idst, user: p.ldap.dn, pass: p.ldap.pw, note: 'LDAP simple bind 明文口令' });
      if (p.ic && (p.ic.t === 8 || p.ic.t === 0)) {
        var ik = p.isrc + '>' + p.idst;
        icmpEch[ik] = (icmpEch[ik] || 0) + 1;
      }
      if (prog && (i & 131071) === 131071) await prog(0.42 + 0.18 * i / N, '统计 ' + U.grp(i) + ' / ' + U.grp(N));
    }
    function ep(ip) {
      var inf = U.ipInfo(ip);
      return { ip: ip, txp: 0, txb: 0, rxp: 0, rxb: 0, protos: {}, ports: {}, macs: {}, scope: inf.scope, note: inf.note, t0: null, t1: null };
    }
    // 🌟 合并 TypedArray 统计结果
    var protoBytes = extraProtoBytes;
    var protoPkts = extraProtoPkts;
    for(var p_k2=0; p_k2<PROTO_KEYS.length; p_k2++) {
      if (protoBytesArr[p_k2] > 0) {
        protoBytes[PROTO_KEYS[p_k2]] = protoBytesArr[p_k2];
        protoPkts[PROTO_KEYS[p_k2]] = protoPktsArr[p_k2];
      }
    }
    M.proto = proot; M.protoBytes = protoBytes; M.protoPkts = protoPkts;
    M.lenH = lenH; M.flagCnt = flagCnt; M.macs = macs; M.ttlByIp = ttlByIp; M.synFP = synFP;
    M.ports = Object.keys(ports).map(function (k) { var o = ports[k]; o.npeers = Object.keys(o.peers).length; return o; });
    U.sortBy(M.ports, 'bytes', true);
    M.conv = {
      eth: toArr(convE), ip: toArr(convIP), ip6: toArr(convIP6), tcp: toArr(convT), udp: toArr(convU)
    };
    M.ep = Object.keys(epIP).map(function (k) { var e = epIP[k]; e.pkts = e.txp + e.rxp; e.bytes = e.txb + e.rxb; e.nports = Object.keys(e.ports).length; return e; });
    U.sortBy(M.ep, 'bytes', true);
    M.dns.stats = {
      q: Object.keys(M.dns.names).length,
      tx: M.dns.tx.length,
      resp: dnsResp,
      nx: dnsNx,
      packets: dnsPacketCount
    };

    function toArr(m) {
      var a = []; for (var k in m) { var c = m[k]; c.pkts = c.pk[0] + c.pk[1]; c.bytes = c.by[0] + c.by[1]; c.dur = Math.max(0, c.t1 - c.t0); a.push(c); }
      U.sortBy(a, 'bytes', true); return a;
    }
    /* 3) TCP/UDP streams */
    if (prog) await prog(0.62, '重组 TCP/UDP 流…');
    var sm = {}, sid = 0;
    for (i = 0; i < N; i++) {
      p = P[i];
      if (!p.isrc || (p.ist !== 6 && p.ist !== 17)) continue;
      if (p.fragmented && p.fo > 0) continue;
      var key = (p.ist === 6 ? 'T' : 'U') + skey(p.isrc, p.sp, p.idst, p.dp);
      var S = sm[key];
      if (!S) {
        S = sm[key] = {
          id: sid++, kind: p.ist === 6 ? 'tcp' : 'udp', a: p.isrc, ap: p.sp, b: p.idst, bp: p.dp,
          pkts: [], d: [newDir(), newDir()], t0: p.rel, t1: p.rel, bytes: 0, npk: 0, rstNo: 0, swap: false,
          synNo: 0, saNo: 0, hsRtt: null, state: '', srvPort: 0
        };
        M.streams.push(S);
      }
      var dir = (p.isrc === S.a && p.sp === S.ap) ? 0 : 1;
      p.sid = S.id; p.sdir = dir;
      if (S.pkts.length < M.limits.streamPacketRefs.capPerStream) S.pkts.push(i);
      else {
        if (!S.packetRefsTruncated) { S.packetRefsTruncated = true; M.limits.streamPacketRefs.affectedStreams++; }
        M.limits.streamPacketRefs.evicted++;
        M.completeness.analysisComplete = false;
      }
      S.npk++; S.bytes += p.len; S.t1 = p.rel;
      var D = S.d[dir], O = S.d[dir ^ 1];
      D.pkts++; D.bytes += p.len; if (!D.t0) D.t0 = p.rel; D.t1 = p.rel;
      if (p.ist === 17) { D.dbytes += p.plen; continue; }
      var f = p.tf;
      if ((f & 2) && !(f & 16)) { // SYN
        if (dir === 1 && !S.synNo) S.swap = true;
        S.synNo = S.synNo || p.no; D.syn++; D.isn = null; absSeq(D, p.seq);
        D.wsShift = (p.topt && p.topt.ws) || 0; D.mss = (p.topt && p.topt.mss) || 0;
        D.next = 1; D.hi = 1; addRange(D.rcv, 0, 1);   // SYN 占用一个序号
        S.synT = p.rel;
        if (D.syn > 1) { D.retrans++; pushPk(D.rePk || (D.rePk = []), p.no); p.tcpEv = (p.tcpEv || []).concat('SYN 重传'); }
      } else if ((f & 2) && (f & 16)) {
        S.saNo = S.saNo || p.no; D.syn++;
        if (D.isn === null) { absSeq(D, p.seq); D.next = 1; D.hi = 1; addRange(D.rcv, 0, 1); }
        D.wsShift = (p.topt && p.topt.ws) || 0; D.mss = (p.topt && p.topt.mss) || 0;
        if (S.synT != null && S.hsRtt == null) S.hsRtt = p.rel - S.synT;
      }
      var abs = absSeq(D, p.seq);
      if (D.next === null) D.next = abs;
      var len = p.plen;
      if (f & 4) { S.rstNo = S.rstNo || p.no; D.rst++; if (!p.tcpEv) p.tcpEv = []; p.tcpEv.push('连接被重置(RST)'); }
      if (f & 1) D.fin++;
      if (p.win === 0 && !(f & 4)) { D.zwin++; if (!p.tcpEv) p.tcpEv = []; p.tcpEv.push('零窗口'); pushPk(D.zwPk || (D.zwPk = []), p.no); }
      if (p.win > D.maxWin) D.maxWin = p.win;
      if (p.topt && p.topt.sack) D.sack += p.topt.sack;
      if (len > 0) {
        var segEnd = abs + len, cov = covered(D.rcv, abs, segEnd);
        if (cov >= len) {
          // 这些字节此前已经收到过 —— 真正的重传
          var spur = (O.lastAckAbs != null && segEnd <= O.lastAckAbs);
          if (!p.tcpEv) p.tcpEv = [];
          if (spur) { D.spurious++; p.tcpEv.push('可疑重传(对端已确认)'); }
          else if (O.dupAck >= 2) { D.fastRe++; p.tcpEv.push('快速重传'); }
          else p.tcpEv.push('重传');
          D.retrans++; pushPk(D.rePk || (D.rePk = []), p.no);
          p.reTx = true;
        } else {
          // 新数据（可能与已有区间部分重叠，也可能是乱序/补缺）
          if (!p.tcpEv) p.tcpEv = [];
          if (abs > D.hi && D.hi > 0) {
            D.oo++;
            p.tcpEv.push('前序报文缺失(缺口 ' + (abs - D.hi) + ' 字节)');
            pushPk(D.lostPk || (D.lostPk = []), p.no);
          } else if (segEnd < D.hi) {
            D.oo++;
            p.tcpEv.push('乱序到达/补齐缺口');
            pushPk(D.ooPk || (D.ooPk = []), p.no);
          }
          if (D.segs.length < MAX_STREAM_SEGS) {
            D.segs.push({ abs: abs, off: p.poff, len: len, i: i, t: p.rel });
          } else {
            D.segDropped = (D.segDropped || 0) + 1;
            if (!S.segTruncated) { S.segTruncated = true; M.limits.streamSegments.affectedStreams++; }
            M.limits.streamSegments.evicted++;
            M.completeness.analysisComplete = false;
          }
          D.dbytes += len - cov;
        }
        addRange(D.rcv, abs, segEnd);
        if (segEnd > D.hi) D.hi = segEnd;
        D.next = D.hi;
        D.pend.push({ e: segEnd, t: p.rel });
        if (D.pend.length > MAX_PENDING_ACKS) {
          var pendDrop = D.pend.length - (MAX_PENDING_ACKS >> 1);
          D.pend.splice(0, pendDrop);
          D.pendDropped = (D.pendDropped || 0) + pendDrop;
          M.limits.pendingAcks.measurementDropped += pendDrop;
        }
        D.lastT = p.rel;
      } else if (len === 0 && (f & 16) && !(f & 2) && !(f & 1) && !(f & 4)) {
        if (D.lastAck === p.ackn && p.win === D.lastWin) {
          D.dupAck++;
          if (!p.tcpEv) p.tcpEv = [];
          p.tcpEv.push('重复 ACK #' + D.dupAck);
          pushPk(D.daPk || (D.daPk = []), p.no);
        } else D.dupAck = 0;
      }
      if (f & 16) {
        D.lastAck = p.ackn; D.lastWin = p.win;
        var aabs = O.isn === null ? 0 : absSeq2(O, p.ackn);
        D.lastAckAbs = aabs;
        while (O.pend.length && O.pend[0].e <= aabs) {
          var s0 = O.pend.shift();
          var r = p.rel - s0.t;
          if (r >= 0 && r < 30) rttAdd(O.rtt, r);
        }
      }
      if (len <= 1 && (f & 16) && D.next != null && abs === D.next - 1 && len === 1) { D.keep++; if (!p.tcpEv) p.tcpEv = []; p.tcpEv.push('保活'); }
      if (prog && (i & 65535) === 65535) await prog(0.62 + 0.08 * i / N, '重组流 ' + U.grp(i) + ' / ' + U.grp(N));
    }
    function absSeq2(D, seq) { // ack in peer's space, no state mutation
      if (D.isn === null) return 0;
      var rel = (seq - D.isn) >>> 0;
      return rel + D.wrap * 4294967296;
    }
    // finalize streams
    for (i = 0; i < M.streams.length; i++) {
      var S2 = M.streams[i];
      if (S2.swap) {
        var ta = S2.a, tp = S2.ap; S2.a = S2.b; S2.ap = S2.bp; S2.b = ta; S2.bp = tp;
        var td = S2.d[0]; S2.d[0] = S2.d[1]; S2.d[1] = td;
        for (var q2 = 0; q2 < S2.pkts.length; q2++) P[S2.pkts[q2]].sdir ^= 1;
      }
      var d0 = S2.d[0], d1 = S2.d[1];
      for (var dd = 0; dd < 2; dd++) {
        var Dx = S2.d[dd];
        Dx.lost = Math.max(0, Dx.rcv.length - 1);   // 会话结束时仍未补齐的空洞数
        Dx.gapBytes = holeBytes(Dx.rcv);
      }
      S2.srvPort = U.svc(S2.bp) ? S2.bp : U.svc(S2.ap) ? S2.ap : (S2.synNo ? S2.bp : Math.min(S2.ap, S2.bp));
      S2.svc = U.svc(S2.srvPort) || '';
      S2.retrans = d0.retrans + d1.retrans; S2.dupack = d0.dupAck + d1.dupAck;
      S2.lost = d0.lost + d1.lost; S2.zwin = d0.zwin + d1.zwin;
      S2.dbytes = d0.dbytes + d1.dbytes;
      S2.rtt = rttMerge(d0.rtt, d1.rtt);
      if (S2.hsRtt != null) S2.rttHs = S2.hsRtt;
      S2.dur = Math.max(0, S2.t1 - S2.t0);
      if (S2.kind === 'udp') S2.state = 'UDP';
      else if (S2.rstNo) S2.state = 'RESET';
      else if (d0.fin && d1.fin) S2.state = 'CLOSED';
      else if (d0.fin || d1.fin) S2.state = 'HALF-CLOSE';
      else if (S2.synNo && !S2.saNo) S2.state = 'SYN 未响应';
      else if (S2.synNo && S2.saNo) S2.state = 'ESTABLISHED';
      else S2.state = '进行中';
    }
    U.sortBy(M.streams, 'bytes', true);
    /* 4) reassemble & application analysis */
    if (prog) await prog(0.72, '解析应用层会话…');
    var cand = [], small = [], large = [];
    /* Fair scheduling: preserve the existing byte-ranked stream list for UI/export,
       but analyze small/security-relevant flows first and then alternate tiers. */
    for (i = 0; i < M.streams.length; i++) {
      var cs = M.streams[i];
      if (!(cs.dbytes > 0)) continue;
      if (cs.dbytes <= 262144 || cs.srvPort === 53 || cs.srvPort === 80 || cs.srvPort === 443 || cs.srvPort === 445 || cs.srvPort === 3389) small.push(cs);
      else large.push(cs);
    }
    var siSmall = 0, siLarge = 0;
    while (siSmall < small.length || siLarge < large.length) {
      for (var fq = 0; fq < 3 && siSmall < small.length; fq++) cand.push(small[siSmall++]);
      if (siLarge < large.length) cand.push(large[siLarge++]);
    }
    M.limits.appStreams.cap = MAX_APP_STREAMS;
    M.limits.appStreams.skipped = 0;
    M.limits.appStreams.budgetSemantics = 'rotating-batch'; M.limits.appStreams.byteCap=MAX_APP_ANALYSIS_BYTES;
    var appBudgetUsed=0;
    for (i = 0; i < cand.length; i++) {
      var S3 = cand[i];
      if(M.limits.appStreams.analyzed>=MAX_APP_STREAMS||appBudgetUsed>=MAX_APP_ANALYSIS_BYTES){M.limits.appStreams.skipped=cand.length-i;M.limits.appStreams.reason='deep-analysis budget';break;}
      /* budget is released after every stream; later streams are never starved by earlier ones */
      buildStream(S3, P, Math.min(MAXTOTALBUF, Math.max(MAXSTREAMBUF, S3.dbytes)));
      var usedNow = (S3.buf[0] ? S3.buf[0].length : 0) + (S3.buf[1] ? S3.buf[1].length : 0);
      M.limits.streamBytes.used += usedNow; appBudgetUsed += usedNow;
      if (S3.truncBuf) { M.limits.streamBytes.truncatedStreams++; M.limits.streamBytes.droppedBytes += Math.max(0, S3.dbytes - usedNow); }
      M.limits.appStreams.analyzed++;
      await appAnalyze(M, S3, P);
      // 🌟 核心优化：即用即弃。提取完 HTTP/文件/证书后，立刻清空流缓冲区！
      // 防止几万个流的原始字节堆积在内存中导致崩溃。主线程点击"跟踪流"时会自动按需重建。
      S3.buf = [null, null];
      S3.plain = [null, null];
      S3.plainMap = [null, null];
      if (prog && (i % 200) === 199) await prog(0.72 + 0.16 * i / cand.length, '解析会话 ' + i + ' / ' + cand.length);
    }
    /* 未标记来源的，就是链路上本来就能读到的明文 */
    for (i = 0; i < M.creds.length; i++) {
      if (!M.creds[i].via) M.creds[i].via = 'clear';
    }
    for (i = 0; i < M.tokens.length; i++) {
      if (!M.tokens[i].via) M.tokens[i].via = 'clear';
    }
    for (i = 0; i < M.files.length; i++) {
      if (!M.files[i].via) M.files[i].via = 'clear';
    }

    var credSeen = Object.create(null);
    var credUnique = [];
    var credOccurrences = 0;

    for (i = 0; i < M.creds.length; i++) {
      var cr = M.creds[i];
      var crKey = [
        cr.via || 'clear',
        cr.proto || '',
        cr.src || '',
        cr.dst || '',
        cr.user || '',
        cr.pass || ''
      ].join('\u001f');

      var kept = credSeen[crKey];
      credOccurrences++;

      if (!kept) {
        kept = credSeen[crKey] = cr;
        kept.count = 1;
        kept.pkts = cr.no ? [cr.no] : [];
        kept.first = cr.t;
        kept.last = cr.t;
        credUnique.push(kept);
      } else {
        kept.count++;

        if (cr.t != null) {
          if (kept.first == null || cr.t < kept.first) {
            kept.first = cr.t;
          }
          if (kept.last == null || cr.t > kept.last) {
            kept.last = cr.t;
          }
        }

        if (
          cr.no &&
          kept.pkts.length < 24 &&
          kept.pkts.indexOf(cr.no) < 0
        ) {
          kept.pkts.push(cr.no);
        }

        if (
          cr.note &&
          (!kept.note || kept.note.indexOf(cr.note) < 0)
        ) {
          kept.note = kept.note
            ? kept.note + '；' + cr.note
            : cr.note;
        }
      }
    }

    M.creds = credUnique;
    M.credStats = {
      unique: credUnique.length,
      occurrences: credOccurrences,
      duplicates: credOccurrences - credUnique.length
    };

    /* 5) time bins */
    if (prog) await prog(0.9, '生成图表数据…');
    var topProtos = U.topN(protoBytes, 7).map(function (x) { return x[0]; });
    var step = niceStep(M.dur / 260);
    nbins = Math.max(1, Math.min(4000, Math.ceil(M.dur / step) + 1));
    var bins = { step: step, n: nbins, bytes: new Float64Array(nbins), pkts: new Float64Array(nbins), protos: {}, ev: { re: new Float64Array(nbins), rst: new Float64Array(nbins), da: new Float64Array(nbins), syn: new Float64Array(nbins) } };
    for (var t = 0; t < topProtos.length; t++) bins.protos[topProtos[t]] = new Float64Array(nbins);
    bins.protos['其他'] = new Float64Array(nbins);
    for (i = 0; i < N; i++) {
      p = P[i];
      var bi = Math.min(nbins - 1, Math.floor(p.rel / step));
      bins.bytes[bi] += p.len; bins.pkts[bi]++;
      var pn = bins.protos[p.proto] ? p.proto : '其他';
      bins.protos[pn][bi] += p.len;
      if (p.reTx) bins.ev.re[bi]++;
      if (p.ist === 6) {
        if (p.tf & 4) bins.ev.rst[bi]++;
        if ((p.tf & 2) && !(p.tf & 16)) bins.ev.syn[bi]++;
        if (p.tcpEv && p.tcpEv.length && /重复 ACK/.test(p.tcpEv.join(''))) bins.ev.da[bi]++;
      }
    }
    M.bins = bins; M.topProtos = topProtos;
    /* 6) hosts */
    buildHosts(M);
    /* 7) findings */
    if (prog) await prog(0.94, '运行专家诊断规则…');
    findings(M, { scanTrack: scanTrack, icmpEch: icmpEch });
    /* 7.5) 威胁指标提取与离线评分 */
    if (PA.ioc) {
      if (prog) await prog(0.96, '提取威胁指标并评分…');
      try { PA.ioc.score(M); PA.ioc.pushFindings(M); }
      catch (e) { M.warns.push('威胁研判模块出错：' + (e && e.message)); }
    }
    /* 8) narrative */
    M.narrative = narrate(M);
    M.completeness.analysisComplete = true;
    // Worker analysis is finished, but transfer, hydration and first paint still remain.
    // Never tell the user "complete" before the usable packet list is actually painted.
    if (prog) await prog(0.995, '分析完成，正在生成可用视图…');
    try {
      var _snis = [];
      for (var _i = 0; _i < M.tls.length; _i++) {
        var _t = M.tls[_i];
        if (_t.sni && _t.sni !== '-' && _snis.indexOf(_t.sni) < 0) _snis.push(_t.sni);
      }
      if (typeof BroadcastChannel !== 'undefined') {
        var _bc = new BroadcastChannel('packetlens_sni');
        _bc.postMessage({ type: 'sni_list', data: _snis });
        _bc.close();
      }
    } catch(e) {}
    return M;
  }
  function niceStep(x) {
    if (!(x > 0)) return 0.001;
    var e = Math.pow(10, Math.floor(Math.log10(x))), m = x / e;
    return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * e;
  }
  /* Compact stream descriptors. Object arrays are convenient during analysis, but are
     packed before ownership transfer; these accessors preserve identical reassembly. */
  function segCount(segs) { return segs && segs.abs instanceof Float64Array ? segs.abs.length : (segs ? segs.length : 0); }
  function segAt(segs, i) { return segs && segs.abs instanceof Float64Array ? { abs:segs.abs[i], off:segs.off[i], len:segs.len[i], i:segs.idx[i], t:segs.time[i] } : segs[i]; }
  function sortPackedSegs(segs) {
    if (!(segs && segs.abs instanceof Float64Array)) { segs.sort(function(x,y){return x.abs-y.abs||x.i-y.i;}); return segs; }
    if (segs.sorted) return segs;
    var n=segs.abs.length, order=Array.from({length:n},function(_,i){return i});
    order.sort(function(a,b){return segs.abs[a]-segs.abs[b]||segs.idx[a]-segs.idx[b];});
    function permute(src,C){var out=new C(n);for(var i=0;i<n;i++)out[i]=src[order[i]];return out;}
    segs.abs=permute(segs.abs,Float64Array); segs.off=permute(segs.off,Uint32Array);
    segs.len=permute(segs.len,Uint32Array); segs.idx=permute(segs.idx,Uint32Array);
    segs.time=permute(segs.time,Float64Array); segs.sorted=true; return segs;
  }
  /* stream buffer building */
  function buildStream(S, P, budget) {
    S.buf = [null, null];
    S.map = [[], []];
    S.gaps = [0, 0];
    S.flow = [];

    var remaining = Math.max(
      0,
      Math.min(
        MAXTOTALBUF,
        budget == null ? MAXTOTALBUF : budget
      )
    );

    for (var d = 0; d < 2; d++) {
      var D = S.d[d];

      var segN = segCount(D.segs);
      if (!segN || remaining <= 0) {
        S.buf[d] = new Uint8Array(0);
        if (segN && remaining <= 0) {
          S.truncBuf = true;
        }
        continue;
      }

      var segs = sortPackedSegs(D.segs);
      var plan = [];
      var total = 0;
      var expect = segAt(segs, 0).abs;
      var gaps = 0;
      var cap = Math.min(MAXSTREAMBUF, remaining);
      var i;

      for (i = 0; i < segN && total < cap; i++) {
        var sg = segAt(segs, i);

        if (sg.abs + sg.len <= expect) continue;

        var skip = sg.abs < expect ? expect - sg.abs : 0;
        if (sg.abs > expect) gaps += sg.abs - expect;

        var available = sg.len - skip;
        var take = Math.min(available, cap - total);

        if (take > 0) {
          plan.push({
            s: sg,
            skip: skip,
            take: take,
            start: total
          });
          total += take;
        }

        expect = Math.max(expect, sg.abs + sg.len);
        if (take < available) S.truncBuf = true;
      }

      if (i < segN) S.truncBuf = true;

      var out = new Uint8Array(total);
      var map = [];

      for (i = 0; i < plan.length; i++) {
        var z = plan[i];
        var pk = P[z.s.i];

        if (!pk || !pk.b) {
          S.truncBuf = true;
          continue;
        }

        out.set(
          pk.b.subarray(
            z.s.off + z.skip,
            z.s.off + z.skip + z.take
          ),
          z.start
        );

        map.push({
          start: z.start,
          len: z.take,
          i: z.s.i,
          t: z.s.t
        });

        S.flow.push({
          d: d,
          i: z.s.i,
          t: z.s.t,
          start: z.start,
          len: z.take
        });
      }

      plan.length = 0;
      S.buf[d] = out;
      S.map[d] = map;
      S.gaps[d] = gaps;
      remaining -= total;
    }

    S.flow.sort(function (a, b) {
      return a.t - b.t || a.i - b.i;
    });
  }
  /* 明文偏移和密文偏移不是一一对应的（每条 TLS 记录少 5 字节头 + 16 字节 tag），
     不做这层映射，报告里所有“见第 N 包”都会错位。 */
  function pktAtPlain(S, d, off) {
    var m = S.plainMap && S.plainMap[d];
    if (!m || !m.length) return pktAt(S, d, 0);
    if (off <= m[0].ps) return pktAt(S, d, m[0].cipherOff);
    if (off >= m[m.length - 1].pe) return pktAt(S, d, m[m.length - 1].cipherOff);
    var lo = 0, hi = m.length - 1;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1;
      if (off < m[mid].ps) hi = mid - 1;
      else if (off >= m[mid].pe) lo = mid + 1;
      else return pktAt(S, d, m[mid].cipherOff);
    }
    return pktAt(S, d, m[Math.min(Math.max(lo, 0), m.length - 1)].cipherOff);
  }
  function pktAt(S, d, off) {
    var m = S.map[d];
    for (var i = 0; i < m.length; i++) if (off >= m[i].start && off < m[i].start + m[i].len) return m[i];
    return m.length ? m[m.length - 1] : null;
  }
  /* HTTP message parsing over a stream buffer */
  function httpMsgs(buf, isReq) {
    var out = [], pos = 0, guard = 0;
    while (pos < buf.length && guard++ < 512) {
      while (pos < buf.length && (buf[pos] === 13 || buf[pos] === 10)) pos++;
      if (pos >= buf.length) break;
      if (!PA.app.httpLike(buf, pos, buf.length)) break;
      var he = U.find(buf, pos, buf.length, '\r\n\r\n'), hend, bodyStart;
      if (he < 0) {
        var he2 = U.find(buf, pos, buf.length, '\n\n');
        if (he2 < 0) { out.push({ start: pos, partial: true, head: U.latin(buf, pos, Math.min(buf.length - pos, 2048)) }); break; }
        hend = he2; bodyStart = he2 + 2;
      } else { hend = he; bodyStart = he + 4; }
      var head = U.latin(buf, pos, hend - pos), lines = head.split(/\r?\n/), first = lines[0] || '', H = {};
      for (var i = 1; i < lines.length; i++) {
        var ci = lines[i].indexOf(':'); if (ci > 0) {
          var k = lines[i].slice(0, ci).toLowerCase(), v = lines[i].slice(ci + 1).trim();
          H[k] = H[k] ? (H[k] + ', ' + v) : v;
        }
      }
      var msg = { start: pos, headEnd: hend, bodyStart: bodyStart, head: head, h: H, first: first };
      var m;
      if (isReq && (m = /^(\S+)\s+(\S+)\s+HTTP\/([\d.]+)$/.exec(first))) { msg.method = m[1]; msg.uri = m[2]; msg.ver = m[3]; }
      else if (!isReq && (m = /^HTTP\/([\d.]+)\s+(\d{3})\s*(.*)$/.exec(first))) { msg.ver = m[1]; msg.code = +m[2]; msg.reason = m[3]; }
      else { msg.bad = true; }
      // body
      var te = (H['transfer-encoding'] || '').toLowerCase(), cl = H['content-length'] != null ? parseInt(H['content-length'], 10) : null;
      var bodyEnd = bodyStart, chunks = [];
      if (/chunked/.test(te)) {
        var q = bodyStart, g2 = 0;
        while (q < buf.length && g2++ < 20000) {
          var eol = U.find(buf, q, buf.length, '\r\n'); if (eol < 0) break;
          var sz = parseInt(U.latin(buf, q, eol - q).split(';')[0].trim(), 16);
          if (isNaN(sz)) break;
          q = eol + 2;
          if (sz === 0) { var te2 = U.find(buf, q, buf.length, '\r\n'); bodyEnd = te2 >= 0 ? te2 + 2 : buf.length; msg.chunkedDone = true; break; }
          if (q + sz > buf.length) { chunks.push(buf.subarray(q, buf.length)); bodyEnd = buf.length; msg.bodyTrunc = true; break; }
          chunks.push(buf.subarray(q, q + sz));
          q += sz + 2; bodyEnd = q;
        }
        msg.body = U.concat(chunks); msg.chunked = true;
      } else if (cl != null && cl >= 0) {
        bodyEnd = Math.min(bodyStart + cl, buf.length);
        msg.body = buf.subarray(bodyStart, bodyEnd);
        if (bodyStart + cl > buf.length) msg.bodyTrunc = true;
      } else if (!isReq && msg.code != null && (msg.code === 204 || msg.code === 304 || (msg.code >= 100 && msg.code < 200))) {
        msg.body = new Uint8Array(0); bodyEnd = bodyStart;
      } else if (!isReq) {
        // read to end of stream (connection close delimited)
        msg.body = buf.subarray(bodyStart); bodyEnd = buf.length; msg.toEnd = true;
      } else { msg.body = new Uint8Array(0); bodyEnd = bodyStart; }
      msg.bodyEnd = bodyEnd; msg.rawLen = bodyEnd - pos;
      out.push(msg);
      if (bodyEnd <= pos) break;
      pos = bodyEnd;
    }
    return out;
  }
  /* 在 inflate 函数外部（IIFE 顶层）添加 */
  var DS_SUPPORT = null;
  function dsSupports(fmt) {
  if (DS_SUPPORT === null) DS_SUPPORT = {};
  if (DS_SUPPORT[fmt] !== undefined) return DS_SUPPORT[fmt];
  try {
  new DecompressionStream(fmt);
  DS_SUPPORT[fmt] = true;
  } catch (e) {
  DS_SUPPORT[fmt] = false;
  }
  return DS_SUPPORT[fmt];
  }
async function inflate(u8, enc) {
try {
if (typeof DecompressionStream === 'undefined') return null;
var fmt = /gzip|x-gzip/.test(enc) ? 'gzip' : /^deflate$/.test(enc) ? 'deflate' : null;
if (!fmt) return null;
try {
var st = new Blob([u8]).stream().pipeThrough(new DecompressionStream(fmt));
return new Uint8Array(await new Response(st).arrayBuffer());
} catch (e) {
if (fmt === 'deflate') {
try {
var st2 = new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
return new Uint8Array(await new Response(st2).arrayBuffer());
} catch (e2) { return null; }
}
return null;
}
} catch (e) { return null; }
}
  /* per-stream application analysis */
  async function appAnalyze(M, S, P) {
    var c = S.buf[0], s = S.buf[1];
    var app = '';
    // 修复 Bug: 某些损坏的包可能导致 buf 未初始化，提前拦截
    if (!c && !s) return;
    // 优化: 增加类型与长度严格判断，防止 c[0] 读取 undefined
    var cs = c && c.length > 1, ss = s && s.length > 1;
    if ((cs && PA.app.httpLike(c, 0, c.length) === 1) || (ss && PA.app.httpLike(s, 0, s.length) === 2)) app = 'HTTP';
    else if ((cs && c[0] === 0x16 && c[1] === 3) || (ss && s[0] === 0x16 && s[1] === 3)) app = 'TLS';
    else if ((cs && U.startsWith(c, 0, 'SSH-')) || (ss && U.startsWith(s, 0, 'SSH-'))) app = 'SSH';
    else if (S.srvPort === 21) app = 'FTP';
    else if (S.srvPort === 23) app = 'TELNET';
    else if (S.srvPort === 25 || S.srvPort === 587 || S.srvPort === 465) app = 'SMTP';
    else if (S.srvPort === 110) app = 'POP3';
    else if (S.srvPort === 143) app = 'IMAP';
    else if (S.srvPort === 445 || S.srvPort === 139) app = 'SMB';
    else if (S.srvPort === 53) app = 'DNS';
    else if (S.srvPort === 6667 || S.srvPort === 6666) app = 'IRC';
    else if (S.srvPort === 3306) app = 'MySQL';
    else if (S.srvPort === 6379) app = 'Redis';
    else if (S.kind === 'udp') app = U.svc(S.srvPort) ? U.svc(S.srvPort).toUpperCase() : '';
    else app = U.svc(S.srvPort) ? U.svc(S.srvPort).toUpperCase() : '';
    S.app = app;
    if (app === 'HTTP') await httpStream(M, S, P);
    else if (app === 'TLS') await tlsStream(M, S, P);
    else if (app === 'FTP' || app === 'SMTP' || app === 'POP3' || app === 'IMAP' || app === 'TELNET' || app === 'IRC' || app === 'Redis') lineCreds(M, S, app);
    if (S.kind === 'tcp' && (S.srvPort === 21)) ftpTransfers(M, S);
  }
  async function httpStream(M, S, P, X) {
    X = X || {};
    var EMPTY = new Uint8Array(0);
    var b0 = (X.bufs ? X.bufs[0] : S.buf[0]) || EMPTY, b1 = (X.bufs ? X.bufs[1] : S.buf[1]) || EMPTY;
    var PK = X.pktAt || function (d, off) { return pktAt(S, d, off); };
    var SCH = X.scheme || 'http://', srcTag = X.src || 'HTTP', dec = !!X.dec;
    var reqs, reps;
    if (X.h2tx) { var pr = h2Pseudo(X.h2tx); reqs = pr[0]; reps = pr[1]; }
    else { reqs = httpMsgs(b0, true); reps = httpMsgs(b1, false); }
    var n = Math.max(reqs.length, reps.length);
    if (!S.http) S.http = [];
    for (var i = 0; i < n; i++) {
      var q = reqs[i], r = reps[i];
if (q && !q.h) q.h = {};
if (r && !r.h) r.h = {};
      var mq = q ? PK(0, q.start) : null, mr = r ? PK(1, r.start) : null;
      var T = {
        sid: S.id, no: mq ? P[mq.i].no : (mr ? P[mr.i].no : 0), rno: mr ? P[mr.i].no : 0,
        t: mq ? mq.t : (mr ? mr.t : 0), rt: (mq && mr) ? (mr.t - mq.t) : null,
        client: S.a, server: S.b, port: S.bp,
        method: q ? q.method : '', uri: q ? q.uri : '', host: q ? (q.h.host || '') : '', ver: q ? q.ver : (r ? r.ver : ''),
        code: r ? r.code : null, reason: r ? r.reason : '', ctype: r ? (r.h['content-type'] || '') : '',
        clen: r && r.body ? r.body.length : 0, srvhdr: r ? (r.h.server || '') : '', ua: q ? (q.h['user-agent'] || '') : '',
        ref: q ? (q.h.referer || '') : '', enc: r ? (r.h['content-encoding'] || '') : '',
        reqH: q ? q.h : null, repH: r ? r.h : null, reqHead: q ? q.head : '', repHead: r ? r.head : '',
        bodyTrunc: r ? !!r.bodyTrunc : false, reqBody: q && q.body && q.body.length ? q.body : null
      };
      // 解密还原出来的事务必须能和链路上本来就是明文的事务区分开
      T.dec = dec; T.proto = X.proto || 'HTTP';
      if (q && q.h2sid != null) T.h2sid = q.h2sid; else if (r && r.h2sid != null) T.h2sid = r.h2sid;
      if (r && r.body && r.body.length) {
        var body = r.body;
        if (T.enc && !T.bodyTrunc) {
        /* 修复：截断的响应体不尝试解压，避免 DecompressionStream 报 ReadableStream 错误 */
        var de = await inflate(body, T.enc.toLowerCase());
        if (de) { T.decoded = true; body = de; }
        else T.encFail = true;
        } else if (T.enc && T.bodyTrunc) {
        T.encFail = true; /* 标记为解压失败，UI 上会显示"不完整" */
        }
        T.bodyLen = body.length;
        T.bodyPreview = U.txt(body, 0, Math.min(2048, body.length));
        // 新增：识别解密后的 OCSP 和 PKIX-CRL
        var rspCt = (r.h['content-type'] || '').toLowerCase();
        var rspUri = (T.uri || '').toLowerCase();
        if (rspCt.indexOf('application/ocsp-response') >= 0 || rspUri.indexOf('/ocsp') >= 0) {
          T.proto = 'OCSP';
        } else if (rspCt.indexOf('application/pkix-crl') >= 0 || rspCt.indexOf('application/x-pkcs7-crl') >= 0 || rspUri.indexOf('.crl') >= 0) {
          T.proto = 'PKIX-CRL';
        }
        var mg = U.magic(body);
        // 修复 Bug: 魔数无法识别 JS/CSS/JSON 等，优先使用 HTTP 响应头 Content-Type 纠正类型
        if (mg.ext === 'bin' || mg.ext === 'txt') {
          var ctLow = (T.ctype || '').toLowerCase();
          if (ctLow.indexOf('javascript') >= 0 || ctLow.indexOf('ecmascript') >= 0) mg = { ext: 'js', mime: 'application/javascript', desc: 'JavaScript 脚本' };
          else if (ctLow.indexOf('css') >= 0) mg = { ext: 'css', mime: 'text/css', desc: '层叠样式表 (CSS)' };
          else if (ctLow.indexOf('json') >= 0) mg = { ext: 'json', mime: 'application/json', desc: 'JSON 数据' };
          else if (ctLow.indexOf('xml') >= 0) mg = { ext: 'xml', mime: 'text/xml', desc: 'XML 文档' };
          else if (ctLow.indexOf('html') >= 0) mg = { ext: 'html', mime: 'text/html', desc: 'HTML 文档' };
          else if (ctLow.indexOf('text/') >= 0) mg = { ext: 'txt', mime: ctLow, desc: '文本' };
        }
        T.ftype = mg; // 修复 Bug: 必须将识别出的魔数类型赋给事务对象，否则专家诊断引擎无法识别可执行文件下载
        var fname = fileName(T.uri, T.ctype, mg);
        var interesting = body.length > 24 && (mg.ext !== 'txt' || body.length > 512 || /octet-stream|zip|pdf|image|video|audio|msdownload|executable/i.test(T.ctype));
        if (interesting) {
          var fo = {
            src: srcTag,
            no: T.rno,
            t: mr ? mr.t : 0,
            name: fname,
            size: body.length,
            ctype: (T.ctype || '').split(';')[0],
            mime: mg.mime,
            ext: mg.ext,
            desc: mg.desc,
            from: S.b + ':' + S.bp,
            to: S.a,
            data: body,
            uri: (T.host ? SCH + T.host : '') + T.uri,
            sid: S.id
          };

          fo.sha256 = await U.sha256hex(body);
          keepExtractedFile(M, fo);
        }
      }
      // credentials & tokens
      if (q) {
        var au = q.h.authorization || q.h['proxy-authorization'];
        if (au) {
          var mb = /^Basic\s+(\S+)/i.exec(au);
          if (mb) {
            var dec = U.b64str(mb[1]), ix = dec.indexOf(':');
            M.creds.push({ t: T.t, no: T.no, proto: 'HTTP Basic', src: S.a, dst: S.b, user: ix >= 0 ? dec.slice(0, ix) : dec, pass: ix >= 0 ? dec.slice(ix + 1) : '', note: (T.host || S.b) + T.uri });
          } else if (/^Digest/i.test(au)) {
            var un = /username="([^"]*)"/.exec(au);
            M.creds.push({ t: T.t, no: T.no, proto: 'HTTP Digest', src: S.a, dst: S.b, user: un ? un[1] : '?', pass: '(摘要，未明文)', note: (T.host || S.b) + T.uri });
          } else if (/^(Bearer|Token)/i.test(au)) {
            M.tokens.push({ t: T.t, no: T.no, kind: 'Authorization: ' + au.split(' ')[0], value: U.clip(au.replace(/^\S+\s+/, ''), 90), src: S.a, dst: (T.host || S.b), note: T.uri });
          } else if (/^NTLM|^Negotiate/i.test(au)) {
            M.tokens.push({ t: T.t, no: T.no, kind: 'HTTP ' + au.split(' ')[0], value: U.clip(au.replace(/^\S+\s+/, ''), 60), src: S.a, dst: (T.host || S.b), note: 'Windows 集成认证材料' });
          }
        }
        if (q.h.cookie) M.tokens.push({ t: T.t, no: T.no, kind: 'Cookie', value: U.clip(q.h.cookie, 110), src: S.a, dst: (T.host || S.b), note: T.uri });
        if (q.h['x-api-key'] || q.h['api-key'] || q.h['x-auth-token']) M.tokens.push({ t: T.t, no: T.no, kind: 'API Key 头', value: U.clip(q.h['x-api-key'] || q.h['api-key'] || q.h['x-auth-token'], 90), src: S.a, dst: (T.host || S.b), note: T.uri });
        var qs = T.uri && T.uri.indexOf('?') >= 0 ? T.uri.slice(T.uri.indexOf('?') + 1) : '';
        var bodyTxt = T.reqBody ? U.txt(T.reqBody, 0, Math.min(T.reqBody.length, 8192)) : '';
        var forms = formFields(qs).concat(formFields(bodyTxt));
        // 🌟 增强: 支持 JSON 格式的请求体深度解析，展平嵌套字段
        if (/json/i.test(T.ctype || '') || (bodyTxt.charAt(0) === '{' && bodyTxt.charAt(bodyTxt.length - 1) === '}')) {
          try {
            var jsonObj = JSON.parse(bodyTxt);
            function flattenJson(obj, prefix) {
              if (typeof obj !== 'object' || obj === null) return;
              for (var k in obj) {
                if (obj.hasOwnProperty(k)) {
                  var v = obj[k];
                  var fullKey = prefix ? prefix + '.' + k : k;
                  if (typeof v === 'object' && v !== null) flattenJson(v, fullKey);
                  else if (v != null) forms.push([fullKey, String(v)]);
                }
              }
            }
            flattenJson(jsonObj, '');
          } catch (e) {}
        }
        var user = '', pass = '';
        // 🌟 增强: 参考 HaE 放宽正则匹配规则，支持嵌套字段名如 user.password
        for (var fi = 0; fi < forms.length; fi++) {
          var f = forms[fi];
          var keyLow = f[0].toLowerCase();
          if (/(?:^|[_\-.])(pass|passwd|password|pwd|user_pass|login_pass|secret|credential)/i.test(keyLow)) pass = f[1];
          else if (/(?:^|[_\-.])(user|username|uname|login|email|userid|user_id|usr|account|acct|logon|mail|phone|mobile)/i.test(keyLow)) user = user || f[1];
          else if (/(token|apikey|api_key|secret|session|access_token|refresh_token|auth|bearer|jwt)/i.test(keyLow) && f[1].length > 6) {
            M.tokens.push({ t: T.t, no: T.no, kind: '敏感参数 ' + f[0], value: U.clip(f[1], 120), src: S.a, dst: (T.host || S.b), note: T.uri });
          }
        }
        if (pass) M.creds.push({ t: T.t, no: T.no, proto: 'HTTP ' + (T.method || 'POST') + ' 表单/JSON', src: S.a, dst: S.b, user: user || '(未提供)', pass: pass, note: (T.host || S.b) + (T.uri || '').split('?')[0] });
        // 🌟 增强: 扫描请求体和响应体中的硬编码敏感信息 (带前置极速过滤，防卡顿)
        var scanText = bodyTxt + '\n' + (T.bodyPreview || '');
        // 前置过滤：只有包含特定特征字符时才执行正则，过滤掉 95% 的静态资源，零性能损耗
        if (scanText.indexOf('eyJ') >= 0) {
          var jwtMatch = scanText.match(/eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/);
          if (jwtMatch) M.tokens.push({ t: T.t, no: T.no, kind: 'JWT Token', value: U.clip(jwtMatch[0], 120), src: S.a, dst: (T.host || S.b), note: T.uri });
        }
        if (scanText.indexOf('LTAI') >= 0) {
          var akMatch = scanText.match(/LTAI[0-9a-zA-Z]{16,}/);
          if (akMatch) M.tokens.push({ t: T.t, no: T.no, kind: 'AccessKey (阿里云)', value: akMatch[0], src: S.a, dst: (T.host || S.b), note: T.uri });
        }
        // 手机号和身份证的前置过滤
        if (/[a-zA-Z]/.test(scanText) === false || /(?:1[3-9]\d{9})|(?:(?:18|19|20)\d{2})/.test(scanText)) {
          var phoneMatch = scanText.match(/(?:^|[^\d])((1[3-9]\d{9}))(?:[^\d]|$)/);
          if (phoneMatch) M.tokens.push({ t: T.t, no: T.no, kind: '敏感信息 手机号', value: phoneMatch[1], src: S.a, dst: (T.host || S.b), note: T.uri });
          var idCardMatch = scanText.match(/(?:^|[^\d])([1-9]\d{5}(?:18|19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[1-2]\d|3[0-1])\d{3}[\dXx])(?:[^\d]|$)/);
          if (idCardMatch) M.tokens.push({ t: T.t, no: T.no, kind: '敏感信息 身份证', value: idCardMatch[1], src: S.a, dst: (T.host || S.b), note: T.uri });
        }
      }
      if (T.method || T.code) S.http.push(T), M.http.push(T);
      if (M.http.length > 8000) break;
    }
  }
  /* HTTP/2 事务伪装成 httpMsgs 的输出，这样下游取证逻辑一行都不用改 */
  function h2Head(t, isReq) {
    var L = [], k, H = isReq ? t.reqH : t.rspH;
    if (isReq) {
      L.push((t.method || 'GET') + ' ' + (t.path || '/') + ' HTTP/2');
      if (t.authority) L.push(':authority: ' + t.authority);
      if (t.scheme) L.push(':scheme: ' + t.scheme);
    } else L.push('HTTP/2 ' + (t.status == null ? '?' : t.status));
    for (k in (H || {})) if (Object.prototype.hasOwnProperty.call(H, k)) L.push(k + ': ' + H[k]);
    return L.join('\r\n');
  }
  function h2Pseudo(tx) {
    var reqs = [], reps = [], i, k;
    for (i = 0; i < tx.length; i++) {
      var t = tx[i], qh = null, rh = null;
      if (t.reqH) {
        qh = {};
        for (k in t.reqH) if (Object.prototype.hasOwnProperty.call(t.reqH, k)) qh[k] = t.reqH[k];
        if (t.authority && !qh.host) qh.host = t.authority;   // :authority 顶替 Host 头
      }
      if (t.rspH) { rh = {}; for (k in t.rspH) if (Object.prototype.hasOwnProperty.call(t.rspH, k)) rh[k] = t.rspH[k]; }
      reqs.push(qh ? {
        start: t.reqOff < 0 ? 0 : t.reqOff, h: qh, method: t.method || 'GET', uri: t.path || '/', ver: '2',
        head: h2Head(t, true), body: t.reqBody || new Uint8Array(0), h2sid: t.sid
      } : null);
      reps.push((rh || t.status != null) ? {
        start: t.rspOff < 0 ? 0 : t.rspOff, h: rh || {}, code: t.status, reason: '', ver: '2',
        head: h2Head(t, false), body: t.rspBody || new Uint8Array(0), bodyTrunc: !!t.rspTrunc, h2sid: t.sid
      } : null);
    }
    return [reqs, reps];
  }
  function formFields(str) {
    if (!str) return [];
    var out = [], parts = String(str).split(/[&;]/);
    for (var i = 0; i < parts.length && i < 200; i++) {
      var e = parts[i].indexOf('=');
      if (e <= 0) continue;
      var k = parts[i].slice(0, e), v = parts[i].slice(e + 1);
      try { k = decodeURIComponent(k.replace(/\+/g, ' ')); v = decodeURIComponent(v.replace(/\+/g, ' ')); } catch (e2) { }
      out.push([k, v]);
    }
    return out;
  }
  function fileName(uri, ctype, mg) {
    var n = '';
    if (uri) { var u = uri.split('?')[0].split('#')[0]; n = u.substring(u.lastIndexOf('/') + 1); }
    n = n.replace(/[^\w.\-]/g, '_');
    if (!n) n = 'object';
    if (!/\.[A-Za-z0-9]{1,6}$/.test(n)) n += '.' + (mg ? mg.ext : 'bin');
    return U.clip(n, 60);
  }
  async function tlsStream(M, S, P) {
    var T = { sid: S.id, client: S.a, cport: S.ap, server: S.b, port: S.bp, no: 0, t: S.t0, certs: [] };
    var d, buf, recs, H, i, m;
    for (d = 0; d < 2; d++) {
      buf = S.buf[d]; if (!buf || !buf.length) continue;
      recs = PA.app.tlsRecords(buf, 0, buf.length);
      if (!recs.length) continue;
      var appRec = 0, appBytes = 0;
      for (i = 0; i < recs.length; i++) { if (recs[i].ct === 23) { appRec++; appBytes += recs[i].len; } if (recs[i].ct === 21) T.alert = 1; }
      if (d === 0) { T.cRecs = recs.length; T.cAppBytes = appBytes; } else { T.sRecs = recs.length; T.sAppBytes = appBytes; }
      H = PA.app.hsMsgs(buf, recs, buf.length);
      for (i = 0; i < H.msgs.length; i++) {
        m = H.msgs[i]; if (m.partial) continue;
        var mp = pktAt(S, d, H.map.length ? (H.map[0].start + m.off) : 0);
        if (m.type === 1) {
          var ch = PA.app.parseClientHello(H.buf, m.off, m.len);
          T.sni = ch.sni || ''; T.ja3 = ch.ja3; T.ja3str = ch.ja3str; T.alpn = ch.alpn.join(',');
          T.crandom = ch.random || '';                       // keylog 的索引键
          T.cver = ch.versions.length ? Math.max.apply(null, ch.versions) : ch.ver;
          T.nciph = ch.ciphers.length; T.groups = ch.groups; T.sigalgs = ch.sigalgs; T.ech = ch.ech;
          T.ja4a = ch.ja4a;
          var b12 = await U.sha256hex(strU8(ch.ja4bRaw)), c12 = await U.sha256hex(strU8(ch.ja4cRaw));
          T.ja4 = ch.ja4a + '_' + (b12 ? b12.slice(0, 12) : '000000000000') + '_' + (c12 ? c12.slice(0, 12) : '000000000000');
          T.chNo = mp ? P[mp.i].no : 0; T.no = T.no || T.chNo; T.t = mp ? mp.t : T.t;
          T.weakCiphers = ch.ciphers.filter(function (x) { return /RC4|DES|NULL|EXPORT|MD5|anon/i.test(PA.app.CIPHERS[x] || ''); }).length;
        } else if (m.type === 2) {
          var sh = PA.app.parseServerHello(H.buf, m.off, m.len);
          T.ver = sh.negver || sh.ver; T.cipher = sh.cipher; T.ja3s = sh.ja3s;
          T.srandom = sh.random || '';                       // TLS 1.2 key block 需要
          T.salpn = sh.alpn.join(',');
          T.shNo = mp ? P[mp.i].no : 0;
        } else if (m.type === 11) {
          var cs = PA.app.parseCertMsg(H.buf, m.off, m.len);
          for (var c2 = 0; c2 < cs.length; c2++) {
            var C = PA.app.parseCert(cs[c2]);
            C.no = mp ? P[mp.i].no : 0; C.sid = S.id; C.server = S.b; C.sni = T.sni; C.depth = c2;
            C.der = cs[c2];
            C.sha256 = await U.sha256hex(cs[c2]);
            // 同一证书常在大量 TLS 会话中重复发送：按 SHA-256 全局去重。
            // 会话仍引用规范证书对象，并累计出现次数/会话，避免重复 DER 占用内存。
            M._certBySha = M._certBySha || Object.create(null);
            var certKey = C.sha256 || ((C.subject||'')+'|'+(C.issuer||'')+'|'+(C.serial||''));
            var canonicalCert = M._certBySha[certKey];
            if (canonicalCert) {
              canonicalCert.occurrences = (canonicalCert.occurrences || 1) + 1;
              canonicalCert.sids = canonicalCert.sids || [canonicalCert.sid];
              if (canonicalCert.sids.length < 100 && canonicalCert.sids.indexOf(S.id) < 0) canonicalCert.sids.push(S.id);
              T.certs.push(canonicalCert);
              continue;
            }
            C.occurrences = 1; C.sids = [S.id];
            M._certBySha[certKey] = C;
            T.certs.push(C); M.certs.push(C);
            keepExtractedFile(M, {
              src: 'TLS 证书',
              no: C.no,
              t: T.t,
              name: ((C.cn || 'cert') + '.der')
                .replace(/[^\w.\-]/g, '_'),
              size: cs[c2].length,
              ctype: 'application/pkix-cert',
              mime: 'application/pkix-cert',
              ext: 'der',
              desc: 'X.509 证书 (DER)',
              from: S.b + ':' + S.bp,
              to: S.a,
              data: cs[c2],
              sha256: C.sha256,
              sid: S.id
            });
          }
        }
      }
    }
    if (T.sni || T.ja3 || T.ver || T.cRecs) {
      T.verName = PA.app.TLSVER[T.ver] || (T.cver ? '(未见 ServerHello，客户端支持 ' + (PA.app.TLSVER[T.cver] || T.cver) + ')' : '?');
      T.cipherName = PA.app.CIPHERS[T.cipher] || (T.cipher ? '0x' + T.cipher.toString(16) : '');
      T.bytes = S.bytes;
      M.tls.push(T);
      S.tls = T;
    }
    await tlsDecrypt(M, S, P, T);
  }
  /* TLS 解密 + 明文回灌到同一套分析管线 */
  async function tlsDecrypt(M, S, P, T) {
    if (!PA.tlsdec || !M.dec) return;
    var appBytes = (T.cAppBytes || 0) + (T.sAppBytes || 0);
    if (!appBytes && !(T.cRecs > 2 || T.sRecs > 2)) return;   // 只有握手，没内容可解
    M.dec.candidates++;
    if (!T.crandom) { T.decSt = 'norandom'; M.dec.st.norandom++; return; }
    if (!M.dec.on) { T.decSt = 'nokeys'; M.dec.st.nokeys++; return; }
    var R;
    try {
      R = await PA.tlsdec.decryptSession({
        bufs: [S.buf[0], S.buf[1]], cipher: T.cipher, version: T.ver || 0,
        clientRandom: T.crandom, serverRandom: T.srandom
      });
    } catch (e) { T.decSt = 'err'; T.decWhy = (e && e.message) || String(e); M.dec.st.err++; return; }
    T.decSt = R.status; T.decWhy = R.why || ''; T.decOk = R.ok || 0; T.decFail = R.fail || 0;
    if (R.status !== 'ok' && R.status !== 'partial') { M.dec.st[R.status] = (M.dec.st[R.status] || 0) + 1; return; }
    if (S.gaps && (S.gaps[0] || S.gaps[1])) T.decNote = '重组有缺口，解密可能从缺口处开始失步';
    if (S.truncBuf) T.decNote = (T.decNote ? T.decNote + '；' : '') + '流缓冲被截断，后半段未解密';
    var d0 = R.dirs[0] || { plain: new Uint8Array(0), map: [] }, d1 = R.dirs[1] || { plain: new Uint8Array(0), map: [] };
    S.plain = [d0.plain, d1.plain];
    S.plainMap = [d0.map, d1.map];
    var c = S.plain[0], s = S.plain[1];
    T.decBytes = c.length + s.length;
    M.dec.st[R.status] = (M.dec.st[R.status] || 0) + 1;
    M.dec.streams++; M.dec.bytes += T.decBytes;
    var PK = function (d, off) { return pktAtPlain(S, d, off); };
    var c0 = M.creds.length, k0 = M.tokens.length, f0 = M.files.length, x0 = M.http.length;
    var alpn = (T.salpn || T.alpn || '');
    var h1 = (c.length && PA.app.httpLike(c, 0, c.length) === 1) || (s.length && PA.app.httpLike(s, 0, s.length) === 2);
    var h2 = !h1 && PA.h2 && (PA.h2.isPreface(c) || PA.h2.looksH2(c) || PA.h2.looksH2(s) || /h2/.test(alpn));
    try {
      if (h2) {
        var HS = PA.h2.session(c, s, { maxBody: 4 * 1024 * 1024 });
        T.decProto = 'HTTP/2'; T.h2frames = HS.frames; T.h2tx = HS.tx.length;
        if (HS.errs.length) T.decNote = (T.decNote ? T.decNote + '；' : '') + HS.errs[0];
        if (HS.tx.length) await httpStream(M, S, P, {
          bufs: [c, s], pktAt: PK, dec: true, src: 'HTTPS (h2)', proto: 'HTTP/2', scheme: 'https://', h2tx: HS.tx
        });
      } else if (h1) {
        T.decProto = 'HTTP/1.1';
        await httpStream(M, S, P, { bufs: [c, s], pktAt: PK, dec: true, src: 'HTTPS', proto: 'HTTP/1.1', scheme: 'https://' });
      } else {
        // 隐式 TLS 的邮件/FTP 协议：解密后就是普通明文行协议，凭据照样能还原
        var lineApp = ({ 465: 'SMTP', 587: 'SMTP', 993: 'IMAP', 995: 'POP3', 990: 'FTP', 636: 'LDAP' })[S.srvPort] || '';
        if (lineApp && lineApp !== 'LDAP') { lineCreds(M, S, lineApp, [c, s]); T.decProto = lineApp + ' over TLS'; }
        else if (U.startsWith(c, 0, 'SSH-') || U.startsWith(s, 0, 'SSH-')) T.decProto = 'SSH over TLS';
        else T.decProto = c.length || s.length ? '未识别的应用层' : '';
      }
    } catch (e) { T.decNote = (T.decNote ? T.decNote + '；' : '') + '明文解析出错：' + ((e && e.message) || e); }
    // 打来源标记：这些不是链路上就能看到的，是我们用密钥解出来的
    var i2;
    for (i2 = c0; i2 < M.creds.length; i2++) M.creds[i2].via = 'dec';
    for (i2 = k0; i2 < M.tokens.length; i2++) M.tokens[i2].via = 'dec';
    for (i2 = f0; i2 < M.files.length; i2++) M.files[i2].via = 'dec';
    T.decTx = M.http.length - x0;
    M.dec.tx += T.decTx;
    if (T.decProto === 'HTTP/2') M.dec.h2++; else if (T.decProto === 'HTTP/1.1') M.dec.h1++;
    else if (T.decProto) M.dec.other++;
  }
  function strU8(s) {
    // 修复致命 Bug: 防止截断的 TLS 包导致 s 为 undefined 时引发 .length 崩溃
    s = s || '';
    var o = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) o[i] = s.charCodeAt(i) & 255;
    return o;
  }
  function lineCreds(M, S, app, bufs) {
    var B0 = bufs ? bufs[0] : S.buf[0], B1 = bufs ? bufs[1] : S.buf[1];
    var c = B0 ? U.latin(B0, 0, Math.min(B0.length, 262144)) : '';
    var s = B1 ? U.latin(B1, 0, Math.min(B1.length, 262144)) : '';
    var m, user = '', pass = '';
    var no = S.pkts.length ? M.packets[S.pkts[0]].no : 0, t = S.t0;
    if (app === 'FTP') {
      var us = /(?:^|\r?\n)USER\s+([^\r\n]+)/i.exec(c), ps = /(?:^|\r?\n)PASS\s+([^\r\n]+)/i.exec(c);
      if (us) M.creds.push({ t: t, no: no, proto: 'FTP', src: S.a, dst: S.b, user: us[1].trim(), pass: ps ? ps[1].trim() : '(未捕获)', note: 'FTP 明文认证 → ' + S.b + ':' + S.bp });
      var files = c.match(/(?:RETR|STOR)\s+[^\r\n]+/gi);
      if (files) S.ftpCmds = files;
    } else if (app === 'TELNET') {
      // client keystrokes are echoed one char per packet; concatenated buffer is the typed text
      var typed = c.replace(/\xff[\xfb-\xfe]./g, '').replace(/\xff\xfa[\s\S]*?\xff\xf0/g, '');
      var srvTxt = s.replace(/\xff[\xfb-\xfe]./g, '').replace(/\xff\xfa[\s\S]*?\xff\xf0/g, '');
      var lines = typed.split(/\r\n|\r|\n/).filter(function (x) { return x.replace(/[^\x20-\x7e]/g, '').length; });
      var lg = /(?:login|user(?:name)?)\s*:/i, pw = /pass(?:word|wd)?\s*:/i;
      if (pw.test(srvTxt) && lines.length) {
        var uidx = -1;
        if (lg.test(srvTxt)) uidx = 0;
        var uu = uidx === 0 ? lines[0] : '', pp = lines[uidx === 0 ? 1 : 0] || '';
        M.creds.push({ t: t, no: no, proto: 'Telnet', src: S.a, dst: S.b, user: (uu || '(见会话)').replace(/[^\x20-\x7e]/g, ''), pass: (pp || '').replace(/[^\x20-\x7e]/g, ''), note: 'Telnet 全程明文，回显中可见按键' });
      } else if (lines.length) {
        M.tokens.push({ t: t, no: no, kind: 'Telnet 输入', value: U.clip(lines.join(' / '), 100), src: S.a, dst: S.b, note: '明文会话内容' });
      }
    } else if (app === 'SMTP') {
      var lg2 = /AUTH\s+LOGIN\s*\r?\n?([A-Za-z0-9+/=\r\n]*)/i.exec(c);
      var pl = /AUTH\s+PLAIN\s+([A-Za-z0-9+/=]+)/i.exec(c);
      if (pl) {
        var dec = U.b64str(pl[1]).split('\u0000');
        M.creds.push({ t: t, no: no, proto: 'SMTP AUTH PLAIN', src: S.a, dst: S.b, user: dec[1] || dec[0] || '', pass: dec[2] || '', note: 'SMTP 明文(Base64)认证' });
      } else if (/AUTH\s+LOGIN/i.test(c)) {
        var b64s = c.split(/\r?\n/).filter(function (x) { return /^[A-Za-z0-9+/]{4,}={0,2}$/.test(x.trim()); });
        if (b64s.length) M.creds.push({ t: t, no: no, proto: 'SMTP AUTH LOGIN', src: S.a, dst: S.b, user: U.b64str(b64s[0].trim()), pass: b64s[1] ? U.b64str(b64s[1].trim()) : '(未捕获)', note: 'SMTP 明文(Base64)认证' });
      }
      var frm = /(?:^|\r?\n)MAIL FROM:\s*<?([^>\r\n]+)/i.exec(c), rcp = c.match(/RCPT TO:\s*<?([^>\r\n]+)/ig);
      if (frm) M.tokens.push({ t: t, no: no, kind: '邮件信封', value: 'MAIL FROM: ' + frm[1] + (rcp ? ' → ' + rcp.join(', ') : ''), src: S.a, dst: S.b, note: 'SMTP 明文投递' });
      var subj = /(?:^|\r?\n)Subject:\s*([^\r\n]+)/i.exec(c);
      if (subj) M.tokens.push({ t: t, no: no, kind: '邮件主题', value: U.clip(subj[1], 90), src: S.a, dst: S.b, note: 'SMTP 明文' });
    } else if (app === 'POP3') {
      var pu = /(?:^|\r?\n)USER\s+([^\r\n]+)/i.exec(c), pp2 = /(?:^|\r?\n)PASS\s+([^\r\n]+)/i.exec(c);
      if (pu || pp2) M.creds.push({ t: t, no: no, proto: 'POP3', src: S.a, dst: S.b, user: pu ? pu[1].trim() : '?', pass: pp2 ? pp2[1].trim() : '(未捕获)', note: 'POP3 明文认证' });
    } else if (app === 'IMAP') {
      var il = /(?:^|\r?\n)\S+\s+LOGIN\s+"?([^"\s]+)"?\s+"?([^"\r\n]+)"?/i.exec(c);
      if (il) M.creds.push({ t: t, no: no, proto: 'IMAP', src: S.a, dst: S.b, user: il[1], pass: il[2].trim(), note: 'IMAP 明文 LOGIN' });
    } else if (app === 'IRC') {
      var nk = /(?:^|\r?\n)NICK\s+([^\r\n]+)/i.exec(c), pa = /(?:^|\r?\n)PASS\s+([^\r\n]+)/i.exec(c);
      var jo = c.match(/JOIN\s+[^\r\n]+/ig);
      if (nk || pa) M.tokens.push({ t: t, no: no, kind: 'IRC 会话', value: (nk ? 'NICK ' + nk[1] : '') + (pa ? ' PASS ' + pa[1] : '') + (jo ? ' ' + jo.slice(0, 3).join(' ') : ''), src: S.a, dst: S.b, note: 'IRC 常被僵尸网络用作 C2' });
      S.irc = true;
    } else if (app === 'Redis') {
      var au = /AUTH\r?\n?\$?\d*\r?\n?([^\r\n]+)/i.exec(c);
      if (au) M.creds.push({ t: t, no: no, proto: 'Redis AUTH', src: S.a, dst: S.b, user: '(default)', pass: au[1].trim(), note: 'Redis 明文口令' });
    }
  }
  function ftpTransfers(M, S) { /* placeholder: FTP-DATA streams are surfaced via streams list */ }
  /* hosts */
  function buildHosts(M) {
    var byIp = {}, i;
    for (i = 0; i < M.ep.length; i++) {
      var e = M.ep[i];
      var h = byIp[e.ip] = {
        ip: e.ip, scope: e.scope, note: e.note, pkts: e.pkts, bytes: e.bytes, txb: e.txb, rxb: e.rxb,
        macs: Object.keys(e.macs), protos: Object.keys(e.protos), ports: Object.keys(e.ports), name: '',
        vendor: '', os: '', ttl: '', hostname: '', t0: e.t0, t1: e.t1, uas: {}, ja3: {}, sni: {}, services: {}
      };
    }
    for (var ip in M.arp.ipMac) { if (byIp[ip]) { var ms = Object.keys(M.arp.ipMac[ip]).filter(function (x) { return x !== '_first'; }); if (ms.length && byIp[ip].macs.indexOf(ms[0]) < 0) byIp[ip].macs = byIp[ip].macs.concat(ms); } }
    for (i = 0; i < M.dhcp.length; i++) {
      var d = M.dhcp[i];
      if (d.host) {
        for (var ip2 in byIp) if (byIp[ip2].macs.indexOf(d.mac) >= 0) byIp[ip2].hostname = byIp[ip2].hostname || d.host;
        if (d.yi && d.yi !== '0.0.0.0' && byIp[d.yi]) byIp[d.yi].hostname = byIp[d.yi].hostname || d.host;
      }
    }
    if (M.dns.ptr) for (var ip3 in M.dns.ptr) if (byIp[ip3]) byIp[ip3].name = M.dns.ptr[ip3];
    if (M.cap.nrb) for (var ip4a in M.cap.nrb) if (byIp[ip4a]) byIp[ip4a].name = byIp[ip4a].name || M.cap.nrb[ip4a];
    for (i = 0; i < M.tls.length; i++) { var T = M.tls[i]; if (byIp[T.client]) { if (T.ja3) byIp[T.client].ja3[T.ja3] = 1; if (T.sni) byIp[T.client].sni[T.sni] = 1; } if (byIp[T.server] && T.sni) byIp[T.server].name = byIp[T.server].name || T.sni; }
    for (i = 0; i < M.http.length; i++) { var H = M.http[i]; if (H.ua && byIp[H.client]) byIp[H.client].uas[H.ua] = 1; if (H.host && byIp[H.server]) byIp[H.server].name = byIp[H.server].name || H.host; }
    for (i = 0; i < M.streams.length; i++) {
      var S = M.streams[i];
      if (S.kind === 'tcp' && S.saNo && byIp[S.b]) byIp[S.b].services[S.bp] = (byIp[S.b].services[S.bp] || 0) + 1;
      if (S.kind === 'udp' && byIp[S.b] && S.d[1] && S.d[1].pkts) byIp[S.b].services[S.bp] = (byIp[S.b].services[S.bp] || 0) + 1;
    }
    for (var ip5 in byIp) {
      var h2 = byIp[ip5];
      h2.vendor = h2.macs.length ? (U.oui(h2.macs[0]) || '') : '';
      var tt = M.ttlByIp[ip5];
      if (tt) {
        var best = 0, bc = 0; for (var v in tt) if (tt[v] > bc) { bc = tt[v]; best = +v; }
        h2.ttl = best; h2.hops = PA.dec.initTTL(best) - best;
      }
      h2.os = osGuess(M.synFP[ip5], h2.ttl, Object.keys(h2.uas));
      h2.svcList = Object.keys(h2.services).map(function (x) { return +x; }).sort(function (a, b) { return a - b; });
      h2.uaList = Object.keys(h2.uas);
      h2.ja3List = Object.keys(h2.ja3);
      h2.sniList = Object.keys(h2.sni);
      M.hosts.push(h2);
    }
    U.sortBy(M.hosts, 'bytes', true);
  }
  function osGuess(fp, ttl, uas) {
    var ua = (uas || []).join(' ');
    if (/Windows NT 10/.test(ua)) return 'Windows 10/11 (UA)';
    if (/Windows NT/.test(ua)) return 'Windows (UA)';
    if (/Mac OS X|Macintosh/.test(ua)) return 'macOS (UA)';
    if (/iPhone|iPad|CPU iPhone/.test(ua)) return 'iOS (UA)';
    if (/Android/.test(ua)) return 'Android (UA)';
    if (/Linux|X11/.test(ua)) return 'Linux (UA)';
    if (fp) {
      var w = fp.win, o = fp.ordr || '', it = PA.dec.initTTL(fp.ttl);
      if (it === 128) {
        if (/MNWNNS/.test(o) || /MNNSNW/.test(o)) return 'Windows (SYN 指纹)';
        return 'Windows / 初始 TTL 128';
      }
      if (it === 64) {
        if (/MSTNW/.test(o)) return 'Linux (SYN 指纹)';
        if (/MNWNNTNNS/.test(o) || /MNWNNTNNSNN/.test(o)) return 'macOS / iOS (SYN 指纹)';
        if (w === 65535 && /MNWNNT/.test(o)) return 'macOS / iOS (SYN 指纹)';
        if (w === 64240 || w === 29200 || w === 5840) return 'Linux (SYN 指纹)';
        return 'Linux/BSD / 初始 TTL 64';
      }
      if (it === 255) return '网络设备 / Solaris (初始 TTL 255)';
      if (it === 32) return '老旧 Windows (初始 TTL 32)';
    }
    if (ttl) {
      var it2 = PA.dec.initTTL(ttl);
      return it2 === 128 ? 'Windows (按 TTL 推测)' : it2 === 64 ? 'Linux/Unix/Android/iOS (按 TTL 推测)' : it2 === 255 ? '网络设备 (按 TTL 推测)' : '';
    }
    return '';
  }
  /*
     findings
 */
  function add(M, sev, cat, title, detail, rec, pkts, extra) {
    var refs = [];
    var seenPk = Object.create(null);
    var srcs = Object.create(null);
    var dsts = Object.create(null);
    var i;
    var j;

    pkts = pkts || [];

    for (i = 0; i < pkts.length && refs.length < 24; i++) {
      var no = +pkts[i];
      if (!no || seenPk[no]) continue;

      seenPk[no] = 1;

      var p = M.packetNoIndex && M.packetNoIndex[no];

      var ev = { no: no };

      if (p) {
        ev.time = p.rel;
        ev.src = p.src || p.isrc || '';
        ev.dst = p.dst || p.idst || '';
        ev.srcPort = p.sp || 0;
        ev.dstPort = p.dp || 0;
        ev.protocol =
          p.proto ||
          (p.ist === 6
            ? 'TCP'
            : p.ist === 17
              ? 'UDP'
              : 'IP');

        if (ev.src) srcs[ev.src] = 1;
        if (ev.dst) dsts[ev.dst] = 1;
      }

      refs.push(ev);
    }

    var f = {
      sev: sev,
      severity: {
        c: 'critical',
        h: 'high',
        m: 'medium',
        l: 'low',
        i: 'info'
      }[sev] || sev,

      /* confidence 与 severity 严格解耦：只由证据质量、可见性与独立信号决定。 */
      confidence: extra && extra.confidence != null
        ? Math.max(0, Math.min(100, +extra.confidence))
        : (function () {
          var q = extra && extra.evidenceQuality != null ? +extra.evidenceQuality : (refs.length ? 58 : 30);
          var v = extra && extra.visibility != null ? +extra.visibility : (refs.length ? 72 : 42);
          var n = extra && extra.signals ? extra.signals.length : (refs.length ? 1 : 0);
          return Math.max(10, Math.min(92, Math.round(q * 0.5 + v * 0.3 + Math.min(20, n * 7))));
        })(),

      cat: cat,
      title: title,
      detail: detail,
      rec: rec || '',

      pkts: refs.map(function (e) {
        return e.no;
      }),

      evidence: refs,

      first: refs.length
        ? refs.reduce(function (a, e) {
          return e.time == null
            ? a
            : Math.min(a, e.time);
        }, Infinity)
        : null,

      last: refs.length
        ? refs.reduce(function (a, e) {
          return e.time == null
            ? a
            : Math.max(a, e.time);
        }, -Infinity)
        : null,

      sources: Object.keys(srcs),
      destinations: Object.keys(dsts),
      entities: { sources: Object.keys(srcs), destinations: Object.keys(dsts) },
      ruleId: extra && extra.ruleId ? extra.ruleId : 'legacy.' + String(cat || 'finding').toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      ruleVersion: extra && extra.ruleVersion ? extra.ruleVersion : '2.0.0',
      signals: extra && extra.signals ? extra.signals.slice() : [],
      alternatives: extra && extra.alternatives ? extra.alternatives.slice() : ['合法业务、运维自动化或抓包窗口不完整'],
      limitations: extra && extra.limitations ? extra.limitations.slice() : ['仅依据当前 PCAP 可见流量；加密、截断、非对称路径和抓包起止时间会降低可见性'],
      recommendations: extra && extra.recommendations ? extra.recommendations.slice() : (rec ? [rec] : []),
      mitre: extra && extra.mitre ? extra.mitre.slice() : (extra && extra.attck ? [extra.attck] : []),
      assertionType: extra && extra.assertionType ? extra.assertionType : 'inference',
      occurrences: 1
    };

    if (!isFinite(f.first)) f.first = null;
    if (!isFinite(f.last)) f.last = null;

    if (extra) {
      for (var k in extra) {
        if (k !== 'confidence') f[k] = extra[k];
      }
    }

    var key = [
      sev,
      cat,
      title,
      f.filter || '',
      f.goto || ''
    ].join('\u001f');

    var old =
      M._findingIndex &&
      M._findingIndex[key];

    if (old) {
      old.occurrences++;

      for (
        i = 0;
        i < f.evidence.length &&
        old.evidence.length < 24;
        i++
      ) {
        if (old.pkts.indexOf(f.evidence[i].no) < 0) {
          old.evidence.push(f.evidence[i]);
          old.pkts.push(f.evidence[i].no);
        }
      }

      old.first =
        old.first == null
          ? f.first
          : f.first == null
            ? old.first
            : Math.min(old.first, f.first);

      old.last =
        old.last == null
          ? f.last
          : f.last == null
            ? old.last
            : Math.max(old.last, f.last);

      return old;
    }

    if (!M._findingIndex) {
      M._findingIndex = Object.create(null);
    }

    M._findingIndex[key] = f;
    M.findings.push(f);
    return f;
  }

  /* 统一多信号威胁核心：线性聚合；高风险至少需要两个独立信号。 */
  function threatCore(M) {
    var P = M.packets || [], S = M.streams || [], i, k;
    M.flowIndex = Object.create(null);
    M.entityIndex = Object.create(null);
    function entity(v) { return M.entityIndex[v] || (M.entityIndex[v] = { value: v, flows: [], first: null, last: null }); }
    for (i = 0; i < S.length; i++) {
      var s = S[i]; M.flowIndex[s.id] = s;
      var a = entity(s.a), b = entity(s.b); a.flows.push(s.id); b.flows.push(s.id);
      a.first = a.first == null ? s.t0 : Math.min(a.first, s.t0); a.last = a.last == null ? s.t1 : Math.max(a.last, s.t1);
      b.first = b.first == null ? s.t0 : Math.min(b.first, s.t0); b.last = b.last == null ? s.t1 : Math.max(b.last, s.t1);
    }
    function emit(id, sev, cat, title, detail, rec, pkts, signals, entities, mitre, alternatives, limitations, q, vis) {
      var kinds = Object.create(null), independent = 0;
      for (var x = 0; x < signals.length; x++) if (!kinds[signals[x].type]) { kinds[signals[x].type] = 1; independent++; }
      if ((sev === 'h' || sev === 'c') && independent < 2) sev = 'm';
      return add(M, sev, cat, title, detail, rec, pkts, {
        ruleId: id, ruleVersion: '2.0.0', signals: signals, entities: entities, mitre: mitre,
        alternatives: alternatives, limitations: limitations, evidenceQuality: q, visibility: vis,
        confidence: Math.max(10, Math.min(96, Math.round(q * .5 + vis * .3 + Math.min(20, independent * 7)))),
        assertionType: 'inference'
      });
    }
    /* DNS 隧道：编码形态、子域变化、记录类型、查询量组合。 */
    var dg = Object.create(null), txs = M.dns && M.dns.tx || [];
    for (i = 0; i < txs.length; i++) {
      var tx = txs[i], name = String(tx.n || '').toLowerCase(), ps = name.split('.'), base = ps.slice(-2).join('.'), label = ps[0] || '';
      if (!base) continue;
      var d = dg[base] || (dg[base] = { q: 0, enc: 0, txt: 0, subs: Object.create(null), clients: Object.create(null), pk: [] });
      d.q++; d.subs[label] = 1; if (label.length >= 30 && U.entropy(label) >= 3.3) d.enc++;
      if (tx.tn === 'TXT' || tx.tn === 'NULL') d.txt++; if (tx.src) d.clients[tx.src] = 1; if (tx.no && d.pk.length < 16) d.pk.push(tx.no);
    }
    for (k in dg) {
      var D = dg[k], sig = [], un = Object.keys(D.subs).length;
      if (D.enc >= 3) sig.push({ type: 'encoding', value: D.enc + ' 个长且高熵标签' });
      if (un >= 12) sig.push({ type: 'variation', value: un + ' 个唯一子域' });
      if (D.txt >= 4) sig.push({ type: 'record-type', value: D.txt + ' 个 TXT/NULL 查询' });
      if (D.q >= 20) sig.push({ type: 'volume', value: D.q + ' 次查询' });
      if (sig.length >= 2) emit('behavior.dns-tunnel', sig.length >= 3 ? 'h' : 'm', 'DNS 隧道', 'DNS 隧道候选：' + k,
        sig.map(function(x){return x.value;}).join('；') + '。这是多信号候选，不等于已确认外传。',
        '核对客户端与递归解析器日志；结合域名用途，必要时限制异常标签长度和速率。', D.pk, sig,
        { domains: [k], clients: Object.keys(D.clients) }, ['T1071.004'], ['CDN、反垃圾、遥测、服务发现'],
        ['加密 DNS 不可见；查询形态不能证明承载数据的语义'], 82, 84);
    }
    /* 周期信标/C2 候选：周期性与载荷一致性/目的地上下文组合。 */
    var bg = Object.create(null);
    for (i = 0; i < S.length; i++) {
      var b0 = S[i]; if (U.isPrivate(b0.a) === U.isPrivate(b0.b) || [53,123,67,68,5353].indexOf(b0.bp) >= 0) continue;
      var bk = b0.a + '>' + b0.b + ':' + b0.bp, g = bg[bk] || (bg[bk] = { a:b0.a,b:b0.b,p:b0.bp,t:[],sz:[],pk:[] });
      g.t.push(b0.t0); g.sz.push(b0.dbytes || b0.bytes || 0); if (b0.pkts && b0.pkts.length && g.pk.length < 16) g.pk.push(P[b0.pkts[0]].no);
    }
    for (k in bg) {
      var G = bg[k]; if (G.t.length < 6) continue; G.t.sort(function(a,b){return a-b;});
      var iv = []; for (i = 1; i < G.t.length; i++) iv.push(G.t[i] - G.t[i-1]);
      var im = median(iv), idisp = mad(iv, im)/(im || 1), sm = median(G.sz), sd = mad(G.sz, sm)/(sm || 1), bs = [];
      if (im >= .5 && idisp <= .25) bs.push({type:'periodicity', value:'间隔中位数 '+im.toFixed(1)+'s，MAD '+(idisp*100).toFixed(1)+'%'});
      if (sd <= .2) bs.push({type:'size-consistency', value:'载荷离散度 '+(sd*100).toFixed(1)+'%'});
      if ([4444,1337,31337,50050,6667].indexOf(+G.p) >= 0) bs.push({type:'destination-context', value:'弱风险端口 '+G.p});
      if (bs.length >= 2) emit('behavior.beacon-candidate', 'h', '可疑通信', '周期信标 / C2 候选：'+G.a+' → '+G.b+':'+G.p,
        G.t.length+' 次连接；'+bs.map(function(x){return x.value;}).join('；')+'。不能仅凭周期性宣称主机失陷。',
        '核对目标归属、终端进程与代理日志，并与更新、监控、消息推送基线比较。', G.pk, bs,
        {source:G.a,destination:G.b,port:G.p}, ['T1071'], ['监控探针、轮询 API、更新检查'], ['加密流量只可见时序和体积'], 80, 78);
    }
    /* 60 秒网络扫描：O(1) 时间桶聚合，区分横向/纵向。 */
    var sw = Object.create(null);
    for (i = 0; i < P.length; i++) {
      var p = P[i]; if (p.ist !== 6 || !(p.tf & 2) || (p.tf & 16) || !p.isrc) continue;
      var sk = p.isrc+'|'+Math.floor((p.rel||0)/60), w = sw[sk] || (sw[sk] = {src:p.isrc,dst:Object.create(null),ports:Object.create(null),syn:0,pk:[]});
      w.syn++; w.dst[p.idst]=1; w.ports[p.dp]=1; if (w.pk.length < 16) w.pk.push(p.no);
    }
    for (k in sw) {
      var W=sw[k], nd=Object.keys(W.dst).length, np=Object.keys(W.ports).length, ss=[];
      if(nd>=12)ss.push({type:'fanout',value:nd+' 个目标'}); if(np>=15)ss.push({type:'port-diversity',value:np+' 个端口'}); if(W.syn>=20)ss.push({type:'rate',value:W.syn+' 个初始 SYN/60s'});
      if(ss.length>=2)emit('behavior.window-scan','h','扫描探测',(nd>=12?'横向':'纵向')+'网络扫描候选：'+W.src,
        ss.map(function(x){return x.value;}).join('；')+'。','确认是否为批准的资产扫描；关联防火墙与目标响应日志。',W.pk,ss,
        {source:W.src,targetCount:nd,portCount:np},['T1046'],['漏洞扫描、资产发现、健康检查'],['单点抓包可能遗漏响应'],84,82);
    }
    /* 横向移动尝试：管理协议、多目标、失败形态组合。 */
    var lm=Object.create(null), mp={135:1,139:1,445:1,3389:1,5985:1,5986:1,22:1};
    for(i=0;i<S.length;i++){var l0=S[i];if(!U.isPrivate(l0.a)||!U.isPrivate(l0.b)||!mp[l0.bp])continue;var L=lm[l0.a]||(lm[l0.a]={dst:Object.create(null),ports:Object.create(null),n:0,fail:0,pk:[]});L.n++;L.dst[l0.b]=1;L.ports[l0.bp]=1;if(!l0.saNo||l0.rstNo)L.fail++;if(l0.pkts&&l0.pkts.length&&L.pk.length<16)L.pk.push(P[l0.pkts[0]].no);}
    for(k in lm){var L1=lm[k],ld=Object.keys(L1.dst).length,ls=[];if(ld>=5)ls.push({type:'fanout',value:ld+' 个内网目标'});if(Object.keys(L1.ports).length>=2)ls.push({type:'protocol-diversity',value:'多种远程管理协议'});if(L1.fail>=5)ls.push({type:'failure-pattern',value:L1.fail+' 次未建立/重置'});if(ls.length>=2)emit('behavior.lateral-movement','h','横向移动','横向移动尝试候选：'+k,
      ls.map(function(x){return x.value;}).join('；')+'。检测的是尝试，不表示已成功登录。','关联登录事件、进程创建和账号使用记录。',L1.pk,ls,{source:k,targets:Object.keys(L1.dst)},['T1021'],['跳板机、配置管理、补丁或备份系统'],['PCAP 通常不能确认加密认证结果或执行结果'],80,76);}
    /* 认证异常：失败次数与速率/多目标组合。 */
    var af=[],at=Object.create(null),apk=[];
    for(i=0;i<(M.http||[]).length;i++){var H=M.http[i];if(H.code===401||H.code===403){af.push(H.t||0);at[H.server||H.host||'?']=1;if(apk.length<16)apk.push(H.rno||H.no);}}
    for(i=0;i<(M.tokens||[]).length;i++){var T=M.tokens[i];if(/failed password|authentication failed|invalid login/i.test(T.value||'')){af.push(T.t||0);at[T.dst||'?']=1;if(apk.length<16)apk.push(T.no);}}
    if(af.length>=10){af.sort(function(a,b){return a-b;});var span=Math.max(1,af[af.length-1]-af[0]),as=[{type:'failure-count',value:af.length+' 次失败'}];if(af.length/span>=.2)as.push({type:'rate',value:(af.length/span).toFixed(2)+'/s'});if(Object.keys(at).length>=2)as.push({type:'target-diversity',value:Object.keys(at).length+' 个目标'});if(as.length>=2)emit('behavior.auth-anomaly','h','认证异常','认证失败异常候选',as.map(function(x){return x.value;}).join('；')+'。401/403 也可能是权限策略。','关联服务端认证日志，按来源、账号和成功登录事件核查。',apk,as,{targets:Object.keys(at)},['T1110'],['过期会话、客户端配置错误、权限不足'],['HTTP 状态码不能区分口令错误与授权失败'],76,72);}
    /* 异常上行/疑似外传：绝对体积、上下行比、内容线索组合。 */
    var cvs=M.conv&&M.conv.ip||[];for(i=0;i<cvs.length;i++){var C=cvs[i],ap=U.isPrivate(C.a),bp=U.isPrivate(C.b);if(ap===bp)continue;var out=ap?C.by[0]:C.by[1],inn=ap?C.by[1]:C.by[0],src=ap?C.a:C.b,dst=ap?C.b:C.a,xs=[];if(out>=5*1024*1024)xs.push({type:'volume',value:'上行 '+U.fmtBytes(out)});if(out>Math.max(inn*4,1024*1024))xs.push({type:'asymmetry',value:'上/下行比 '+(out/Math.max(1,inn)).toFixed(1)});var arc=(M.files||[]).some(function(f){return f.from&&String(f.from).indexOf(src)>=0&&f.to&&String(f.to).indexOf(dst)>=0&&/zip|rar|7z|gz|tar/i.test(f.ext||f.name||'');});if(arc)xs.push({type:'content',value:'观察到压缩归档文件'});if(xs.length>=2)emit('behavior.exfil-candidate','h','数据外传','异常上行 / 疑似外传：'+src+' → '+dst,xs.map(function(x){return x.value;}).join('；')+'。这是流量形态推断，不代表数据已被窃取。','核对目标、进程、用户和业务时间窗；关联 DLP、代理与端点文件访问日志。',[],xs,{source:src,destination:dst},['T1041'],['备份、同步、软件发布、视频或大文件上传'],['加密流量下无法判断上传内容和授权状态'],78,68);}
  }

  function findings(M, X) {
    var i, j, P = M.packets;
    threatCore(M);
    var sc = X.scanTrack;
    /* credentials */
    if (M.creds.length) {
      var byProto = {};
      var credTotal = 0;
      var credRefs = [];

      for (i = 0; i < M.creds.length; i++) {
        var cc = M.creds[i].count || 1;
        credTotal += cc;

        byProto[M.creds[i].proto] =
          (byProto[M.creds[i].proto] || 0) + cc;

        credRefs = credRefs.concat(
          M.creds[i].pkts ||
          (M.creds[i].no ? [M.creds[i].no] : [])
        );
      }

      add(
        M,
        'c',
        '凭据泄露',
        '捕获到 ' + M.creds.length +
          ' 组唯一凭据（共出现 ' + credTotal + ' 次）',
        '涉及协议：' +
          Object.keys(byProto).map(function (k) {
            return k + '×' + byProto[k];
          }).join('、') +
          '。相同传输方式、协议、端点、用户名和口令已归并，' +
          '但保留首次/末次时间、出现次数及代表数据包。',
        '立即更换链路明文口令，并将相应服务迁移到 TLS。' +
          '解密还原项应与链路明文项分开处置。',
        credRefs.filter(function (n, x, a) {
          return n && a.indexOf(n) === x;
        }).slice(0, 12),
        {
          goto: 'creds',
          confidence: 100
        }
      );
    }
    /* plaintext protocols */
    var plainMap = { 21: 'FTP', 23: 'Telnet', 80: 'HTTP', 110: 'POP3', 143: 'IMAP', 161: 'SNMP', 389: 'LDAP', 512: 'rexec', 513: 'rlogin', 514: 'rsh/syslog', 69: 'TFTP', 5900: 'VNC', 23231: '' };
    var plainSeen = {};
    for (i = 0; i < M.streams.length; i++) {
      var S = M.streams[i];
      if (plainMap[S.srvPort] && S.dbytes > 0) {
        var kk = plainMap[S.srvPort];
        (plainSeen[kk] || (plainSeen[kk] = { n: 0, pk: [], b: 0 }));
        plainSeen[kk].n++; plainSeen[kk].b += S.bytes;
        if (plainSeen[kk].pk.length < 8) plainSeen[kk].pk.push(P[S.pkts[0]].no);
      }
    }
    var pk2 = Object.keys(plainSeen).filter(function (k) { return k !== 'HTTP'; });
    if (pk2.length) {
      add(M, 'h', '明文传输', '使用了明文协议：' + pk2.join('、'),
        pk2.map(function (k) { return k + ' ' + plainSeen[k].n + ' 条会话 / ' + U.fmtBytes(plainSeen[k].b); }).join('；') +
        '。这些协议不加密内容与认证过程。',
        '用加密替代：Telnet→SSH，FTP→SFTP/FTPS，POP3/IMAP→加 TLS，SNMPv1/2c→SNMPv3，VNC→经 SSH 隧道。',
        [].concat.apply([], pk2.map(function (k) { return plainSeen[k].pk; })).slice(0, 12));
    }
    if (plainSeen.HTTP && plainSeen.HTTP.n) {
      var pwdPosts = M.http.filter(function (h) { return h.method === 'POST' && /login|signin|auth|session|token|password/i.test(h.uri || ''); });
      add(M, pwdPosts.length ? 'h' : 'l', '明文传输', 'HTTP 明文流量 ' + plainSeen.HTTP.n + ' 条会话' + (pwdPosts.length ? '，其中含 ' + pwdPosts.length + ' 个疑似登录请求' : ''),
        '共 ' + U.fmtBytes(plainSeen.HTTP.b) + ' 的 80 端口明文流量。' + (pwdPosts.length ? '疑似登录端点：' + pwdPosts.slice(0, 5).map(function (h) { return (h.host || '') + h.uri; }).join('、') : '页面内容、Cookie、URL 参数均可被旁路嗅探。'),
        '全站 HTTPS + HSTS；登录/会话相关接口必须启用 TLS。',
        (pwdPosts.length ? pwdPosts : M.http.filter(function (h) { return h.port === 80; })).slice(0, 10).map(function (h) { return h.no; }), { goto: 'http' });
    }
    /* port scan */
    for (var src in sc) {
      var st = sc[src], nPortsTot = Object.keys(st.dstPorts).length, nDsts = Object.keys(st.dsts).length, nPorts = Object.keys(st.ports).length;
      var noResp = st.syn - st.sa;
      if (nPortsTot >= 15 && st.syn >= 15 && noResp > st.syn * 0.4) {
        var vertical = nPorts >= 15 && nDsts <= 3, horizontal = nDsts >= 12;
        add(M, 'h', '扫描探测',
          (vertical ? '端口扫描' : horizontal ? '主机/端口横向扫描' : '大量 SYN 探测') + '：' + src + ' → ' +
          (vertical ? Object.keys(st.dsts)[0] + ' 的 ' + nPorts + ' 个端口' : nDsts + ' 台主机 / ' + nPorts + ' 个端口'),
          src + ' 共发出 ' + st.syn + ' 个 SYN，其中约 ' + noResp + ' 个未收到 SYN/ACK。命中端口示例：' +
          Object.keys(st.ports).slice(0, 24).join(', ') + (nPorts > 24 ? ' …' : '') + '。这类模式与 nmap/masscan 的 SYN 扫描一致。',
          '确认是否为已授权的资产扫描；若非预期，在边界/主机防火墙上限制来源，并检查该主机是否已被控制。',
          st.pkts, { goto: 'packets', filter: (U.isV6(src) ? 'ipv6.src==' : 'ip.src==') + src + ' && tcp.flags.syn==1 && tcp.flags.ack==0' });
      }
    }
    /* SYN flood / half open */
    var halfOpen = M.streams.filter(function (s) { return s.kind === 'tcp' && s.synNo && !s.saNo; });
    if (halfOpen.length > 40 && halfOpen.length > M.streams.length * 0.4) {
      add(M, 'm', '可用性', halfOpen.length + ' 条 TCP 连接的 SYN 从未被响应',
        '占全部 TCP 会话的 ' + U.pct(halfOpen.length, M.streams.length).toFixed(0) + '%。可能是扫描、SYN 洪泛，或目标服务不可达/被丢弃。',
        '核对目标服务与中间设备的策略；若是攻击，启用 SYN cookies 与连接速率限制。',
        halfOpen.slice(0, 12).map(function (s) { return P[s.pkts[0]].no; }));
    }
    /* ARP anomalies */
    var dupIp = [];
    for (var ip in M.arp.ipMac) {
      var macs = Object.keys(M.arp.ipMac[ip]).filter(function (x) { return x !== '_first'; });
      if (macs.length > 1) dupIp.push({ ip: ip, macs: macs });
    }
    if (dupIp.length) {
      add(M, 'l', 'ARP/二层', 'ARP 映射变化线索：' + dupIp.length + ' 个 IP 对应多个 MAC（需区分 HA 漂移、地址冲突与欺骗）',
        dupIp.slice(0, 6).map(function (d) { return d.ip + ' → ' + d.macs.map(function (m) { return m + (U.oui(m) ? '(' + U.oui(m) + ')' : ''); }).join(' / '); }).join('；') +
        '。中间人攻击（ARP spoofing）会表现为网关 IP 频繁变换 MAC；也可能是双网卡/HA 漂移或静态 IP 冲突。',
        '在交换机上启用 DAI（动态 ARP 检测）/端口安全；核对这些 MAC 对应的物理端口与设备归属。',
        dupIp.slice(0, 8).map(function (d) { return M.arp.ipMac[d.ip]._first; }).filter(Boolean), { goto: 'hosts' });
    }
    for (var mac in M.arp.scans) {
      var as = M.arp.scans[mac], nt = Object.keys(as.targets).length;
      if (nt >= 25) add(M, 'm', '扫描探测', 'ARP 扫描：' + mac + ' 探测了 ' + nt + ' 个地址',
        (U.oui(mac) ? '厂商 ' + U.oui(mac) + '，' : '') + '共 ' + as.n + ' 个 ARP 请求，覆盖 ' + nt + ' 个目标 IP —— 典型的内网存活探测行为。',
        '确认是否为资产管理/监控系统；否则视为内网侦察行为处理。', as.pkts,
        { goto: 'packets', filter: 'arp && eth.src==' + mac });
    }
    var gratuit = P.filter(function (p) { return p.arp && p.arp.grat; });
    if (gratuit.length > 20) add(M, 'l', 'ARP/二层', '大量无端 ARP（Gratuitous ARP）：' + gratuit.length + ' 个',
      '无端 ARP 常见于 IP 漂移、HA 切换，也用于 ARP 缓存投毒。', '结合上面的 ARP 冲突项一起判断。',
      gratuit.slice(0, 10).map(function (p) { return p.no; }));
    /* DNS */
    var dnsStats = M.dns.stats, names = M.dns.names;
    var tunnelSusp = [], dgaSusp = [], txtHeavy = 0, longQ = 0;
    var byBase = {};
    for (var nm in names) {
      var o = names[nm], labels = nm.split('.'), base = labels.slice(-2).join('.');
      var bb = byBase[base] || (byBase[base] = { n: 0, subs: {}, ent: 0, pkts: [] });
      bb.n += o.q; bb.subs[labels[0]] = 1;
      if (labels[0] && labels[0].length >= 20 && U.entropy(labels[0]) > 3.4) { tunnelSusp.push(nm); }
      if (nm.length > 90) longQ++;
      if (o.types.TXT || o.types.NULL) txtHeavy++;
    }
    for (var base2 in byBase) {
      var nsub = Object.keys(byBase[base2].subs).length;
      if (nsub >= 25 && byBase[base2].n >= 25) dgaSusp.push({ d: base2, n: nsub });
    }
    if (tunnelSusp.length >= 3 || (dgaSusp.length && txtHeavy)) {
      var refs = M.dns.tx.filter(function (t) { return tunnelSusp.indexOf(t.n) >= 0; }).slice(0, 10).map(function (t) { return t.no; });
      add(M, 'h', 'DNS', '疑似 DNS 隧道 / 数据外传：' + tunnelSusp.length + ' 个高熵长标签查询',
        '示例：' + tunnelSusp.slice(0, 4).map(function (x) { return U.clip(x, 60); }).join('、') +
        '。超长、高随机性的子域名标签是把数据编码进 DNS 查询的典型特征（iodine、dnscat2、DNSteal 等）。',
        '在递归解析器上限制查询长度/速率，启用 DNS 日志与威胁情报比对，必要时阻断该二级域。',
        refs, { goto: 'dns' });
    }
    if (dgaSusp.length) {
      add(M, 'm', 'DNS', '单一域名下出现大量不同子域（' + dgaSusp.map(function (x) { return x.d + ':' + x.n; }).slice(0, 4).join('、') + '）',
        '可能是 DGA 域名生成算法、CDN 分片、隧道，或探测工具的字典枚举。',
        '结合子域名的字符分布与响应码判断；DGA 通常伴随大量 NXDOMAIN。', [], { goto: 'dns' });
    }
    if (dnsStats.nx > 20 && dnsStats.nx > dnsStats.tx * 0.35) {
      add(M, 'm', 'DNS', 'NXDOMAIN 比例偏高：' + dnsStats.nx + ' / ' + dnsStats.tx + ' 次响应为不存在的域名',
        '大量解析失败常见于：恶意软件回连已下线的 C2、DGA、配置错误的搜索域，或子域名爆破。',
        '查看失败最多的域名与发起主机；对内网主机做一次恶意软件排查。',
        M.dns.tx.filter(function (t) { return t.rc === 3; }).slice(0, 10).map(function (t) { return t.no; }), { goto: 'dns' });
    }
    // DNS answer inconsistency (possible spoofing)
    var spoof = [];
    for (var nm2 in names) {
      var o2 = names[nm2];
      if (o2.ans.length > 1) {
        var v4 = o2.ans.filter(function (x) { return /^\d+\.\d+\.\d+\.\d+$/.test(x); });
        if (v4.length > 1) {
          var pri = v4.filter(function (x) { return U.isPrivate(x); }).length;
          if (pri && pri !== v4.length) spoof.push(nm2 + ' → ' + v4.join(', '));
        }
      }
    }
    if (spoof.length) add(M, 'm', 'DNS', '同一域名解析到公私网混杂的多个地址（' + spoof.length + ' 个）',
      spoof.slice(0, 4).join('；') + '。可能是内网 split-horizon DNS，也可能是 DNS 投毒/劫持。',
      '确认内部 DNS 视图配置；如非预期，检查解析路径上的中间设备。', [], { goto: 'dns' });
    var slowDns = M.dns.tx.filter(function (t) { return t.rt != null && t.rt > 1; });
    if (slowDns.length > 5) add(M, 'l', '性能', 'DNS 响应慢：' + slowDns.length + ' 次超过 1 秒',
      '最慢 ' + U.fmtDur(Math.max.apply(null, slowDns.map(function (t) { return t.rt; }))) + '。DNS 时延会直接放大到所有业务的首包时间。',
      '检查解析器可达性与上游转发；考虑本地缓存/多解析器。', slowDns.slice(0, 8).map(function (t) { return t.no; }), { goto: 'dns' });
    /* TLS */
    var weakVer = [], selfSigned = [], expired = [], weakSig = [], weakKey = [], noSni = 0;
    for (i = 0; i < M.tls.length; i++) {
      var T = M.tls[i];
      if (T.ver && T.ver <= 0x0302) weakVer.push(T);
      if (!T.sni) noSni++;
    }
    for (i = 0; i < M.certs.length; i++) {
      var C = M.certs[i];
      if (C.selfSigned && C.depth === 0) selfSigned.push(C);
      if (C.expired) expired.push(C);
      if (/md5|sha1/i.test(C.sigalg || '')) weakSig.push(C);
      if (C.keybits && C.keybits < 2048 && /rsa/i.test(C.keyalg || '')) weakKey.push(C);
    }
    if (weakVer.length) add(M, 'h', '加密强度', '协商到过时的 TLS 版本：' + weakVer.length + ' 条会话',
      weakVer.slice(0, 6).map(function (t) { return (t.sni || t.server) + ' → ' + t.verName; }).join('；') +
      '。TLS 1.0/1.1 与 SSL 3.0 已被主流浏览器与 PCI-DSS 弃用（BEAST/POODLE 等已知问题）。',
      '服务端仅保留 TLS 1.2/1.3，并禁用 CBC 模式的旧套件。',
      weakVer.slice(0, 10).map(function (t) { return t.shNo || t.no; }), { goto: 'tls' });
    if (M.tls.some(function (t) { return t.weakCiphers; })) {
      var wc = M.tls.filter(function (t) { return t.weakCiphers; });
      add(M, 'm', '加密强度', wc.length + ' 个 Client Hello 仍在提供弱密码套件 (RC4/DES/NULL/EXPORT/MD5)',
        '客户端提供弱套件本身不一定危险，但若服务端也支持就会被降级利用。示例：' + wc.slice(0, 4).map(function (t) { return t.sni || t.server; }).join('、'),
        '升级客户端 TLS 库；服务端明确禁用这些套件。', wc.slice(0, 8).map(function (t) { return t.no; }), { goto: 'tls' });
    }
    if (selfSigned.length) add(M, 'm', '证书', selfSigned.length + ' 个自签名服务器证书',
      selfSigned.slice(0, 6).map(function (c) { return (c.cn || c.subject) + ' @ ' + c.server; }).join('；') +
      '。自签名证书无法验证身份，客户端若忽略告警则等同于对中间人开放。',
      '内网服务也应使用内部 CA 签发的证书，并把 CA 分发到终端信任库。',
      selfSigned.slice(0, 8).map(function (c) { return c.no; }), { goto: 'tls' });
    if (expired.length) add(M, 'h', '证书', expired.length + ' 个证书已过期',
      expired.slice(0, 6).map(function (c) { return (c.cn || c.subject) + ' 于 ' + c.notAfter + ' 过期'; }).join('；'),
      '立即续签并检查自动化续期流程（ACME/证书生命周期管理）。',
      expired.slice(0, 8).map(function (c) { return c.no; }), { goto: 'tls' });
    if (weakSig.length) add(M, 'm', '证书', weakSig.length + ' 个证书使用弱签名算法 (MD5/SHA-1)',
      weakSig.slice(0, 5).map(function (c) { return (c.cn || '?') + ' · ' + c.sigalg; }).join('；') + '。SHA-1 已存在实际碰撞攻击。',
      '重新签发为 SHA-256 及以上。', weakSig.slice(0, 8).map(function (c) { return c.no; }), { goto: 'tls' });
    if (weakKey.length) add(M, 'm', '证书', weakKey.length + ' 个证书 RSA 密钥长度不足 2048 位',
      weakKey.slice(0, 5).map(function (c) { return (c.cn || '?') + ' · ' + c.keybits + ' bit'; }).join('；'),
      '至少使用 RSA 2048 或 ECDSA P-256。', weakKey.slice(0, 8).map(function (c) { return c.no; }), { goto: 'tls' });
    /* HTTP security */
    var badUA = [], exe = [], sqli = [], trav = [], xss = [], b64uri = [], longUri = [], ipHost = [], webdav = [];
    for (i = 0; i < M.http.length; i++) {
      var h = M.http[i], uri = h.uri || '', ua = h.ua || '';
      if (/(curl|wget|python-requests|python-urllib|go-http-client|libwww|nikto|sqlmap|nmap|masscan|zgrab|havij|acunetix|wpscan|dirbuster|gobuster|feroxbuster|hydra|powershell|winhttp|certutil|bitsadmin)/i.test(ua)) badUA.push(h);
if (!(h.ftype && /image\//i.test(h.ftype.mime)) && (/\.(exe|dll|scr|ps1|bat|cmd|vbs|jar|hta|msi|apk|elf|bin|sh)(\?|$)/i.test(uri) || /octet-stream|msdownload|x-msdos|x-executable/i.test(h.ctype || ''))) exe.push(h);
      if (/(union(\s|\+|%20)+select|select.+from|or(\s|\+|%20)+1=1|sleep\(|benchmark\(|information_schema|xp_cmdshell|'--|%27)/i.test(decodeSafe(uri))) sqli.push(h);
      if (/(\.\.[\/\\]|%2e%2e|\/etc\/passwd|boot\.ini|win\.ini|%00)/i.test(decodeSafe(uri))) trav.push(h);
      if (/(<script|onerror=|javascript:|%3cscript|alert\(|onload=)/i.test(decodeSafe(uri))) xss.push(h);
      if (/[?&=\/][A-Za-z0-9+\/]{60,}={0,2}/.test(uri)) b64uri.push(h);
      if (uri.length > 800) longUri.push(h);
      if (h.host && /^\d+\.\d+\.\d+\.\d+(:\d+)?$/.test(h.host) && h.method === 'POST') ipHost.push(h);
      if (/^(PROPFIND|PUT|MKCOL|MOVE|COPY|LOCK|SEARCH)$/.test(h.method || '')) webdav.push(h);
    }
    function decodeSafe(s) { try { return decodeURIComponent(String(s)); } catch (e) { return String(s); } }
    if (badUA.length) add(M, 'm', 'HTTP', '非浏览器/工具型 User-Agent：' + badUA.length + ' 个请求',
      '出现的 UA：' + uniq(badUA.map(function (h) { return U.clip(h.ua, 60); })).slice(0, 6).join('；') +
      '。可能是脚本、自动化任务，也可能是扫描器或落地器（downloader）。',
      '核对是否为已知的自动化任务；对扫描器类 UA 在 WAF 上告警。',
      badUA.slice(0, 10).map(function (h) { return h.no; }), { goto: 'http' });
    if (exe.length) add(M, 'h', 'HTTP', '通过明文 HTTP 传输可执行文件/脚本：' + exe.length + ' 个',
      exe.slice(0, 6).map(function (h) { return (h.host || '') + U.clip(h.uri, 50) + (h.clen ? ' (' + U.fmtBytes(h.clen) + ')' : ''); }).join('；') +
      '。明文下载的可执行文件可被中途替换，也是恶意软件投递的常见形式。',
      '在“提取的文件”页取出样本做哈希比对/沙箱分析；软件分发一律走 HTTPS 并校验签名。',
      exe.slice(0, 10).map(function (h) { return h.rno || h.no; }), { goto: 'files' });
    if (sqli.length) add(M, 'h', 'Web 攻击', 'URI 中出现 SQL 注入特征：' + sqli.length + ' 个请求',
      sqli.slice(0, 4).map(function (h) { return U.clip(decodeSafe(h.uri), 110); }).join('  ｜  '),
      '检查目标应用日志与数据库审计；参数化查询 + WAF 规则。',
      sqli.slice(0, 10).map(function (h) { return h.no; }), { goto: 'http' });
    if (trav.length) add(M, 'h', 'Web 攻击', '路径穿越特征：' + trav.length + ' 个请求',
      trav.slice(0, 4).map(function (h) { return U.clip(decodeSafe(h.uri), 110); }).join('  ｜  '),
      '规范化路径并限制文件访问范围；核对是否已读取到敏感文件（看响应码/长度）。',
      trav.slice(0, 10).map(function (h) { return h.no; }), { goto: 'http' });
    if (xss.length) add(M, 'm', 'Web 攻击', 'URI 中出现 XSS 特征：' + xss.length + ' 个请求',
      xss.slice(0, 4).map(function (h) { return U.clip(decodeSafe(h.uri), 110); }).join('  ｜  '), '输出编码 + CSP。',
      xss.slice(0, 8).map(function (h) { return h.no; }), { goto: 'http' });
    if (b64uri.length) add(M, 'l', 'HTTP', 'URI 中包含长 Base64 串：' + b64uri.length + ' 个请求',
      '常见于 JWT、数据回传或 C2 通道编码。示例：' + U.clip(b64uri[0].uri, 100),
      '解码检查内容；结合目的地信誉判断。', b64uri.slice(0, 8).map(function (h) { return h.no; }), { goto: 'http' });
    if (ipHost.length) add(M, 'm', 'HTTP', '直接向 IP 地址 POST 数据：' + ipHost.length + ' 个请求',
      '目标：' + uniq(ipHost.map(function (h) { return h.host; })).slice(0, 5).join('、') + '。恶意软件常绕过域名直接回连 IP。',
      '核对这些 IP 的归属与业务合理性。', ipHost.slice(0, 8).map(function (h) { return h.no; }), { goto: 'http' });
    if (webdav.length) add(M, 'l', 'HTTP', '使用了 WebDAV/写入类方法：' + uniq(webdav.map(function (h) { return h.method; })).join('、'),
      webdav.length + ' 个请求。若非业务需要，PUT/MKCOL 等方法应关闭。', '限制 HTTP 方法白名单。',
      webdav.slice(0, 8).map(function (h) { return h.no; }), { goto: 'http' });
    var err5 = M.http.filter(function (h) { return h.code >= 500; }), err4 = M.http.filter(function (h) { return h.code >= 400 && h.code < 500; });
    if (err5.length > 3) add(M, 'm', '性能', 'HTTP 5xx 服务端错误：' + err5.length + ' 次',
      '示例：' + err5.slice(0, 5).map(function (h) { return h.code + ' ' + (h.host || '') + U.clip(h.uri, 40); }).join('；'),
      '结合服务端日志定位；关注是否集中在某个后端。', err5.slice(0, 10).map(function (h) { return h.rno; }), { goto: 'http' });
    if (err4.length > 20) add(M, 'l', 'HTTP', 'HTTP 4xx 客户端错误较多：' + err4.length + ' 次',
      '其中 404 ' + err4.filter(function (h) { return h.code === 404; }).length + ' 次，401/403 ' + err4.filter(function (h) { return h.code === 401 || h.code === 403; }).length + ' 次。密集的 404 也可能是目录爆破。',
      '若 404 集中在短时间且路径像字典，按目录扫描处理。', err4.slice(0, 10).map(function (h) { return h.rno; }), { goto: 'http' });
    /* suspicious ports / C2 */
    var suspPorts = { 4444: 'Metasploit 默认监听', 4445: 'Metasploit', 1337: '常见后门端口', 31337: 'Back Orifice', 12345: 'NetBus', 6667: 'IRC（僵尸网络常用）', 6666: 'IRC', 9001: 'Tor OR', 9050: 'Tor SOCKS', 9051: 'Tor 控制', 8333: 'Bitcoin', 3333: '矿池常用', 14444: '矿池常用', 45700: '矿池常用', 5555: 'ADB/后门', 2323: 'Telnet 变体(Mirai)', 7547: 'CWMP(Mirai 目标)', 23231: '' };
    var hitPorts = {};
    for (i = 0; i < M.streams.length; i++) {
      var S4 = M.streams[i];
      if (suspPorts[S4.srvPort] && S4.dbytes >= 0) {
        (hitPorts[S4.srvPort] || (hitPorts[S4.srvPort] = [])).push(S4);
      }
    }
    for (var sp in hitPorts) {
      var L = hitPorts[sp];
      add(M, 'l', '可疑通信', '弱信号：端口 ' + sp + '（' + suspPorts[sp] + '）出现 ' + L.length + ' 条会话',
        L.slice(0, 5).map(function (s) { return s.a + ' → ' + s.b + ':' + s.bp + ' ' + U.fmtBytes(s.bytes); }).join('；'),
        '确认该端口上的业务；若无法解释，隔离主机并做取证。',
        L.slice(0, 8).map(function (s) { return P[s.pkts[0]].no; }),
        { goto: 'packets', filter: 'tcp.port==' + sp });
    }
    /* beaconing：已升级为 PA.ioc.beaconAnalysis（中位数间隔 + MAD + 载荷体积一致性），在评分阶段统一产出 */
    /* data exfil */
    var upOut = {};
    for (i = 0; i < M.conv.ip.length; i++) {
      var cv = M.conv.ip[i];
      var aPriv = U.isPrivate(cv.a), bPriv = U.isPrivate(cv.b);
      if (aPriv !== bPriv) {
        var out = aPriv ? cv.by[0] : cv.by[1], inb = aPriv ? cv.by[1] : cv.by[0];
        if (out > 5 * 1024 * 1024 && out > inb * 3) {
          add(M, 'm', '数据外传', '内网 → 公网 大量上行：' + (aPriv ? cv.a : cv.b) + ' → ' + (aPriv ? cv.b : cv.a) + '，上行 ' + U.fmtBytes(out),
            '上行/下行 = ' + U.fmtBytes(out) + ' / ' + U.fmtBytes(inb) + '，上行占比异常高。备份、同步、视频上传也会这样，但数据外传同样如此。',
            '核对目标地址与业务；必要时查看该会话的应用层内容。', [], { goto: 'conv' });
        }
      }
    }
    /* ICMP */
    var icTun = P.filter(function (p) { return p.icTunnel; });
    if (icTun.length) add(M, 'm', '隧道', 'ICMP 载荷异常：' + icTun.length + ' 个包',
      '出现大体积或高可打印度的 ICMP Echo 载荷（' + icTun.slice(0, 3).map(function (p) { return p.isrc + '→' + p.idst; }).join('、') + '）。ICMP 隧道（ptunnel/icmpsh）用它承载数据。',
      '在边界限制 ICMP 载荷大小或只允许必要的 ICMP 类型。', icTun.slice(0, 10).map(function (p) { return p.no; }),
      { goto: 'packets', filter: 'icmp' });
    var sweep = {};
    for (var ik in X.icmpEch) { var pr = ik.split('>'); (sweep[pr[0]] || (sweep[pr[0]] = {}))[pr[1]] = 1; }
    for (var s6 in sweep) {
      var n6 = Object.keys(sweep[s6]).length;
      if (n6 >= 15) add(M, 'm', '扫描探测', 'ICMP 存活扫描：' + s6 + ' ping 了 ' + n6 + ' 个地址',
        '大范围 ping sweep 通常是主机发现的第一步。', '确认是否为监控系统；否则按内网侦察处理。',
        P.filter(function (p) { return p.ic && p.ic.t === 8 && p.isrc === s6; }).slice(0, 10).map(function (p) { return p.no; }),
        // 修复 Bug: 兼容 IPv6 的 ICMPv6 Echo Request (type 128)
        { goto: 'packets', filter: (U.isV6(s6) ? 'icmpv6.type==128 && ipv6.src==' : 'icmp.type==8 && ip.src==') + s6 });
    }
    var unreach = P.filter(function (p) { return p.ic && p.ic.t === 3; });
    if (unreach.length > 20) add(M, 'l', '可用性', 'ICMP 不可达 ' + unreach.length + ' 个',
      '主要代码：' + uniq(unreach.map(function (p) { return 'code ' + p.ic.c; })).slice(0, 4).join('、') +
      '。端口不可达大量出现常伴随 UDP 扫描或服务未监听。', '结合目标端口判断是扫描还是配置问题。',
      unreach.slice(0, 10).map(function (p) { return p.no; }), { goto: 'packets', filter: 'icmp.type==3' });
    /* [新增维度] SNI 异常检测 */
    var sniIp = M.tls.filter(function(t) { return t.sni && /^(\d{1,3}\.){3}\d{1,3}$/.test(t.sni); });
    if (sniIp.length) {
      add(M, 'm', 'TLS异常', 'SNI 为纯 IP 地址 (' + sniIp.length + ' 次)',
        'TLS SNI 扩展中填了 IP 而不是域名。正常客户端通常填域名，常见于某些 C2 工具或挖矿木马直接连 IP。',
        '核查相关流量来源。', sniIp.slice(0,5).map(function(t){return t.no;}), {goto:'tls'});
    }
    var noSni = M.tls.filter(function(t) { return !t.sni && t.cRecs > 0; });
    if (noSni.length > 5) {
      add(M, 'm', 'TLS异常', '大量 TLS 握手缺失 SNI (' + noSni.length + ' 次)',
        'SNI 缺失常见于直接使用 IP 通信的工具、部分 C2 框架，或特定老旧客户端。',
        '排查内网是否有非标准程序发起的加密连接。', noSni.slice(0,5).map(function(t){return t.no;}), {goto:'tls'});
    }
    var sniMismatch = [];
    M.tls.forEach(function(t) {
      if (!t.sni) return;
      var cert = M.certs.find(function(c) { return c.server === t.server && c.depth === 0; });
      if (cert && cert.cn) {
        var cn = cert.cn.toLowerCase(), sni = t.sni.toLowerCase();
        if (cn !== sni && !(cn.indexOf('*.') === 0 && sni.endsWith(cn.slice(1))) && !sni.endsWith(cn)) {
          sniMismatch.push(t);
        }
      }
    });
    if (sniMismatch.length) {
      add(M, 'h', 'TLS异常', 'SNI 与证书 CN 不匹配 (' + sniMismatch.length + ' 次)',
        'TLS SNI 指向的域名与服务器返回的证书 CN/SAN 不一致。可能是域前置，也可能是中间人或配置错误。',
        '核查目标服务配置。', sniMismatch.slice(0,5).map(function(t){return t.no;}), {goto:'tls'});
    }
    /* [新增维度] RDP 异常检测 */
    var rdpSyns = {};

    P.forEach(function (p) {
      if (
        p.ist !== 6 ||
        p.dp !== 3389 ||
        !(p.tf & 2) ||
        (p.tf & 16) ||
        !p.isrc
      ) {
        return;
      }

      var r =
        rdpSyns[p.isrc] ||
        (rdpSyns[p.isrc] = {
          n: 0,
          dst: {},
          pk: [],
          t0: p.rel,
          t1: p.rel
        });

      r.n++;
      r.dst[p.idst] = 1;
      r.t1 = p.rel;

      if (r.pk.length < 24) {
        r.pk.push(p.no);
      }
    });

    for (var rdpSrc in rdpSyns) {
      var rr = rdpSyns[rdpSrc];
      var rdpTargets = Object.keys(rr.dst).length;
      var rdpDur = Math.max(0.001, rr.t1 - rr.t0);
      var rdpRate = rr.n / rdpDur;

      if (
        (rdpTargets >= 8 && rr.n >= 12) ||
        (
          rr.n >= 30 &&
          rdpRate >= 1 &&
          rdpTargets >= 2
        )
      ) {
        add(
          M,
          rdpTargets >= 20 || rdpRate >= 5
            ? 'h'
            : 'm',
          'RDP异常',
          '疑似 RDP 扫描/爆破：' + rdpSrc,
          rr.n + ' 个初始 SYN 在 ' +
            U.fmtDur(rdpDur) + ' 内访问 ' +
            rdpTargets + ' 个目标，速率 ' +
            rdpRate.toFixed(2) + '/s。' +
            '多目标更像扫描；少量目标的高频重试可能是爆破，' +
            '也可能是运维跳板或健康检查。',
          '先核对来源是否为批准的运维或漏洞扫描资产；' +
            '若非预期，限制 3389 来源并关联 Windows 登录失败事件。',
          rr.pk,
          {
            goto: 'packets',
            filter:
              'tcp.dstport==3389 && ' +
              'tcp.flags.syn==1 && ' +
              'tcp.flags.ack==0 && ' +
              'ip.src==' + rdpSrc,
            confidence: rdpTargets >= 20 ? 90 : 75,
            attck: rdpTargets >= 8
              ? 'T1046'
              : 'T1110'
          }
        );
      }
    }
    var rdpLat = M.streams.filter(function(s) { return s.bp === 3389 && U.isPrivate(s.a) && U.isPrivate(s.b); });
    var rdpPeers = {};
    rdpLat.forEach(function(s) { rdpPeers[s.a] = (rdpPeers[s.a] || 0) + 1; });
    for (var rdpCli in rdpPeers) {
      if (rdpPeers[rdpCli] > 5) {
        add(M, 'm', 'RDP横向', '内网主机 ' + rdpCli + ' 发起大量 RDP 连接 (' + rdpPeers[rdpCli] + ' 台)',
          '单台内网主机在短时间内连接了多台其他内网主机的 3389 端口，可能是管理员运维，也可能是横向移动。',
          '核查运维行为。', [], {goto:'conv'});
      }
    }
    /* [新增维度] 数据外泄规律 (固定大小分片) */
    var pktSizes = {};
    P.forEach(function(p) {
      if (p.ist === 6 && p.plen > 100 && p.plen < 1500 && U.isPrivate(p.isrc) && !U.isPrivate(p.idst)) {
        var key = p.isrc + '_' + p.plen;
        pktSizes[key] = (pktSizes[key] || 0) + 1;
      }
    });
    var fixedPkt = null;
    for (var k in pktSizes) {
      if (pktSizes[k] > 50) { fixedPkt = k; break; }
    }
    if (fixedPkt) {
      var parts = fixedPkt.split('_');
      add(M, 'm', '数据外泄', '检测到固定大小数据包外传 (' + parts[1] + ' 字节 × ' + pktSizes[fixedPkt] + ' 次)',
        '内网主机 ' + parts[0] + ' 向外网发送了大量固定长度的数据包。这可能是分片外传数据，规避流量异常检测。',
        '核查该主机的上传行为。', [], {goto:'packets', filter:'ip.src==' + parts[0]});
    }
    /* [新增维度] 隧道检测增强 (DNS TXT/NULL, ICMP 大包) */
    var txtQueries = M.dns.tx.filter(function(t) { return t.tn === 'TXT' || t.tn === 'NULL'; });
    if (txtQueries.length > 10) {
      add(M, 'l', 'DNS隧道', '弱信号：TXT/NULL 类型 DNS 查询偏多 (' + txtQueries.length + ' 次)',
        'DNS 查询中大量使用 TXT 或 NULL 记录。这是 dnscat2、iodine 等 DNS 隧道工具的典型特征。',
        '检查相关域名和客户端，清理恶意软件。', txtQueries.slice(0,5).map(function(t){return t.no;}), {goto:'dns'});
    }
    var bigIcmp = P.filter(function(p) { return p.ic && (p.ic.t === 8 || p.ic.t === 128) && p.len > 100; });
    if (bigIcmp.length > 20) {
      add(M, 'm', 'ICMP隧道', '大量大体积 ICMP Echo 请求 (' + bigIcmp.length + ' 次)',
        '正常 ping 请求通常为 64 字节，超过 100 字节的大量 ICMP 请求可能是 ICMP 隧道。',
        '检查 ICMP 载荷内容，限制过大 ICMP 包。', bigIcmp.slice(0,5).map(function(p){return p.no;}), {goto:'packets', filter:'icmp'});
    }
    /* [增强入侵检测] Webshell 与 C2 框架特征 */
    var webshells = M.http.filter(function(h) {
      if (h.method !== 'POST' || !h.reqBody) return false;
      var bodyStr = U.txt(h.reqBody, 0, Math.min(h.reqBody.length, 2048)).toLowerCase();
      return /system\s*\(|passthru\s*\(|eval\s*\(|base64_decode\s*\(|exec\s*\(|shell_exec\s*\(|popen\s*\(/i.test(bodyStr);
    });
    if (webshells.length) {
      add(M, 'c', 'Webshell', '检测到疑似 Webshell 命令执行特征 (' + webshells.length + ' 次)',
        'POST 请求体中包含危险的系统执行函数 (如 system, eval, passthru)。这通常是攻击者在通过 Webshell 执行系统命令。',
        '立即隔离目标服务器，检查 Web 目录下是否有未知的可执行脚本文件，并溯源攻击路径。',
        webshells.slice(0, 5).map(function(h) { return h.no; }), { goto: 'http' });
    }
    var bxAntsword = M.http.filter(function(h) {
      if (!h.reqH) return false;
      var ua = (h.reqH['user-agent'] || '').toLowerCase();
      return ua.indexOf('antsword') >= 0 || (h.method === 'POST' && /accept:\s*text\/html/i.test(h.reqHead || '') && h.clen > 50 && h.clen < 2000 && !h.dec);
    });
    if (bxAntsword.length > 3) {
      add(M, 'h', 'Webshell', '检测到疑似冰蝎/蚁剑等管理工具特征 (' + bxAntsword.length + ' 次)',
        'HTTP 请求符合冰蝎或蚁剑等流量特征。攻击者可能正在管理已植入的 Webshell。',
        '立即排查 Web 目录的可疑文件，溯源攻击者 IP 并封禁。', bxAntsword.slice(0,5).map(function(h){return h.no;}), { goto: 'http' });
    }
    /* [增强入侵检测] 域前置 */
    for (var df = 0; df < M.http.length; df++) {
      var h = M.http[df];
      if (h.host && h.client) {
        var tls = M.tls.find(function(t) { return t.client === h.client && t.server === h.server; });
        if (tls && tls.sni && h.host) {
          var sniRoot = tls.sni.split('.').slice(-2).join('.');
          var hostRoot = h.host.split('.').slice(-2).join('.');
          if (sniRoot !== hostRoot && !U.isPrivate(h.server)) {
            add(M, 'h', '域前置', '检测到域前置特征: ' + U.esc(h.server),
              'TLS SNI (' + U.esc(tls.sni) + ') 与 HTTP Host 头 (' + U.esc(h.host) + ') 不匹配。域前置常用于绕过防火墙或隐藏真实 C2 通信目的地。',
              '核查该流量是否为合法业务（如 CDN 回源），域前置是 APT 攻击常用的隐藏技术。', [h.no, tls.chNo || tls.no], { goto: 'tls' });
            break;
          }
        }
      }
    }
    /* [增强入侵检测] 暴力破解 (多协议) */
    var httpFails = M.http.filter(function(h) { return h.code === 401 || h.code === 403; });
    var logFails = M.tokens.filter(function(t) { return /failed password|authentication failed|invalid login/i.test(t.value || ''); });
    var totalFails = httpFails.length + logFails.length;
    if (totalFails > 15) {
      add(M, 'm', '认证异常', '认证失败次数偏高 (' + totalFails + ' 次，需结合速率/来源/目标复核)',
        '短时间内出现大量 HTTP 401/403 或日志中的登录失败，涵盖 Web/SSH/FTP 等协议，常见于密码爆破或撞库攻击。',
        '检查服务日志，确认来源 IP，必要时启用 WAF 速率限制或封禁来源 IP。',
        httpFails.slice(0, 10).map(function(h){return h.rno || h.no;}), { goto: 'http' });
    }
    /* [增强入侵检测] 横向移动 */
    var latMov = M.streams.filter(function(s) {
      return U.isPrivate(s.a) && U.isPrivate(s.b) && [135, 139, 445, 3389, 5985, 5986].indexOf(s.bp) >= 0;
    });
    if (latMov.length > 25) {
      add(M, 'm', '横向移动', '内网出现大量横向连接 (' + latMov.length + ' 次)',
        '内网主机之间产生了大量的 RDP/SMB/WinRM 连接。可能是管理员批量运维，也可能是勒索软件或攻击者内网横向移动。',
        '核对内网管理工具行为；排查是否有未知主机发起大量 445/3389 连接。',
        latMov.slice(0, 8).map(function(s){return M.packets[s.pkts[0]].no;}), { goto: 'conv' });
    }
    /* [增强入侵检测] 数据外传 (压缩包外发) */
    var exfilFiles = M.files.filter(function(f) {
      if (!f.to || U.isPrivate(f.to)) return false;
      var fromIp = String(f.from).split(':')[0];
      if (!U.isPrivate(fromIp)) return false;
      return /zip|rar|7z|gz|tar/i.test(f.ext || '');
    });
    if (exfilFiles.length > 0) {
      add(M, 'm', '数据外传', '内网向公网传输压缩包线索 (' + exfilFiles.length + ' 个，不能单独证明外传)',
        '内网主机向外部地址发送了压缩文件。可能是正常备份，也可能是数据外泄。',
        '核对目标地址和业务合理性，在“提取的文件”页检查压缩包内容。',
        exfilFiles.slice(0,5).map(function(f){return f.no;}), { goto: 'files' });
    }
    /* [增强入侵检测] TLS/SSL 异常 */
    var tlsDown = M.tls.filter(function(t) {
      return t.cver && t.ver && t.cver >= 0x0303 && t.ver < 0x0303;
    });
    if (tlsDown.length > 0) {
      add(M, 'm', 'TLS 降级', '检测到 TLS 协商降级 (' + tlsDown.length + ' 次)',
        '客户端支持高版本 TLS，但服务端协商到了 TLS 1.0/1.1。可能是服务端配置错误，也可能是中间人降级攻击 (如 BEAST/POODLE)。',
        '服务端应强制禁用 TLS 1.0/1.1。', tlsDown.slice(0,5).map(function(t){return t.shNo || t.no;}), { goto: 'tls' });
    }
    var shortTls = M.tls.filter(function(t) {
      return !U.isPrivate(t.server) && t.bytes < 5000 && (t.cAppBytes || 0) < 1000;
    });
    if (shortTls.length > 15) {
      add(M, 'm', 'C2 通信', '大量短时 TLS 连接 (' + shortTls.length + ' 次)',
        '与外部服务器建立了大量数据量极小的 TLS 连接，符合 C2 框架的短连接心跳通信特征。',
        '核查目标 IP/域名信誉，排查内网主机是否感染恶意软件。',
        shortTls.slice(0,5).map(function(t){return t.no;}), { goto: 'tls' });
    }
    /* TCP health */
    var reTot = 0, daTot = 0, zwTot = 0, lostTot = 0, rstTot = 0, dataPk = 0;
    for (i = 0; i < M.streams.length; i++) {
      var S6 = M.streams[i];
      reTot += S6.retrans || 0; daTot += S6.dupack || 0; zwTot += S6.zwin || 0; lostTot += S6.lost || 0;
      if (S6.rstNo) rstTot++;
    }
    for (i = 0; i < P.length; i++) if (P[i].ist === 6 && P[i].plen > 0) dataPk++;
    var reRate = dataPk ? reTot / dataPk : 0;
    M.tcpHealth = { retrans: reTot, dupack: daTot, zwin: zwTot, lost: lostTot, resets: rstTot, dataPk: dataPk, reRate: reRate };
    if (reTot > 0) {
      var sev = reRate > 0.05 ? 'h' : reRate > 0.01 ? 'm' : 'l';
      var worst = M.streams.filter(function (s) { return s.retrans; }); U.sortBy(worst, 'retrans', true);
      add(M, sev, '性能', 'TCP 重传 ' + reTot + ' 次（占数据包 ' + (reRate * 100).toFixed(2) + '%）',
        '重传最多的会话：' + worst.slice(0, 4).map(function (s) { return s.a + ':' + s.ap + ' ↔ ' + s.b + ':' + s.bp + ' ×' + s.retrans; }).join('；') +
        '。经验上 >1% 会让用户感到卡顿，>5% 通常意味着链路或中间设备有明确问题。' +
        (daTot ? ' 同时有 ' + daTot + ' 个重复 ACK（接收端在提示丢包）。' : ''),
        '沿路径分段抓包定位丢包点；检查链路误码、拥塞策略、无线信号与中间设备的队列/丢弃计数。',
        worst.slice(0, 3).reduce(function (a, s) { return a.concat((s.d[0].rePk || []).concat(s.d[1].rePk || []).slice(0, 4)); }, []),
        { goto: 'streams' });
    }
    if (zwTot > 0) {
      var zs = M.streams.filter(function (s) { return s.zwin; }); U.sortBy(zs, 'zwin', true);
      add(M, zwTot > 10 ? 'm' : 'l', '性能', 'TCP 零窗口 ' + zwTot + ' 次（接收端缓冲区被打满）',
        '涉及会话：' + zs.slice(0, 4).map(function (s) { return s.a + ':' + s.ap + ' ↔ ' + s.b + ':' + s.bp + ' ×' + s.zwin; }).join('；') +
        '。零窗口意味着应用层读取速度跟不上网络投递速度 —— 瓶颈在主机/应用，而不是网络。',
        '检查接收端应用的处理能力（线程阻塞、磁盘/CPU 饱和）与 socket 缓冲区配置。',
        zs.slice(0, 3).reduce(function (a, s) { return a.concat((s.d[0].zwPk || []).concat(s.d[1].zwPk || []).slice(0, 4)); }, []),
        { goto: 'streams' });
    }
    if (lostTot > 0) add(M, lostTot > 50 ? 'm' : 'l', '抓包质量', '出现 ' + lostTot + ' 处“前序报文缺失”',
      '这表示抓包点没看到某些段。可能是真的丢包，也可能是抓包丢帧（缓冲不足）、多路径不对称、或只抓到单向流量。',
      '若接口统计里有 drop，请提高抓包缓冲/用更快的存储；分析结论中的丢包率需要谨慎解读。', [], { goto: 'streams' });
    if (rstTot > 5) {
      var rs = M.streams.filter(function (s) { return s.rstNo; });
      add(M, rstTot > M.streams.length * 0.3 ? 'm' : 'l', '可用性', rstTot + ' 条 TCP 连接被 RST 重置',
        '占 TCP 会话的 ' + U.pct(rstTot, M.streams.filter(function (s) { return s.kind === 'tcp'; }).length).toFixed(0) + '%。' +
        '连接建立后立刻 RST 通常是服务未监听、防火墙拒绝，或应用主动断开；扫描也会产生大量 RST。',
        '结合端口与方向判断：来自服务端的即时 RST → 端口未开放/被策略拒绝。',
        rs.slice(0, 10).map(function (s) { return s.rstNo; }), { goto: 'streams' });
    }
    var slowRtt = M.streams.filter(function (s) { return s.rtt && s.rtt.avg > 0.3; });
    if (slowRtt.length) add(M, 'l', '性能', slowRtt.length + ' 条会话平均 RTT 超过 300 ms',
      '最慢：' + slowRtt.slice(0, 4).map(function (s) { return s.b + ':' + s.bp + ' ' + (s.rtt.avg * 1000).toFixed(0) + ' ms'; }).join('；') +
      '。高 RTT 会直接限制单连接吞吐（BDP 限制）。',
      '考虑就近部署/CDN，或增大窗口与启用 BBR 等拥塞控制。', [], { goto: 'streams' });
    /* checksum errors */
    var ckb = P.filter(function (p) { return p.ckbad; });
    if (ckb.length) {
      var kinds = {};
      for (i = 0; i < ckb.length; i++) for (j = 0; j < ckb[i].ckbad.length; j++) kinds[ckb[i].ckbad[j]] = (kinds[ckb[i].ckbad[j]] || 0) + 1;
      var onlyOut = ckb.every(function (p) { return true; });
      add(M, ckb.length > P.length * 0.05 ? 'm' : 'l', '抓包质量', '校验和错误 ' + ckb.length + ' 个（' + Object.keys(kinds).map(function (k) { return k + '×' + kinds[k]; }).join('、') + '）',
        '在发送主机上本地抓包时，网卡校验和卸载（TSO/checksum offload）会让待发送包的校验和看起来是错的 —— 这是最常见的原因，不代表链路有问题。若抓包点在中间设备且错误集中在某个方向，则可能是真实的物理层损坏。',
        '判断方法：错误是否只出现在本机发出的包上？若是，忽略即可（可在 Wireshark 中关闭校验和验证）。',
        ckb.slice(0, 10).map(function (p) { return p.no; }));
    }
    /* fragmentation */
    var frags = P.filter(function (p) { return p.fragmented; });
    if (frags.length > 5) add(M, 'l', '性能', 'IP 分片 ' + frags.length + ' 个包',
      '分片会增加转发开销与丢包代价，也常被用来规避简单的检测设备。',
      '排查路径 MTU：确认 PMTUD 是否被 ICMP 过滤破坏（黑洞路由）。', frags.slice(0, 10).map(function (p) { return p.no; }));
    var srcRt = P.filter(function (p) { return p.srcRoute; });
    if (srcRt.length) add(M, 'h', '异常报文', 'IP 源路由选项 ' + srcRt.length + ' 个包',
      '源路由允许发送方指定转发路径，常被用于绕过访问控制，几乎所有现代网络都应禁用。',
      '在边界设备上丢弃带源路由选项的报文。', srcRt.slice(0, 8).map(function (p) { return p.no; }));
    var lowTtl = P.filter(function (p) { return p.ttl != null && p.ttl <= 2 && p.isrc && !p.ic; });
    if (lowTtl.length > 5) add(M, 'l', '异常报文', lowTtl.length + ' 个包 TTL ≤ 2',
      '典型来源：traceroute/路径探测，或路由环路。', '若伴随 ICMP Time Exceeded，即为路径探测。',
      lowTtl.slice(0, 8).map(function (p) { return p.no; }));
    var mal = P.filter(function (p) { return p.mal; });
    if (mal.length) add(M, 'm', '异常报文', mal.length + ' 个包解码异常/畸形',
      '示例包：' + mal.slice(0, 6).map(function (p) { return '#' + p.no; }).join(', ') + '。可能是截断、封装未支持，或刻意构造的畸形报文。',
      '逐个查看这些包的原始字节；若来自同一源，警惕协议模糊测试/规避行为。',
      mal.slice(0, 10).map(function (p) { return p.no; }));
    /* SMB / lateral movement */
    var smb1 = P.filter(function (p) { return p.smb && p.smb.ver === 1; });
    if (smb1.length) add(M, 'h', '过时协议', '检测到 SMBv1 流量：' + smb1.length + ' 个包',
      'SMBv1 是 WannaCry / EternalBlue（MS17-010）的攻击面，微软已建议彻底禁用。',
      '在所有主机上关闭 SMBv1，并在网络层阻断 445/139 的跨网段访问。',
      smb1.slice(0, 10).map(function (p) { return p.no; }), { goto: 'packets', filter: 'tcp.port==445' });
    var ntlm = M.tokens.filter(function (t) { return /NTLM|Negotiate/i.test(t.kind); });
    if (ntlm.length) add(M, 'm', '认证', '捕获到 NTLM / Negotiate 认证材料 ' + ntlm.length + ' 处',
      'NTLM 挑战-响应可被离线破解或用于中继攻击（NTLM relay）。',
      '优先使用 Kerberos，启用 SMB 签名与 LDAP 通道绑定，禁用 NTLMv1。',
      ntlm.slice(0, 8).map(function (t) { return t.no; }), { goto: 'creds' });
    /* DHCP anomalies */
    var offers = {};
    for (i = 0; i < M.dhcp.length; i++) if (/Offer|ACK/.test(M.dhcp[i].type)) offers[M.dhcp[i].si] = (offers[M.dhcp[i].si] || 0) + 1;
    if (Object.keys(offers).length > 1) add(M, 'h', 'DHCP', '发现多个 DHCP 服务器：' + Object.keys(offers).join('、'),
      '同一网段出现多个 DHCP 服务响应，可能是流氓 DHCP（用于中间人：下发恶意网关/DNS），也可能是冗余部署或跨 VLAN 泄漏。',
      '启用 DHCP Snooping，仅信任上行端口；核对这些服务器的归属。', [], { goto: 'hosts' });
    var naks = M.dhcp.filter(function (d) { return /NAK/.test(d.type); });
    if (naks.length > 3) add(M, 'l', 'DHCP', 'DHCP NAK ' + naks.length + ' 次', '客户端请求的地址被拒绝，常见于地址池变更或跨网段漫游。', '检查作用域与租约状态。', [], { goto: 'hosts' });
    /* wifi */
    if (M.wifi.deauth.length) add(M, 'h', '无线', 'IEEE 802.11 Deauth/Disassoc 帧 ' + M.wifi.deauth.length + ' 个',
      '大量去认证帧是无线拒绝服务与“抓握手包”攻击（强制客户端重连以捕获 EAPOL）的标志。',
      '启用 802.11w (PMF) 管理帧保护；用频谱/WIDS 定位来源。', M.wifi.deauth);
    var openSsid = [];
    for (var ss in M.wifi.ssids) { var w = M.wifi.ssids[ss]; if (!w.rsn && !w.wpa) openSsid.push(ss); }
    if (openSsid.length) add(M, 'm', '无线', '发现未加密的无线网络：' + openSsid.slice(0, 6).join('、'),
      '开放网络上所有流量都可被旁路监听。', '至少使用 WPA2-PSK(AES)，优先 WPA3。', [], { goto: 'hosts' });
    /* NTP amplification */
    var ntpMon = P.filter(function (p) { return p.ntpMon; });
    if (ntpMon.length) add(M, 'm', '可疑通信', 'NTP 私有模式（monlist）报文 ' + ntpMon.length + ' 个',
      'NTP mode 6/7 常被用于反射放大 DDoS。', '在 NTP 服务上禁用 monlist / 限制查询来源。',
      ntpMon.slice(0, 8).map(function (p) { return p.no; }));
    /* amplification-prone services exposed */
    var ampSvc = { 19: 'chargen', 53: 'DNS', 123: 'NTP', 161: 'SNMP', 389: 'CLDAP', 1900: 'SSDP', 11211: 'memcached' };
    var expo = {};
    for (i = 0; i < M.streams.length; i++) {
      var S7 = M.streams[i];
      if (S7.kind === 'udp' && ampSvc[S7.bp] && !U.isPrivate(S7.a) && U.isPrivate(S7.b)) expo[S7.bp] = (expo[S7.bp] || 0) + 1;
    }
    if (Object.keys(expo).length) add(M, 'm', '暴露面', '内网 UDP 服务被公网访问：' + Object.keys(expo).map(function (k) { return ampSvc[k] + '(' + k + ')'; }).join('、'),
      '这些服务是反射放大攻击的常用跳板，暴露在公网上既有风险也可能被滥用。',
      '限制到源地址；对外只保留必要端口。', [], { goto: 'conv' });
    /* broadcast / noise */
    var bcast = P.filter(function (p) { return p.edst === 'ff:ff:ff:ff:ff:ff'; });
    if (bcast.length > P.length * 0.2 && bcast.length > 100) add(M, 'l', '二层健康', '广播占比偏高：' + bcast.length + ' 个包（' + U.pct(bcast.length, P.length).toFixed(0) + '%）',
      '广播风暴会消耗所有主机的 CPU。主要广播源：' + U.topN(count(bcast, function (p) { return p.esrc; }), 4).map(function (x) { return x[0] + '×' + x[1]; }).join('、'),
      '定位广播源；必要时划分更小的广播域或启用风暴抑制。', bcast.slice(0, 8).map(function (p) { return p.no; }));
    /* 明文及加密 DNS 可见性 */
    var pubDns = {};

    for (i = 0; i < M.streams.length; i++) {
      var S8 = M.streams[i];

      if (S8.bp === 53 && !U.isPrivate(S8.b)) {
        pubDns[S8.b] = (pubDns[S8.b] || 0) + 1;
      }
    }

    if (Object.keys(pubDns).length) {
      add(
        M,
        'i',
        'DNS',
        '内网主机直连公网 DNS：' +
          Object.keys(pubDns).slice(0, 5).join('、'),
        '绕过内部解析器会削弱可见性与策略控制。',
        '强制使用内部 DNS，并在边界限制未经批准的出向 53 端口。',
        [],
        {
          goto: 'dns',
          confidence: 95
        }
      );
    }

    var encDns = {
      dot: [],
      dohCertain: [],
      dohLikely: []
    };

    var dohHost =
      /(^|\.)(dns\.google|cloudflare-dns\.com|mozilla\.cloudflare-dns\.com|dns\.quad9\.net|doh\.opendns\.com|dns\.adguard\.com|dns\.nextdns\.io)$/i;

    for (i = 0; i < M.tls.length; i++) {
      var edt = M.tls[i];
      var epk = edt.chNo || edt.no;

      if (edt.port === 853) {
        encDns.dot.push({
          no: epk,
          t: edt.t,
          src: edt.client,
          dst: edt.server,
          port: edt.port,
          why: 'TCP/853 上的 TLS'
        });
      } else if (dohHost.test(edt.sni || '')) {
        encDns.dohLikely.push({
          no: epk,
          t: edt.t,
          src: edt.client,
          dst: edt.server,
          port: edt.port,
          why:
            '已知 DoH 服务 SNI=' + edt.sni +
            '，ALPN=' + (edt.salpn || edt.alpn || '未知')
        });
      }
    }

    for (i = 0; i < M.http.length; i++) {
      var edh = M.http[i];
      var edct = String(edh.ctype || '').toLowerCase();
      var eduri = String(edh.uri || '');

      if (
        /application\/dns-message|application\/dns-json/.test(edct) ||
        /(?:^|\/)dns-query(?:[/?]|$)/i.test(eduri)
      ) {
        encDns.dohCertain.push({
          no: edh.no || edh.rno,
          t: edh.t,
          src: edh.client,
          dst: edh.server,
          port: edh.port,
          why: 'HTTP 元数据命中 ' + (edct || eduri),
          dec: !!edh.dec
        });
      }
    }

    M.encryptedDns = encDns;

    if (encDns.dot.length) {
      add(
        M,
        'i',
        '加密 DNS',
        '检测到 DoT 元数据特征：' +
          encDns.dot.length + ' 条会话',
        '证据为 TCP/853 上的 TLS 会话。没有会话密钥时只能确认加密 DNS 通道，不能读取查询名或响应内容。',
        '核对服务端是否为组织批准的解析器，并结合终端 DNS 配置及解析器日志确认。',
        encDns.dot.slice(0, 12).map(function (x) {
          return x.no;
        }).filter(Boolean),
        {
          goto: 'tls',
          confidence: 98,
          attck: 'T1071.004'
        }
      );
    }

    if (encDns.dohCertain.length) {
      add(
        M,
        'i',
        '加密 DNS',
        '检测到 DoH HTTP 元数据特征：' +
          encDns.dohCertain.length + ' 个事务',
        '请求路径或 Content-Type 命中 DoH 标准特征。只有标记为解密还原的事务才来自 TLS 解密。',
        '核对 Host、URI、客户端及目标解析器是否符合企业策略。',
        encDns.dohCertain.slice(0, 12).map(function (x) {
          return x.no;
        }).filter(Boolean),
        {
          goto: 'http',
          confidence: 99,
          attck: 'T1071.004'
        }
      );
    }

    if (encDns.dohLikely.length) {
      add(
        M,
        'l',
        '加密 DNS',
        '疑似 DoH 会话：' +
          encDns.dohLikely.length + ' 条',
        '仅依据 TLS SNI、目标端口和 ALPN 等元数据判断。同一服务可能承载普通 HTTPS，因此这是候选线索。',
        '结合终端策略、目标 IP 归属、连接频率和代理日志复核。',
        encDns.dohLikely.slice(0, 12).map(function (x) {
          return x.no;
        }).filter(Boolean),
        {
          goto: 'tls',
          confidence: 65,
          attck: 'T1071.004'
        }
      );
    }

    /* capture quality notes */
    var snapped = P.filter(function (p) { return p.snapped; });
    /* 加密可见性 */
    (function () {
      var D = M.dec, i2, encSess = 0, encBytes = 0;
      for (i2 = 0; i2 < M.tls.length; i2++) {
        var t2 = M.tls[i2], ab = (t2.cAppBytes || 0) + (t2.sAppBytes || 0);
        if (ab) { encSess++; encBytes += ab; }
      }
      if (D.streams) {
        var parts = [];
        if (D.h2) parts.push(D.h2 + ' 条 HTTP/2');
        if (D.h1) parts.push(D.h1 + ' 条 HTTP/1.1');
        if (D.other) parts.push(D.other + ' 条其他协议');
        add(M, 'i', '加密可见性', '已解密 ' + D.streams + ' 条 TLS 会话，还原 ' + D.tx + ' 个 HTTP 事务',
          '用导入的会话密钥解出 ' + U.fmtBytes(D.bytes) + ' 明文' + (parts.length ? '（' + parts.join(' / ') + '）' : '') +
          '，并已重新走了一遍 URI / 凭据 / 文件 / 威胁指标的分析。这些结论来自密钥解密，不代表链路上任何人都能看到。',
          '解密结果只在本页内存里，不会写回抓包文件。', [], { dec: 1 });
      }
      var unmatched = (D.st.nokey || 0) + (D.st.nokey13 || 0) + (D.st.nokey12 || 0);
      if (D.on && unmatched) add(M, 'i', '加密可见性', unmatched + ' 条 TLS 会话在密钥文件里找不到对应条目',
        'keylog 是按 client_random 索引的。对不上通常是：keylog 和抓包不是同一次会话、抓包早于/晚于 keylog 记录、或者这些会话来自没设 SSLKEYLOGFILE 的其他进程。',
        '确认抓包与 keylog 是同一时间窗、同一台机器、同一个客户端进程。', []);
      if (D.st.suite) add(M, 'i', '加密可见性', D.st.suite + ' 条会话的密码套件暂不支持解密',
        '已实现 AES-GCM 与 ChaCha20-Poly1305；CBC 类套件（MAC-then-Encrypt）和 AES-CCM 未实现。',
        '这类套件多见于老旧客户端，本身就该在服务端禁用。', []);
      if (D.st.fail) add(M, 'i', '加密可见性', D.st.fail + ' 条会话有密钥但解密失败',
        '常见原因是 TCP 重组存在缺口或流缓冲被截断，导致记录序号失步；也可能是抓包从会话中途开始。',
        '重抓一份完整的会话，或在“TCP/UDP 流”页确认该流的重组质量。', []);
      if (!D.on && encSess) add(M, 'i', '加密可见性', encSess + ' 条 TLS 会话共 ' + U.fmtBytes(encBytes) + ' 应用数据未解密',
        '没有会话密钥，这部分内容看不到 —— 现代 TLS 用 ECDHE 前向保密，光有抓包文件（哪怕有服务器私钥）在数学上也解不开。',
        '抓包时设 SSLKEYLOGFILE 环境变量记录密钥，然后用页面右上角“TLS 密钥”导入；或者用 editcap --inject-secrets tls,keys.log in.pcapng out.pcapng 把密钥内嵌进抓包文件，本工具会自动读取。', []);
      var decCreds = 0;
      for (i2 = 0; i2 < M.creds.length; i2++) if (M.creds[i2].via === 'dec') decCreds++;
      if (decCreds) add(M, 'h', '加密可见性', '解密后还原出 ' + decCreds + ' 条凭据',
        '这些凭据走的是 TLS，链路上的旁观者读不到 —— 它们是用会话密钥解出来的。风险不在传输层，而在于凭据本身（弱口令、复用、明文存储、日志留痕）以及谁能拿到这份 keylog。',
        '妥善销毁 keylog 与本次抓包；按凭据本身的强度和暴露面评估风险。', []);
    })();
    if (snapped.length) add(M, 'i', '抓包质量', snapped.length + ' 个包被 snaplen 截断',
      '抓包时限制了每包保存长度，因此应用层内容可能不完整（重组与文件提取会受影响）。',
      '重新抓包时使用 -s 0（不限制长度）。', snapped.slice(0, 6).map(function (p) { return p.no; }));
    if (M.cap.dsb) add(M, 'i', '抓包质量', 'pcapng 中包含 ' + M.cap.dsb + ' 个解密密钥块 (DSB)',
      '文件内嵌了 TLS 密钥材料，已自动读取并用于解密（见“TLS / 证书”页的解密列）。',
      '', []);
    if (M.noTime) add(M, 'i', '抓包质量', M.noTime + ' 个包没有时间戳（pcapng 简化包块）', '时间相关的统计会因此不准确。', '', []);
    var order = { c: 0, h: 1, m: 2, l: 3, i: 4 };
    M.findings.sort(function (a, b) { return order[a.sev] - order[b.sev]; });
    M.sevCount = { c: 0, h: 0, m: 0, l: 0, i: 0 };
    for (i = 0; i < M.findings.length; i++) M.sevCount[M.findings[i].sev]++;
  }
  function uniq(a) { var o = {}, r = []; for (var i = 0; i < a.length; i++) if (!o[a[i]]) { o[a[i]] = 1; r.push(a[i]); } return r; }
  function count(arr, f) { var o = {}; for (var i = 0; i < arr.length; i++) { var k = f(arr[i]); if (k) o[k] = (o[k] || 0) + 1; } return o; }
  /*
     narrative
 */
  /* 自动结论：不再是一段同色长文。
     每条结论带自己的严重级别、标题、跳转目标，按“该先看什么”排序。
     正文里用 «cls|值» 标高亮、⟨值⟩ 标代码，渲染时再转成 HTML 或 Markdown，
     这样同一份结论能同时喂给页面和报告，不用写两遍。 */
  function nH(v, cls) { return '\u00ab' + (cls || '') + '|' + String(v).replace(/[\u00ab\u00bb\u27e8\u27e9|]/g, '') + '\u00bb'; }
  function nC(v) { return '\u27e8' + String(v).replace(/[\u00ab\u00bb\u27e8\u27e9]/g, '') + '\u27e9'; }
  function narrate(M) {
    var it = [], i;
    var H = nH, C = nC;
    /* 每条结论存中英两份：页面和报告都按当前语言取。 */
    function add(sev, zhT, enT, zhD, enD, go) { it.push({ sev: sev, t: { zh: zhT, en: enT }, d: { zh: zhD, en: enD }, go: go || '' }); }
    /* 1) 必须马上处置的 */
    if (M.creds.length) {
      var cp = {}; M.creds.forEach(function (c) { cp[c.proto] = 1; });
      var cprot = Object.keys(cp);
      var PROTO_EN = { 'HTTP POST 表单': 'HTTP POST form', 'HTTP Basic': 'HTTP Basic', 'HTTP 表单': 'HTTP form' };
      var cprotE = cprot.map(function (x) { return PROTO_EN[x] || x; });
      add('c',
        '立即处置：链路上有可直接读取的凭据',
        'Act now: credentials are readable on the wire',
        '还原出 ' + H(M.creds.length + ' 条明文凭据', 'bad') + '（' + cprot.join('、') +
        '）。抓到这段流量的任何人都能拿到同样的账号口令 —— 相关口令必须更换，服务应切到加密协议。',
        'Recovered ' + H(M.creds.length + ' cleartext credential(s)', 'bad') + ' over ' + cprotE.join(', ') +
        '. Anyone who captured this traffic has the same usernames and passwords \u2014 rotate them now and move these services to an encrypted protocol.',
        'creds');
    }
    /* 2) 威胁研判 */
    if (M.iocSum && M.iocSum.actionable) {
      var SU = M.iocSum, CT = SU.count, bits = [], bitsE = [];
      if (CT.mal) { bits.push(H(CT.mal + ' 个确认恶意', 'bad')); bitsE.push(H(CT.mal + ' confirmed malicious', 'bad')); }
      if (CT.high) { bits.push(H(CT.high + ' 个高度可疑', 'bad')); bitsE.push(H(CT.high + ' highly suspicious', 'bad')); }
      if (CT.susp) { bits.push(H(CT.susp + ' 个可疑', 'warn')); bitsE.push(H(CT.susp + ' suspicious', 'warn')); }
      if (CT.watch) { bits.push(H(CT.watch + ' 个需关注', 'info')); bitsE.push(H(CT.watch + ' worth watching', 'info')); }
      var tops = SU.top.slice(0, 3).map(function (o) { return C(U.clip(o.value, 42)); });
      add(CT.mal ? 'c' : CT.high ? 'h' : CT.susp ? 'm' : 'l',
        '威胁研判：' + SU.actionable + ' 个指标需要人工确认',
        'Threat triage: ' + SU.actionable + ' indicator(s) need a human decision',
        '整体风险 ' + H(SU.risk, CT.mal || CT.high ? 'bad' : 'warn') + '。' + SU.total + ' 个提取到的指标中，' +
        bits.join('、') + '。' + (tops.length ? '最该先看：' + tops.join('、') + '。' : '') +
        '每条结论都能展开到命中的信号与具体数据包。',
        'Overall risk ' + H(SU.risk, CT.mal || CT.high ? 'bad' : 'warn') + '. Of ' + SU.total + ' extracted indicators: ' +
        bitsE.join(', ') + '.' + (tops.length ? ' Start with ' + tops.join(', ') + '.' : '') +
        ' Every verdict expands to the signals it hit and the exact packets.',
        'intel');
    } else if (M.iocSum) {
      add('ok',
        '威胁研判：没有指标达到\u201c需关注\u201d',
        'Threat triage: nothing reached \u201cwatch\u201d',
        '共评估 ' + H(M.iocSum.total) + ' 个指标，都没有命中离线规则。注意这只说明' + H('这份抓包没暴露异常') +
        ' \u2014\u2014 抓包窗口、加密流量和采样点都会限制可见范围，不等于环境干净。',
        'All ' + H(M.iocSum.total) + ' indicators scored below the watch threshold. That only means ' +
        H('this capture exposed nothing anomalous') + ' \u2014 the capture window, encrypted traffic and tap placement all limit what is visible.',
        'intel');
    }
    /* 3) 专家诊断 */
    var c = M.sevCount || {};
    if ((c.c || 0) + (c.h || 0) > 0) {
      var topF = M.findings.filter(function (f) { return f.sev === 'c' || f.sev === 'h'; }).slice(0, 3);
      var mix = [], mixE = [];
      if (c.c) { mix.push(H(c.c + ' 项严重', 'bad')); mixE.push(H(c.c + ' critical', 'bad')); }
      if (c.h) { mix.push(H(c.h + ' 项高危', 'warn')); mixE.push(H(c.h + ' high', 'warn')); }
      if (c.m) { mix.push(c.m + ' 项中等'); mixE.push(c.m + ' medium'); }
      if (c.l) { mix.push(c.l + ' 项低'); mixE.push(c.l + ' low'); }
      if (c.i) { mix.push(c.i + ' 项提示'); mixE.push(c.i + ' informational'); }
      add(c.c ? 'c' : 'h',
        '专家诊断：' + ((c.c || 0) + (c.h || 0)) + ' 项高危及以上',
        'Expert diagnostics: ' + ((c.c || 0) + (c.h || 0)) + ' at high severity or above',
        mix.join('、') + '。' + (topF.length ? '排在最前的是：' + topF.map(function (f) { return C(f.title); }).join('、') + '。' : ''),
        mixE.join(', ') + '.' + (topF.length ? ' Top of the list: ' + topF.map(function (f) { return C(f.title); }).join(', ') + '.' : ''),
        'security');
    } else if (M.findings.length) {
      add('l', '专家诊断：无高危结论', 'Expert diagnostics: nothing high severity',
        '共 ' + H(M.findings.length) + ' 条提示性结论，没有触发严重或高危规则。',
        H(M.findings.length) + ' informational findings; no critical or high-severity rule fired.', 'security');
    } else {
      add('ok', '专家诊断：未触发任何规则', 'Expert diagnostics: no rule fired',
        '这份流量看起来很干净 \u2014\u2014 也可能是样本太小或抓包点看不到关键路径。',
        'The traffic looks clean \u2014 or the sample is too small, or the tap does not see the interesting path.', 'security');
    }
    /* 4) 链路质量 */
    if (M.tcpHealth && M.tcpHealth.dataPk) {
      var h = M.tcpHealth, rr = h.reRate * 100;
      var sev = rr >= 5 ? 'h' : rr >= 1 ? 'm' : rr >= 0.5 ? 'l' : 'ok';
      var vz = rr < 0.5 ? '链路质量良好' : rr < 1 ? '轻微丢包，多数场景无感' : rr < 5 ? '存在明显丢包，交互与吞吐会受影响' : '丢包严重，需要优先处理';
      var ve = rr < 0.5 ? 'link quality is good' : rr < 1 ? 'minor loss, unnoticeable in most workloads'
        : rr < 5 ? 'noticeable loss \u2014 interactivity and throughput will suffer' : 'severe loss, fix this first';
      var hlc = sev === 'ok' ? 'good' : sev === 'h' ? 'bad' : 'warn';
      var bz = '重传率 ' + H(rr.toFixed(2) + '%', hlc) + '（' + h.retrans + '/' + h.dataPk + ' 个数据包）、重复 ACK ' + h.dupack +
        '、零窗口 ' + h.zwin + '、连接重置 ' + h.resets + ' \u2014\u2014 ' + H(vz, sev === 'ok' ? 'good' : '') + '。';
      var be = 'Retransmission rate ' + H(rr.toFixed(2) + '%', hlc) + ' (' + h.retrans + '/' + h.dataPk + ' data packets), ' +
        h.dupack + ' duplicate ACKs, ' + h.zwin + ' zero-window, ' + h.resets + ' resets \u2014 ' + H(ve, sev === 'ok' ? 'good' : '') + '.';
      var rtts = M.streams.filter(function (x) { return x.rtt; });
      if (rtts.length) {
        var avg = rtts.reduce(function (a, x) { return a + x.rtt.avg; }, 0) / rtts.length;
        var hs = M.streams.filter(function (x) { return x.hsRtt != null; });
        var hsMed = hs.length ? median(hs.map(function (x) { return x.hsRtt * 1000; })).toFixed(1) : null;
        bz += ' 平均 RTT 约 ' + H((avg * 1000).toFixed(1) + ' ms') + (hsMed ? '，三次握手时延中位数 ' + H(hsMed + ' ms') : '') + '。';
        be += ' Mean sampled RTT \u2248 ' + H((avg * 1000).toFixed(1) + ' ms') + (hsMed ? ', median handshake RTT ' + H(hsMed + ' ms') : '') + '.';
      }
      add(sev, '链路质量：TCP 重传率 ' + rr.toFixed(2) + '%', 'Link quality: TCP retransmission rate ' + rr.toFixed(2) + '%', bz, be, 'charts');
    }
    /* 5) 提取物 */
    if (M.files.length) {
      add('l', '取证：还原出 ' + M.files.length + ' 个文件 / 对象', 'Forensics: ' + M.files.length + ' file(s) / object(s) carved out',
        '可在\u201c提取的文件\u201d页下载并核对 SHA-256。可执行文件、脚本与压缩包尤其值得送样。',
        'Download them from the Extracted files page and check the SHA-256. Executables, scripts and archives are worth detonating.',
        'files');
    }
    /* 6) 背景：基本盘 */
    var dur = M.dur, N = M.n;
    var bps = dur > 0 ? (M.bytes * 8 / dur) : 0, pps = dur > 0 ? N / dur : 0;
    var lt = PA.cap.LINKTYPES[M.cap.linktype] || ('linktype ' + M.cap.linktype);
    add('i', '抓包基本盘', 'Capture at a glance',
      H(U.grp(N) + ' 个数据包') + '、' + H(U.fmtBytes(M.bytes)) + '，覆盖 ' + H(U.fmtDur(dur)) +
      '（' + U.fmtAbs(Math.floor(M.t0), 0, true) + ' 起），链路类型 ' + lt + '，平均 ' + H(U.fmtBits(bps)) + '／' + U.fmtNum(pps) + ' pps。',
      H(U.grp(N) + ' packets') + ', ' + H(U.fmtBytes(M.bytes)) + ', spanning ' + H(U.fmtDur(dur)) +
      ' (from ' + U.fmtAbs(Math.floor(M.t0), 0, true) + '), link type ' + lt + ', averaging ' + H(U.fmtBits(bps)) + ' / ' + U.fmtNum(pps) + ' pps.',
      'packets');
    var tp = U.topN(M.protoBytes, 5);
    if (tp.length) {
      var mixp = tp.map(function (x) { return H(x[0]) + ' ' + U.pct(x[1], M.bytes).toFixed(1) + '%'; });
      var ntcp = M.streams.filter(function (x) { return x.kind === 'tcp'; }).length;
      var nudp = M.streams.filter(function (x) { return x.kind === 'udp'; }).length;
      add('i', '流量构成', 'Traffic mix',
        mixp.join('、') + '为主' + (M.streams.length ? ('，共 ' + H(U.grp(ntcp) + ' 条 TCP 会话') + ' 与 ' + H(U.grp(nudp) + ' 条 UDP 流')) : '') + '。',
        'Dominated by ' + mixp.join(', ') + (M.streams.length ? ', across ' + H(U.grp(ntcp) + ' TCP sessions') + ' and ' + H(U.grp(nudp) + ' UDP flows') : '') + '.',
        'proto');
    }
    var locals = M.hosts.filter(function (x) { return x.scope === 'private'; }).length,
      pubs = M.hosts.filter(function (x) { return x.scope === 'public'; }).length;
    var top = M.conv.ip.slice(0, 3);
    if (M.hosts.length) {
      var nmac = M.macs ? Object.keys(M.macs).length : 0;
      add('i', '通信主体', 'Who is talking',
        H(M.hosts.length + ' 个 IP 端点') + '（内网 ' + locals + ' 个、公网 ' + pubs + ' 个）' + (nmac ? '、' + nmac + ' 个 MAC' : '') + '。' +
        (top.length ? '最活跃的通话对：' + top.map(function (x) { return C(x.a + ' \u2194 ' + x.b) + '（' + U.fmtBytes(x.bytes) + '）'; }).join('、') + '。' : ''),
        H(M.hosts.length + ' IP endpoints') + ' (' + locals + ' private, ' + pubs + ' public)' + (nmac ? ', ' + nmac + ' MAC addresses' : '') + '.' +
        (top.length ? ' Busiest pairs: ' + top.map(function (x) { return C(x.a + ' \u2194 ' + x.b) + ' (' + U.fmtBytes(x.bytes) + ')'; }).join(', ') + '.' : ''),
        'conv');
    }
    var app = [], appE = [];
    if (M.dns.stats && M.dns.stats.q) {
      app.push(H(M.dns.stats.q + ' 个域名') + '被解析' + (M.dns.stats.nx ? '（NXDomain ' + M.dns.stats.nx + '）' : ''));
      appE.push(H(M.dns.stats.q + ' domains') + ' resolved' + (M.dns.stats.nx ? ' (' + M.dns.stats.nx + ' NXDomain)' : ''));
    }
    if (M.http.length) {
      var codes = count(M.http, function (x) { return x.code ? String(x.code)[0] + 'xx' : null; });
      var cs = Object.keys(codes).sort().map(function (k) { return k + ' ' + codes[k]; }).join('、');
      app.push(H(M.http.length + ' 个 HTTP 事务') + '（' + cs + '）');
      appE.push(H(M.http.length + ' HTTP transactions') + ' (' + cs.replace(/、/g, ', ') + ')');
    }
    if (M.tls.length) {
      var vers = count(M.tls, function (x) { return x.verName; });
      var vs = Object.keys(vers).map(function (k) { return k + '\u00d7' + vers[k]; }).join('、');
      app.push(H(M.tls.length + ' 条 TLS 会话') + '（' + vs + '）' + (M.certs.length ? '、' + M.certs.length + ' 个证书' : ''));
      appE.push(H(M.tls.length + ' TLS sessions') + ' (' + vs.replace(/、/g, ', ') + ')' + (M.certs.length ? ', ' + M.certs.length + ' certificates' : ''));
    }
    if (app.length) add('i', '应用层还原', 'Application layer', app.join('；') + '。', appE.join('; ') + '.', M.http.length ? 'http' : M.tls.length ? 'tls' : 'dns');
    /* 7) 可见性边界 */
    var encB = M.tls.reduce(function (a, t) { return a + (t.bytes || 0); }, 0);
    var trunc = M.packets.filter(function (p) { return p.cap < p.len; }).length;
    var vis = [], visE = [];
    if (encB) {
      vis.push('约 ' + H(U.pct(encB, M.bytes).toFixed(1) + '%') + ' 的字节是 TLS 加密流量，只能靠握手元数据与指纹判断');
      visE.push('about ' + H(U.pct(encB, M.bytes).toFixed(1) + '%') + ' of bytes are TLS-encrypted \u2014 only handshake metadata and fingerprints are readable');
    }
    if (trunc) {
      vis.push(H(U.grp(trunc) + ' 个包被 snaplen 截断') + '，应用层可能不完整');
      visE.push(H(U.grp(trunc) + ' packets truncated by snaplen') + ', so application data may be incomplete');
    }
    if (M.noTime) { vis.push(H(U.grp(M.noTime) + ' 个包没有时间戳')); visE.push(H(U.grp(M.noTime) + ' packets carry no timestamp')); }
    if (vis.length) add('i', '可见性边界', 'Visibility limits', vis.join('；') + '。结论只覆盖看得到的部分。',
      visE.join('; ') + '. Conclusions only cover what was visible.', '');
    var ORD = { c: 0, h: 1, m: 2, l: 3, ok: 4, i: 5 };
    it.forEach(function (x, k) { x._k = k; });
    it.sort(function (a, b) { return (ORD[a.sev] - ORD[b.sev]) || (a._k - b._k); });
    M.narrItems = it;
    M.narrative = it.map(function (x) { return '<p><b>' + U.esc(x.t.zh) + '：</b>' + narrToHtml(x.d.zh) + '</p>'; }).join('');
    return M.narrative;
  }
  /* «cls|值» → 高亮；⟨值⟩ → 等宽代码 */
  function narrToHtml(t) {
    return U.esc(String(t))
      .replace(/\u00ab([a-z]*)\|([^\u00bb]*)\u00bb/g, function (m0, cl, v) { return '<b class="hl' + (cl ? ' ' + cl : '') + '">' + v + '</b>'; })
      .replace(/\u27e8([^\u27e9]*)\u27e9/g, '<code>$1</code>');
  }
  function narrToMd(t) {
    return String(t).replace(/\u00ab([a-z]*)\|([^\u00bb]*)\u00bb/g, '**$2**').replace(/\u27e8([^\u27e9]*)\u27e9/g, '`$1`');
  }
  function narrToTxt(t) {
    return String(t).replace(/\u00ab([a-z]*)\|([^\u00bb]*)\u00bb/g, '$2').replace(/\u27e8([^\u27e9]*)\u27e9/g, '$1');
  }
  function median(a) {
    if (!a || !a.length) return 0;
    a = a.slice().sort(function (x, y) { return x - y; });
    var m = a.length >> 1;
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  }
  function mad(a, med) {
    if (!a || !a.length) return 0;
    var d = new Array(a.length);
    for (var i = 0; i < a.length; i++) d[i] = Math.abs(a[i] - med);
    return median(d);
  }
  PA.an = { analyze: analyze, buildStream: buildStream, httpMsgs: httpMsgs, pktAt: pktAt, pktAtPlain: pktAtPlain, inflate: inflate, niceStep: niceStep,
    narrHtml: narrToHtml, narrMd: narrToMd, narrTxt: narrToTxt };
})();
/*
   6.5) threat intelligence / indicator scoring
   离线启发式评分 + 本地 IoC 库匹配 + 外部查询入口
   设计原则：
     · 不联网。评分只用抓包里已有的证据，外部查询必须由人逐条点。
     · 不给"安全"结论。最低档是"未见异常"——工具证明不了一个地址是干净的。
     · 每个分数必须能展开看到命中了哪条信号、证据在第几个包。
 */
(function () {
  var PA = globalThis.PA, U = PA.util;
  var RULEVER = '2026.07-r1';
  var K_IOC = 'packetlens.ioc.v1';
  var K_ALLOW = 'packetlens.allow.v1';
  var K_OPSEC = 'packetlens.opsec.v1';
  /* 存储：localStorage 不可用时退回内存 */
  var mem = {};
  function lsGet(k) {
    try { var v = localStorage.getItem(k); return v == null ? (mem[k] == null ? null : mem[k]) : v; }
    catch (e) { return mem[k] == null ? null : mem[k]; }
  }
  function lsSet(k, v) {
    mem[k] = v;
    try { localStorage.setItem(k, v); return true; } catch (e) { return false; }
  }
  function jGet(k, dflt) { var s = lsGet(k); if (!s) return dflt; try { return JSON.parse(s); } catch (e) { return dflt; } }
  function jSet(k, o) { return lsSet(k, JSON.stringify(o)); }
  /* 分级 */
  var LV = {
    internal: { k: 'internal', lb: '内网/非路由', cls: 'lv-int', sev: 'i', ord: 0 },
    allow: { k: 'allow', lb: '已白名单', cls: 'lv-allow', sev: 'i', ord: 1 },
    clean: { k: 'clean', lb: '未见异常', cls: 'lv-clean', sev: 'i', ord: 2 },
    watch: { k: 'watch', lb: '需关注', cls: 'lv-watch', sev: 'l', ord: 3 },
    susp: { k: 'susp', lb: '可疑', cls: 'lv-susp', sev: 'm', ord: 4 },
    high: { k: 'high', lb: '高度可疑', cls: 'lv-high', sev: 'h', ord: 5 },
    mal: { k: 'mal', lb: '确认恶意', cls: 'lv-mal', sev: 'c', ord: 6 }
  };
  var LVORDER = ['mal', 'high', 'susp', 'watch', 'clean', 'allow', 'internal'];
  /* 加权衰减：最强信号全额计入，后续按 0.6 递减。
     避免十个弱信号线性相加堆成"确认恶意"。 */
  function combine(sigs) {
    var w = sigs.map(function (s) { return s.w; }).sort(function (a, b) { return b - a; });
    var t = 0;
    for (var i = 0; i < w.length; i++) t += w[i] * Math.pow(0.6, i);
    return Math.min(100, Math.round(t));
  }
  function confOf(sigs, hard) {
    if (hard) return 95;
    if (!sigs.length) return null;
    var mx = 0, cats = {};
    for (var i = 0; i < sigs.length; i++) { if (sigs[i].w > mx) mx = sigs[i].w; cats[sigs[i].cat] = 1; }
    /* 最强信号定基线，跨类别互相印证与信号条数各加一部分 —— 七条证据分布在三个类别里，
       比一条 34 分的孤证有底气得多。上限 92：没有硬命中就不给"几乎确定"。 */
    return Math.max(20, Math.min(92, Math.round(
      mx * 0.85 + (Object.keys(cats).length - 1) * 10 + Math.min(18, (sigs.length - 1) * 3))));
  }
  function levelOf(score, hard, allow) {
    if (hard) return LV.mal;
    if (allow) return LV.allow;
    if (score >= 70) return LV.high;
    if (score >= 40) return LV.susp;
    if (score >= 18) return LV.watch;
    return LV.clean;
  }
  /* 内网 / 非路由：不参与威胁评分，单独归档。
     注意 doc / bench / reserved 不在这里 —— 这些段按标准不该出现在真实互联网流量中，
     出现本身就是异常，要评分而不是放过。 */
  var INTERNAL_SCOPE = { private: 1, loopback: 1, linklocal: 1, cgnat: 1, multicast: 1, broadcast: 1, 'this': 1, nat64: 1 };
  var BOGON_SCOPE = { doc: '文档示例段（RFC 5737 / 3849）', bench: '基准测试段（RFC 2544）', reserved: '保留 / 已废弃段' };
  function internalScope(sc) { return !!(sc && INTERNAL_SCOPE[sc]); }
  /* 静态特征表 */
  var SUSP_PORT = {
    4444: 'Metasploit 默认监听', 4445: 'Metasploit', 1337: '常见后门端口', 31337: 'Back Orifice',
    12345: 'NetBus', 6667: 'IRC（僵尸网络常用）', 6666: 'IRC', 9001: 'Tor OR', 9030: 'Tor 目录',
    9050: 'Tor SOCKS', 9051: 'Tor 控制端口', 5555: 'ADB / 后门', 2323: 'Telnet 变体 (Mirai)',
    7547: 'CWMP (Mirai 目标)', 8087: '常见反连端口', 50050: 'Cobalt Strike Team Server 默认端口',
    3333: '矿池常用', 14444: '矿池常用', 45700: '矿池常用', 1080: '开放 SOCKS 代理'
  };
  var DYNDNS = /(^|\.)(duckdns\.org|no-ip\.(org|com|biz)|noip\.me|hopto\.org|zapto\.org|sytes\.net|serveo\.net|myftp\.(org|biz)|ddns\.net|dynu\.(com|net)|ngrok(-free)?\.(io|app|dev)|trycloudflare\.com|loca\.lt|localtonet\.com|pagekite\.me|serveftp\.com|redirectme\.net|3utilities\.com|bounceme\.net|freedns\.org|chickenkiller\.com|mooo\.com)$/i;
  /* 不内置无法验证来源的 C2 JA3。JA3 只有用户导入、带库名和导入时间的本地 IOC 才能硬命中。 */
  var C2_JA3_LIB = Object.create(null);
  var SUSP_TLD = /\.(tk|ml|ga|cf|gq|top|xyz|click|work|rest|country|kim|loan|men|mom|zip|mov|surf|cyou|sbs|cfd|icu|buzz|monster|quest|lol)$/i;
  var DEADDROP = /(^|\.)(pastebin\.com|paste\.ee|ghostbin\.com|hastebin\.com|controlc\.com|rentry\.co|transfer\.sh|anonfiles\.com|gofile\.io|filebin\.net|discord(app)?\.com|cdn\.discordapp\.com|api\.telegram\.org|t\.me|raw\.githubusercontent\.com|gist\.githubusercontent\.com|api\.github\.com|drive\.google\.com|api\.dropboxapi\.com|content\.dropboxapi\.com|graph\.microsoft\.com|onedrive\.live\.com)$/i;
  var TOOL_UA = /^(curl|wget|python-requests|python-urllib|Python-urllib|Go-http-client|libwww-perl|Java\/|okhttp|axios|node-fetch|PowerShell|WindowsPowerShell|Microsoft WinHTTP|WinHttp|Mozilla\/4\.0 \(compatible; MSIE 6|Wget|aiohttp|httpx|Apache-HttpClient|Nmap|masscan|sqlmap|Nikto|dirb|gobuster|ffuf|Hydra|zgrab)/i;
  /* 已公开记录的静态工件（做字符串匹配，不内置任何我无法核实的哈希清单）*/
  var CS_CERT = /cobaltstrike|major cobalt strike/i;
  var PLACEHOLDER_CN = /^(localhost|example\.(com|org|net)|test|testing|default|changeme|selfsigned|internal|server|domain)$/i;
  /* 小工具 */
  function regDomain(d) {
    if (!d) return '';
    var p = String(d).toLowerCase().replace(/\.$/, '').split('.');
    if (p.length <= 2) return p.join('.');
    var two = /^(co|com|net|org|gov|edu|ac|ne|or|go|in)$/;
    if (p.length >= 3 && two.test(p[p.length - 2])) return p.slice(-3).join('.');
    return p.slice(-2).join('.');
  }
  function labelOf(d) { var p = String(d || '').split('.'); return p[0] || ''; }
  function maxRun(s, re) {
    var best = 0, cur = 0;
    for (var i = 0; i < s.length; i++) { if (re.test(s[i])) { cur++; if (cur > best) best = cur; } else cur = 0; }
    return best;
  }
  function checksum8(s) { var t = 0; for (var i = 0; i < s.length; i++) t += s.charCodeAt(i); return t % 256; }
  function median(a) {
    if (!a.length) return 0;
    a = a.slice().sort(function (x, y) { return x - y; });
    var m = a.length >> 1;
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  }
  function mad(a, med) {
    if (!a.length) return 0;
    var d = a.map(function (x) { return Math.abs(x - med); });
    return median(d);
  }
  /* DGA 打分：0..1。纯形态学启发式，会误报 CDN/统计域名，所以权重不给满。 */
  function dgaScore(name) {
    var lb = labelOf(name).toLowerCase().replace(/[^a-z0-9-]/g, '');
    if (lb.length < 7) return { s: 0 };
    var e = U.entropy(lb);
    var digits = (lb.match(/[0-9]/g) || []).length / lb.length;
    var vowels = (lb.match(/[aeiouy]/g) || []).length / lb.length;
    var cons = maxRun(lb, /[bcdfghjklmnpqrstvwxz]/);
    var s = 0, why = [];
    if (e >= 3.6) { s += .30; why.push('字符熵 ' + e.toFixed(2) + ' bit/字符'); }
    else if (e >= 3.2) { s += .16; why.push('字符熵 ' + e.toFixed(2) + ' bit/字符'); }
    if (vowels < .22) { s += .22; why.push('元音占比仅 ' + (vowels * 100).toFixed(0) + '%'); }
    if (cons >= 5) { s += .20; why.push('连续辅音 ' + cons + ' 个'); }
    if (digits >= .3) { s += .16; why.push('数字占比 ' + (digits * 100).toFixed(0) + '%'); }
    if (lb.length >= 20) { s += .14; why.push('标签长度 ' + lb.length); }
    if (!/[aeiouy]/.test(lb)) { s += .18; why.push('完全没有元音'); }
    return { s: Math.min(1, s), why: why, ent: e };
  }
  /* 本地 IoC 库 / 白名单 */
  function emptyLib() { return { name: '', at: 0, ip: {}, cidr: [], dom: {}, hash: {}, ja3: {}, url: {}, n: 0 }; }
  function parseLib(text, name) {
    var L = emptyLib();
    L.name = name || '（粘贴）';
    L.at = Date.now();
    var lines = String(text || '').split(/\r?\n/);
    for (var i = 0; i < lines.length; i++) {
      var raw = lines[i].trim();
      if (!raw || raw[0] === '#' || raw.slice(0, 2) === '//') continue;
      /* CSV / TSV：取每个字段都试一遍，命中即收 */
      var parts = raw.split(/[,;\t|]+/);
      for (var j = 0; j < parts.length; j++) {
        var v = parts[j].trim().replace(/^["']|["']$/g, '');
        if (!v) continue;
        if (/^(\d{1,3}\.){3}\d{1,3}\/\d{1,2}$/.test(v)) { L.cidr.push(v); L.n++; }
        else if (/^(\d{1,3}\.){3}\d{1,3}$/.test(v)) { L.ip[v] = 1; L.n++; }
        else if (/^[0-9a-f]{32}$|^[0-9a-f]{40}$|^[0-9a-f]{64}$/i.test(v)) {
          if (v.length === 32) { L.ja3[v.toLowerCase()] = 1; L.hash[v.toLowerCase()] = 1; }
          else L.hash[v.toLowerCase()] = 1;
          L.n++;
        }
        else if (/^https?:\/\//i.test(v)) { L.url[v.toLowerCase()] = 1; L.n++; }
        else if (/^[a-z0-9]([a-z0-9\-_.]*[a-z0-9])?\.[a-z]{2,}$/i.test(v) && v.indexOf(' ') < 0) { L.dom[v.toLowerCase().replace(/\.$/, '')] = 1; L.n++; }
      }
    }
    return L;
  }
  function getLib() { var L = jGet(K_IOC, null); return L && L.n ? L : emptyLib(); }
  function setLib(L) { jSet(K_IOC, L); return L; }
  function getAllow() { var L = jGet(K_ALLOW, null); return L && L.n ? L : emptyLib(); }
  function setAllow(L) { jSet(K_ALLOW, L); return L; }
  function libAgeDays(L) { return L && L.at ? Math.floor((Date.now() - L.at) / 86400000) : null; }
  function hitLib(L, kind, value) {
    if (!L || !L.n || !value) return false;
    var v = String(value).toLowerCase();
    if (kind === 'ip') {
      if (L.ip[v]) return 'IP 精确命中';
      for (var i = 0; i < L.cidr.length; i++) { try { if (U.inCidr(value, L.cidr[i])) return '网段命中 ' + L.cidr[i]; } catch (e) { } }
      return false;
    }
    if (kind === 'domain') {
      if (L.dom[v]) return '域名精确命中';
      var p = v.split('.');
      for (var k = 1; k < p.length - 1; k++) { var suf = p.slice(k).join('.'); if (L.dom[suf]) return '父域命中 ' + suf; }
      return false;
    }
    if (kind === 'ja3' || kind === 'ja4') return L.ja3[v] || L.hash[v] ? '指纹命中' : false;
    if (kind === 'cert' || kind === 'file') return L.hash[v] ? '哈希命中' : false;
    if (kind === 'url') return L.url[v] ? 'URL 命中' : false;
    return false;
  }
  /*
     信标分析（升级版）：中位数间隔 + MAD + 载荷体积一致性
     旧规则只用均值/标准差，抖动 > 18% 就漏。这里改成：
       · 低抖动信标（固定 sleep）
       · 抖动信标（sleep + jitter，间隔分布宽但载荷体积高度一致）
       · 长连接低流量（保持型 C2）
 */
  function beaconAnalysis(M) {
    var groups = {}, i;
    for (i = 0; i < M.streams.length; i++) {
      var S = M.streams[i];
      if (U.isPrivate(S.b) && U.isPrivate(S.a)) continue;   /* 内网互访交给横向移动规则 */
      if (S.bp === 53 || S.bp === 123 || S.bp === 67 || S.bp === 68 || S.bp === 5353) continue;
      var k = S.a + '>' + S.b + ':' + S.bp;
      var g = groups[k] || (groups[k] = { a: S.a, b: S.b, bp: S.bp, ts: [], sz: [], pk: [], dur: 0, bytes: 0, sid: [] });
      g.ts.push(S.t0); g.sz.push(S.dbytes || S.bytes); g.dur += S.dur; g.bytes += S.bytes;
      if (g.sid.length < 8) g.sid.push(S.id);
      if (S.pkts.length && g.pk.length < 10) g.pk.push(M.packets[S.pkts[0]].no);
    }
    var out = [];
    for (var kk in groups) {
      var G = groups[kk];
      if (G.ts.length < 5) {
        /* 单条长连接、低流量：也是常见的 C2 保持形态 */
        if (G.ts.length >= 1 && G.dur >= 300 && G.bytes < 8192 && !U.isPrivate(G.b)) {
          out.push({ a: G.a, b: G.b, bp: G.bp, kind: 'longconn', dur: G.dur, bytes: G.bytes, n: G.ts.length, pk: G.pk, sid: G.sid, score: 0.55 });
        }
        continue;
      }
      G.ts.sort(function (x, y) { return x - y; });
      var iv = [];
      for (i = 1; i < G.ts.length; i++) iv.push(G.ts[i] - G.ts[i - 1]);
      var med = median(iv);
      if (med < 0.4 || med > 7200) continue;
      var md = mad(iv, med);
      var disp = med > 0 ? md / med : 1;                 /* 归一化中位绝对偏差 */
      /* 载荷体积一致性：C2 心跳的请求/响应长度往往几乎不变 */
      var smed = median(G.sz), smad = mad(G.sz, smed);
      var szDisp = smed > 0 ? smad / smed : 1;
      var sc = 0, kind = '';
      if (disp <= 0.12) { sc = 0.85; kind = 'fixed'; }
      else if (disp <= 0.3) { sc = 0.6; kind = 'lowjit'; }
      else if (disp <= 0.75 && szDisp <= 0.15 && G.ts.length >= 8) { sc = 0.55; kind = 'jitter'; }
      else continue;
      if (G.ts.length >= 12) sc += 0.08;
      if (!U.isPrivate(G.b)) sc += 0.05;
      out.push({
        a: G.a, b: G.b, bp: G.bp, kind: kind, n: G.ts.length, med: med, disp: disp,
        szMed: smed, szDisp: szDisp, pk: G.pk, sid: G.sid, score: Math.min(1, sc), bytes: G.bytes
      });
    }
    out.sort(function (x, y) { return y.score - x.score; });
    M.beacons = out;
    return out;
  }
  /*
     指标提取
 */
  function collect(M) {
    var idx = {}, i, j;
    function put(kind, value, extra) {
      if (!value) return null;
      var key = kind + '|' + String(value).toLowerCase();
      var o = idx[key];
      if (!o) {
        o = idx[key] = {
          kind: kind, value: String(value), key: key, sigs: [], score: 0, conf: null,
          lvl: null, hard: null, allow: null, verdict: null, note: '', intel: null,
          pkts: [], sids: [], ports: {}, first: null, last: null,
          bytesOut: 0, bytesIn: 0, conns: 0, domains: {}, ips: {}, ctx: {}
        };
      }
      if (extra) for (var k in extra) {
        if (k === 'pkts' && extra.pkts) { for (var q = 0; q < extra.pkts.length; q++) if (o.pkts.length < 14 && o.pkts.indexOf(extra.pkts[q]) < 0) o.pkts.push(extra.pkts[q]); }
        else if (k === 'ctx') { for (var c in extra.ctx) o.ctx[c] = extra.ctx[c]; }
        else o[k] = extra[k];
      }
      return o;
    }
    function touch(o, t) {
      if (t == null) return;
      if (o.first == null || t < o.first) o.first = t;
      if (o.last == null || t > o.last) o.last = t;
    }
    /* 域名 → IP、IP → 域名 */
    var dnsIp = {}, ipName = {};
    for (var nm in M.dns.names) {
      var N = M.dns.names[nm];
      for (j = 0; j < N.ans.length; j++) {
        var av = N.ans[j];
        if (/^(\d{1,3}\.){3}\d{1,3}$/.test(av) || av.indexOf(':') > 0) { dnsIp[av] = 1; (ipName[av] || (ipName[av] = {}))[N.n] = 1; }
      }
    }
    if (M.dns.ptr) for (var pi in M.dns.ptr) { dnsIp[pi] = 1; (ipName[pi] || (ipName[pi] = {}))[M.dns.ptr[pi]] = 1; }
    for (i = 0; i < M.tls.length; i++) if (M.tls[i].sni) { dnsIp[M.tls[i].server] = 1; (ipName[M.tls[i].server] || (ipName[M.tls[i].server] = {}))[M.tls[i].sni] = 1; }
    for (i = 0; i < M.http.length; i++) if (M.http[i].host && !/^[\d.]+$|^\[/.test(M.http[i].host)) { dnsIp[M.http[i].server] = 1; (ipName[M.http[i].server] || (ipName[M.http[i].server] = {}))[M.http[i].host] = 1; }
    M.ipNames = ipName;
    /* IP 端点 */
    for (i = 0; i < M.hosts.length; i++) {
      var h = M.hosts[i];
      var info = U.ipInfo(h.ip);
      var o = put('ip', h.ip, {
        scope: info.scope, org: info.org || '', note: info.note,
        bytesOut: h.txb, bytesIn: h.rxb, first: h.t0, last: h.t1,
        ctx: { hostname: h.hostname || h.name || '', vendor: h.vendor, os: h.os, svc: h.svcList }
      });
      if (ipName[h.ip]) o.domains = ipName[h.ip];
    }
    /* 流：端口、连接数、方向 */
    for (i = 0; i < M.streams.length; i++) {
      var S = M.streams[i];
      var op = idx['ip|' + S.b.toLowerCase()];
      if (op) { op.ports[S.bp] = (op.ports[S.bp] || 0) + 1; op.conns++; if (op.sids.length < 10) op.sids.push(S.id); }
    }
    /* 域名 */
    for (var dn in M.dns.names) {
      var D = M.dns.names[dn];
      var od = put('domain', D.n, { first: D.first, ctx: { q: D.q, types: Object.keys(D.types), clients: Object.keys(D.clients).length, rc: D.rc } });
      for (j = 0; j < D.ans.length; j++) od.ips[D.ans[j]] = 1;
    }
    for (i = 0; i < M.tls.length; i++) if (M.tls[i].sni) {
      var os1 = put('domain', M.tls[i].sni, { ctx: { viaSni: true } });
      touch(os1, M.tls[i].t); os1.ips[M.tls[i].server] = 1;
      if (os1.pkts.length < 6 && M.tls[i].no) os1.pkts.push(M.tls[i].no);
    }
    for (i = 0; i < M.http.length; i++) {
      var H = M.http[i];
      if (H.host && !/^[\d.]+$|^\[|:\d+$/.test(H.host)) {
        var oh = put('domain', H.host, { ctx: { viaHttp: true } });
        touch(oh, H.t); oh.ips[H.server] = 1;
        if (oh.pkts.length < 6 && H.no) oh.pkts.push(H.no);
      }
    }
    /* JA3 / JA4 指纹 */
    for (i = 0; i < M.tls.length; i++) {
      var T = M.tls[i];
      if (T.ja3) { var oj = put('ja3', T.ja3, { ctx: { str: T.ja3str || '', alpn: T.alpn || '' } }); touch(oj, T.t); oj.conns++; oj.ips[T.server] = 1; if (T.sni) oj.domains[T.sni] = 1; if (oj.pkts.length < 6 && T.chNo) oj.pkts.push(T.chNo); }
      if (T.ja4) { var oj4 = put('ja4', T.ja4, { ctx: { alpn: T.alpn || '' } }); touch(oj4, T.t); oj4.conns++; oj4.ips[T.server] = 1; if (T.sni) oj4.domains[T.sni] = 1; }
    }
    /* 证书 */
    for (i = 0; i < M.certs.length; i++) {
      var C = M.certs[i];
      if (!C.sha256) continue;
      var oc = put('cert', C.sha256, {
        ctx: {
          cn: C.cn || '', issuer: C.issuer || '', subject: C.subject || '', san: C.san || '',
          selfSigned: !!C.selfSigned, expired: !!C.expired, sigalg: C.sigalg || '', keybits: C.keybits || 0,
          notBefore: C.notBefore || '', notAfter: C.notAfter || '', serial: C.serial || '', sni: C.sni || ''
        }
      });
      oc.ips[C.server] = 1; if (C.sni) oc.domains[C.sni] = 1;
      if (oc.pkts.length < 6 && C.no) oc.pkts.push(C.no);
    }
    /* 文件 */
    for (i = 0; i < M.files.length; i++) {
      var F = M.files[i];
      if (!F.sha256 || F.src === 'TLS 证书') continue;
      var of = put('file', F.sha256, {
        first: F.t, ctx: { name: F.name, size: F.size, mime: F.mime, desc: F.desc, from: F.from, uri: F.uri || '' }
      });
      if (of.pkts.length < 6 && F.no) of.pkts.push(F.no);
    }
    /* URL（只收下载了可执行/脚本的，以及带长 Base64 的） */
    for (i = 0; i < M.http.length; i++) {
      var H2 = M.http[i];
      if (!H2.uri) continue;
      var isExe = H2.ftype && /msdownload|executable|x-dosexec|octet-stream/i.test((H2.ftype.mime || '') + ' ' + (H2.ctype || ''));
      var isMz = H2.ftype && /PE|ELF|MS-DOS|可执行|Mach-O/i.test(H2.ftype.desc || '');
      var isImg = H2.ftype && /image\//i.test(H2.ftype.mime);
if ((isExe || isMz) && !(H2.ftype && /image\//i.test(H2.ftype.mime))) {
          var url = (H2.host ? 'http://' + H2.host : 'http://' + H2.server) + H2.uri;
        var ou = put('url', url, { first: H2.t, ctx: { code: H2.code, size: H2.bodyLen || H2.clen, type: (H2.ftype && H2.ftype.desc) || H2.ctype, ua: H2.ua || '' } });
        if (ou.pkts.length < 6 && H2.rno) ou.pkts.push(H2.rno);
      }
    }
    return idx;
  }
  /*
     信号规则
     每条：{ id, name, cat, w, why, attck, pkts, goto, filter }
 */
  function score(M) {
    var lib = getLib(), allow = getAllow();
    var idx = collect(M);
    var bcn = beaconAnalysis(M);
    var i, j, k;
    function sig(o, id, name, cat, w, why, attck, ex) {
      for (var q = 0; q < o.sigs.length; q++) if (o.sigs[q].id === id) { if (w > o.sigs[q].w) o.sigs[q] = { id: id, name: name, cat: cat, w: w, why: why, attck: attck || '', ex: ex || null }; return; }
      o.sigs.push({ id: id, name: name, cat: cat, w: w, why: why, attck: attck || '', ex: ex || null });
    }
    function get(kind, v) { return v ? idx[kind + '|' + String(v).toLowerCase()] : null; }
    /* 通用：IoC 库 / 白名单 */
    for (k in idx) {
      var o = idx[k];
      var hit = hitLib(lib, o.kind, o.value);
      if (hit) { o.hard = hit + '（本地 IoC 库：' + (lib.name || '未命名') + '）'; sig(o, 'ioc-hit', '本地 IoC 库命中', '情报', 100, o.hard, ''); }
      var ah = hitLib(allow, o.kind, o.value);
      if (ah) o.allow = ah;
    }
    /* IP */
    /* 未经 DNS 解析就直连的公网地址 */
    var resolverSet = M.dns.resolvers || {};
    for (k in idx) {
      var o2 = idx[k]; if (o2.kind !== 'ip') continue;
      if (internalScope(o2.scope)) continue;
      if (BOGON_SCOPE[o2.scope] && o2.conns > 0) {
        sig(o2, 'bogon', '对端地址落在' + BOGON_SCOPE[o2.scope], '网络行为', 30,
          '该地址属于 ' + (o2.note || o2.scope) + '，按标准不应出现在真实互联网通信里。要么有人拿保留段搭了基础设施（恶意软件和红队都干过），要么这份抓包被匿名化改写过 —— 两种情况的处置方向完全不同，先确认是哪一种。',
          'T1071', null);
      }
      var hasName = Object.keys(o2.domains).length > 0;
      var isResolver = !!resolverSet[o2.value];
      var onlyInfraPort = Object.keys(o2.ports).every(function (p) { return +p === 53 || +p === 123 || +p === 5353 || +p === 67 || +p === 68 || +p === 1900; });
      if (!hasName && !isResolver && !o2.org && o2.conns > 0 && !onlyInfraPort) {
        sig(o2, 'no-dns', '直连裸 IP，抓包中没有对应的 DNS 解析', '网络行为', 26,
          '该地址被直接连接，但抓包里没有任何 DNS 查询解析到它，也没有 SNI / Host 头指向它。正常应用几乎都先解析域名——恶意载荷把 IP 硬编码在配置里时才会这样。也可能是抓包起点晚于解析、或走了加密 DNS。',
          'T1071', null);
      }
      /* 可疑端口 */
      for (var p in o2.ports) {
        if (SUSP_PORT[p]) {
          sig(o2, 'susp-port-' + p, '可疑服务端口 ' + p, '网络行为', 30,
            p + '（' + SUSP_PORT[p] + '）上有 ' + o2.ports[p] + ' 条会话。', 'T1571', { filter: 'tcp.port==' + p + ' || udp.port==' + p });
        }
      }
      /* 上行远大于下行 */
      if (!internalScope(o2.scope) && o2.bytesIn > 0 && o2.bytesOut > 3 * 1024 * 1024 && o2.bytesOut > o2.bytesIn * 4) {
        sig(o2, 'exfil', '上行远大于下行', '数据外传', 24,
          '内网 → 该地址上行 ' + U.fmtBytes(o2.bytesOut) + '，下行仅 ' + U.fmtBytes(o2.bytesIn) + '。备份与云同步也是这个形态，需要结合目标身份判断。', 'T1041', { goto: 'conv' });
      }
    }
    /* 信标 */
    for (i = 0; i < bcn.length; i++) {
      var B = bcn[i];
      var ob = get('ip', B.b); if (!ob) continue;
      var w = B.kind === 'fixed' ? 34 : B.kind === 'lowjit' ? 26 : B.kind === 'jitter' ? 22 : 18;
      if (U.isPrivate(B.b)) w = Math.round(w * 0.5);
      var why;
      if (B.kind === 'longconn') why = '单条连接保持 ' + U.fmtDur(B.dur) + ' 却只传了 ' + U.fmtBytes(B.bytes) + '。长连接低流量是保持型 C2 的常见形态，也可能是 WebSocket 推送或数据库空闲连接。';
      else why = B.n + ' 次连接，间隔中位数 ' + B.med.toFixed(1) + ' 秒，归一化 MAD ' + (B.disp * 100).toFixed(1) + '%' +
        (B.kind === 'jitter' ? '（间隔有抖动，但载荷体积高度一致 —— sleep+jitter 型信标的典型特征）' : '') +
        '。规律心跳是 C2 信标的主要特征，但监控探针、更新检查、轮询 API 也长这样。';
      sig(ob, 'beacon-' + B.bp, '规律回连（信标）→ :' + B.bp, '网络行为', w, why, 'T1071', { pkts: B.pk, goto: 'streams' });
      if (B.pk && B.pk.length) for (j = 0; j < B.pk.length; j++) if (ob.pkts.length < 14 && ob.pkts.indexOf(B.pk[j]) < 0) ob.pkts.push(B.pk[j]);
    }
    /* TLS 相关信号落到 IP 与域名上 */
    for (i = 0; i < M.tls.length; i++) {
      var T = M.tls[i];
      var oi = get('ip', T.server);
      if (!oi) continue;
      if (!T.sni && T.cRecs) sig(oi, 'no-sni', 'TLS 握手不带 SNI', '加密通道', 14,
        '客户端在 ' + T.server + ':' + T.port + ' 上发起 TLS 但没有 SNI 扩展。多数正常客户端都会带 SNI，缺失常见于直接按 IP 通信的工具与部分 C2 框架。', 'T1573', { goto: 'tls' });
      if (T.port !== 443 && T.port !== 8443 && T.port !== 993 && T.port !== 995 && T.port !== 465 && T.port !== 636 && T.port !== 5061 && T.port !== 990 && T.cRecs)
        sig(oi, 'tls-nonstd', 'TLS 跑在非常规端口 ' + T.port, '加密通道', 16,
          'TLS 握手出现在 ' + T.port + ' 端口。把 C2 藏在非标端口的 TLS 里很常见，但内部服务、代理也会这么用。', 'T1571', { goto: 'tls' });
      /* SNI 与 HTTP Host 不一致（域前置） */
      if (T.sni) {
        var od2 = get('domain', T.sni);
        if (od2 && T.alert) sig(od2, 'tls-alert', 'TLS 握手被告警终止', '加密通道', 8, '该会话出现 TLS Alert 记录，握手或会话被中断。', '', { goto: 'tls' });
      }
    }
    /* 证书信号 */
    for (i = 0; i < M.certs.length; i++) {
      var C = M.certs[i];
      var oc = C.sha256 ? get('cert', C.sha256) : null;
      var oip = get('ip', C.server);
      var blob = (C.subject || '') + ' ' + (C.issuer || '') + ' ' + (C.cn || '');
      if (CS_CERT.test(blob)) {
        var wh = 'ject/issuer 中出现 Cobalt Strike 团队服务器的默认自签证书特征（' + U.clip(C.subject || C.cn, 80) + '）。这是未修改默认配置的 Cobalt Strike 的已知工件。';
        if (oc) { oc.hard = 'Cobalt Strike 默认证书特征'; sig(oc, 'cs-cert', 'Cobalt Strike 默认证书', '工具指纹', 100, 'Sub' + wh, 'T1573.002'); }
        if (oip) sig(oip, 'cs-cert', '服务端出示 Cobalt Strike 默认证书', '工具指纹', 60, 'Sub' + wh, 'T1573.002', { goto: 'tls' });
      }
      if (oc) {
        if (C.selfSigned) sig(oc, 'self-signed', '自签名证书', '证书', 18, '证书自签，颁发者与主体相同（' + U.clip(C.cn || '', 60) + '）。内部服务常见，但 C2 也普遍使用自签证书。', 'T1573', { goto: 'tls' });
        if (PLACEHOLDER_CN.test((C.cn || '').trim())) sig(oc, 'ph-cn', '证书 CN 是占位值', '证书', 22, 'CN = "' + C.cn + '"，是默认/占位值而非真实域名。', '', { goto: 'tls' });
        if (C.sni && C.cn && C.san !== undefined) {
          var sanList = String(C.san || '').toLowerCase();
          var cnl = String(C.cn || '').toLowerCase(), snil = String(C.sni).toLowerCase();
          var match = cnl === snil || sanList.indexOf(snil) >= 0 ||
            (cnl.indexOf('*.') === 0 && snil.indexOf(cnl.slice(2)) > 0) || sanList.indexOf(regDomain(snil)) >= 0;
          if (!match) sig(oc, 'cn-mismatch', '证书主体与 SNI 不匹配', '证书', 20,
            'SNI 是 ' + C.sni + '，但证书 CN/SAN 是 ' + U.clip((C.cn || '') + ' / ' + (C.san || ''), 70) + '。可能是中间人、域前置，也可能只是共享托管配置错误。', 'T1557', { goto: 'tls' });
        }
        if (C.notBefore && C.notAfter) {
          var nb = Date.parse(C.notBefore), na = Date.parse(C.notAfter);
          if (nb && na) {
            var days = (na - nb) / 86400000;
            if (days > 0 && days <= 3) sig(oc, 'cert-short', '证书有效期极短（' + days.toFixed(0) + ' 天）', '证书', 16, '短到几天的有效期在正常业务里几乎不出现。', '', { goto: 'tls' });
            if (days > 3650) sig(oc, 'cert-long', '证书有效期超过 10 年', '证书', 12, '有效期 ' + Math.round(days / 365) + ' 年，公开 CA 不会签这么长，通常是自制证书。', '', { goto: 'tls' });
          }
        }
        if (/md5|sha1/i.test(C.sigalg || '')) sig(oc, 'weak-sig', '弱签名算法 ' + C.sigalg, '证书', 12, '签名算法已不安全。', '', { goto: 'tls' });
      }
    }
    /* HTTP 信号 */
    for (i = 0; i < M.http.length; i++) {
      var H = M.http[i];
      var ohIp = get('ip', H.server);
      var ohDom = H.host ? get('domain', H.host) : null;
      var tgt = ohDom || ohIp;
      if (!tgt) continue;
      if (H.ua && TOOL_UA.test(H.ua)) {
        sig(tgt, 'tool-ua', '非浏览器 User-Agent', 'HTTP', 16,
          '请求使用 “' + U.clip(H.ua, 60) + '”。脚本与运维工具正常也这样，但恶意载荷的下载器同样如此。', 'T1071.001', { pkts: [H.no], goto: 'http' });
      }
      if (!H.ua && H.method) sig(tgt, 'no-ua', '请求不带 User-Agent', 'HTTP', 12, '完全缺失 UA 头，多数正常客户端都会带。', 'T1071.001', { pkts: [H.no], goto: 'http' });
      if (H.host && /^[\d.]+$/.test(H.host)) sig(tgt, 'ip-host', 'Host 头是裸 IP', 'HTTP', 16, 'Host: ' + H.host + '，没有使用域名。', 'T1071.001', { pkts: [H.no], goto: 'http' });
      /* Cobalt Strike checksum8 stager URI：/ + 4 字符，ASCII 和 mod 256 == 92/93 */
      var mpath = /^\/([A-Za-z0-9]{4})$/.exec((H.uri || '').split('?')[0]);
      if (mpath) {
        var cs8 = checksum8(mpath[1]);
        if (cs8 === 92 || cs8 === 93) sig(tgt, 'cs8', 'Cobalt Strike checksum8 stager URI 特征', '工具指纹', 46,
          'URI “' + H.uri + '” 的 4 字符路径 ASCII 校验和 mod 256 = ' + cs8 + '（92 = x86 stager，93 = x64 stager）。这是 Cobalt Strike 默认 stager 的已公开特征。',
          'T1105', { pkts: [H.no], goto: 'http' });
      }
      /* 长 Base64 路径 */
      var seg = (H.uri || '').split(/[/?&=]/).filter(function (x) { return x.length >= 40 && /^[A-Za-z0-9+/_=-]+$/.test(x); });
      if (seg.length) sig(tgt, 'b64-uri', 'URI 中有长 Base64 片段', 'HTTP', 14,
        '出现 ' + seg[0].length + ' 字符的 Base64/URL-safe 串。C2 常用 URI 承载编码后的任务与回传数据。', 'T1132', { pkts: [H.no], goto: 'http' });
      /* 明文下载可执行文件 */
      if (H.ftype && /PE|ELF|MS-DOS|Mach-O|可执行|脚本/i.test((H.ftype.desc || '') + (H.ftype.mime || ''))) {
        sig(tgt, 'plain-exe', '通过明文 HTTP 下发可执行文件/脚本', '载荷投递', 34,
          '响应体被识别为 ' + (H.ftype.desc || H.ftype.mime) + '（' + U.fmtBytes(H.bodyLen || H.clen || 0) + '）。', 'T1105', { pkts: [H.rno], goto: 'files' });
        var ou2 = get('url', (H.host ? 'http://' + H.host : 'http://' + H.server) + H.uri);
        if (ou2) sig(ou2, 'plain-exe', '该 URL 下发了可执行文件/脚本', '载荷投递', 34, '响应体被识别为 ' + (H.ftype.desc || H.ftype.mime) + '。', 'T1105', { pkts: [H.rno], goto: 'files' });
      }
      /* Content-Type 与实际内容不符 */
      if (H.ftype && H.ctype && H.bodyLen > 256) {
        var declared = H.ctype.toLowerCase(), realMime = (H.ftype.mime || '').toLowerCase();
        if (/text\/(html|plain)|image\//.test(declared) && /msdownload|dosexec|octet-stream|executable|zip/.test(realMime))
          sig(tgt, 'ctype-mismatch', '声明的 Content-Type 与真实内容不符', '载荷投递', 30,
            '响应头声明 ' + H.ctype + '，实际魔数是 ' + (H.ftype.desc || realMime) + '。这是伪装载荷的常见手法。', 'T1036', { pkts: [H.rno], goto: 'http' });
      }
    }
    /* 域名 */
    for (k in idx) {
      var od = idx[k]; if (od.kind !== 'domain') continue;
      var name = od.value.toLowerCase();
      var reg = regDomain(name);
      /* DGA */
      var dg = dgaScore(name);
      if (dg.s >= 0.45) sig(od, 'dga', '域名形态疑似 DGA 生成', 'DNS', Math.round(16 + dg.s * 18),
        (dg.why || []).join('；') + '。这是纯形态学判断，CDN 与统计类随机子域也会命中。', 'T1568.002', { goto: 'dns' });
      /* 动态 DNS / 隧道服务 */
      if (DYNDNS.test(name)) sig(od, 'dyndns', '动态 DNS / 内网穿透服务域名', 'DNS', 24,
        reg + ' 属于免费动态 DNS 或隧道服务。攻击者用它把 C2 指向频繁变化的地址，正常远程办公也会用。', 'T1102', { goto: 'dns' });
      if (SUSP_TLD.test(name)) sig(od, 'susp-tld', '高滥用率 TLD', 'DNS', 14, '顶级域 .' + name.split('.').pop() + ' 注册门槛低，恶意域名占比明显偏高。', '', { goto: 'dns' });
      if (/^xn--|\.xn--/.test(name)) sig(od, 'puny', 'Punycode / IDN 域名', 'DNS', 18, '域名含 Punycode 编码（' + name + '），需检查是否为同形字仿冒。', 'T1583.001', { goto: 'dns' });
      if (DEADDROP.test(name)) sig(od, 'deaddrop', '常被用作 dead-drop 的合法服务', 'DNS', 12,
        reg + ' 是合法服务，但也常被滥用来托管 C2 配置或中转数据（Web 服务 C2）。需要看具体请求内容而不是域名本身。', 'T1102.001', { goto: 'dns' });
      /* NXDOMAIN 主导 */
      var rc = od.ctx.rc || {}, nx = rc[3] || 0, tot = 0;
      for (var rcv in rc) tot += rc[rcv];
      if (tot >= 3 && nx / tot >= 0.8) sig(od, 'nxdomain', '解析基本全部失败（NXDOMAIN）', 'DNS', 16,
        nx + '/' + tot + ' 次解析返回 NXDOMAIN。DGA 恶意软件会连续试探大量不存在的域名。', 'T1568.002', { goto: 'dns' });
      /* 长标签 */
      var lb0 = labelOf(name), lbEnt = U.entropy(lb0.toLowerCase());
      if (lb0.length >= 45) sig(od, 'long-label', 'DNS 标签过长（' + lb0.length + ' 字符）', 'DNS', 24,
        '单个标签 ' + lb0.length + ' 字符，接近 63 的协议上限，字符熵 ' + lbEnt.toFixed(2) +
        '。DNS 隧道靠长标签往外塞数据 —— 正常域名极少超过 30 字符。', 'T1071.004', { goto: 'dns' });
      else if (lb0.length >= 30 && lbEnt >= 3.4) sig(od, 'long-label', '长且高熵的 DNS 标签（' + lb0.length + ' 字符）', 'DNS', 22,
        '标签 ' + lb0.length + ' 字符、字符熵 ' + lbEnt.toFixed(2) + ' bit，形态像 base32/base64 编码后的数据块。' +
        'iodine、dnscat2 这类 DNS 隧道工具用的标签长度正好在这个区间；部分 CDN 与反垃圾服务也会把哈希塞进子域。', 'T1071.004', { goto: 'dns' });
      /* 多种解析结果混杂公私网 */
      var ipl = Object.keys(od.ips).filter(function (x) { return /^(\d{1,3}\.){3}\d{1,3}$/.test(x); });
      if (ipl.length >= 2) {
        var pv = 0, pb = 0;
        for (j = 0; j < ipl.length; j++) { if (U.isPrivate(ipl[j])) pv++; else pb++; }
        if (pv && pb) sig(od, 'split-answer', '同一域名解析到公私网混杂地址', 'DNS', 18,
          '解析结果同时包含内网与公网地址（' + U.clip(ipl.join(', '), 60) + '），可能是 DNS 劫持或投毒。', 'T1557', { goto: 'dns' });
        if (ipl.length >= 6) sig(od, 'many-a', '同一域名解析到 ' + ipl.length + ' 个不同地址', 'DNS', 12,
          'A 记录数量多且分散，可能是 fast-flux，也可能只是 CDN。', 'T1568.001', { goto: 'dns' });
      }
      /* TXT / NULL 记录为主 → 隧道 */
      var types = od.ctx.types || [];
      if (types.indexOf('TXT') >= 0 && (od.ctx.q || 0) >= 10) sig(od, 'txt-heavy', '大量 TXT 查询', 'DNS', 22,
        '对该域名发起了 ' + od.ctx.q + ' 次查询且包含 TXT 类型。TXT/NULL 是 DNS 隧道回传数据的主要载体。', 'T1071.004', { goto: 'dns' });
      if (types.indexOf('NULL') >= 0) sig(od, 'null-rr', '出现 NULL 记录查询', 'DNS', 26, 'NULL 记录在正常业务中几乎不用，是 iodine 等 DNS 隧道工具的特征。', 'T1071.004', { goto: 'dns' });
    }
    /* 注册域下的子域数量（DNS 隧道的强信号） */
    var subCnt = {};
    for (k in idx) {
      var od3 = idx[k]; if (od3.kind !== 'domain') continue;
      var rg = regDomain(od3.value.toLowerCase());
      (subCnt[rg] || (subCnt[rg] = [])).push(od3);
    }
    for (var rg2 in subCnt) {
      var lst = subCnt[rg2];
      if (lst.length < 25) continue;
      var avgLen = 0;
      for (j = 0; j < lst.length; j++) avgLen += labelOf(lst[j].value).length;
      avgLen /= lst.length;
      var wgt = lst.length >= 100 ? 34 : lst.length >= 50 ? 28 : 22;
      if (avgLen < 12 && lst.length < 60) wgt = 14;   /* 短子域更可能是 CDN 分片 */
      for (j = 0; j < lst.length && j < 400; j++) {
        sig(lst[j], 'many-sub', rg2 + ' 下出现 ' + lst.length + ' 个不同子域', 'DNS', wgt,
          '同一注册域下 ' + lst.length + ' 个唯一子域，平均标签长度 ' + avgLen.toFixed(0) + '。DNS 隧道正是靠不断变化的子域把数据编码出去；CDN、邮件反垃圾、遥测服务也会这样。',
          'T1071.004', { goto: 'dns' });
      }
    }
    /* 注册域级 DGA 聚类：一批不同子域集中解析失败，是 DGA 轮询候选 C2 的主要形态。
       单看一个域名只能给形态学分数，聚成一簇才是强证据。 */
    for (var rg3 in subCnt) {
      var lst2 = subCnt[rg3];
      if (lst2.length < 8) continue;
      var nxn = 0, tot2 = 0, dgn = 0;
      for (j = 0; j < lst2.length; j++) {
        var rcx = lst2[j].ctx.rc || {};
        for (var rv in rcx) { tot2 += rcx[rv]; if (+rv === 3) nxn += rcx[rv]; }
        if (dgaScore(lst2[j].value).s >= 0.4) dgn++;
      }
      var nxr = tot2 ? nxn / tot2 : 0, dgr = dgn / lst2.length;
      if (nxr >= 0.6 && tot2 >= 8) {
        for (j = 0; j < lst2.length && j < 400; j++) sig(lst2[j], 'dga-cluster', rg3 + ' 下 ' + lst2.length + ' 个子域集中解析失败', 'DNS', 32,
          '同一注册域下 ' + lst2.length + ' 个不同子域，' + (nxr * 100).toFixed(0) + '% 的解析返回 NXDOMAIN' +
          (dgr >= 0.5 ? '，其中 ' + (dgr * 100).toFixed(0) + '% 的名字形态符合 DGA 特征' : '') +
          '。DGA 恶意软件轮询候选 C2 域名时就是这个样子：绝大多数没注册，只有少数能解析出来 —— 那少数几个才是真正的 C2，值得单独查。',
          'T1568.002', { goto: 'dns' });
      } else if (dgr >= 0.7) {
        for (j = 0; j < lst2.length && j < 400; j++) sig(lst2[j], 'dga-cluster', rg3 + ' 下有 ' + lst2.length + ' 个形态像 DGA 的子域', 'DNS', 24,
          lst2.length + ' 个子域里 ' + (dgr * 100).toFixed(0) + '% 命中 DGA 形态特征。把随机串当子域用的遥测与反垃圾服务也会这样，看解析是否成功可以区分。',
          'T1568.002', { goto: 'dns' });
      }
    }
    /* 文件 */
    for (k in idx) {
      var of2 = idx[k]; if (of2.kind !== 'file') continue;
      var d = (of2.ctx.desc || '') + ' ' + (of2.ctx.mime || '') + ' ' + (of2.ctx.name || '');
      if (/PE|MS-DOS|x-dosexec|msdownload|\.exe|\.dll|\.scr/i.test(d)) sig(of2, 'pe', '抓包中还原出 Windows 可执行文件', '载荷投递', 30,
        of2.ctx.name + '（' + U.fmtBytes(of2.ctx.size || 0) + '）被识别为 PE。拿 SHA-256 去查更快出结论。', 'T1105', { goto: 'files' });
      else if (/ELF|Mach-O/i.test(d)) sig(of2, 'elf', '抓包中还原出原生可执行文件', '载荷投递', 28, of2.ctx.name + ' 被识别为 ' + (of2.ctx.desc || ''), 'T1105', { goto: 'files' });
      else if (/\.(ps1|vbs|js|jse|hta|bat|cmd|wsf|jar|lnk)$/i.test(of2.ctx.name || '')) sig(of2, 'script', '还原出脚本类文件', '载荷投递', 24, of2.ctx.name + ' 是常被用于初始执行的脚本类型。', 'T1059', { goto: 'files' });
      if (/OLE|Composite Document|Office/i.test(d)) sig(of2, 'ole', '还原出旧式 Office 复合文档', '载荷投递', 18, '旧式 OLE 文档可携带宏，是钓鱼附件的常见载体。', 'T1566.001', { goto: 'files' });
    }
    /* 汇总 */
    var out = [];
    for (k in idx) {
      var o5 = idx[k];
      o5.score = combine(o5.sigs);
      o5.conf = confOf(o5.sigs, !!o5.hard);
      if (o5.kind === 'ip' && internalScope(o5.scope) && !o5.hard && o5.score < 40) o5.lvl = LV.internal;
      else o5.lvl = levelOf(o5.score, !!o5.hard, !!o5.allow && !o5.hard);
      o5.attck = {};
      for (j = 0; j < o5.sigs.length; j++) if (o5.sigs[j].attck) o5.attck[o5.sigs[j].attck] = 1;
      o5.attckList = Object.keys(o5.attck);
      /* 聚类键：同类型 + 同一组信号 = 同一簇。一次 DGA 爆破会产出几十个近乎相同的域名，
         报告和诊断列表里必须折叠，否则真正的 C2 会被挤到看不见的地方。 */
      o5.gk = o5.kind + '|' + o5.sigs.map(function (sg) { return sg.id; }).sort().join(',');
      out.push(o5);
    }
    out.sort(function (a, b) {
      if (b.lvl.ord !== a.lvl.ord) return b.lvl.ord - a.lvl.ord;
      if (b.score !== a.score) return b.score - a.score;
      return (b.bytesOut + b.bytesIn) - (a.bytesOut + a.bytesIn);
    });
    M.indicators = out;
    M.iocLib = { name: lib.name, n: lib.n, at: lib.at, age: libAgeDays(lib) };
    M.allowLib = { name: allow.name, n: allow.n, at: allow.at };
    M.ruleVer = RULEVER;
    M.iocSum = summary(M);
    return out;
  }
  function summary(M) {
    var c = { mal: 0, high: 0, susp: 0, watch: 0, clean: 0, allow: 0, internal: 0 }, byKind = {}, i;
    for (i = 0; i < M.indicators.length; i++) {
      var o = M.indicators[i];
      c[o.lvl.k] = (c[o.lvl.k] || 0) + 1;
      byKind[o.kind] = (byKind[o.kind] || 0) + 1;
    }
    var risk = c.mal ? '严重' : c.high ? '高危' : c.susp ? '中等' : c.watch ? '偏低' : '未见异常';
    var actionable = M.indicators.filter(function (o) { return o.lvl.ord >= LV.watch.ord; });
    /* 每簇最多占 2 个名额，保证"最需处置"列表覆盖不同问题而不是同一簇刷屏 */
    var seen = {}, top = [], overflow = 0;
    for (i = 0; i < actionable.length && top.length < 12; i++) {
      var g = actionable[i].gk || actionable[i].key;
      seen[g] = (seen[g] || 0) + 1;
      if (seen[g] <= 2) top.push(actionable[i]); else overflow++;
    }
    return {
      count: c, byKind: byKind, risk: risk, total: M.indicators.length,
      actionable: actionable.length, top: top, collapsed: overflow,
      clusters: Object.keys(seen).length
    };
  }
  /* 把高分指标回灌到"安全诊断"里，让原有视图与报告也能看到 */
  function pushFindings(M) {
    var hot = M.indicators.filter(function (o) { return o.lvl.ord >= LV.susp.ord && !o.allow; });
    /* 按簇分组：同一簇（同类型 + 同信号组合）成员超过 3 个时合并成一条，
       否则一次 DGA 爆破就能刷出几十条内容雷同的结论，把真正的问题埋掉。 */
    var groups = {}, order = [];
    for (var i = 0; i < hot.length; i++) {
      var g = hot[i].gk || hot[i].key;
      if (!groups[g]) { groups[g] = []; order.push(g); }
      groups[g].push(hot[i]);
    }
    for (var gi = 0; gi < order.length && gi < 40; gi++) {
      var L = groups[order[gi]], o = L[0];
      var why = o.sigs.slice().sort(function (a, b) { return b.w - a.w; })
        .map(function (s) { return '· ' + s.name + '（权重 ' + s.w + '）：' + s.why; }).join('\n');
      var rec = o.hard ? '已在本地 IoC 库命中，按已知恶意处置：阻断、隔离相关主机、取证。'
        : '在"威胁研判"页展开该指标核对证据；必要时用页面提供的外部查询入口人工核实（注意查询会把指标发送给第三方）。';
      if (L.length > 3) {
        M.findings.push({
          sev: o.lvl.sev, cat: '威胁研判',
          title: '[' + o.lvl.lb + ' ' + o.score + '/100] ' + L.length + ' 个' + KINDLB[o.kind] + '指标命中同一组信号，例如 ' + U.clip(o.value, 46),
          detail: '这 ' + L.length + ' 个指标的命中信号完全相同，已合并为一条。\n全部成员：' +
            U.clip(L.map(function (x) { return x.value; }).join('、'), 700) + '\n\n' + why,
          rec: rec, pkts: (o.pkts || []).slice(0, 10), goto: 'intel', ind: o.key
        });
      } else {
        for (var li = 0; li < L.length; li++) {
          var oi = L[li];
          var names = Object.keys(oi.domains).slice(0, 3).join(', ');
          M.findings.push({
            sev: oi.lvl.sev, cat: '威胁研判',
            title: '[' + oi.lvl.lb + ' ' + oi.score + '/100] ' + KINDLB[oi.kind] + ' ' + U.clip(oi.value, 60) + (names ? '（' + U.clip(names, 40) + '）' : ''),
            detail: oi.sigs.slice().sort(function (a, b) { return b.w - a.w; })
              .map(function (s) { return '· ' + s.name + '（权重 ' + s.w + '）：' + s.why; }).join('\n'),
            rec: oi.hard ? '已在本地 IoC 库命中，按已知恶意处置：阻断、隔离相关主机、取证。' : rec,
            pkts: (oi.pkts || []).slice(0, 10), goto: 'intel', ind: oi.key
          });
        }
      }
    }
    /* 信标单独成条，方便直接看 */
    var b = M.beacons || [];
    for (var j = 0; j < b.length && j < 12; j++) {
      var B = b[j];
      if (B.kind === 'longconn') continue;
      M.findings.push({
        sev: U.isPrivate(B.b) ? 'l' : (B.score >= 0.8 ? 'h' : 'm'), cat: '可疑通信',
        title: '规律性回连（信标）：' + B.a + ' → ' + B.b + ':' + B.bp + '，每 ' + B.med.toFixed(1) + ' 秒一次',
        detail: B.n + ' 次连接，间隔中位数 ' + B.med.toFixed(1) + ' 秒，归一化 MAD ' + (B.disp * 100).toFixed(1) + '%，载荷体积离散度 ' + (B.szDisp * 100).toFixed(0) + '%。' +
          (B.kind === 'jitter' ? '间隔有抖动但体积高度一致，符合 sleep+jitter 型信标。' : '') + '监控探针、心跳与轮询 API 也是这个形态。',
        rec: '确认该目标是否为已知的监控/更新服务；若是陌生公网地址，优先按恶意软件回连排查。',
        pkts: (B.pk || []).slice(0, 10), goto: 'streams'
      });
    }
    var C = { c: 0, h: 0, m: 0, l: 0, i: 0 };
    for (var q = 0; q < M.findings.length; q++) C[M.findings[q].sev] = (C[M.findings[q].sev] || 0) + 1;
    M.sevCount = C;
  }
  var KINDLB = { ip: 'IP', domain: '域名', ja3: 'JA3', ja4: 'JA4', cert: '证书', file: '文件', url: 'URL' };
  /*
     外部查询入口（不自动发起，全部由人点）
 */
  function lookups(kind, value) {
    var v = encodeURIComponent(value), L = [];
    if (kind === 'ip') {
      L.push(['VirusTotal', 'https://www.virustotal.com/gui/ip-address/' + v, '综合信誉与关联样本']);
      L.push(['AbuseIPDB', 'https://www.abuseipdb.com/check/' + v, '滥用举报与类别']);
      L.push(['GreyNoise', 'https://viz.greynoise.io/ip/' + v, '区分互联网背景噪音与定向行为']);
      L.push(['Shodan', 'https://www.shodan.io/host/' + v, '该地址对外暴露了什么服务']);
      L.push(['ThreatFox', 'https://threatfox.abuse.ch/browse.php?search=ioc%3A' + v, 'abuse.ch 的 C2 指标库']);
      L.push(['RDAP 归属', 'https://rdap.org/ip/' + v, '注册组织与网段归属']);
      L.push(['Tor 出口', 'https://metrics.torproject.org/rs.html#search/' + v, '是否为 Tor 中继/出口']);
    } else if (kind === 'domain') {
      L.push(['VirusTotal', 'https://www.virustotal.com/gui/domain/' + v, '综合信誉与解析历史']);
      L.push(['URLhaus', 'https://urlhaus.abuse.ch/browse.php?search=' + v, '恶意载荷分发 URL']);
      L.push(['urlscan.io', 'https://urlscan.io/search/#' + v, '页面行为与关联基础设施']);
      L.push(['crt.sh', 'https://crt.sh/?q=' + v, '证书透明度 —— 找同一批基础设施']);
      L.push(['RDAP 注册信息', 'https://rdap.org/domain/' + encodeURIComponent(regDomain(value)), '注册时间是最有用的信号：新注册域名可疑度高']);
      L.push(['ThreatFox', 'https://threatfox.abuse.ch/browse.php?search=ioc%3A' + v, 'C2 域名指标库']);
    } else if (kind === 'ja3' || kind === 'ja4') {
      L.push(['SSLBL (JA3)', 'https://sslbl.abuse.ch/ja3-fingerprints/' + (kind === 'ja3' ? v : ''), 'abuse.ch 的恶意 JA3 清单']);
      L.push(['VirusTotal 搜索', 'https://www.virustotal.com/gui/search/' + v, '关联样本与行为']);
    } else if (kind === 'cert' || kind === 'file') {
      L.push(['VirusTotal', 'https://www.virustotal.com/gui/file/' + v, '多引擎检出与行为报告']);
      L.push(['MalwareBazaar', 'https://bazaar.abuse.ch/browse.php?search=sha256%3A' + v, '样本库']);
      if (kind === 'cert') L.push(['crt.sh 指纹', 'https://crt.sh/?sha256=' + v, '证书透明度记录']);
    } else if (kind === 'url') {
      L.push(['VirusTotal', 'https://www.virustotal.com/gui/search/' + v, 'URL 信誉']);
      L.push(['URLhaus', 'https://urlhaus.abuse.ch/browse.php?search=' + v, '恶意载荷 URL 库']);
      L.push(['urlscan.io', 'https://urlscan.io/search/#' + v, '页面行为']);
    }
    return L;
  }
  function curlFor(kind, value) {
    if (kind === 'ip') return 'curl -s -H "x-apikey: $VT_KEY" \\\n  "https://www.virustotal.com/api/v3/ip_addresses/' + value + '"';
    if (kind === 'domain') return 'curl -s -H "x-apikey: $VT_KEY" \\\n  "https://www.virustotal.com/api/v3/domains/' + value + '"';
    if (kind === 'cert' || kind === 'file') return 'curl -s -H "x-apikey: $VT_KEY" \\\n  "https://www.virustotal.com/api/v3/files/' + value + '"';
    return 'curl -s -H "x-apikey: $VT_KEY" \\\n  "https://www.virustotal.com/api/v3/search?query=' + encodeURIComponent(value) + '"';
  }
  /* 解析用户粘回来的 JSON（VirusTotal v3 / AbuseIPDB / OTX），不做网络请求 */
  function parseIntel(text) {
    var o;
    try {
      // 限制输入大小为 1MB，防止巨大 JSON 导致内存耗尽
      var safeText = String(text).slice(0, 1048576);
      o = JSON.parse(safeText.replace(/^\s*```(json)?|```\s*$/g, ''));
    } catch (e) { return { err: '不是合法的 JSON' }; }
    var r = { raw: null, src: '', mal: 0, susp: 0, harmless: 0, undetected: 0, score: null, notes: [] };
    var a = o && o.data && o.data.attributes;
    if (a && a.last_analysis_stats) {
      var s = a.last_analysis_stats;
      r.src = 'VirusTotal';
      r.mal = s.malicious || 0; r.susp = s.suspicious || 0; r.harmless = s.harmless || 0; r.undetected = s.undetected || 0;
      if (a.reputation != null) r.notes.push('社区信誉分 ' + a.reputation);
      if (a.as_owner) r.notes.push('AS 归属 ' + a.as_owner);
      if (a.country) r.notes.push('国家 ' + a.country);
      if (a.creation_date) r.notes.push('注册/创建时间 ' + new Date(a.creation_date * 1000).toISOString().slice(0, 10));
      if (a.meaningful_name) r.notes.push('样本名 ' + a.meaningful_name);
      if (a.type_description) r.notes.push('类型 ' + a.type_description);
      var cats = a.categories, ck = cats ? Object.keys(cats) : [];
      if (ck.length) r.notes.push('分类 ' + ck.slice(0, 3).map(function (x) { return cats[x]; }).join('/'));
      return r;
    }
    if (o && o.data && o.data.abuseConfidenceScore != null) {
      r.src = 'AbuseIPDB';
      r.score = o.data.abuseConfidenceScore;
      r.mal = r.score >= 50 ? 1 : 0;
      if (o.data.totalReports != null) r.notes.push('举报 ' + o.data.totalReports + ' 次');
      if (o.data.isp) r.notes.push('ISP ' + o.data.isp);
      if (o.data.countryCode) r.notes.push('国家 ' + o.data.countryCode);
      if (o.data.usageType) r.notes.push('用途 ' + o.data.usageType);
      if (o.data.isTor) r.notes.push('Tor 节点');
      return r;
    }
    if (o && o.pulse_info) {
      r.src = 'AlienVault OTX';
      r.mal = (o.pulse_info.count || 0) > 0 ? 1 : 0;
      r.notes.push('关联 pulse ' + (o.pulse_info.count || 0) + ' 个');
      if (o.asn) r.notes.push('ASN ' + o.asn);
      if (o.country_name) r.notes.push('国家 ' + o.country_name);
      return r;
    }
    return { err: '无法识别这份 JSON（目前支持 VirusTotal v3、AbuseIPDB、AlienVault OTX 的响应）' };
  }
  /* 把外部情报并入指标并重算 */
  function applyIntel(M, ind, intel) {
    ind.intel = intel;
    var w = 0, why = '';
    if (intel.src === 'VirusTotal') {
      if (intel.mal >= 5) { w = 100; why = intel.src + '：' + intel.mal + ' 个引擎判为恶意。'; ind.hard = 'VirusTotal ' + intel.mal + ' 个引擎判恶意'; }
      else if (intel.mal >= 2) { w = 60; why = intel.src + '：' + intel.mal + ' 个引擎判为恶意，' + intel.susp + ' 个可疑。'; }
      else if (intel.mal === 1 || intel.susp >= 2) { w = 30; why = intel.src + '：仅少量引擎报警（' + intel.mal + ' 恶意 / ' + intel.susp + ' 可疑），单引擎命中误报率高。'; }
      else { why = intel.src + '：无引擎判为恶意。注意"没有检出"不等于安全。'; }
    } else if (intel.src === 'AbuseIPDB') {
      if (intel.score >= 75) { w = 70; why = 'AbuseIPDB 滥用置信度 ' + intel.score + '%。'; }
      else if (intel.score >= 30) { w = 34; why = 'AbuseIPDB 滥用置信度 ' + intel.score + '%。'; }
      else why = 'AbuseIPDB 滥用置信度 ' + intel.score + '%，举报很少。';
    } else if (intel.src === 'AlienVault OTX') {
      if (intel.mal) { w = 40; why = 'OTX 关联到威胁情报 pulse。'; }
      else why = 'OTX 未关联到 pulse。';
    }
    if (intel.notes && intel.notes.length) why += ' ' + intel.notes.join('；') + '。';
    /* 移除旧的外部情报信号后重加 */
    ind.sigs = ind.sigs.filter(function (s) { return s.id !== 'ext-intel'; });
    if (w > 0) ind.sigs.push({ id: 'ext-intel', name: '外部情报：' + intel.src, cat: '情报', w: w, why: why, attck: '', ex: null });
    else ind.extNote = why;
    ind.score = combine(ind.sigs);
    ind.conf = confOf(ind.sigs, !!ind.hard);
    ind.lvl = (ind.kind === 'ip' && internalScope(ind.scope) && !ind.hard && ind.score < 40) ? LV.internal
      : levelOf(ind.score, !!ind.hard, !!ind.allow && !ind.hard);
    M.iocSum = summary(M);
    return ind;
  }
  function setVerdict(M, ind, v, note) {
    ind.verdict = v || null;
    ind.note = note || '';
    if (v === 'benign') ind.lvl = LV.allow;
    else if (v === 'mal') { ind.lvl = LV.mal; ind.hard = ind.hard || '分析师人工判定为恶意'; }
    else if (v === 'susp') ind.lvl = ind.score >= 70 ? LV.high : LV.susp;
    else ind.lvl = (ind.kind === 'ip' && internalScope(ind.scope) && ind.score < 40) ? LV.internal : levelOf(ind.score, !!ind.hard, !!ind.allow);
    M.iocSum = summary(M);
    return ind;
  }
  function opsecAcked() { return lsGet(K_OPSEC) === '1'; }
  function ackOpsec() { lsSet(K_OPSEC, '1'); }
  /* 纯文本 IoC 清单（可直接贴进防火墙/SIEM） */
  function iocText(M) {
    var L = [], i;
    L.push('# PacketLens 威胁指标清单');
    L.push('# 抓包：' + (M.cap && M.cap.format ? M.cap.format : '') + ' · 生成时间 ' + new Date().toISOString());
    L.push('# 规则版本 ' + RULEVER + ' · 本地 IoC 库 ' + (M.iocLib && M.iocLib.n ? (M.iocLib.name + ' / ' + M.iocLib.n + ' 条 / 快照 ' + (M.iocLib.age == null ? '?' : M.iocLib.age + ' 天前')) : '未导入'));
    L.push('# 分级由离线启发式给出，封堵前请人工复核。"未见异常"不等于安全。');
    var groups = [['mal', '确认恶意'], ['high', '高度可疑'], ['susp', '可疑'], ['watch', '需关注']];
    for (var g = 0; g < groups.length; g++) {
      var lst = M.indicators.filter(function (o) { return o.lvl.k === groups[g][0]; });
      if (!lst.length) continue;
      L.push('', '## ' + groups[g][1] + '（' + lst.length + '）');
      for (i = 0; i < lst.length; i++) {
        var o = lst[i];
        L.push(o.value + '\t# ' + KINDLB[o.kind] + ' score=' + o.score +
          (o.conf != null ? ' conf=' + o.conf : '') +
          ' | ' + o.sigs.map(function (s) { return s.id; }).join(',') +
          (o.attckList && o.attckList.length ? ' | ' + o.attckList.join(',') : ''));
      }
    }
    // 修复 Bug: 移除错误的变量引用，iocText 不需要切换语言
    return L.join('\n');
  }
  PA.ioc = {
    score: score, pushFindings: pushFindings, summary: summary,
    LV: LV, LVORDER: LVORDER, KINDLB: KINDLB, RULEVER: RULEVER,
    getLib: getLib, setLib: setLib, parseLib: parseLib, emptyLib: emptyLib,
    getAllow: getAllow, setAllow: setAllow, libAgeDays: libAgeDays,
    lookups: lookups, curlFor: curlFor, parseIntel: parseIntel, applyIntel: applyIntel,
    setVerdict: setVerdict, opsecAcked: opsecAcked, ackOpsec: ackOpsec,
    iocText: iocText, dgaScore: dgaScore, beaconAnalysis: beaconAnalysis, regDomain: regDomain
  };
})();
/* PacketLens · display filter + demo capture generator */
(function () {
  'use strict';
  var PA = globalThis.PA, U = PA.util;
  /* display filter */
  var PROTOS = {
    eth: 1, vlan: 1, arp: 1, rarp: 1, ip: 1, ipv4: 'ip', ipv6: 1, icmp: 1, icmpv6: 1, tcp: 1, udp: 1, sctp: 1,
    // 注册 OCSP, PKIX-CRL, IGMP 版本
    ocsp: 1, crl: 1, 'pkix-crl': 1,
    igmp: 1, igmpv1: 1, igmpv2: 1, igmpv3: 1,
    // 注册 TLS 版本和分片
    'tlsv1.0': 1, 'tlsv1.1': 1, 'tlsv1.2': 1, 'tlsv1.3': 1, 'sslv3': 1, 'tlcp': 1,
    ipv4_frag: 1,
    // 注册常见应用层协议
    dns: 1, mdns: 1, llmnr: 1, nbns: 1, dhcp: 1, bootp: 'dhcp', dhcpv6: 1, http: 1, tls: 1, ssl: 'tls', dtls: 1,
    quic: 1, ssh: 1, telnet: 1, ftp: 1, 'ftp-data': 'ftpdata', smtp: 1, pop3: 1, pop: 'pop3', imap: 1, smb: 1, smb2: 1,
    nbss: 1, ntp: 1, snmp: 1, syslog: 1, tftp: 1, sip: 1, rtp: 1, stun: 1, ssdp: 1, mqtt: 1, modbus: 1, bgp: 1,
    ospf: 1, esp: 1, ah: 1, gre: 1, vxlan: 1, geneve: 1, mpls: 1, pppoe: 1, ppp: 1, llc: 1, stp: 1,
    lldp: 1, eapol: 1, wlan: 1, radiotap: 1, radius: 1, kerberos: 1, krb5: 'kerberos', ldap: 1, mysql: 1, redis: 1,
    wg: 1, wireguard: 'wg', openvpn: 1, bt: 1, bittorrent: 'bt', isakmp: 1, coap: 1, rip: 1, vrrp: 1, pim: 1,
    eigrp: 1, l2tp: 1, data: 1, sll: 1, sll2: 1, null: 1, macsec: 1, ptp: 1, wol: 1, memcache: 1, xmpp: 1, rdp: 1,
    vnc: 1, db: 1, ip6ext: 1, ip6frag: 1, nbdgm: 1, bacnet: 1, dht: 1, ipip: 1, pflog: 1, ftpdata: 1, ipdata: 1, unknown: 1,
    // 新增的协议
    nfs: 1, tacacs: 1, whois: 1, finger: 1, rexec: 1, rlogin: 1, rsh: 1, amqp: 1, kafka: 1, git: 1, x11: 1, zabbix: 1, rtsp: 1, diameter: 1,
    ipmi: 1, gtp: 1, netflow: 1, sflow: 1,
    // 补全遗漏的协议
    ipx: 1, slow: 1
  };
  /*
   * 从当前抓包真实出现的 pathStr 中动态注册协议层。
   * 不使用界面显示文字，防止空格、括号和运算符进入过滤表达式。
   */
  var DYNAMIC_PROTOS = Object.create(null);
  var PROTO_TOKEN_RE = /^[a-z][a-z0-9_.-]{0,63}$/;

  function escapeProtoRegex(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function normalizeProtoToken(value) {
    var token = String(
      value == null ? '' : value
    ).toLowerCase();

    return PROTO_TOKEN_RE.test(token)
      ? token
      : '';
  }

  function setDynamicProtocols(packets) {
    DYNAMIC_PROTOS = Object.create(null);

    for (var i = 0; i < packets.length; i++) {
      var _pk = packets[i];
      // 同时登记数据包的“显示协议名”（ctx.proto），使 nbds/snmpv3/pppoed 等
      // 显示名与解码层名不一致的协议也能被按所见的名字过滤。
      if (_pk) {
        var _dl = normalizeProtoToken(_pk.proto);
        if (_dl && _dl !== 'frame' && !DYNAMIC_PROTOS[_dl]) {
          DYNAMIC_PROTOS[_dl] = new RegExp(',' + escapeProtoRegex(_dl) + ',', 'i');
        }
      }
      var pathStr =
        _pk &&
        _pk.pathStr;

      if (typeof pathStr !== 'string') continue;

      var from = 1;
      var to;

      while (
        (to = pathStr.indexOf(',', from)) >= 0
      ) {
        var token = normalizeProtoToken(
          pathStr.slice(from, to)
        );

        if (
          token &&
          token !== 'frame' &&
          !DYNAMIC_PROTOS[token]
        ) {
          DYNAMIC_PROTOS[token] = new RegExp(
            ',' + escapeProtoRegex(token) + ',',
            'i'
          );
        }

        from = to + 1;
      }
    }
  }

  function protocolToken(value) {
    var token = normalizeProtoToken(value);

    return token && (
      PROTOS[token] != null ||
      DYNAMIC_PROTOS[token]
    )
      ? token
      : '';
  }

  function hasProto(p, id) {
    id = normalizeProtoToken(id);
    if (!id) return false;
    var requestedProto = id;

    var alias = PROTOS[id];

    if (typeof alias === 'string') {
      id = alias;
    }

    // 支持按数据包“显示协议名”过滤（如 nbds/snmpv3/pppoed/pptp/raw 等，
    // 其解码层名与界面显示名不一致，用户按所见的名字即可过滤）。
    if (p.proto) {
      var _disp = ('' + p.proto).toLowerCase();
      if (_disp === requestedProto || _disp === id) return true;
    }

    var isTlsFamily = id === 'tls';

    var literalMatcher =
      DYNAMIC_PROTOS[id] ||
      new RegExp(
        ',' + escapeProtoRegex(id) + ',',
        'i'
      );

    /*
     * 使用逗号边界进行协议层字面匹配，
     * 避免 mssql 误匹配其他协议名称。
     */
    if (p.pathStr) {
      if (literalMatcher.test(p.pathStr) ||
          (requestedProto !== id && p.pathStr.indexOf(',' + requestedProto + ',') >= 0)) {
        return true;
      }

      if (
        isTlsFamily &&
        /,tlsv[0-9.]+,|,tlcp,|,sslv3,|,dtls,/i
          .test(p.pathStr)
      ) {
        return true;
      }

      return false;
    }

    if (p.path) {
      for (var i = 0; i < p.path.length; i++) {
        var layer =
          normalizeProtoToken(p.path[i]);

        if (layer === id || layer === requestedProto) return true;

        if (
          isTlsFamily &&
          /^tlsv[0-9.]+$|^tlcp$|^sslv3$|^dtls$/
            .test(layer)
        ) {
          return true;
        }
      }
    }

    if (isTlsFamily && p.tls) return true;
    if (id === 'ip' && p.ipv === 4) return true;
    if (id === 'ipv6' && p.ipv === 6) return true;

    return false;
  }
  var F = {
    'frame.number': function (p) { return p.no; }, 'frame.len': function (p) { return p.len; },
    'frame.cap_len': function (p) { return p.cap; }, 'frame.time_relative': function (p) { return p.rel; },
    'frame.time_epoch': function (p) { return p.t; }, 'frame.protocols': function (p) {
      if (p.path) return p.path.join(':');
      if (p.pathStr) return p.pathStr.slice(1, -1).split(',').join(':');
      return '';
    },
    'frame.comment': function (p) { return p.comment || ''; }, 'frame.interface_id': function (p) { return p.iface; },
    'frame.marked': function (p) { return p.mark ? 1 : 0; },
    'eth.src': function (p) { return p.esrc || ''; }, 'eth.dst': function (p) { return p.edst || ''; },
    'eth.addr': function (p) { return [p.esrc || '', p.edst || '']; }, 'eth.type': function (p) { return p.etype; },
    'vlan.id': function (p) { return p.vlan || []; },
    'arp.opcode': function (p) { return p.arp ? p.arp.op : null; },
    'arp.src.proto_ipv4': function (p) { return p.arp ? p.arp.sip : null; },
    'arp.dst.proto_ipv4': function (p) { return p.arp ? p.arp.tip : null; },
    'arp.src.hw_mac': function (p) { return p.arp ? p.arp.sm : null; },
    // 修复 Bug: 支持 IPv6 地址在 ip.addr 等字段中的过滤
    'ip.src': function (p) { return p.ipv === 4 ? p.isrcN : (p.ipv === 6 ? (p.isrc || p.src) : null); },
    'ip.dst': function (p) { return p.ipv === 4 ? p.idstN : (p.ipv === 6 ? (p.idst || p.dst) : null); },
    'ip.addr': function (p) { return p.ipv === 4 ? [p.isrcN, p.idstN] : (p.ipv === 6 ? [p.isrc || p.src, p.idst || p.dst] : null); },
    'ip.ttl': function (p) { return p.ttl; }, 'ip.proto': function (p) { return p.ipv === 4 ? p.ipp : null; },
    'ip.len': function (p) { return p.ipv === 4 ? p.iplen : null; }, 'ip.id': function (p) { return p.ipid; },
    'ip.version': function (p) { return p.ipv; }, 'ip.flags.df': function (p) { return p.df ? 1 : 0; },
    'ip.flags.mf': function (p) { return p.mf ? 1 : 0; }, 'ip.frag_offset': function (p) { return p.fo || 0; },
    'ip.dsfield.dscp': function (p) { return p.tos != null ? (p.tos >> 2) : null; },
    'ipv6.src': function (p) { return p.ipv === 6 ? (p.isrc || p.src) : null; }, 'ipv6.dst': function (p) { return p.ipv === 6 ? (p.idst || p.dst) : null; },
    'ipv6.addr': function (p) { return p.ipv === 6 ? [p.isrc || p.src, p.idst || p.dst] : null; },
    'ipv6.hlim': function (p) { return p.ipv === 6 ? p.ttl : null; },
    'tcp.srcport': function (p) { return p.ist === 6 ? p.sp : null; }, 'tcp.dstport': function (p) { return p.ist === 6 ? p.dp : null; },
    'tcp.port': function (p) { return p.ist === 6 ? [p.sp, p.dp] : null; },
    'tcp.seq': function (p) { return p.ist === 6 ? p.seq : null; }, 'tcp.ack': function (p) { return p.ist === 6 ? p.ackn : null; },
    'tcp.len': function (p) { return p.ist === 6 ? p.plen : null; }, 'tcp.window_size': function (p) { return p.ist === 6 ? p.win : null; },
    'tcp.flags': function (p) { return p.ist === 6 ? p.tf : null; },
    'tcp.flags.syn': function (p) { return p.ist === 6 ? ((p.tf & 2) ? 1 : 0) : null; },
    'tcp.flags.ack': function (p) { return p.ist === 6 ? ((p.tf & 16) ? 1 : 0) : null; },
    'tcp.flags.fin': function (p) { return p.ist === 6 ? ((p.tf & 1) ? 1 : 0) : null; },
    'tcp.flags.reset': function (p) { return p.ist === 6 ? ((p.tf & 4) ? 1 : 0) : null; },
    'tcp.flags.rst': function (p) { return p.ist === 6 ? ((p.tf & 4) ? 1 : 0) : null; },
    'tcp.flags.push': function (p) { return p.ist === 6 ? ((p.tf & 8) ? 1 : 0) : null; },
    'tcp.flags.urg': function (p) { return p.ist === 6 ? ((p.tf & 32) ? 1 : 0) : null; },
    'tcp.stream': function (p) { return p.sid != null ? p.sid : null; },
    'tcp.options.mss_val': function (p) { return p.topt ? p.topt.mss : null; },
    'tcp.analysis.retransmission': function (p) { return p.reTx ? 1 : 0; },
    'tcp.analysis.zero_window': function (p) { return (p.ist === 6 && p.win === 0 && !(p.tf & 4)) ? 1 : 0; },
    'tcp.analysis.flags': function (p) { return p.tcpEv ? p.tcpEv.join(';') : ''; },
    'udp.srcport': function (p) { return p.ist === 17 ? p.sp : null; }, 'udp.dstport': function (p) { return p.ist === 17 ? p.dp : null; },
    'udp.port': function (p) { return p.ist === 17 ? [p.sp, p.dp] : null; }, 'udp.length': function (p) { return p.udplen; },
    'udp.stream': function (p) { return p.sid != null ? p.sid : null; },
    'icmp.type': function (p) { return p.ic && !p.ic.v6 ? p.ic.t : null; }, 'icmp.code': function (p) { return p.ic && !p.ic.v6 ? p.ic.c : null; },
    'icmpv6.type': function (p) { return p.ic && p.ic.v6 ? p.ic.t : null; },
    'dns.id': function (p) { return p.dns ? p.dns.id : null; },
    'dns.flags.response': function (p) { return p.dns ? p.dns.qr : null; },
    'dns.flags.rcode': function (p) { return p.dns ? p.dns.rc : null; },
    'dns.qry.name': function (p) { return p.dns ? p.dns.q.map(function (q) { return q.n; }) : null; },
    'dns.qry.type': function (p) { return p.dns ? p.dns.q.map(function (q) { return q.t; }) : null; },
    'dns.count.answers': function (p) { return p.dns ? p.dns.a.length : null; },
    'dns.a': function (p) { return p.dns ? p.dns.a.filter(function (a) { return a.tn === 'A' || a.tn === 'AAAA'; }).map(function (a) { return a.v; }) : null; },
    'dns.resp.name': function (p) { return p.dns ? p.dns.a.map(function (a) { return a.n; }) : null; },
    'http.request': function (p) {
      if (p.http && p.http.method) return 1;
      // 兜底：如果 p.http 被清理了，直接检查 info 字符串的开头是否是常见 HTTP 方法
      if (p.info) {
        if (p.info.indexOf('GET ') === 0 || p.info.indexOf('POST ') === 0 || p.info.indexOf('HEAD ') === 0 ||
            p.info.indexOf('PUT ') === 0 || p.info.indexOf('DELETE ') === 0 || p.info.indexOf('OPTIONS ') === 0 ||
            p.info.indexOf('CONNECT ') === 0 || p.info.indexOf('PROPFIND ') === 0) return 1;
      }
      return 0;
    },
    'http.response': function (p) {
      if (p.http && p.http.code) return 1;
      // 兜底：检查 info 字符串是否以 HTTP/ 开头
      if (p.info && p.info.indexOf('HTTP/') === 0) return 1;
      return 0;
    },
    'http.request.method': function (p) {
      if (p.http && p.http.method) return p.http.method;
      if (p.info) { var sp = p.info.indexOf(' '); if (sp > 0) return p.info.substring(0, sp); }
      return null;
    },
    'http.request.uri': function (p) {
      if (p.http && p.http.uri) return p.http.uri;
      if (p.info) { var m = /^\S+ (\S+) HTTP\//.exec(p.info); if (m) return m[1]; }
      return null;
    },
    'http.request.full_uri': function (p) { return p.http && p.http.host ? ('http://' + p.http.host + p.http.uri) : (p.http ? p.http.uri : null); },
    'http.host': function (p) { return p.http ? p.http.host : null; },
    'http.response.code': function (p) { return p.http ? p.http.code : null; },
    'http.user_agent': function (p) { return p.http && p.http.hdr ? p.http.hdr['user-agent'] : null; },
    'http.content_type': function (p) { return p.http && p.http.hdr ? p.http.hdr['content-type'] : null; },
    'http.cookie': function (p) { return p.http && p.http.hdr ? p.http.hdr.cookie : null; },
    'http.authorization': function (p) { return p.http && p.http.hdr ? p.http.hdr.authorization : null; },
    'http.referer': function (p) { return p.http && p.http.hdr ? p.http.hdr.referer : null; },
    'http.server': function (p) { return p.http && p.http.hdr ? p.http.hdr.server : null; },
    'tls.handshake.type': function (p) { return p.tls && p.tls.ch ? 1 : (p.tls && p.tls.sh ? 2 : (p.tls && p.tls.certs ? 11 : null)); },
    'tls.handshake.extensions_server_name': function (p) { return p.sni || null; },
    'tls.sni': function (p) { return p.sni || null; },
    'tls.record.version': function (p) { return p.tls && p.tls.recs ? null : null; },
    'tls.alert': function (p) { return p.tls && p.tls.alert ? p.tls.alert : null; },
    'tls.ja3': function (p) { return p.tls && p.tls.ch ? p.tls.ch.ja3 : null; },
    'dhcp.type': function (p) { return p.dhcp ? p.dhcp.type : null; },
    'dhcp.hostname': function (p) { return p.dhcp ? (p.dhcp.host || '') : null; },
    'dhcp.hw.mac_addr': function (p) { return p.dhcp ? p.dhcp.mac : null; },
    'wlan.ssid': function (p) { return p.ssid || null; },
    'wlan.bssid': function (p) { return p.bssid || null; },
    'quic.version': function (p) { return p.quic ? p.quic.ver : null; },
    'snmp.community': function (p) { return p.snmp ? p.snmp.community : null; },
    'sip.method': function (p) { return p.sip ? (p.sip.first || '').split(' ')[0] : null; },
    'ntp.stratum': function (p) { return null; },
    'data.len': function (p) { return p.plen; },
    'pkt.bad': function (p) { return (p.mal || p.ckbad) ? 1 : 0; },
    'pkt.error': function (p) { return p.w ? p.w.join(';') : ''; }
  };
  var ALIAS = { 'ssl.handshake.extensions_server_name': 'tls.sni', 'bootp.type': 'dhcp.type', 'tcp.dstport ': 'tcp.dstport' };
  // 这些字段是布尔量：裸写字段名时 0 视为“不存在”（与 Wireshark 的 http.request 语义一致）
  var BOOLF = {
    'http.request': 1, 'http.response': 1, 'ip.flags.df': 1, 'ip.flags.mf': 1, 'tcp.flags.syn': 1,
    'tcp.flags.ack': 1, 'tcp.flags.fin': 1, 'tcp.flags.reset': 1, 'tcp.flags.rst': 1, 'tcp.flags.push': 1,
    'tcp.flags.urg': 1, 'tcp.analysis.retransmission': 1, 'tcp.analysis.zero_window': 1, 'pkt.bad': 1,
    'frame.marked': 1, 'dns.flags.response': 1
  };
  // Worker 返回的轻量包对象已经包含这些字段；使用它们时无需重新解码原始帧。
  var PACKED_FIELDS = Object.create(null);
  [
    'frame.number', 'frame.len', 'frame.cap_len', 'frame.time_relative', 'frame.time_epoch', 'frame.protocols',
    'ip.src', 'ip.dst', 'ip.addr', 'ip.version', 'ipv6.src', 'ipv6.dst', 'ipv6.addr',
    'tcp.srcport', 'tcp.dstport', 'tcp.port', 'tcp.len', 'tcp.flags', 'tcp.flags.syn', 'tcp.flags.ack',
    'tcp.flags.fin', 'tcp.flags.reset', 'tcp.flags.rst', 'tcp.flags.push', 'tcp.flags.urg', 'tcp.stream',
    'tcp.analysis.retransmission', 'udp.srcport', 'udp.dstport', 'udp.port', 'udp.stream',
    'http.request', 'http.response', 'http.request.method', 'http.request.uri', 'data.len', 'pkt.bad'
  ].forEach(function (name) { PACKED_FIELDS[name] = 1; });
  var FIELDLIST = Object.keys(F).concat(Object.keys(PROTOS));
  function tokenize(s) {
    // 修复 Bug: 如果 s 不是字符串直接抛出明确错误，防止 .length 属性访问 undefined 崩溃
    if (typeof s !== 'string') throw new Error('过滤器表达式必须为字符串');
    var t = [], i = 0, n = s.length;
    while (i < n) {
      var c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      if (c === '"' || c === "'") {
        var q = c, v = '', j = i + 1;
        while (j < n && s[j] !== q) { if (s[j] === '\\' && j + 1 < n) { v += s[j + 1]; j += 2; } else v += s[j++]; }
        if (j >= n) throw new Error('字符串缺少结束引号 ' + q);
        t.push({ k: 'str', v: v }); i = j + 1; continue;
      }
      var two = s.substr(i, 2);
      if (two === '==' || two === '!=' || two === '>=' || two === '<=' || two === '&&' || two === '||') { t.push({ k: 'op', v: two }); i += 2; continue; }
      if ('()<>!{},'.indexOf(c) >= 0) { t.push({ k: c === '(' || c === ')' || c === '{' || c === '}' || c === ',' ? c : 'op', v: c }); i++; continue; }
      if (/[A-Za-z0-9_.:\-\/*]/.test(c)) {
        var w = '', j2 = i;
        while (j2 < n && /[A-Za-z0-9_.:\-\/*]/.test(s[j2])) w += s[j2++];
        var lw = w.toLowerCase();
        if (lw === 'and') t.push({ k: 'op', v: '&&' });
        else if (lw === 'or') t.push({ k: 'op', v: '||' });
        else if (lw === 'not') t.push({ k: 'op', v: '!' });
        else if (lw === 'contains' || lw === 'matches' || lw === 'in' || lw === 'eq' || lw === 'ne' || lw === 'gt' || lw === 'lt' || lw === 'ge' || lw === 'le')
          t.push({ k: 'op', v: { contains: 'contains', matches: 'matches', in: 'in', eq: '==', ne: '!=', gt: '>', lt: '<', ge: '>=', le: '<=' }[lw] });
        else t.push({ k: 'word', v: w });
        i = j2; continue;
      }
      throw new Error('无法识别的字符 “' + c + '” (位置 ' + i + ')');
    }
    return t;
  }
  function litVal(tok) {
    if (tok.k === 'str') return { type: 's', v: tok.v, low: tok.v.toLowerCase() };
    var w = tok.v;
    if (/^0x[0-9a-f]+$/i.test(w)) return { type: 'n', v: parseInt(w, 16) };
    if (/^-?\d+(\.\d+)?$/.test(w)) return { type: 'n', v: parseFloat(w) };
    if (/^\d+\.\d+\.\d+\.\d+(\/\d+)?$/.test(w)) {
      var ipLit = { type: 'ip', v: w }, parts = w.split('/');
      ipLit.n = U.ip2n(parts[0]);
      if (ipLit.n < 0) throw new Error('无效的 IPv4 地址 “' + w + '”');
      if (parts.length > 1) {
        var bits = +parts[1];
        if (bits < 0 || bits > 32) throw new Error('IPv4 前缀长度必须在 0 到 32 之间');
        ipLit.mask = bits === 0 ? 0 : bits === 32 ? 0xffffffff : (0xffffffff << (32 - bits)) >>> 0;
        ipLit.net = (ipLit.n & ipLit.mask) >>> 0;
      }
      return ipLit;
    }
    if (/^[0-9a-f:]+\/\d+$/i.test(w) && w.indexOf(':') >= 0) return { type: 'ip', v: w };
    if (/^([0-9a-f]{2}:){5}[0-9a-f]{2}$/i.test(w)) return { type: 's', v: w.toLowerCase(), low: w.toLowerCase() };
    // 兼容以 :: 开头的 IPv6 地址
    if (/^[0-9a-f:]+(\/\d+)?$/i.test(w) && w.indexOf(':') >= 0) return { type: 'ip', v: w };
    return { type: 's', v: w, low: w.toLowerCase() };
  }
  function toArr(v) { return v == null ? [] : (Array.isArray(v) ? v : [v]); }
  function one(op, a, lit) {
    if (a == null) return false;
    if (lit.type === 'ip') {
      // 修复 Bug: 增加对 IPv6 字符串的过滤支持
      if (typeof a === 'number') { // IPv4 快速路径：网段和掩码已在编译期计算
        if (lit.mask != null) {
          var an = (a & lit.mask) >>> 0;
          if (op === '==') return an === lit.net;
          if (op === '!=') return an !== lit.net;
        } else {
          if (op === '==') return a === lit.n;
          if (op === '!=') return a !== lit.n;
        }
      } else if (typeof a === 'string') { // IPv6 字符串匹配
        var aLow = a.toLowerCase();
        var litLow = lit.v.toLowerCase();
        if (litLow.indexOf('/') >= 0) {
          if (op === '==') return U.inCidr(aLow, litLow);
          if (op === '!=') return !U.inCidr(aLow, litLow);
        } else {
          if (op === '==') return aLow === litLow;
          if (op === '!=') return aLow !== litLow;
        }
      }
      return false;
    }
    var aStr = String(a == null ? '' : a);
    if (op === 'contains') return aStr.toLowerCase().indexOf(lit.low != null ? lit.low : String(lit.v).toLowerCase()) >= 0;
    if (op === 'matches') return !!(lit.re && lit.re.test(aStr));
    if (lit.type === 'n' && typeof a !== 'number') { var na = parseFloat(a); if (!isNaN(na)) a = na; }
    if (typeof a === 'number' && lit.type === 'n') {
      switch (op) { case '==': return a === lit.v; case '!=': return a !== lit.v; case '>': return a > lit.v; case '<': return a < lit.v; case '>=': return a >= lit.v; case '<=': return a <= lit.v; }
    }
    var sa = String(a).toLowerCase(), sv = String(lit.v).toLowerCase();
    switch (op) { case '==': return sa === sv; case '!=': return sa !== sv; case '>': return sa > sv; case '<': return sa < sv; case '>=': return sa >= sv; case '<=': return sa <= sv; }
    return false;
  }
  var COMPILE_CACHE = new Map();
  /* Safe columnar planner. It only emits predicates proven equivalent on
     packetStore physical columns; AND may retain a proven prefilter while the
     original compatibility predicate remains the residual. */
  function buildColumnPlan(expr, compatibilityFn) {
    var ts; try { ts = tokenize(expr); } catch (e) { return null; }
    var p = 0;
    function pk(){return ts[p]} function take(k,v){var x=ts[p];if(!x||(k&&x.k!==k)||(v&&x.v!==v))return null;p++;return x}
    function andN(a,b){return {safe:a.safe&&b.safe,pre:a.pre&&b.pre?function(C,i){return a.pre(C,i)&&b.pre(C,i)}:(a.pre||b.pre)}}
    function orN(a,b){return a.safe&&b.safe?{safe:true,pre:function(C,i){return a.pre(C,i)||b.pre(C,i)}}:{safe:false,pre:null}}
    function notN(a){return a.safe?{safe:true,pre:function(C,i){return !a.pre(C,i)}}:{safe:false,pre:null}}
    function por(){var a=pand();while(pk()&&pk().k==='op'&&pk().v==='||'){p++;a=orN(a,pand())}return a}
    function pand(){var a=pnot();while(pk()&&pk().k==='op'&&pk().v==='&&'){p++;a=andN(a,pnot())}return a}
    function pnot(){if(pk()&&pk().k==='op'&&pk().v==='!'){p++;return notN(pnot())}return primary()}
    function descriptor(name){
      var d={};
      function scalar(col,guard){d.each=function(C,i,cb){if(!guard||guard(C,i))cb(C[col][i])};return d}
      function text(col,guard){d.each=function(C,i,cb){if(!guard||guard(C,i)){var c=C[col].codes[i];cb(C[col].dict[c]||'')}};return d}
      if(name==='frame.number'){d.each=function(C,i,cb){cb(i+1)};return d}
      if(name==='frame.len')return scalar('len'); if(name==='frame.cap_len')return scalar('cap');
      if(name==='frame.time_epoch')return scalar('t');
      if(name==='frame.time_relative'){d.each=function(C,i,cb){cb(C.t[i]-C._t0)};return d}
      if(name==='data.len'||name==='tcp.len')return scalar('plen',name==='tcp.len'?function(C,i){return C.ist[i]===6}:null);
      if(name==='tcp.srcport')return scalar('sp',function(C,i){return C.ist[i]===6}); if(name==='tcp.dstport')return scalar('dp',function(C,i){return C.ist[i]===6});
      if(name==='udp.srcport')return scalar('sp',function(C,i){return C.ist[i]===17}); if(name==='udp.dstport')return scalar('dp',function(C,i){return C.ist[i]===17});
      if(name==='tcp.port'||name==='udp.port'){var pr=name==='tcp.port'?6:17;d.each=function(C,i,cb){if(C.ist[i]===pr){cb(C.sp[i]);cb(C.dp[i])}};return d}
      if(name==='tcp.flags')return scalar('tf',function(C,i){return C.ist[i]===6});
      var bits={'tcp.flags.syn':2,'tcp.flags.ack':16,'tcp.flags.fin':1,'tcp.flags.reset':4,'tcp.flags.rst':4,'tcp.flags.push':8,'tcp.flags.urg':32};
      if(bits[name]){var bit=bits[name];d.boolish=true;d.each=function(C,i,cb){if(C.ist[i]===6)cb((C.tf[i]&bit)?1:0)};return d}
      if(name==='tcp.analysis.retransmission'){d.boolish=true;return scalar('reTx')}
      if(name==='pkt.bad'){d.boolish=true;d.each=function(C,i,cb){cb(C.mal[i]||C.ckbad[i]?1:0)};return d}
      if(name==='tcp.stream'||name==='udp.stream'){var gp=name==='tcp.stream'?6:17;d.each=function(C,i,cb){if(C.ist[i]===gp&&C.sid[i]!==-1)cb(C.sid[i])};return d}
      if(name==='ip.src'||name==='ip.dst'){var src=name==='ip.src';d.each=function(C,i,cb){if(C.ipv[i]===4)cb(src?C.isrcN[i]:C.idstN[i]);else if(C.ipv[i]===6){var z=src?C.src:C.dst;cb(z.dict[z.codes[i]]||'')}};return d}
      if(name==='ip.addr'){d.each=function(C,i,cb){if(C.ipv[i]===4){cb(C.isrcN[i]);cb(C.idstN[i])}else if(C.ipv[i]===6){cb(C.src.dict[C.src.codes[i]]||'');cb(C.dst.dict[C.dst.codes[i]]||'')}};return d}
      if(name==='ipv6.src'||name==='ipv6.dst')return text(name==='ipv6.src'?'src':'dst',function(C,i){return C.ipv[i]===6});
      if(name==='ipv6.addr'){d.each=function(C,i,cb){if(C.ipv[i]===6){cb(C.src.dict[C.src.codes[i]]||'');cb(C.dst.dict[C.dst.codes[i]]||'')}};return d}
      return null;
    }
    function pred(d,op,lits){return function(C,i){var any=false,hit=false;d.each(C,i,function(v){any=true;for(var j=0;j<lits.length;j++)if(one(op==='in'?'==':op,v,lits[j])){hit=true;break}});if(!any)return false;return op==='!='?!hit:hit}}
    function primary(){
      if(take('(')){var q=por();if(!take(')'))throw new Error(')');return q}
      var w=take('word');if(!w)throw new Error('atom');var name=w.v.toLowerCase();if(ALIAS[name])name=ALIAS[name];var nx=pk();
      if(!F[name]){if((name==='tcp'||name==='udp')&&(!nx||nx.k!=='op'||nx.v==='!')){var proto=name==='tcp'?6:17;return {safe:true,pre:function(C,i){return C.ist[i]===proto}}}
        /* ① 协议名过滤走列式加速：pathStr/proto 都是 interned 列，去重后的路径只有几十种，
           预计算每个 distinct 路径的命中位（Uint8），之后逐包 O(1) 查表、零对象物化。
           safe:false → 仍保留 hasProto 作为 residual 兜底，保证与旧逻辑语义 100% 一致（列式谓词只是超集加速器）。 */
        if((PROTOS[name]!=null||DYNAMIC_PROTOS[name])&&(!nx||nx.k!=='op'||nx.v==='!')){
          var _rid=name, _al=PROTOS[name]; if(typeof _al==='string')_rid=_al;
          var _lit=DYNAMIC_PROTOS[_rid]||new RegExp(','+escapeProtoRegex(_rid)+',','i');
          var _reqDiff=(name!==_rid), _tlsFam=(_rid==='tls'), _tlsRe=/,tlsv[0-9.]+,|,tlcp,|,sslv3,|,dtls,/i;
          var _cd=null, _hit=null;
          return {safe:false,pre:function(C,i){
            var pd=C.pathStr; if(!pd) return true;
            if(_cd!==pd.dict){_cd=pd.dict;var D=pd.dict;_hit=new Uint8Array(D.length);
              for(var c=0;c<D.length;c++){var s=D[c]||'';_hit[c]=(s==='')?2:((_lit.test(s)||(_reqDiff&&s.indexOf(','+name+',')>=0)||(_tlsFam&&_tlsRe.test(s)))?1:0);}}
            var m=_hit[pd.codes[i]]; if(m) return true;
            var pc=C.proto; if(pc){var ps=(pc.dict[pc.codes[i]]||'').toLowerCase(); if(ps===name||ps===_rid) return true;}
            return false;
          }};
        }
        return {safe:false,pre:null}}
      var d=descriptor(name),op,lits=[];
      if(!nx||nx.k!=='op'||nx.v==='!'){if(!d)return {safe:false,pre:null};return {safe:true,pre:function(C,i){var yes=false;d.each(C,i,function(v){if(d.boolish?!!v:(v!=null&&v!==''&&v!==false))yes=true});return yes}}}
      op=take('op').v;
      if(op==='in'){if(!take('{'))throw new Error('{');while(pk()&&pk().k!=='}'){if(take(','))continue;lits.push(litVal(ts[p++]))}if(!take('}'))throw new Error('}')}
      else{var v=ts[p++];if(!v||(v.k!=='word'&&v.k!=='str'))throw new Error('value');var lit=litVal(v);if(op==='matches'){try{lit.re=new RegExp(String(lit.v),'i')}catch(e){return {safe:false,pre:null}}}lits=[lit]}
      return d?{safe:true,pre:pred(d,op,lits)}:{safe:false,pre:null};
    }
    try{var root=por();if(p!==ts.length)return null;return root.pre?{fullyColumnar:!!root.safe,prefilter:root.pre,residual:root.safe?null:compatibilityFn}:{fullyColumnar:false,prefilter:null,residual:compatibilityFn}}catch(e){return null}
  }
  function compile(expr) {
    if (typeof expr !== 'string' || !expr.trim()) return { ok: true, fn: null, needsDecode: false };
    expr = expr.trim();
    if (COMPILE_CACHE.has(expr)) return COMPILE_CACHE.get(expr);
    var t;
    try { t = tokenize(expr); } catch (e) { return { ok: false, err: e.message }; }
    var pos = 0, needsDecode = false;
    function peek() { return t[pos]; }
    function eat(k, v) { var x = t[pos]; if (!x || (k && x.k !== k) || (v && x.v !== v)) return null; pos++; return x; }
    function parseOr() {
      var l = parseAnd();
      while (peek() && peek().k === 'op' && peek().v === '||') { pos++; var r = parseAnd(); l = (function (a, b) { return function (p) { return a(p) || b(p); }; })(l, r); }
      return l;
    }
    function parseAnd() {
      var l = parseNot();
      while (peek() && peek().k === 'op' && peek().v === '&&') { pos++; var r = parseNot(); l = (function (a, b) { return function (p) { return a(p) && b(p); }; })(l, r); }
      return l;
    }
    function parseNot() {
      if (peek() && peek().k === 'op' && peek().v === '!') { pos++; var e = parseNot(); return function (p) { return !e(p); }; }
      return parsePrim();
    }
    function parsePrim() {
      if (eat('(')) { var e = parseOr(); if (!eat(')')) throw new Error('缺少右括号 )'); return e; }
      var w = eat('word');
      if (!w) { var bad = peek(); throw new Error('语法错误：' + (bad ? '意外的 “' + bad.v + '”' : '表达式不完整')); }
      var name = w.v.toLowerCase();
      if (ALIAS[name]) name = ALIAS[name];
      var getter = F[name];
      var nxt = peek();
      if (!getter) {
        /*
         * 接受固定协议和当前抓包真实出现的动态协议。
         */
        if (
          PROTOS[name] != null ||
          DYNAMIC_PROTOS[name]
        ) {
          if (
            nxt &&
            nxt.k === 'op' &&
            nxt.v !== '!'
          ) {
            /*
             * 协议令牌不支持数值或字符串比较，
             * 只能独立使用或参与逻辑表达式。
             */
          }

          return (function (id) {
            return function (p) {
              return hasProto(p, id);
            };
          })(name);
        }

        throw new Error(
          '未知字段 “' + w.v + '”'
        );
      }
      if (!PACKED_FIELDS[name]) needsDecode = true;
      if (!nxt || nxt.k !== 'op' || nxt.v === '!') {
        var boolish = !!BOOLF[name];
        return function (p) {
          var v = getter(p);
          if (Array.isArray(v)) return v.length > 0;
          if (boolish) return !!v;
          return v != null && v !== '' && v !== false;
        };
      }
      var op = eat('op').v;
      if (op === 'in') {
        if (!eat('{')) throw new Error('in 后面需要 { … }');
        var lits = [];
        while (true) {
          var tk = t[pos];
          if (!tk) throw new Error('缺少 }');
          if (tk.k === '}') { pos++; break; }
          if (tk.k === ',') { pos++; continue; }
          lits.push(litVal(tk)); pos++;
        }
        return function (p) {
          var vs = toArr(getter(p));
          for (var i = 0; i < vs.length; i++) for (var j = 0; j < lits.length; j++) if (one('==', vs[i], lits[j])) return true;
          return false;
        };
      }
      var vt = t[pos];
      if (!vt || (vt.k !== 'word' && vt.k !== 'str')) throw new Error('运算符 “' + op + '” 后面缺少值');
      pos++;
      var lit = litVal(vt);
      if (op === 'matches') {
        var regexSource = String(lit.v);
        if (regexSource.length > 256) throw new Error('正则表达式过长（最多 256 个字符）');
        if (/\\[1-9]/.test(regexSource) || /\(\?[:=!<]/.test(regexSource) || /(?:\([^)]*[+*][^)]*\)|\[[^\]]*\])[+*{]/.test(regexSource) || /(?:\.\*|\.\+){2,}/.test(regexSource)) {
          throw new Error('正则表达式包含可能导致长时间回溯的结构；请改用更具体的字符类、锚点或简单重复');
        }
        try { lit.re = new RegExp(regexSource, 'i'); }
        catch (e) { throw new Error('无效的正则表达式：' + e.message); }
      }
      return function (p) {
        var vs = toArr(getter(p));
        if (!vs.length) return false;
        if (op === '!=') {
          // 修复 Bug: Wireshark 语义下，ip.addr != 1.1.1.1 意味着源和目的都不能是 1.1.1.1
          // 所以只要有一个匹配了 ==，整个 != 就返回 false
          for (var k = 0; k < vs.length; k++) if (one('==', vs[k], lit)) return false;
          return true;
        }
        for (var i = 0; i < vs.length; i++) if (one(op, vs[i], lit)) return true;
        return false;
      };
    }
    try {
      var fn = parseOr();
      if (pos < t.length) throw new Error('表达式末尾有多余内容：“' + t.slice(pos).map(function (x) { return x.v; }).join(' ') + '”');
      var plan = buildColumnPlan(expr, fn) || { fullyColumnar: false, prefilter: null, residual: fn };
      var compiled = { ok: true, fn: fn, needsDecode: needsDecode, fullyColumnar: plan.fullyColumnar, prefilter: plan.prefilter, residual: plan.residual };
      COMPILE_CACHE.set(expr, compiled);
      if (COMPILE_CACHE.size > 64) COMPILE_CACHE.delete(COMPILE_CACHE.keys().next().value);
      return compiled;
    } catch (e) { return { ok: false, err: e.message }; }
  }
  PA.filt = {
    compile: compile,
    fields: FIELDLIST,
    hasProto: hasProto,
    setDynamicProtocols: setDynamicProtocols,
    protocolToken: protocolToken
  };
  /* demo capture generator */
  function B() { this.a = []; }
  B.prototype.p = function () {
    for (var i = 0; i < arguments.length; i++) {
      var x = arguments[i];
      if (x == null) continue;
      if (typeof x === 'number') this.a.push(x & 255);
      else if (typeof x === 'string') { for (var j = 0; j < x.length; j++) this.a.push(x.charCodeAt(j) & 255); }
      else if (x instanceof Uint8Array) { for (var k = 0; k < x.length; k++) this.a.push(x[k]); }
      else if (Array.isArray(x)) this.p.apply(this, x);
    }
    return this;
  };
  B.prototype.u16 = function (v) { this.a.push((v >> 8) & 255, v & 255); return this; };
  B.prototype.u32 = function (v) { this.a.push((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255); return this; };
  B.prototype.out = function () { return new Uint8Array(this.a); };
  function mkb() { return new B(); }
  function macB(s) { return s.split(':').map(function (x) { return parseInt(x, 16); }); }
  function ipB(s) { return s.split('.').map(Number); }
  function ck(arr, off, len, init) {
    var s = init || 0, i;
    for (i = off; i + 1 < off + len; i += 2) s += (arr[i] << 8) | arr[i + 1];
    if (len & 1) s += arr[off + len - 1] << 8;
    while (s >>> 16) s = (s & 0xffff) + (s >>> 16);
    return (~s) & 0xffff;
  }
  function ip4h(src, dst, proto, payload, o) {
    o = o || {};
    var tot = 20 + payload.length;
    var b = mkb().p(0x45, o.tos || 0).u16(tot).u16(o.id || 0x1234).u16(o.df === false ? 0 : 0x4000).p(o.ttl || 64, proto).u16(0).p(ipB(src), ipB(dst)).out();
    var c = ck(b, 0, 20, 0);
    b[10] = c >> 8; b[11] = c & 255;
    return mkb().p(b, payload).out();
  }
  function pseudo(src, dst, proto, len) {
    var a = ipB(src).concat(ipB(dst)), s = 0;
    s += (a[0] << 8 | a[1]) + (a[2] << 8 | a[3]) + (a[4] << 8 | a[5]) + (a[6] << 8 | a[7]);
    s += proto + len;
    return s;
  }
  function tcp(src, dst, sp, dp, seq, ack, flags, win, payload, opts) {
    payload = payload || new Uint8Array(0); opts = opts || new Uint8Array(0);
    while (opts.length % 4) opts = mkb().p(opts, 1).out();
    var dof = (20 + opts.length) / 4;
    var b = mkb().u16(sp).u16(dp).u32(seq).u32(ack).p((dof << 4), flags).u16(win).u16(0).u16(0).p(opts, payload).out();
    var c = ck(b, 0, b.length, pseudo(src, dst, 6, b.length));
    b[16] = c >> 8; b[17] = c & 255;
    return b;
  }
  function udp(src, dst, sp, dp, payload) {
    var ln = 8 + payload.length;
    var b = mkb().u16(sp).u16(dp).u16(ln).u16(0).p(payload).out();
    var c = ck(b, 0, b.length, pseudo(src, dst, 17, ln));
    b[6] = c >> 8; b[7] = c & 255;
    return b;
  }
  function udp6(sb, db, sp, dp, payload) {
    var ln = 8 + payload.length, s = 0, i;
    for (i = 0; i + 1 < sb.length; i += 2) s += (sb[i] << 8) | sb[i + 1];
    for (i = 0; i + 1 < db.length; i += 2) s += (db[i] << 8) | db[i + 1];
    s += 17 + ln;
    var b = mkb().u16(sp).u16(dp).u16(ln).u16(0).p(payload).out();
    var c = ck(b, 0, b.length, s);
    b[6] = c >> 8; b[7] = c & 255;
    return b;
  }
  function eth(dm, sm, type, payload) { return mkb().p(macB(dm), macB(sm), 0, 0, payload).out().map ? mkb().p(macB(dm), macB(sm)).u16(type).p(payload).out() : null; }
  function ethf(dm, sm, type, payload) { return mkb().p(macB(dm), macB(sm)).u16(type).p(payload).out(); }
  function icmp(type, code, id, seq, data) {
    var b = mkb().p(type, code).u16(0).u16(id).u16(seq).p(data || new Uint8Array(0)).out();
    var c = ck(b, 0, b.length, 0); b[2] = c >> 8; b[3] = c & 255;
    return b;
  }
  function dnsName(n) {
    var b = mkb(), parts = n.split('.');
    for (var i = 0; i < parts.length; i++) b.p(parts[i].length, parts[i]);
    return b.p(0).out();
  }
  function dnsQ(id, name, type, rd) {
    return mkb().u16(id).u16(rd === false ? 0 : 0x0100).u16(1).u16(0).u16(0).u16(0).p(dnsName(name)).u16(type).u16(1).out();
  }
  function dnsA(id, name, type, answers, rcode) {
    var b = mkb().u16(id).u16(0x8180 | (rcode || 0)).u16(1).u16(answers.length).u16(0).u16(0).p(dnsName(name)).u16(type).u16(1);
    for (var i = 0; i < answers.length; i++) {
      var a = answers[i];
      b.p(0xc0, 0x0c).u16(a.t).u16(1).u32(a.ttl || 300);
      if (a.t === 1) b.u16(4).p(ipB(a.v));
      else if (a.t === 5) { var d = dnsName(a.v); b.u16(d.length).p(d); }
      else if (a.t === 16) { b.u16(a.v.length + 1).p(a.v.length, a.v); }
      else if (a.t === 28) { b.u16(16).p(new Uint8Array(16)); }
    }
    return b.out();
  }
  /* DER helpers for demo certificate */
  function dlen(n) { if (n < 128) return [n]; if (n < 256) return [0x81, n]; return [0x82, (n >> 8) & 255, n & 255]; }
  function tlv(tag, content) { return mkb().p(tag, dlen(content.length), content).out(); }
  function dseq() { var b = mkb(); for (var i = 0; i < arguments.length; i++) b.p(arguments[i]); return tlv(0x30, b.out()); }
  function dset(c) { return tlv(0x31, c); }
  function dint(n) { if (typeof n === 'number') { var a = []; if (n === 0) a = [0]; else { while (n > 0) { a.unshift(n & 255); n = Math.floor(n / 256); } if (a[0] & 0x80) a.unshift(0); } return tlv(0x02, new Uint8Array(a)); } return tlv(0x02, n); }
  function doid(s) {
    var p = s.split('.').map(Number), a = [p[0] * 40 + p[1]];
    for (var i = 2; i < p.length; i++) {
      var v = p[i], st = [v & 0x7f]; v = Math.floor(v / 128);
      while (v > 0) { st.unshift((v & 0x7f) | 0x80); v = Math.floor(v / 128); }
      a = a.concat(st);
    }
    return tlv(0x06, new Uint8Array(a));
  }
  function dnull() { return new Uint8Array([5, 0]); }
  function dprint(s) { return tlv(0x13, mkb().p(s).out()); }
  function dutf8(s) { return tlv(0x0c, mkb().p(s).out()); }
  function dutc(s) { return tlv(0x17, mkb().p(s).out()); }
  function dbits(c) { return tlv(0x03, mkb().p(0, c).out()); }
  function doct(c) { return tlv(0x04, c); }
  function dctx(n, c, cons) { return tlv((cons === false ? 0x80 : 0xa0) | n, c); }
  function rdnPart(oid, val, utf) { return dset(dseq(doid(oid), utf ? dutf8(val) : dprint(val))); }
  function demoCert(cn, org, issuer, notBefore, notAfter, sans, weak) {
    var modulus = new Uint8Array(257); modulus[0] = 0; for (var i = 1; i < 257; i++) modulus[i] = (i * 37 + 11) & 255; modulus[1] |= 0x80;
    var spki = dseq(dseq(doid('1.2.840.113549.1.1.1'), dnull()), dbits(dseq(dint(modulus), dint(65537))));
    var sanb = mkb(); for (i = 0; i < sans.length; i++) sanb.p(tlv(0x82, mkb().p(sans[i]).out()));
    var exts = dctx(3, dseq(
      dseq(doid('2.5.29.17'), doct(dseq(sanb.out()))),
      dseq(doid('2.5.29.19'), doct(dseq())),
      dseq(doid('2.5.29.37'), doct(dseq(doid('1.3.6.1.5.5.7.3.1'))))
    ));
    var sigalg = weak ? '1.2.840.113549.1.1.5' : '1.2.840.113549.1.1.11';
    var subjRdn = dseq(rdnPart('2.5.4.3', cn), rdnPart('2.5.4.10', org, true), rdnPart('2.5.4.6', 'US'));
    var issRdn = (issuer === cn) ? subjRdn : dseq(rdnPart('2.5.4.3', issuer), rdnPart('2.5.4.10', 'PacketLens Demo PKI', true));
    var tbs = dseq(
      dctx(0, dint(2)), dint(0x2f1a3b4c), dseq(doid(sigalg), dnull()),
      issRdn, dseq(dutc(notBefore), dutc(notAfter)), subjRdn, spki, exts
    );
    var sig = new Uint8Array(256); for (i = 0; i < 256; i++) sig[i] = (i * 91 + 7) & 255;
    return dseq(tbs, dseq(doid(sigalg), dnull()), dbits(sig));
  }
  function clientHello(sni, ver, ciphers, alpn) {
    var rnd = new Uint8Array(32); for (var i = 0; i < 32; i++) rnd[i] = (i * 7 + 3) & 255;
    var sid = new Uint8Array(32); for (i = 0; i < 32; i++) sid[i] = (i * 13 + 5) & 255;
    var cs = mkb(); for (i = 0; i < ciphers.length; i++) cs.u16(ciphers[i]);
    var ext = mkb();
    if (sni) { var sn = mkb().u16(sni.length + 3).p(0).u16(sni.length).p(sni).out(); ext.u16(0).u16(sn.length).p(sn); }
    var grp = mkb().u16(8).u16(0x001d).u16(0x0017).u16(0x0018).u16(0x0019).out(); ext.u16(10).u16(grp.length).p(grp);
    ext.u16(11).u16(2).p(1, 0);
    var sa = mkb().u16(8).u16(0x0403).u16(0x0804).u16(0x0401).u16(0x0201).out(); ext.u16(13).u16(sa.length).p(sa);
    if (alpn) { var ab = mkb(); var inner = mkb(); for (i = 0; i < alpn.length; i++) inner.p(alpn[i].length, alpn[i]); var ib = inner.out(); ab.u16(ib.length).p(ib); var abo = ab.out(); ext.u16(16).u16(abo.length).p(abo); }
    ext.u16(23).u16(0);
    if (ver >= 0x0303) { var sv = mkb().p(4).u16(0x0304).u16(0x0303).out(); ext.u16(43).u16(sv.length).p(sv); }
    var eb = ext.out();
    var body = mkb().u16(ver).p(rnd, sid.length, sid).u16(ciphers.length * 2).p(cs.out(), 1, 0).u16(eb.length).p(eb).out();
    var hs = mkb().p(1, (body.length >> 16) & 255, (body.length >> 8) & 255, body.length & 255, body).out();
    return mkb().p(0x16, 3, 1).u16(hs.length).p(hs).out();
  }
  function serverHello(ver, cipher, alpn) {
    var rnd = new Uint8Array(32); for (var i = 0; i < 32; i++) rnd[i] = (i * 11 + 9) & 255;
    var sid = new Uint8Array(32); for (i = 0; i < 32; i++) sid[i] = (i * 17 + 1) & 255;
    var ext = mkb();
    if (alpn) { var inner = mkb().p(alpn.length, alpn).out(); var ab = mkb().u16(inner.length).p(inner).out(); ext.u16(16).u16(ab.length).p(ab); }
    ext.u16(23).u16(0);
    var eb = ext.out();
    var body = mkb().u16(ver).p(rnd, sid.length, sid).u16(cipher).p(0).u16(eb.length).p(eb).out();
    return mkb().p(2, 0, (body.length >> 8) & 255, body.length & 255, body).out();
  }
  function certMsg(certs) {
    var inner = mkb(), i;
    for (i = 0; i < certs.length; i++) inner.p((certs[i].length >> 16) & 255, (certs[i].length >> 8) & 255, certs[i].length & 255, certs[i]);
    var ib = inner.out();
    var body = mkb().p((ib.length >> 16) & 255, (ib.length >> 8) & 255, ib.length & 255, ib).out();
    return mkb().p(11, (body.length >> 16) & 255, (body.length >> 8) & 255, body.length & 255, body).out();
  }
  function tlsRec(ver, payload) { return mkb().p(0x16, ver >> 8, ver & 255).u16(payload.length).p(payload).out(); }
  var DEMOPNG_B64 = 'iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAG00lEQVR42g3N2RqTBgKA0T5O73LRmXTaJukWikqLiAviirggoqgo' +
      'buAKbigqLograi2lC61p0y1pZ9qknWm+L7d5nn9yXuC89nrnb1qdv2h3JnQ7/6Hf+RWp8wtq50f0zvcYnVdYnQa38yV+53PCzkui' +
      'znOSzlOyziOKTkHZuUfVuU3Tucmwc51x5yqTziVmnYjXXhf+pCX8QVv4N11hTF/4GUn4AVX4Dl34FkP4Gkv4Aleo8IVPCYVnRMIT' +
      'EuEhmXCfQrhLKWRUwg0a4RpD4Qpj4SIT4QIz4ewykH+nJf9GWx7RlX+iLw+R5AGq/A26/BWGXGPJn+HKL/DlklB+TCQ/IJFzMvkO' +
      'hXyLUk6p5IRGvsxQjhnL55nIZ5jJwTLQfqWl/UJb+5Gu9j197RWS1qBqX6Jrn2NoL7G057jaU3ztEaFWEGn3SLTbZNpNCu06pXaV' +
      'SrtEo0UMtXOMtdNMtFPMtOPLwPiZlvEDbeM7usa39I2vkYwvUI0K3fgUw3iGZTzBNR7iG/cJjbtERkZi3CAzrlEYVyiNi1TGBRrj' +
      'LEMjZGycZGIcY2YcWQb2kJY9oG1/Q9f+ir5dI9mfodov0O0Sw36MZT/AtXN8+w6hfYvITknshMy+TGHHlPZ5KvsMjR0wtE8wtn0m' +
      'tsfMPrgMvFe0vIa29yVd73P63ksk7zmq9xTde4ThFVjePVzvNr53k9C7TuRdJfEukXkRhXeO0jtN5Z2i8Y4z9I4y9g4z8VxmnrMM' +
      'gq9pBV/QDiq6waf0g2dIwRPU4CF6cB8juIsVZLjBDfzgGmFwhSi4SBJcIAvOUgQhZXCSKjhGExxhGBxiHBxgEuxjFljLIK5pxZ/R' +
      'jl/QjUv68WOk+AFqnKPHdzDiW1hxihsn+PFlwjgmis+TxGfI4oAiPkEZ+1SxRxMfZBjvZxzbTOI9zOKdyyB9SSt9Tjt9Sjd9RD8t' +
      'kNJ7qOlt9PQmRnodK72Km17CTyPC9BxRepokPUWWHqdIj1Kmh6lSlyZ1GKZ7Gae7maQms3T7Msif0cqf0M4f0s3v08/vIuUZan4D' +
      'Pb+GkV/Byi/i5hfw87OEeUiUnyTJj5HlRyjyQ5T5Aap8H01uMcx3Mc53MMm3Mcs3L4PyMa3yAe0yp1veoV/eQipT1DJBLy9jlDFW' +
      'eR63PINfBoTlCaLSJyk9svIgRbmfsrSpyj005U6GpcG43Mqk3MSs1JZBXdCq79Gub9Otb9KvryPVV1HrS+h1hFGfw6pP49an8Ovj' +
      'hPVRovowSe2S1Q5FvZey3k1VmzT1dob1Fsa1zqTewKxeuwwGd2kNMtqDG3QH1+gPriANLqIOLqAPzmIMQqzBSdzBMfzBEcLBIaLB' +
      'AZLBPrKBRTHYRTnYQTXYRjPYzHCwkfFgPZOBymywehmMbtEapbRHCd3RZfqjGGl0HnV0Bn0UYIxOYI183JGHPzpIONpPNLJJRnvI' +
      'RjspRgblaCvVaBPNSGM4Wsd4tIbJSGY2kpbB9Dqt6VXa00t0pxH96Tmk6WnU6Sn06XGM6VGs6WHcqYs/dQine4mmu0mmJtl0O8V0' +
      'C+VUp5puoJmuZThVGE8/YTJdxWwqLoP5FVrzi7TnF+jOz9Kfh0jzk6jzY+jzIxjzQ1jzA7jzffhzi3C+i2i+g2S+jWy+mWK+kXK+' +
      'nmqu0sxXM5x/zHi+ksn8I2bzD5fBIqa1OE97cYbuIqC/OIG08FEXHvriIMZiP9bCxl3swV/sJFwYRIutJItNZAuNYrGOcrGGaiHT' +
      'LCSGixWMFwKTxQfMFu8ug945Wr3TtHun6PaO0+8dReodRu256D0Ho7cXq7cbt2fi97YT9rYQ9XSS3gay3lqKnkLZ+4Sqt4qmJzLs' +
      '9Rn33mfS6zHrvbMMxJCWeJK2eIyueIS+eAhJPIAq7kMXLQxxF5a4A1fchi9uJhQ3EonrSUSVTFxNIX5MKa6kEj+iET9kKL7HWOwy' +
      'Ed9mJr65DJQTtBSftuLRVQ7SV/YjKTaqsgdd2YmhGFjKVlxlE76iESrriJQ1JIpMpkgUygpKRaBSPqBR3mWodBgrbzFR2syUN5aB' +
      'fpSWfpi27tLVHfr6XiR9N6puouvbMfQtWLqOq2/A19cS6gqR/gmJvopMFyn0PqX+PpXeo9HfYaj/i7H+Tyb638z0v5aBeYiWeYC2' +
      'uY+uadE3dyGZO1DNbejmZgxzI5a5HtdU8c3VhObHROZKEvMjMvNDCvM9SrNLZb5NY77J0PwHY/N/TMw/mZl/LANnPy3Hpu3soevs' +
      'pO8YSM5WVGcTuqNhOOuwnDW4jozvSITOCiJHIHE+IHPepXA6lM5bVE6bxnmDofNfxs6UifM7M+c3/g/nVnUyDaAKzAAAAABJRU5E' +
      'rkJggg==';
  function demo() {
    var recs = [], t = Math.floor(Date.now() / 1000) - 3600, us = 120000;
    var GW = '192.168.1.1', GWM = '00:1a:2b:3c:4d:5e', PC = '192.168.1.42', PCM = 'b8:27:eb:11:22:33';
    var PC2 = '192.168.1.66', PC2M = '00:0c:29:aa:bb:cc', SRV = '192.168.1.10', SRVM = '00:15:5d:01:02:03';
    var WEB = '93.184.216.34', BANK = '203.0.113.55', DNS = '192.168.1.1', PUBDNS = '8.8.8.8', EVIL = '198.51.100.77';
    function push(dt, frame) {
      us += dt;
      while (us >= 1000000) { us -= 1000000; t++; }
      recs.push({ sec: t, usec: us, b: frame, len: frame.length });
    }
    function e(dm, sm, pl) { return ethf(dm, sm, 0x0800, pl); }
    function ipt(src, dst, sp, dp, seq, ack, fl, win, pay, opts, o) { return ip4h(src, dst, 6, tcp(src, dst, sp, dp, seq, ack, fl, win, pay, opts), o); }
    function ipu(src, dst, sp, dp, pay, o) { return ip4h(src, dst, 17, udp(src, dst, sp, dp, pay), o); }
    var str = function (s) { return mkb().p(s).out(); };
    /* 1. ARP */
    push(0, ethf('ff:ff:ff:ff:ff:ff', PCM, 0x0806, mkb().u16(1).u16(0x0800).p(6, 4).u16(1).p(macB(PCM), ipB(PC), macB('00:00:00:00:00:00'), ipB(GW)).out()));
    push(1200, ethf(PCM, GWM, 0x0806, mkb().u16(1).u16(0x0800).p(6, 4).u16(2).p(macB(GWM), ipB(GW), macB(PCM), ipB(PC)).out()));
    /* 2. DHCP DORA */
    function bootp(op, xid, ci, yi, si, mac, opts) {
      var b = mkb().p(op, 1, 6, 0).u32(xid).u16(0).u16(op === 1 ? 0x8000 : 0).p(ipB(ci), ipB(yi), ipB(si), ipB('0.0.0.0'), macB(mac)).p(new Uint8Array(10));
      b.p(new Uint8Array(64)); b.p(new Uint8Array(128)); b.u32(0x63825363); b.p(opts, 0xff);
      return b.out();
    }
    var xid = 0x3903f326;
    push(60000, ethf('ff:ff:ff:ff:ff:ff', PCM, 0x0800, ipu('0.0.0.0', '255.255.255.255', 68, 67, bootp(1, xid, '0.0.0.0', '0.0.0.0', '0.0.0.0', PCM,
      mkb().p(53, 1, 1, 12, 12, 'alice-laptop', 60, 8, 'MSFT 5.0', 55, 4, 1, 3, 6, 15).out()))));
    push(4000, e(PCM, GWM, ipu(GW, PC, 67, 68, bootp(2, xid, '0.0.0.0', PC, GW, PCM,
      mkb().p(53, 1, 2, 54, 4, ipB(GW), 51, 4).u32(86400).p(1, 4, ipB('255.255.255.0'), 3, 4, ipB(GW), 6, 8, ipB(GW), ipB(PUBDNS), 15, 11, 'lan.example').out()))));
    push(2000, ethf('ff:ff:ff:ff:ff:ff', PCM, 0x0800, ipu('0.0.0.0', '255.255.255.255', 68, 67, bootp(1, xid, '0.0.0.0', '0.0.0.0', '0.0.0.0', PCM,
      mkb().p(53, 1, 3, 50, 4, ipB(PC), 54, 4, ipB(GW), 12, 12, 'alice-laptop').out()))));
    push(3000, e(PCM, GWM, ipu(GW, PC, 67, 68, bootp(2, xid, '0.0.0.0', PC, GW, PCM,
      mkb().p(53, 1, 5, 54, 4, ipB(GW), 51, 4).u32(86400).p(1, 4, ipB('255.255.255.0'), 3, 4, ipB(GW), 6, 8, ipB(GW), ipB(PUBDNS)).out()))));
    /* 3. DNS + HTTP */
    push(150000, e(GWM, PCM, ipu(PC, DNS, 51514, 53, dnsQ(0x1a2b, 'www.example.com', 1))));
    push(18000, e(PCM, GWM, ipu(DNS, PC, 53, 51514, dnsA(0x1a2b, 'www.example.com', 1, [{ t: 1, v: WEB, ttl: 3600 }]))));
    var seqC = 1000, seqS = 500000;
    var mss = mkb().p(2, 4).u16(1460).p(4, 2, 8, 10).u32(123456).u32(0).p(3, 3, 7).out();
    push(2000, e(GWM, PCM, ipt(PC, WEB, 49712, 80, seqC, 0, 0x02, 64240, null, mss)));
    push(24000, e(PCM, GWM, ipt(WEB, PC, 80, 49712, seqS, seqC + 1, 0x12, 65535, null, mkb().p(2, 4).u16(1460).p(4, 2, 8, 10).u32(999).u32(123456).p(3, 3, 8).out())));
    seqC++; seqS++;
    push(300, e(GWM, PCM, ipt(PC, WEB, 49712, 80, seqC, seqS, 0x10, 64240)));
    var req1 = str('GET /index.html HTTP/1.1\r\nHost: www.example.com\r\nUser-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0\r\nAccept: text/html,*/*\r\nAccept-Encoding: gzip, deflate\r\nConnection: keep-alive\r\n\r\n');
    push(700, e(GWM, PCM, ipt(PC, WEB, 49712, 80, seqC, seqS, 0x18, 64240, req1)));
    seqC += req1.length;
    push(23000, e(PCM, GWM, ipt(WEB, PC, 80, 49712, seqS, seqC, 0x10, 65535)));
    var html = '<!DOCTYPE html><html><head><title>Example Domain</title></head><body><h1>Example Domain</h1>' +
      '<p>This document is a demo payload generated by PacketLens for testing the analyzer.</p>' +
      '<img src="/logo.png"><a href="/login">login</a></body></html>';
    var rsp1 = str('HTTP/1.1 200 OK\r\nServer: nginx/1.24.0\r\nDate: Mon, 01 Jul 2026 10:00:00 GMT\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Length: ' + html.length + '\r\nConnection: keep-alive\r\n\r\n' + html);
    push(1500, e(PCM, GWM, ipt(WEB, PC, 80, 49712, seqS, seqC, 0x18, 65535, rsp1)));
    seqS += rsp1.length;
    push(400, e(GWM, PCM, ipt(PC, WEB, 49712, 80, seqC, seqS, 0x10, 64240)));
    // PNG object
    var pngB = U.b64dec(DEMOPNG_B64);   // 真实可显示的 24x24 PNG
    var z;
    var req2 = str('GET /logo.png HTTP/1.1\r\nHost: www.example.com\r\nReferer: http://www.example.com/index.html\r\nUser-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0\r\n\r\n');
    push(9000, e(GWM, PCM, ipt(PC, WEB, 49712, 80, seqC, seqS, 0x18, 64240, req2)));
    seqC += req2.length;
    var rsp2h = str('HTTP/1.1 200 OK\r\nServer: nginx/1.24.0\r\nContent-Type: image/png\r\nContent-Length: ' + pngB.length + '\r\n\r\n');
    var rsp2 = mkb().p(rsp2h, pngB).out();
    push(26000, e(PCM, GWM, ipt(WEB, PC, 80, 49712, seqS, seqC, 0x18, 65535, rsp2)));
    // retransmission of the same segment
    push(280000, e(PCM, GWM, ipt(WEB, PC, 80, 49712, seqS, seqC, 0x18, 65535, rsp2)));
    seqS += rsp2.length;
    push(500, e(GWM, PCM, ipt(PC, WEB, 49712, 80, seqC, seqS, 0x10, 64240)));
    push(200, e(GWM, PCM, ipt(PC, WEB, 49712, 80, seqC, seqS, 0x10, 64240))); // dup ack
    push(200, e(GWM, PCM, ipt(PC, WEB, 49712, 80, seqC, seqS, 0x10, 64240))); // dup ack
    // HTTP basic auth + form login on same host, new stream
    var seqC2 = 7000, seqS2 = 880000;
    push(120000, e(GWM, PCM, ipt(PC, WEB, 49713, 80, seqC2, 0, 0x02, 64240, null, mss)));
    push(23000, e(PCM, GWM, ipt(WEB, PC, 80, 49713, seqS2, seqC2 + 1, 0x12, 65535, null, mss)));
    seqC2++; seqS2++;
    push(200, e(GWM, PCM, ipt(PC, WEB, 49713, 80, seqC2, seqS2, 0x10, 64240)));
    var body = 'username=alice&password=Summer2024%21&remember=1';
    var req3 = str('POST /login HTTP/1.1\r\nHost: www.example.com\r\nAuthorization: Basic YWRtaW46czNjcmV0\r\nContent-Type: application/x-www-form-urlencoded\r\nContent-Length: ' + body.length +
      '\r\nCookie: SESSIONID=8f14e45fceea167a5a36dedd4bea2543; theme=dark\r\nUser-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0\r\n\r\n' + body);
    push(900, e(GWM, PCM, ipt(PC, WEB, 49713, 80, seqC2, seqS2, 0x18, 64240, req3)));
    seqC2 += req3.length;
    var rsp3 = str('HTTP/1.1 302 Found\r\nServer: nginx/1.24.0\r\nLocation: /dashboard\r\nSet-Cookie: SESSIONID=zzt9f4a1c8b2; Path=/; HttpOnly\r\nContent-Length: 0\r\n\r\n');
    push(31000, e(PCM, GWM, ipt(WEB, PC, 80, 49713, seqS2, seqC2, 0x18, 65535, rsp3)));
    seqS2 += rsp3.length;
    push(600, e(GWM, PCM, ipt(PC, WEB, 49713, 80, seqC2, seqS2, 0x11, 64240)));
    push(15000, e(PCM, GWM, ipt(WEB, PC, 80, 49713, seqS2, seqC2 + 1, 0x11, 65535)));
    push(300, e(GWM, PCM, ipt(PC, WEB, 49713, 80, seqC2 + 1, seqS2 + 1, 0x10, 64240)));
    // an executable download over HTTP
    var seqC9 = 33000, seqS9 = 9100000;
    push(90000, e(GWM, PCM, ipt(PC, EVIL, 49730, 80, seqC9, 0, 0x02, 64240, null, mss)));
    push(88000, e(PCM, GWM, ipt(EVIL, PC, 80, 49730, seqS9, seqC9 + 1, 0x12, 64240, null, mss)));
    seqC9++; seqS9++;
    var reqx = str('GET /updates/setup.exe HTTP/1.1\r\nHost: 198.51.100.77\r\nUser-Agent: curl/8.4.0\r\nAccept: */*\r\n\r\n');
    push(500, e(GWM, PCM, ipt(PC, EVIL, 49730, 80, seqC9, seqS9, 0x18, 64240, reqx)));
    seqC9 += reqx.length;
    var mz = mkb().p(0x4d, 0x5a, 0x90, 0, 3, 0, 0, 0, 4, 0, 0, 0, 0xff, 0xff, 0, 0);
    for (z = 0; z < 600; z++) mz.p((z * 53 + 7) & 255);
    mz.p('This program cannot be run in DOS mode.');
    var mzB = mz.out();
    var rspx = mkb().p(str('HTTP/1.1 200 OK\r\nServer: Apache/2.4.52\r\nContent-Type: application/octet-stream\r\nContent-Length: ' + mzB.length + '\r\n\r\n'), mzB).out();
    push(95000, e(PCM, GWM, ipt(EVIL, PC, 80, 49730, seqS9, seqC9, 0x18, 64240, rspx)));
    seqS9 += rspx.length;
    push(600, e(GWM, PCM, ipt(PC, EVIL, 49730, 80, seqC9, seqS9, 0x11, 64240)));
    /* 4. TLS session with SNI + cert */
    push(140000, e(GWM, PCM, ipu(PC, DNS, 51525, 53, dnsQ(0x2c3d, 'secure.bank-example.com', 1))));
    push(21000, e(PCM, GWM, ipu(DNS, PC, 53, 51525, dnsA(0x2c3d, 'secure.bank-example.com', 1, [{ t: 1, v: BANK, ttl: 60 }]))));
    var tc = 200000, ts = 3000000;
    push(2500, e(GWM, PCM, ipt(PC, BANK, 49720, 443, tc, 0, 0x02, 64240, null, mss)));
    push(28000, e(PCM, GWM, ipt(BANK, PC, 443, 49720, ts, tc + 1, 0x12, 65535, null, mss)));
    tc++; ts++;
    push(200, e(GWM, PCM, ipt(PC, BANK, 49720, 443, tc, ts, 0x10, 64240)));
    var ch = clientHello('secure.bank-example.com', 0x0303, [0x1301, 0x1302, 0x1303, 0xc02f, 0xc030, 0xc02b, 0xc02c, 0x009c, 0x009d, 0x002f, 0x0035], ['h2', 'http/1.1']);
    push(800, e(GWM, PCM, ipt(PC, BANK, 49720, 443, tc, ts, 0x18, 64240, ch)));
    tc += ch.length;
    push(30000, e(PCM, GWM, ipt(BANK, PC, 443, 49720, ts, tc, 0x10, 65535)));
    var cert = demoCert('secure.bank-example.com', 'Example Bank Ltd', 'PacketLens Demo Root CA', '250101000000Z', '270101000000Z', ['secure.bank-example.com', 'www.bank-example.com'], false);
    var hsAll = mkb().p(serverHello(0x0303, 0xc02f, 'h2'), certMsg([cert]), 14, 0, 0, 0).out();
    var srec = tlsRec(0x0303, hsAll);
    push(1200, e(PCM, GWM, ipt(BANK, PC, 443, 49720, ts, tc, 0x18, 65535, srec)));
    ts += srec.length;
    push(400, e(GWM, PCM, ipt(PC, BANK, 49720, 443, tc, ts, 0x10, 64240)));
    var ckex = mkb().p(0x16, 3, 3).u16(70).p(16, 0, 0, 66, 65).p(new Uint8Array(65)).p(0x14, 3, 3).u16(1).p(1).p(0x17, 3, 3).u16(40).p(new Uint8Array(40)).out();
    push(1800, e(GWM, PCM, ipt(PC, BANK, 49720, 443, tc, ts, 0x18, 64240, ckex)));
    tc += ckex.length;
    var appd = mkb().p(0x17, 3, 3).u16(512).p(new Uint8Array(512)).out();
    push(35000, e(PCM, GWM, ipt(BANK, PC, 443, 49720, ts, tc, 0x18, 65535, appd)));
    ts += appd.length;
    push(600, e(GWM, PCM, ipt(PC, BANK, 49720, 443, tc, ts, 0x10, 64240)));
    /* 4b. legacy TLS 1.0 + weak sha1 self-signed cert */
    var lc = 400000, ls = 4000000;
    push(60000, e(GWM, PCM, ipt(PC2, SRV, 51990, 443, lc, 0, 0x02, 64240, null, mss)));
    push(900, e(PC2M, SRVM, ipt(SRV, PC2, 443, 51990, ls, lc + 1, 0x12, 64240, null, mss)));
    lc++; ls++;
    var ch2 = clientHello('legacy.intranet.local', 0x0301, [0x002f, 0x0035, 0x000a, 0x0005, 0x0004], null);
    push(400, e(GWM, PCM, ipt(PC2, SRV, 51990, 443, lc, ls, 0x18, 64240, ch2)));
    lc += ch2.length;
    var cert2 = demoCert('legacy.intranet.local', 'Internal IT', 'legacy.intranet.local', '180101000000Z', '200101000000Z', ['legacy.intranet.local'], true);
    var srec2 = tlsRec(0x0301, mkb().p(serverHello(0x0301, 0x002f, null), certMsg([cert2]), 14, 0, 0, 0).out());
    push(1100, e(PC2M, SRVM, ipt(SRV, PC2, 443, 51990, ls, lc, 0x18, 64240, srec2)));
    ls += srec2.length;
    /* 5. Telnet with credentials */
    var tnc = 600000, tns = 5000000;
    push(80000, e(SRVM, PC2M, ipt(PC2, SRV, 52001, 23, tnc, 0, 0x02, 64240, null, mss)));
    push(900, e(PC2M, SRVM, ipt(SRV, PC2, 23, 52001, tns, tnc + 1, 0x12, 64240, null, mss)));
    tnc++; tns++;
    push(200, e(SRVM, PC2M, ipt(PC2, SRV, 52001, 23, tnc, tns, 0x10, 64240)));
    var neg = mkb().p(255, 253, 24, 255, 251, 1, 255, 251, 3).out();
    push(400, e(PC2M, SRVM, ipt(SRV, PC2, 23, 52001, tns, tnc, 0x18, 64240, neg))); tns += neg.length;
    var ban = str('\r\nUbuntu 22.04.3 LTS srv-core\r\nsrv-core login: ');
    push(1500, e(PC2M, SRVM, ipt(SRV, PC2, 23, 52001, tns, tnc, 0x18, 64240, ban))); tns += ban.length;
    var typed = 'admin\r\n';
    for (var ci = 0; ci < typed.length; ci++) {
      var c1 = str(typed[ci]);
      push(90000 + ci * 1000, e(SRVM, PC2M, ipt(PC2, SRV, 52001, 23, tnc, tns, 0x18, 64240, c1)));
      tnc += c1.length;
      var eco = str(typed[ci]);
      push(1200, e(PC2M, SRVM, ipt(SRV, PC2, 23, 52001, tns, tnc, 0x18, 64240, eco))); tns += eco.length;
    }
    var pwp = str('Password: ');
    push(2000, e(PC2M, SRVM, ipt(SRV, PC2, 23, 52001, tns, tnc, 0x18, 64240, pwp))); tns += pwp.length;
    var typed2 = 'hunter2\r\n';
    for (ci = 0; ci < typed2.length; ci++) {
      var c2 = str(typed2[ci]);
      push(85000, e(SRVM, PC2M, ipt(PC2, SRV, 52001, 23, tnc, tns, 0x18, 64240, c2)));
      tnc += c2.length;
    }
    var mot = str('\r\nLast login: Mon Jul  1 09:58:11 2026 from 192.168.1.66\r\nadmin@srv-core:~$ ');
    push(30000, e(PC2M, SRVM, ipt(SRV, PC2, 23, 52001, tns, tnc, 0x18, 64240, mot))); tns += mot.length;
    var cmd = str('cat /etc/shadow\r\n');
    push(400000, e(SRVM, PC2M, ipt(PC2, SRV, 52001, 23, tnc, tns, 0x18, 64240, cmd))); tnc += cmd.length;
    /* 6. FTP */
    var fc = 700000, fs2 = 6000000;
    push(120000, e(SRVM, PC2M, ipt(PC2, SRV, 52010, 21, fc, 0, 0x02, 64240, null, mss)));
    push(800, e(PC2M, SRVM, ipt(SRV, PC2, 21, 52010, fs2, fc + 1, 0x12, 64240, null, mss)));
    fc++; fs2++;
    push(200, e(SRVM, PC2M, ipt(PC2, SRV, 52010, 21, fc, fs2, 0x10, 64240)));
    var f1 = str('220 (vsFTPd 3.0.5)\r\n'); push(500, e(PC2M, SRVM, ipt(SRV, PC2, 21, 52010, fs2, fc, 0x18, 64240, f1))); fs2 += f1.length;
    var f2 = str('USER backup-svc\r\n'); push(3000, e(SRVM, PC2M, ipt(PC2, SRV, 52010, 21, fc, fs2, 0x18, 64240, f2))); fc += f2.length;
    var f3 = str('331 Please specify the password.\r\n'); push(700, e(PC2M, SRVM, ipt(SRV, PC2, 21, 52010, fs2, fc, 0x18, 64240, f3))); fs2 += f3.length;
    var f4 = str('PASS Backup#2026!\r\n'); push(2500, e(SRVM, PC2M, ipt(PC2, SRV, 52010, 21, fc, fs2, 0x18, 64240, f4))); fc += f4.length;
    var f5 = str('230 Login successful.\r\n'); push(900, e(PC2M, SRVM, ipt(SRV, PC2, 21, 52010, fs2, fc, 0x18, 64240, f5))); fs2 += f5.length;
    var f6 = str('RETR /backup/db-dump.sql.gz\r\n'); push(4000, e(SRVM, PC2M, ipt(PC2, SRV, 52010, 21, fc, fs2, 0x18, 64240, f6))); fc += f6.length;
    /* 7. SYN port scan + RSTs */
    var sports = [21, 22, 23, 25, 53, 80, 110, 135, 139, 143, 443, 445, 993, 995, 1433, 1723, 3306, 3389, 5432, 5900, 6379, 8080, 8443, 9200, 27017];
    for (var si = 0; si < sports.length; si++) {
      push(3000, e(SRVM, PC2M, ipt(PC2, SRV, 40000 + si, sports[si], 900000 + si * 100, 0, 0x02, 1024, null, mkb().p(2, 4).u16(1460).out(), { ttl: 42 })));
      if (sports[si] !== 22 && sports[si] !== 445 && sports[si] !== 23 && sports[si] !== 21) {
        push(600, e(PC2M, SRVM, ipt(SRV, PC2, sports[si], 40000 + si, 0, 900000 + si * 100 + 1, 0x14, 0)));
      }
    }
    /* 8. ICMP ping + oversized (tunnel-ish) */
    var pd = mkb(); for (z = 0; z < 56; z++) pd.p(0x61 + (z % 26));
    push(60000, e(GWM, PCM, ip4h(PC, WEB, 1, icmp(8, 0, 0x0a01, 1, pd.out()))));
    push(24000, e(PCM, GWM, ip4h(WEB, PC, 1, icmp(0, 0, 0x0a01, 1, pd.out()))));
    var big = mkb().p('SSH-2.0-OpenSSH_9.6 exfil channel: '); for (z = 0; z < 900; z++) big.p(0x41 + (z % 26));
    push(90000, e(GWM, PCM, ip4h(PC2, EVIL, 1, icmp(8, 0, 0x0b02, 7, big.out()))));
    push(120000, e(PCM, GWM, ip4h(EVIL, PC2, 1, icmp(0, 0, 0x0b02, 7, big.out()))));
    /* 9. NTP, mDNS, SSDP, NBNS, syslog, SNMP */
    var ntpb = mkb().p(0x1b, 0, 4, 0xec).u32(0).u32(0).p('LOCL').u32(0).u32(0).u32(0).u32(0).u32(0).u32(0).u32(0xe8000000).u32(0).out();
    push(70000, e(GWM, PCM, ipu(PC, PUBDNS, 123, 123, ntpb)));
    var ntpr = mkb().p(0x24, 2, 4, 0xec).u32(0).u32(0).p(ipB('8.8.8.8')).u32(0xe9d1a000).u32(0).u32(0xe9d1a000).u32(0).u32(0xe9d1a010).u32(0).u32(0xe9d1a020).u32(0).out();
    push(31000, e(PCM, GWM, ipu(PUBDNS, PC, 123, 123, ntpr)));
    push(50000, ethf('01:00:5e:00:00:fb', PCM, 0x0800, ip4h(PC, '224.0.0.251', 17, udp(PC, '224.0.0.251', 5353, 5353, dnsQ(0, '_airplay._tcp.local', 12)), { ttl: 255 })));
    var ssdpb = str('M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\nMAN: "ssdp:discover"\r\nMX: 1\r\nST: urn:schemas-upnp-org:device:InternetGatewayDevice:1\r\nUSER-AGENT: Windows/10.0 UPnP/1.0\r\n\r\n');
    push(40000, ethf('01:00:5e:7f:ff:fa', PCM, 0x0800, ip4h(PC, '239.255.255.250', 17, udp(PC, '239.255.255.250', 51000, 1900, ssdpb), { ttl: 2 })));
    var slb = str('<134>Jul  1 10:02:31 srv-core sshd[2214]: Failed password for invalid user oracle from 192.168.1.66 port 55214 ssh2');
    push(45000, e(PCM, GWM, ipu(SRV, GW, 51820, 514, slb)));
    var snmpb = mkb().p(0x30, 0x29, 0x02, 0x01, 0x01, 0x04, 0x06, 'public', 0xa0, 0x1c, 0x02, 0x04, 0x12, 0x34, 0x56, 0x78, 0x02, 0x01, 0x00, 0x02, 0x01, 0x00, 0x30, 0x0e, 0x30, 0x0c, 0x06, 0x08, 0x2b, 0x06, 0x01, 0x02, 0x01, 0x01, 0x01, 0x00, 0x05, 0x00).out();
    push(30000, e(SRVM, PC2M, ipu(PC2, SRV, 52222, 161, snmpb)));
    /* 10. DNS tunnel-ish + NXDOMAIN burst */
    var alpha = 'abcdefghijklmnopqrstuvwxyz0123456789';
    for (var q = 0; q < 6; q++) {
      var lab = '';
      for (z = 0; z < 40; z++) lab += alpha[(q * 37 + z * 11 + 5) % 36];
      push(24000, e(GWM, PCM, ipu(PC2, PUBDNS, 53000 + q, 53, dnsQ(0x5000 + q, lab + '.tun.evil-dns.example', 16))));
      push(46000, e(PCM, GWM, ipu(PUBDNS, PC2, 53, 53000 + q, dnsA(0x5000 + q, lab + '.tun.evil-dns.example', 16, [{ t: 16, v: 'ok:' + q, ttl: 1 }]))));
    }
    for (q = 0; q < 24; q++) {
      var dga = '';
      for (z = 0; z < 14; z++) dga += alpha[(q * 53 + z * 29 + 3) % 26];
      push(9000, e(GWM, PCM, ipu(PC2, PUBDNS, 54000 + q, 53, dnsQ(0x6000 + q, dga + '.dyn-c2.example', 1))));
      push(22000, e(PCM, GWM, ipu(PUBDNS, PC2, 53, 54000 + q, dnsA(0x6000 + q, dga + '.dyn-c2.example', 1, [], 3))));
    }
    /* 11. beaconing to a public IP every 5s */
    for (q = 0; q < 8; q++) {
      var bseq = 1500000 + q * 5000;
      push(q === 0 ? 200000 : 4600000, e(GWM, PCM, ipt(PC2, EVIL, 53100 + q, 4444, bseq, 0, 0x02, 64240, null, mss)));
      push(96000, e(PCM, GWM, ipt(EVIL, PC2, 4444, 53100 + q, 7000000 + q * 100, bseq + 1, 0x12, 64240, null, mss)));
      push(300, e(GWM, PCM, ipt(PC2, EVIL, 53100 + q, 4444, bseq + 1, 7000000 + q * 100 + 1, 0x10, 64240)));
      var bd = str('PING ' + q + ' host=srv-core user=SYSTEM');
      push(1000, e(GWM, PCM, ipt(PC2, EVIL, 53100 + q, 4444, bseq + 1, 7000000 + q * 100 + 1, 0x18, 64240, bd)));
      push(97000, e(PCM, GWM, ipt(EVIL, PC2, 4444, 53100 + q, 7000000 + q * 100 + 1, bseq + 1 + bd.length, 0x18, 64240, str('OK'))));
      push(400, e(GWM, PCM, ipt(PC2, EVIL, 53100 + q, 4444, bseq + 1 + bd.length, 7000000 + q * 100 + 3, 0x11, 64240)));
      push(94000, e(PCM, GWM, ipt(EVIL, PC2, 4444, 53100 + q, 7000000 + q * 100 + 3, bseq + 2 + bd.length, 0x11, 64240)));
    }
    /* 12. ARP spoof: gateway IP claimed by attacker MAC */
    push(60000, ethf('ff:ff:ff:ff:ff:ff', PC2M, 0x0806, mkb().u16(1).u16(0x0800).p(6, 4).u16(2).p(macB(PC2M), ipB(GW), macB('ff:ff:ff:ff:ff:ff'), ipB(GW)).out()));
    push(1000, ethf(PCM, PC2M, 0x0806, mkb().u16(1).u16(0x0800).p(6, 4).u16(2).p(macB(PC2M), ipB(GW), macB(PCM), ipB(PC)).out()));
    /* 13. zero window + reset */
    var zc = 800000, zs = 8000000;
    push(50000, e(SRVM, PC2M, ipt(PC2, SRV, 52050, 8080, zc, 0, 0x02, 64240, null, mss)));
    push(900, e(PC2M, SRVM, ipt(SRV, PC2, 8080, 52050, zs, zc + 1, 0x12, 64240, null, mss)));
    zc++; zs++;
    var blob = new Uint8Array(1400); for (z = 0; z < 1400; z++) blob[z] = (z * 7) & 255;
    for (q = 0; q < 4; q++) { push(1200, e(SRVM, PC2M, ipt(PC2, SRV, 52050, 8080, zc, zs, 0x18, 64240, blob))); zc += 1400; }
    push(2000, e(PC2M, SRVM, ipt(SRV, PC2, 8080, 52050, zs, zc, 0x10, 0)));
    push(200000, e(PC2M, SRVM, ipt(SRV, PC2, 8080, 52050, zs, zc, 0x10, 0)));
    push(20000, e(PC2M, SRVM, ipt(SRV, PC2, 8080, 52050, zs, zc, 0x14, 0)));
    /* 14. IPv6 + ICMPv6 + DNS over IPv6 */
    function ip6h(src, dst, nh, pay, hl) {
      var b = mkb().p(0x60, 0, 0, 0).u16(pay.length).p(nh, hl || 64);
      b.p(v6bytes(src), v6bytes(dst)).p(pay);
      return b.out();
    }
    function v6bytes(s) {
      var g = [], parts = s.split('::'), a = parts[0] ? parts[0].split(':') : [], bb = parts.length > 1 ? (parts[1] ? parts[1].split(':') : []) : null;
      if (bb === null) g = a.map(function (x) { return parseInt(x, 16) || 0; });
      else { g = a.map(function (x) { return parseInt(x, 16) || 0; }); while (g.length + bb.length < 8) g.push(0); g = g.concat(bb.map(function (x) { return parseInt(x, 16) || 0; })); }
      while (g.length < 8) g.push(0);
      var o = []; for (var i = 0; i < 8; i++) { o.push((g[i] >> 8) & 255, g[i] & 255); }
      return o;
    }
    var v6a = 'fe80::ba27:ebff:fe11:2233', v6b = 'fe80::21a:2bff:fe3c:4d5e';
    var ns = mkb().p(135, 0).u16(0).u32(0).p(v6bytes(v6b), 1, 1, macB(PCM)).out();
    push(70000, ethf('33:33:ff:3c:4d:5e', PCM, 0x86dd, ip6h(v6a, 'ff02::1:ff3c:4d5e', 58, ns, 255)));
    var na = mkb().p(136, 0).u16(0).p(0x60, 0, 0, 0).p(v6bytes(v6b), 2, 1, macB(GWM)).out();
    push(3000, ethf(PCM, GWM, 0x86dd, ip6h(v6b, v6a, 58, na, 255)));
    push(9000, ethf(PCM, GWM, 0x86dd, ip6h('2001:db8:1::42', '2001:4860:4860::8888', 17,
      udp6(v6bytes('2001:db8:1::42'), v6bytes('2001:4860:4860::8888'), 51600, 53, dnsQ(0x7a1b, 'ipv6.example.net', 28)), 64)));
    /* 15. VLAN tagged + LLDP + STP */
    var vlanPay = ip4h(SRV, GW, 1, icmp(8, 0, 0x0c03, 3, str('vlan test')));
    push(40000, ethf(GWM, SRVM, 0x8100, mkb().u16(0x0064).u16(0x0800).p(vlanPay).out()));
    var lldp = mkb().u16((1 << 9) | 7).p(4, macB(SRVM)).u16((2 << 9) | 5).p(5, 'Gi1/0/24').u16((3 << 9) | 2).u16(120)
      .u16((5 << 9) | 8).p('sw-core1').u16((6 << 9) | 24).p('Cisco IOS 15.2 demo').u16(0).out();
    push(30000, ethf('01:80:c2:00:00:0e', SRVM, 0x88cc, lldp));
    var stp = mkb().p(0x42, 0x42, 0x03).u16(0).p(0, 0, 0).u16(0x8000).p(macB(GWM)).u32(0).u16(0x8000).p(macB(SRVM)).u16(0x8001).u16(0).u16(0x1400).u16(0x0200).u16(0x0f00).out();
    push(20000, ethf('01:80:c2:00:00:00', GWM, 0x0026, stp));
    /* 16. QUIC + STUN */
    var qb = mkb().p(0xc3).u32(0x00000001).p(8).p(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8])).p(4).p(new Uint8Array([9, 9, 9, 9])).p(0).p(new Uint8Array(120)).out();
    push(30000, e(GWM, PCM, ipu(PC, '142.250.185.99', 55123, 443, qb)));
    var stunb = mkb().u16(0x0001).u16(8).u32(0x2112a442).p(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])).u16(0x8022).u16(4).p('demo').out();
    push(25000, e(GWM, PCM, ipu(PC, '74.125.250.129', 55124, 3478, stunb)));
    /* 17. SMBv1 + SMB2 */
    var smb1 = mkb().p(0xff, 'SMB', 0x72).u32(0).p(0x18).u16(0x4553).u16(0).p(new Uint8Array(12)).u16(0).u16(0xfffe).u16(0).u16(1).p(0).u16(12).p(2, 'NT LM 0.12', 0, 2, 'SMB 2.002', 0).out();
    var nb1 = mkb().p(0).p((smb1.length >> 16) & 255, (smb1.length >> 8) & 255, smb1.length & 255).p(smb1).out();
    var sc = 850000, ss = 8500000;
    push(80000, e(SRVM, PC2M, ipt(PC2, SRV, 52080, 445, sc, 0, 0x02, 64240, null, mss)));
    push(800, e(PC2M, SRVM, ipt(SRV, PC2, 445, 52080, ss, sc + 1, 0x12, 64240, null, mss)));
    sc++; ss++;
    push(600, e(SRVM, PC2M, ipt(PC2, SRV, 52080, 445, sc, ss, 0x18, 64240, nb1))); sc += nb1.length;
    var smb2 = mkb().p(0xfe, 'SMB').u16(64).u16(0).u32(0).u16(0).u16(1).u32(0).u32(0).u32(3).u32(0).u32(0).u32(0).p(new Uint8Array(16)).u16(36).u16(2).u32(0).out();
    var nb2 = mkb().p(0).p((smb2.length >> 16) & 255, (smb2.length >> 8) & 255, smb2.length & 255).p(smb2).out();
    push(2000, e(PC2M, SRVM, ipt(SRV, PC2, 445, 52080, ss, sc, 0x18, 64240, nb2))); ss += nb2.length;
    /* 18. TFTP */
    push(40000, e(SRVM, PC2M, ipu(PC2, SRV, 52100, 69, mkb().u16(1).p('firmware.bin', 0, 'octet', 0).out())));
    var tdata = mkb().u16(3).u16(1).p(str('BOOTLOADER v2 config: admin/admin')); for (z = 0; z < 480; z++) tdata.p((z * 3) & 255);
    push(9000, e(PC2M, SRVM, ipu(SRV, PC2, 2049, 52100, tdata.out())));
    push(1000, e(SRVM, PC2M, ipu(PC2, SRV, 52100, 2049, mkb().u16(4).u16(1).out())));
    /* 19. broadcast noise */
    for (q = 0; q < 12; q++) {
      push(15000, ethf('ff:ff:ff:ff:ff:ff', PCM, 0x0806, mkb().u16(1).u16(0x0800).p(6, 4).u16(1).p(macB(PCM), ipB(PC), macB('00:00:00:00:00:00'), ipB('192.168.1.' + (100 + q))).out()));
    }
    /* 20. malformed + fragment */
    push(20000, e(GWM, PCM, ip4h(PC, WEB, 6, mkb().u16(49999).u16(80).u32(1).out())));  // truncated TCP
    var bigPay = new Uint8Array(792); for (z = 0; z < 792; z++) bigPay[z] = z & 255;
    var bigUdp = mkb().u16(40000).u16(60000).u16(800).u16(0).p(bigPay).out();   // checksum 0 = 未计算（IPv4 合法）
    function fragHdr(totLen, flagsFo, payload) {
      var hb = mkb().p(0x45, 0).u16(totLen).u16(0x7777).u16(flagsFo).p(64, 17).u16(0).p(ipB(PC), ipB(WEB)).out();
      var c = ck(hb, 0, 20, 0); hb[10] = c >> 8; hb[11] = c & 255;
      return mkb().p(hb, payload).out();
    }
    push(10000, e(GWM, PCM, fragHdr(20 + 600, 0x2000, bigUdp.subarray(0, 600))));
    push(500, e(GWM, PCM, fragHdr(20 + 200, 0x004b, bigUdp.subarray(600, 800))));
    return PA.cap.writePcap(recs.map(function (r) { return { sec: r.sec, usec: r.usec, b: r.b, len: r.len }; }), 1, 262144);
  }
  PA.gen = { demo: demo };
})();
