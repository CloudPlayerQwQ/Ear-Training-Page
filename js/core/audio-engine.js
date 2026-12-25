import { frequencyFromMidi } from './music.js';

const DEFAULT_GAP_SECONDS = 0.25;
const LEAD_IN_SECONDS = 0.04;
const ATTACK_SECONDS = 0.03;
const RELEASE_SECONDS = 0.055;
const DEFAULT_PEAK = 0.24;

/**
 * 正弦波音频引擎。
 * - 每个音都由独立 OscillatorNode 产生，间隔与时长在音频时钟上精确调度。
 * - 带极短的淡入淡出，避免起音、收音时的爆鸣。
 * - play() 永远 resolve；被 stop() 打断时返回 { cancelled: true }。
 */
export class AudioEngine {
  constructor() {
    this._context = null;
    this._active = null;
    this._token = 0;
  }

  get supported() {
    return (
      typeof globalThis.AudioContext === 'function' ||
      typeof globalThis.webkitAudioContext === 'function'
    );
  }

  get isPlaying() {
    return Boolean(this._active);
  }

  _getContext() {
    if (this._context) return this._context;
    const AudioContextClass = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!AudioContextClass) throw new Error('此浏览器不支持 Web Audio');
    this._context = new AudioContextClass({ latencyHint: 'interactive' });
    return this._context;
  }

  stop() {
    this._token += 1;
    const active = this._active;
    if (!active) return;

    this._active = null;
    this._dispose(active);
    active.onUpdate({
      type: 'stop',
      activeIndex: -1,
      elapsed: 0,
      totalDuration: active.totalDuration,
      progress: 0,
    });
    active.resolve?.({ cancelled: true });
  }

  /**
   * 顺序播放一组 { midi, duration, gain?, waveform? }。
   * onUpdate 会收到 start / progress / finish / stop / error。
   */
  async play(notes, { gap = DEFAULT_GAP_SECONDS, onUpdate = () => {} } = {}) {
    if (!Array.isArray(notes) || notes.length === 0) {
      return { cancelled: true };
    }

    this.stop();
    const token = this._token;

    let context;
    try {
      context = this._getContext();
      if (context.state === 'suspended') await context.resume();
    } catch (error) {
      onUpdate({ type: 'error', error });
      return { error };
    }

    // 等待用户授权音频期间，可能已经退出了训练或开始播下一段。
    if (token !== this._token) return { cancelled: true };

    if (context.state !== 'running') {
      const error = new Error('浏览器暂时不允许播放声音，请再点一次播放按钮');
      onUpdate({ type: 'error', error });
      return { error };
    }

    const startAt = context.currentTime + LEAD_IN_SECONDS;
    let cursor = startAt;
    let master = null;
    const sources = [];
    const timeline = [];

    try {
      master = context.createGain();
      master.gain.value = 0.85;
      master.connect(context.destination);

      notes.forEach((note, index) => {
        const duration = Number(note.duration);
        if (!Number.isFinite(note.midi) || !Number.isFinite(duration) || duration <= 0) {
          throw new Error('无效的音符数据');
        }

        const oscillator = context.createOscillator();
        const envelope = context.createGain();
        const attack = Math.min(ATTACK_SECONDS, duration * 0.2);
        const release = Math.min(RELEASE_SECONDS, duration * 0.25);
        const releaseStart = Math.max(cursor + attack, cursor + duration - release);
        const peak = Math.min(0.4, Math.max(0.001, note.gain ?? DEFAULT_PEAK));
        const relativeStart = cursor - startAt;

        oscillator.type = note.waveform ?? 'sine';
        oscillator.frequency.setValueAtTime(frequencyFromMidi(note.midi), cursor);

        envelope.gain.setValueAtTime(0, cursor);
        envelope.gain.linearRampToValueAtTime(peak, cursor + attack);
        envelope.gain.setValueAtTime(peak, releaseStart);
        envelope.gain.linearRampToValueAtTime(0, cursor + duration);

        oscillator.connect(envelope);
        envelope.connect(master);
        oscillator.start(cursor);
        oscillator.stop(cursor + duration + 0.02);

        sources.push(oscillator);
        timeline.push({
          index,
          midi: note.midi,
          start: relativeStart,
          end: relativeStart + duration,
        });

        cursor += duration + (index < notes.length - 1 ? gap : 0);
      });
    } catch (error) {
      sources.forEach((oscillator) => {
        try {
          oscillator.stop();
        } catch {
          // 已停止的振荡器无需处理。
        }
        try {
          oscillator.disconnect();
        } catch {
          // 忽略断开失败。
        }
      });
      try {
        master?.disconnect();
      } catch {
        // 忽略断开失败。
      }
      onUpdate({ type: 'error', error });
      return { error };
    }

    const totalDuration = cursor - startAt;
    const perfStart = performance.now() + LEAD_IN_SECONDS * 1000;
    const active = {
      token,
      context,
      master,
      sources,
      totalDuration,
      onUpdate,
      resolve: null,
      timer: 0,
      ticker: 0,
    };

    this._active = active;
    active.resolve = null;

    const finish = (cancelled) => {
      if (this._active !== active) return;
      this._active = null;
      this._token += 1;
      this._dispose(active);

      if (!cancelled) {
        active.onUpdate({
          type: 'finish',
          activeIndex: -1,
          elapsed: totalDuration,
          totalDuration,
          progress: 1,
        });
      }
      active.resolve?.({ cancelled });
    };

    const tick = () => {
      if (this._active !== active) return;

      const elapsed = Math.min(
        totalDuration,
        Math.max(0, (performance.now() - perfStart) / 1000),
      );
      const activeIndex = timeline.findIndex(
        (segment) => elapsed >= segment.start && elapsed < segment.end,
      );

      active.onUpdate({
        type: 'progress',
        activeIndex,
        elapsed,
        totalDuration,
        progress: totalDuration > 0 ? elapsed / totalDuration : 1,
      });

      if (elapsed < totalDuration) {
        return;
      }
      clearInterval(active.ticker);
    };

    active.onUpdate({
      type: 'start',
      activeIndex: 0,
      elapsed: 0,
      totalDuration,
      progress: 0,
    });
    // 用独立计时器驱动播放进度与听音圆高亮；页面切到后台时比 rAF 更可靠。
    active.ticker = setInterval(tick, 32);

    // 音频时钟与 performance.now() 可能有几十毫秒的偏差，留一点余量再收尾。
    active.timer = setTimeout(
      () => finish(false),
      Math.max(0, totalDuration * 1000 + LEAD_IN_SECONDS * 1000 + 30),
    );

    return await new Promise((resolve) => {
      active.resolve = resolve;
    });
  }

  _dispose(active) {
    if (!active) return;
    clearTimeout(active.timer);
    clearInterval(active.ticker);

    active.sources.forEach((oscillator) => {
      try {
        oscillator.stop();
      } catch {
        // 已经自然停止。
      }
      try {
        oscillator.disconnect();
      } catch {
        // 忽略断开失败。
      }
    });
    try {
      active.master?.disconnect();
    } catch {
      // 忽略断开失败。
    }
  }
}
