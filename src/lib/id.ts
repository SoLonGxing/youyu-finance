/** 生成带前缀的唯一 ID；兼容非安全上下文（http 局域网访问时 randomUUID 不可用） */
export function uid(prefix = 'id'): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `${prefix}_${crypto.randomUUID()}`;
    }
  } catch {
    // 忽略，走降级方案
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}
