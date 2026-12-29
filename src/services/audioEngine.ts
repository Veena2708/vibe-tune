import type { Song } from '../types';
import { clampPosition, isLocalAudioUrl } from './playbackPolicy.ts';

export interface PlaybackCallbacks {
  onTime: (seconds: number) => void;
  onEnded: () => void;
  onPlaying: (playing: boolean) => void;
  onDuration: (seconds: number) => void;
  onError: (message: string) => void;
}

export class AudioEngine {
  private audioCtx: AudioContext | null = null;
  private gainNode: GainNode | null = null;
  private audioElement: HTMLAudioElement | null = null;
  private masterVolume = 0.85;
  private playing = false;
  private currentSong: Song | null = null;
  private callbacks: PlaybackCallbacks | null = null;
  private synthTimer: number | null = null;
  private timer: number | null = null;
  private voices = new Set<OscillatorNode>();
  private playbackTime = 0;
  private startedAt = 0;
  private duration = 0;
  private generation = 0;
  private resumeAttempt = 0;

  private async initCtx() {
    if (!this.audioCtx) {
      const AudioCtxClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.audioCtx = new AudioCtxClass();
      this.gainNode = this.audioCtx.createGain();
      this.gainNode.gain.value = this.masterVolume;
      this.gainNode.connect(this.audioCtx.destination);
    }
    if (this.audioCtx.state === 'suspended') await this.audioCtx.resume();
  }

  public setVolume(vol: number) {
    if (!Number.isFinite(vol)) return;
    this.masterVolume = Math.max(0, Math.min(1, vol));
    if (this.audioElement) this.audioElement.volume = this.masterVolume;
    if (this.gainNode && this.audioCtx) {
      const now = this.audioCtx.currentTime;
      this.gainNode.gain.cancelScheduledValues(now);
      this.gainNode.gain.setValueAtTime(this.masterVolume, now);
    }
  }

  public hasTrack(id: string) { return this.currentSong?.id === id; }

  public async playTrack(song: Song, callbacks: PlaybackCallbacks, fadeIn = false) {
    this.stop();
    const generation = this.generation;
    this.currentSong = song;
    this.callbacks = callbacks;
    this.duration = song.duration;
    this.playbackTime = 0;
    if (song.isLocal) {
      if (!isLocalAudioUrl(song.audioUrl)) {
        callbacks.onError('Local audio is no longer available.');
        return;
      }
      const media = new Audio(song.audioUrl);
      this.audioElement = media;
      media.volume = this.masterVolume;
      media.preload = 'metadata';
      media.onloadedmetadata = () => {
        if (this.generation !== generation || !Number.isFinite(media.duration)) return;
        this.duration = media.duration;
        callbacks.onDuration(media.duration);
      };
      media.ontimeupdate = () => {
        if (this.generation === generation) callbacks.onTime(media.currentTime);
      };
      media.onended = () => {
        if (this.generation !== generation) return;
        this.playing = false;
        callbacks.onPlaying(false);
        callbacks.onEnded();
      };
      media.onerror = () => {
        if (this.generation !== generation || !this.currentSong) return;
        this.playing = false;
        callbacks.onPlaying(false);
        callbacks.onError('The local file could not be decoded by this browser.');
      };
      await this.resume(false);
    } else {
      // The original catalogue uses its existing procedural demo tones.
      // Intentionally do not download audio from third-party streaming URLs.
      await this.resume(fadeIn);
    }
  }

  public pause() {
    this.resumeAttempt++;
    if (this.playing && !this.audioElement) this.playbackTime = this.position();
    this.playing = false;
    this.audioElement?.pause();
    this.stopSynth();
    this.callbacks?.onPlaying(false);
  }

  public stop() {
    this.generation++;
    this.pause();
    if (this.audioElement) {
      this.audioElement.onloadedmetadata = null;
      this.audioElement.ontimeupdate = null;
      this.audioElement.onended = null;
      this.audioElement.onerror = null;
      this.audioElement.removeAttribute('src');
      this.audioElement.load();
      this.audioElement = null;
    }
    this.currentSong = null;
    this.callbacks = null;
    this.playbackTime = 0;
    this.duration = 0;
  }

