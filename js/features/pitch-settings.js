import {
  ALL_PITCH_CLASSES,
  MAX_MIDI,
  MIN_MIDI,
  isSupportedMidi,
  midiToNoteName,
  normalizePitchClass,
} from '../core/music.js';

/**
 * 音域 + 音名设置共用逻辑，供各个听音功能复用。
 * 每个功能传入自己的 storageKey，因此设置天然互相独立。
 */
export function createPitchSettingsDefinition({
  storageKey,
  defaultMinMidi = 36, // C2
  defaultMaxMidi = 84, // C6
}) {
  const defaults = Object.freeze({
    minMidi: defaultMinMidi,
    maxMidi: defaultMaxMidi,
    pitchClasses: Object.freeze([...ALL_PITCH_CLASSES]),
  });

  return Object.freeze({
    storageKey,
    defaults,

    /** 返回一份可以安全改动的默认值副本。 */
    cloneDefaults() {
      return {
        minMidi: defaults.minMidi,
        maxMidi: defaults.maxMidi,
        pitchClasses: [...defaults.pitchClasses],
      };
    },

    /** 宽松读取：格式不对或结果不可出题时退回默认设置。 */
    normalize(raw) {
      const candidate = normalizePitchSettings(raw);
      if (!candidate || listCandidateMidis(candidate).length === 0) {
        return this.cloneDefaults();
      }
      return candidate;
    },

    normalizeDraft(raw) {
      return normalizePitchSettings(raw);
    },

    countCandidates(settings) {
      return listCandidateMidis(settings).length;
    },
  });
}

/**
 * 严格校验一份设置；只做结构校验，不要求当前范围一定有可用音。
 * 设置面板用这个函数保存草稿，并单独提示“范围内没有可用音”。
 */
export function normalizePitchSettings(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const { minMidi, maxMidi, pitchClasses } = raw;
  if (!isSupportedMidi(minMidi) || !isSupportedMidi(maxMidi) || minMidi > maxMidi) {
    return null;
  }
  // 上下限只能是 C0–C8 中的 C 音，其他音名不能作为边界。
  if (normalizePitchClass(minMidi) !== 0 || normalizePitchClass(maxMidi) !== 0) return null;

  if (!Array.isArray(pitchClasses) || pitchClasses.length === 0) return null;
  if (pitchClasses.some((pc) => !Number.isInteger(pc) || pc < 0 || pc > 11)) return null;

  const uniqueSorted = [...new Set(pitchClasses.map(normalizePitchClass))].sort((a, b) => a - b);
  return {
    minMidi,
    maxMidi,
    pitchClasses: uniqueSorted,
  };
}

/**
 * 把“音域 + 选中的音名”展开成真正可以出题的 MIDI 列表。
 * 音域两端都包含在内。
 */
export function listCandidateMidis(settings) {
  if (!settings) return [];
  const allowed = new Set(settings.pitchClasses);
  const min = Math.max(MIN_MIDI, settings.minMidi);
  const max = Math.min(MAX_MIDI, settings.maxMidi);
  const candidates = [];

  for (let midi = min; midi <= max; midi += 1) {
    if (allowed.has(normalizePitchClass(midi))) candidates.push(midi);
  }
  return candidates;
}

export function hasCandidates(settings) {
  return listCandidateMidis(settings).length > 0;
}

/** 把当前上下限格式化为界面上的范围文字，例如 "C2 — C6"。 */
export function formatPitchRange(settings) {
  return `${midiToNoteName(settings.minMidi)} — ${midiToNoteName(settings.maxMidi)}`;
}
