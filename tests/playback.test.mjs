import test from 'node:test';
import assert from 'node:assert/strict';
import { nextIndex, clampPosition, shuffleRemaining, isLocalAudioUrl } from '../src/services/playbackPolicy.ts';
import { AudioEngine } from '../src/services/audioEngine.ts';

test('auto repeat one, repeat all and stop at queue end', () => {
  assert.equal(nextIndex(3, 1, 'one', true), 1);
  assert.equal(nextIndex(3, 2, 'off', true), null);
  assert.equal(nextIndex(3, 2, 'all', true), 0);
});
test('manual next ignores repeat-one; empty queue is safe', () => {
  assert.equal(nextIndex(3, 1, 'one'), 2);
  assert.equal(nextIndex(0, 0, 'all'), null);
});
test('shuffle preserves current track and played prefix', () => {
  const shuffled = shuffleRemaining(['a', 'b', 'c', 'd', 'e'], 1, () => 0);
  assert.deepEqual(shuffled.slice(0, 2), ['a','b']);
  assert.deepEqual(shuffled.slice(2).sort(), ['c','d','e']);
});
test('seek bounds and local source restriction', () => {
  assert.equal(clampPosition(-2, 10), 0);
  assert.equal(clampPosition(15, 10), 10);
  assert.equal(clampPosition(NaN, 10), 0);
  assert.equal(isLocalAudioUrl('https://example.com/song.mp3'), false);
  assert.equal(isLocalAudioUrl('blob:local'), true);
});
test('local playback keeps callbacks, updates duration, and stops safely', async () => {
  const engine = new AudioEngine();
  let media, playing = false, ended = 0, duration, time, errors = [];
  const saved = globalThis.Audio;
  globalThis.Audio = class {
    constructor(src) { media = this; this.src = src; this.paused = true; this.duration = 12; this.currentTime = 0; }
    async play() { this.paused = false; }
    pause() { this.paused = true; }
    removeAttribute() { this.src = ''; }
    load() {}
  };
  try {
    const callbacks = {onPlaying: v => playing = v, onEnded: () => ended++, onDuration: v => duration = v, onTime: v => time = v, onError: e => errors.push(e)};
    await engine.playTrack({id:'test', isLocal:true, audioUrl:'blob:local', duration:12}, callbacks);
    assert.equal(playing,true);
    media.onloadedmetadata();
    assert.equal(duration,12);
    engine.seek(99);
    assert.equal(time,12);
    engine.pause();
    assert.equal(playing,false);
    await engine.resume();
    assert.equal(playing,true);
    media.onended();
    assert.equal(ended,1);
    engine.stop();
    assert.equal(media.src,'');
    await engine.playTrack({id:'remote', isLocal:true, audioUrl:'https://example.com/audio', duration:12}, callbacks);
    assert.equal(errors.length,1);
  } finally { globalThis.Audio = saved; }
});

test('initial procedural demo resumes context; pause cancels scheduled voices', async () => {
  const engine = new AudioEngine();
  const original = globalThis.window;
  let voicesStopped = 0;
  const gainParam = () => ({ value: 0, cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} });
  const connectable = () => ({ connect() {}, disconnect() {} });
  class FakeContext {
    state = 'suspended'; currentTime = 0; destination = {};
    async resume() { this.state = 'running'; }
    createGain() { return {...connectable(), gain:gainParam()}; }
    createBiquadFilter() { return {...connectable(), frequency:gainParam()}; }
    createOscillator() { return {...connectable(), frequency:gainParam(), start(){}, stop(){voicesStopped++;}}; }
  }
  globalThis.window = {AudioContext: FakeContext, setInterval};
  try {
    const states=[];
    await engine.playTrack({id:'demo',duration:2,bpm:100,genre:'Ambient'},{
      onTime(){},onEnded(){},onDuration(){},onError(message){throw Error(message);},
      onPlaying(value){states.push(value);}
    },true);
    assert.equal(states.at(-1),true);
    const before = voicesStopped;
    engine.setVolume(0);
    engine.pause();
    assert.equal(states.at(-1),false);
    assert.ok(voicesStopped > before);
  } finally { engine.stop(); globalThis.window = original; }
});
