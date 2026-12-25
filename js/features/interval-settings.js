import {
  ALL_INTERVAL_SEMITONES,
  INTERVAL_OPTIONS,
} from '../core/intervals.js';
import {
  MAX_MIDI,
  MIN_MIDI,
  isSupportedMidi,
  normalizePitchClass,
} from '../core/music.js';

/**
 * 音程训练设置：音域上下限（只能是 C0–C8 的 C 音）+ 随机出现的音程半音数。
 * 音域同时限制第一个音与第二个音，两个音都必须落在范围内。
 */
export function createIntervalSettingsDefinition({
  storageKey,
  defaultMinMidi = 36, // C2
  defaultMaxMidi = 84, // C6
}) {
  const defaults = Object.freeze({
    minMidi: defaultMinMidi,
    maxMidi: defaultMaxMidi,
    intervalTypes: Object.freeze([...ALL_INTERVAL_SEMITONES]),
  });

  return Object.freeze({
    storageKey,
    defaults,

    cloneDefaults() {
      return {
        minMidi: defaults.minMidi,
        maxMidi: defaults.maxMidi,
        intervalTypes: [...defaults.intervalTypes],
      };
    },

    /** 宽松读取：格式不对或没有任何合法音程组合时退回默认设置。 */
    normalize(raw) {
      const candidate = normalizeIntervalSettings(raw);
      if (!candidate || countIntervalCandidates(candidate) === 0) {
        return this.cloneDefaults();
      }
      return candidate;
    },

    normalizeDraft(raw) {
      return normalizeIntervalSettings(raw);
    },

    countCandidates(settings) {
      return countIntervalCandidates(settings);
    },
  });
}

/**
 * 严格校验音程设置：上下限必须是 C 音，音程种类非空且都在 0–12 半音。
 * 这里只验证结构，不要求“当前音域里一定存在可用组合”。
 */
export function normalizeIntervalSettings(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const { minMidi, maxMidi, intervalTypes } = raw;
  if (!isSupportedMidi(minMidi) || !isSupportedMidi(maxMidi) || minMidi > maxMidi) {
    return null;
  }
  if (normalizePitchClass(minMidi) !== 0 || normalizePitchClass(maxMidi) !== 0) return null;

  if (!Array.isArray(intervalTypes) || intervalTypes.length === 0) return null;
  if (
    intervalTypes.some(
      (semitones) =>
        !Number.isInteger(semitones) ||
        semitones < 0 ||
        semitones > 12 ||
        !INTERVAL_OPTIONS.some((option) => option.semitones === semitones),
    )
  ) {
    return null;
  }

  const uniqueSorted = [...new Set(intervalTypes)].sort((a, b) => a - b);
  return {
    minMidi,
    maxMidi,
    intervalTypes: uniqueSorted,
  };
}

/**
 * 枚举当前设置下所有合法的 (第一个音, 第二个音) 组合。
 * 第二个音 = 第一个音 + 所选音程的半音数，且不超过 maxMidi。
 * 对同度来说两个音相同；所有组合都保证两个音落在 [minMidi, maxMidi] 内。
 */
export function listIntervalCandidates(settings) {
  if (!settings || !Array.isArray(settings.intervalTypes)) return [];

  const min = Math.max(MIN_MIDI, settings.minMidi);
  const max = Math.min(MAX_MIDI, settings.maxMidi);
  if (min > max) return [];

  const semitonesList = [...new Set(settings.intervalTypes)].sort((a, b) => a - b);
  const candidates = [];

  for (const semitones of semitonesList) {
    if (!Number.isInteger(semitones) || semitones < 0 || semitones > 12) continue;
    for (let firstMidi = min; firstMidi + semitones <= max; firstMidi += 1) {
      candidates.push({
        firstMidi,
        secondMidi: firstMidi + semitones,
        semitones,
      });
    }
  }

  return candidates;
}

export function countIntervalCandidates(settings) {
  return listIntervalCandidates(settings).length;
}

/** 某个音程在目前音域内是否至少存在一组可出的高低音。 */
export function hasIntervalCandidate(settings, semitones) {
  if (!settings || !Number.isInteger(semitones) || semitones < 0 || semitones > 12) {
    return false;
  }
  const min = Math.max(MIN_MIDI, settings.minMidi);
  const max = Math.min(MAX_MIDI, settings.maxMidi);
  return min + semitones <= max;
}
