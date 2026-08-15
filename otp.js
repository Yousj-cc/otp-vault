/* OTP Vault — 核心 TOTP 引擎
 * 纯原生实现，零依赖。用 Web Crypto API 做 HMAC。
 * 修复了常见 2FA 插件的算法 bug：
 *   - 支持 SHA1 / SHA256 / SHA512（不只 SHA1）
 *   - 支持 6 / 8 位验证码（不只 6 位）
 *   - 支持任意周期 period（不只 30 秒）
 *   - 从 otpauth:// 链接完整解析全部参数，不丢失
 */
'use strict';

const OTPVault = (() => {

  /* ---------- Base32 解码（RFC 4648，兼容大写/空格/填充缺失） ---------- */
  const B32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

  function base32Decode(input) {
    if (!input) return new Uint8Array(0);
    let s = String(input).toUpperCase().replace(/[\s=-]/g, '');
    let bits = 0;
    let value = 0;
    const out = [];
    for (let i = 0; i < s.length; i++) {
      const idx = B32_ALPHABET.indexOf(s[i]);
      if (idx === -1) continue;           // 跳过非法字符（如 0/1 被误写）
      value = (value << 5) | idx;
      bits += 5;
      if (bits >= 8) {
        out.push((value >>> (bits - 8)) & 0xff);
        bits -= 8;
      }
    }
    return new Uint8Array(out);
  }

  /* ---------- 十六进制工具 ---------- */
  function bytesToHex(bytes) {
    return Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
  }

  /* ---------- HMAC（Web Crypto） ---------- */
  async function hmac(algorithm, keyBytes, messageBytes) {
    const cryptoKey = await crypto.subtle.importKey(
      'raw', keyBytes,
      { name: 'HMAC', hash: algorithm },
      false, ['sign']
    );
    const sig = await crypto.subtle.sign('HMAC', cryptoKey, messageBytes);
    return new Uint8Array(sig);
  }

  /* ---------- RFC 4226 动态截断 + 生成验证码 ---------- */
  function truncateAndFormat(hmacResult, digits) {
    const offset = hmacResult[hmacResult.length - 1] & 0x0f;
    const binary =
      ((hmacResult[offset] & 0x7f) << 24) |
      ((hmacResult[offset + 1] & 0xff) << 16) |
      ((hmacResult[offset + 2] & 0xff) << 8) |
      (hmacResult[offset + 3] & 0xff);
    const otp = binary % Math.pow(10, digits);
    return otp.toString().padStart(digits, '0');
  }

  /* ---------- 生成当前 TOTP ----------
   * @param secret   base32 密钥
   * @param options  {algorithm:'SHA-1'|'SHA-256'|'SHA-512', digits:6|8, period:30}
   * @param timestamp 毫秒时间戳（默认当前时间；传参用于生成未来周期的码）
   */
  async function generate(secret, options, timestamp) {
    const algo = options.algorithm || 'SHA-1';
    const digits = options.digits || 6;
    const period = options.period || 30;
    const ts = timestamp === undefined ? Date.now() : timestamp;
    const counter = Math.floor(ts / 1000 / period);

    // counter 转 8 字节大端
    const msg = new Uint8Array(8);
    let c = counter;
    for (let i = 7; i >= 0; i--) {
      msg[i] = c & 0xff;
      c = Math.floor(c / 256);
    }

    const keyBytes = base32Decode(secret);
    const hmacResult = await hmac(algo, keyBytes, msg);
    return truncateAndFormat(hmacResult, digits);
  }

  /* ---------- 解析 otpauth:// 链接 ----------
   * 完整解析 secret / algorithm / digits / period / issuer / label。
   * 返回 null 表示不是合法 otpauth 链接。
   */
  function parseOtpAuthUrl(uri) {
    if (!uri || !uri.toLowerCase().startsWith('otpauth://')) return null;
    try {
      const u = new URL(uri);
      const type = u.hostname;               // totp 或 hotp
      const label = decodeURIComponent(u.pathname.replace(/^\//, ''));
      const params = u.searchParams;
      const secret = params.get('secret');
      if (!secret) return null;

      let issuer = params.get('issuer') || '';
      // 若 label 形如 "Issuer:account"，且未单独提供 issuer，则从 label 拆
      if (!issuer && label.includes(':')) {
        issuer = label.split(':')[0];
      }
      const account = label.includes(':') ? label.split(':').slice(1).join(':') : label;

      const algorithmRaw = (params.get('algorithm') || 'SHA1').toUpperCase();
      const algorithm = algorithmRaw === 'SHA256' ? 'SHA-256'
        : algorithmRaw === 'SHA512' ? 'SHA-512' : 'SHA-1';

      const digits = parseInt(params.get('digits') || '6', 10);
      const period = parseInt(params.get('period') || '30', 10);

      return {
        type,
        secret: secret.replace(/[\s]/g, ''),
        algorithm,
        digits: (digits === 8 ? 8 : 6),
        period: (period > 0 ? period : 30),
        issuer,
        account,
        label,
      };
    } catch (e) {
      return null;
    }
  }

  /* ---------- 计算剩余秒数 ---------- */
  function secondsRemaining(period, timestamp) {
    const ts = timestamp === undefined ? Date.now() : timestamp;
    const periodMs = (period || 30) * 1000;
    const elapsed = ts % periodMs;
    return Math.max(0, Math.ceil((periodMs - elapsed) / 1000));
  }

  return { generate, parseOtpAuthUrl, base32Decode, bytesToHex, secondsRemaining };
})();
