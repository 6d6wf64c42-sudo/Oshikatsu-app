export function assertImagePath(path: string): string {
  const normalized = path.replace(/\\/g, '/').replace(/^\/+/, '');
  if (
    !normalized.startsWith('images/') ||
    normalized.includes('..') ||
    normalized.includes('//') ||
    normalized.includes('\0') ||
    normalized.endsWith('/')
  ) {
    throw new Error('不正な画像パスです');
  }
  if (!/^images\/[A-Za-z0-9][A-Za-z0-9._/-]*\.(jpg|jpeg|png)$/.test(normalized)) {
    throw new Error('不正な画像パスです');
  }
  return normalized;
}
