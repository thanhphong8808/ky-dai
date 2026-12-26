/** Lưu trên máy người dùng. Mọi thao tác đều có thể thất bại (chế độ riêng tư, hết chỗ) nên luôn có phương án dự phòng trong bộ nhớ. */
const memory = new Map<string, string>();
const PREFIX = 'kydai.';

export function load<T>(key: string, fallback: T): T {
  let raw: string | null | undefined;
  try {
    raw = localStorage.getItem(PREFIX + key);
  } catch {
    raw = memory.get(key);
  }
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown): void {
  const raw = JSON.stringify(value);
  memory.set(key, raw);
  try {
    localStorage.setItem(PREFIX + key, raw);
  } catch {
    /* đã giữ trong bộ nhớ */
  }
}

export function remove(key: string): void {
  memory.delete(key);
  try {
    localStorage.removeItem(PREFIX + key);
  } catch {
    /* không có gì để xóa */
  }
}
