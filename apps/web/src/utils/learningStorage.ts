export function readLearningStorage(key: string): string | null {
  try {
    const value = window.XingceNative?.readLearningStorage?.(key);
    if (typeof value === 'string') return value;
  } catch {
    // The WebView copy remains available if the native bridge cannot be read.
  }
  return localStorage.getItem(key);
}

export function writeLearningStorage(key: string, value: string): void {
  const bridge = window.XingceNative;
  if (bridge?.writeLearningStorage) {
    if (!bridge.writeLearningStorage(key, value)) throw new Error('原生学习存档写入失败');
    try {
      localStorage.setItem(key, value);
    } catch {
      // The native write already completed.
    }
    return;
  }
  localStorage.setItem(key, value);
}

export function removeLearningStorage(key: string): void {
  const bridge = window.XingceNative;
  if (bridge?.removeLearningStorage) {
    if (!bridge.removeLearningStorage(key)) throw new Error('原生学习存档清除失败');
    try {
      localStorage.removeItem(key);
    } catch {
      // The native tombstone takes precedence.
    }
    return;
  }
  localStorage.removeItem(key);
}
