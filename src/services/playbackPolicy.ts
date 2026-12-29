export type RepeatMode = 'off' | 'all' | 'one';

export function nextIndex(length: number, index: number, repeat: RepeatMode, automatic = false): number | null {
  if (length <= 0) return null;
  if (index < 0 || index >= length) return 0;
  if (automatic && repeat === 'one') return index;
  if (index + 1 < length) return index + 1;
  return repeat === 'all' ? 0 : null;
}

export function shuffleRemaining<T>(queue: T[], index: number, random = Math.random): T[] {
  const result = [...queue];
  for (let i = result.length - 1; i > index + 1; i--) {
    const j = index + 1 + Math.floor(random() * (i - index));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function clampPosition(seconds: number, duration: number): number {
  return Number.isFinite(seconds) && Number.isFinite(duration)
    ? Math.max(0, Math.min(seconds, Math.max(0, duration))) : 0;
}

export function isLocalAudioUrl(url: string | undefined): url is string {
  return typeof url === 'string' && url.startsWith('blob:');
}