  public async resume(fadeIn = false) {
    if (!this.currentSong || this.playing) return;
    const generation = this.generation;
    const attempt = ++this.resumeAttempt;
    try {
      if (this.audioElement) {
        const media = this.audioElement;
        await media.play();
        if (this.generation !== generation || this.resumeAttempt !== attempt) { if (this.generation !== generation || !this.playing) media.pause(); return; }
        if (media.paused) return;
      } else {
        await this.initCtx();
        if (this.generation !== generation || this.resumeAttempt !== attempt) return;
        if (this.audioCtx && this.gainNode) {
          const now = this.audioCtx.currentTime;
          this.gainNode.gain.cancelScheduledValues(now);
          this.gainNode.gain.setValueAtTime(fadeIn ? 0 : this.masterVolume, now);
          if (fadeIn) this.gainNode.gain.linearRampToValueAtTime(this.masterVolume, now + 0.5);
        }
      }
      if (this.generation !== generation || this.resumeAttempt !== attempt) return;
      this.playing = true;
      this.callbacks?.onPlaying(true);
      if (!this.audioElement) {
        this.startedAt = performance.now();
        this.startSynth(this.currentSong);
        this.startTimer();
      }
    } catch {
      if (this.generation !== generation || this.resumeAttempt !== attempt) return;
      this.playing = false;
      this.callbacks?.onPlaying(false);
      this.callbacks?.onError('Playback could not start. Try Play again or choose another file.');
    }
  }

  public seek(seconds: number) {
    this.playbackTime = clampPosition(seconds, this.duration);
    this.startedAt = performance.now();
    if (this.audioElement && Number.isFinite(this.audioElement.duration)) this.audioElement.currentTime = this.playbackTime;
    this.callbacks?.onTime(this.playbackTime);
  }

  private position() {
    return clampPosition(this.playbackTime + (performance.now() - this.startedAt) / 1000, this.duration);
  }

  private startTimer() {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = window.setInterval(() => {
      if (!this.playing) return;
      const time = this.position();
      this.callbacks?.onTime(time);
      if (time >= this.duration) {
        const ended = this.callbacks?.onEnded;
        this.pause();
        ended?.();
      }
    }, 200);
  }

  private stopSynth() {
    if (this.synthTimer !== null) clearInterval(this.synthTimer);
    if (this.timer !== null) clearInterval(this.timer);
    this.synthTimer = this.timer = null;
    for (const voice of this.voices) { try { voice.stop(); } catch { /* already ended */ } }
    this.voices.clear();
  }

  private startSynth(song: Song) {
    // Existing generic procedural tone patterns provided in the original project.
    const baseFreqs = song.genre === 'Cyberpunk'
      ? [110, 164.81, 220, 329.63]
      : song.genre === 'Synthwave'
      ? [130.81, 164.81, 196.00, 246.94]
      : song.genre === 'Ambient' || song.genre === 'Neo-Classical'
      ? [174.61, 220, 261.63, 329.63]
      : [146.83, 174.61, 220, 261.63];
    const intervalMs = Math.max(800, (60 / song.bpm) * 2000);
    let step = Math.floor(this.playbackTime * 1000 / intervalMs);
    const playChordNote = () => {
      if (!this.audioCtx || !this.gainNode || !this.playing) return;
      const oscillator = this.audioCtx.createOscillator();
      const envelope = this.audioCtx.createGain();
      const filter = this.audioCtx.createBiquadFilter();
      oscillator.type = song.genre === 'Cyberpunk' ? 'sawtooth' : 'sine';
      oscillator.frequency.value = baseFreqs[step++ % baseFreqs.length];
      filter.type = 'lowpass';
      filter.frequency.value = 800 + Math.random() * 400;
      const now = this.audioCtx.currentTime;
      envelope.gain.setValueAtTime(0.001, now);
      envelope.gain.exponentialRampToValueAtTime(0.12, now + 0.4);
      envelope.gain.exponentialRampToValueAtTime(0.0001, now + 3.5);
      oscillator.connect(filter);
      filter.connect(envelope);
      envelope.connect(this.gainNode);
      this.voices.add(oscillator);
      oscillator.onended = () => {
        this.voices.delete(oscillator);
        oscillator.disconnect();
        filter.disconnect();
        envelope.disconnect();
      };
      oscillator.start(now);
      oscillator.stop(now + 3.6);
    };
    playChordNote();
    this.synthTimer = window.setInterval(playChordNote, intervalMs);
  }
}

export const audioEngine = new AudioEngine();
