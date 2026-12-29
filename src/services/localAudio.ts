const MAX_FILE_BYTES = 100 * 1024 * 1024;

export function readLocalAudio(file: File): Promise<{ url: string; duration: number }> {
  if (!file.size || file.size > MAX_FILE_BYTES ||
      !(file.type.startsWith('audio/') || /\.(mp3|wav|ogg|flac|m4a|aac)$/i.test(file.name))) {
    return Promise.reject(new Error('Choose a nonempty audio file up to 100 MiB.'));
  }
  const url = URL.createObjectURL(file);
  return new Promise((resolve, reject) => {
    const audio = new Audio();
    let complete = false;
    const finish = (duration?: number) => {
      if (complete) return;
      complete = true;
      clearTimeout(timeout);
      audio.onloadedmetadata = audio.onerror = null;
      audio.removeAttribute('src');
      audio.load();
      if (duration !== undefined && Number.isFinite(duration) && duration > 0) resolve({ url, duration });
      else {
        URL.revokeObjectURL(url);
        reject(new Error('Unsupported or invalid audio file.'));
      }
    };
    const timeout = window.setTimeout(() => finish(), 8000);
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => finish(audio.duration);
    audio.onerror = () => finish();
    audio.src = url;
  });
}
