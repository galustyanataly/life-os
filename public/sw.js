const SHELL_ALLOWLIST = ["./", "./index.html", "./manifest.webmanifest", "./robots.txt"];
const SENSITIVE_DENY_PATTERNS = [
  /oauth/i,
  /token/i,
  /auth/i,
  /vault/i,
  /sync/i,
  /snapshot/i,
  /backup/i,
  /googleapis\.com\/drive/i,
  /generativelanguage\.googleapis\.com/i,
];
export function isSensitiveRequest(u) {
  return SENSITIVE_DENY_PATTERNS.some((p) => p.test(u));
}
export function isShellAssetAllowed(p) {
  return SHELL_ALLOWLIST.includes(p) || /^\.\/assets\/[A-Za-z0-9._-]+\.(js|css|woff2?)$/i.test(p);
}
