/**
 * 十二平均律基础工具。
 * 音高统一用 MIDI 编号表示：A4 = 69 = 440 Hz，C4 = 60。
 */

export const A4_MIDI = 69;
export const A4_FREQUENCY = 440;
export const MIN_MIDI = 12; // C0
export const MAX_MIDI = 108; // C8

/**
 * 选项顺序与界面一致：C, bD, D, bE, E, F, bG, G, bA, A, bB, B。
 * “b” 表示降号，例如 bD 即 D♭。
 */
export const PITCH_OPTIONS = Object.freeze(
  [
    ['C', 0],
    ['bD', 1],
    ['D', 2],
    ['bE', 3],
    ['E', 4],
    ['F', 5],
    ['bG', 6],
    ['G', 7],
    ['bA', 8],
    ['A', 9],
    ['bB', 10],
    ['B', 11],
  ].map(([label, pc]) =>
    Object.freeze({
      id: label,
      label,
      pc,
    }),
  ),
);

const PITCH_OPTION_BY_PC = new Map(PITCH_OPTIONS.map((option) => [option.pc, option]));
const PITCH_OPTION_BY_ID = new Map(PITCH_OPTIONS.map((option) => [option.id, option]));

export const ALL_PITCH_CLASSES = Object.freeze(PITCH_OPTIONS.map((option) => option.pc));

/** 把一个整数规范到 0–11 的音级。 */
export function normalizePitchClass(value) {
  return ((value % 12) + 12) % 12;
}

/** 取得某个 MIDI 音高的音级选项。 */
export function pitchOptionForMidi(midi) {
  return PITCH_OPTION_BY_PC.get(normalizePitchClass(midi));
}

/** 根据音名（C / bD / …）取得选项。 */
export function pitchOptionForId(id) {
  return PITCH_OPTION_BY_ID.get(id) ?? null;
}

/** 取得某个 MIDI 音高的八度编号（C4 = 第 4 八度）。 */
export function octaveForMidi(midi) {
  return Math.floor(midi / 12) - 1;
}

/**
 * 把 MIDI 编号转成带八度的音名，例如 61 -> "bD4"。
 * 全站统一使用降号音名，和选项中的 bD、bE 等保持一致。
 */
export function midiToNoteName(midi) {
  const option = pitchOptionForMidi(midi);
  return `${option.label}${octaveForMidi(midi)}`;
}

/** 十二平均律频率公式：f = 440 × 2^((m - 69) / 12)。 */
export function frequencyFromMidi(midi) {
  return A4_FREQUENCY * 2 ** ((midi - A4_MIDI) / 12);
}

export function isSupportedMidi(midi) {
  return Number.isInteger(midi) && midi >= MIN_MIDI && midi <= MAX_MIDI;
}

/** 供设置面板使用的全部音高，从 C0 到 C8（包含边界）。 */
export function listRangePitches() {
  return Array.from({ length: MAX_MIDI - MIN_MIDI + 1 }, (_, index) => {
    const midi = MIN_MIDI + index;
    return {
      midi,
      noteName: midiToNoteName(midi),
      pitchClass: normalizePitchClass(midi),
    };
  });
}

/**
 * 设置面板可选的上下限音：只能选 C，从 C0 到 C8，共 9 个。
 * C2 对应 MIDI 36，C8 对应 MIDI 108。
 */
export function listRangeBoundaryPitches() {
  return listRangePitches().filter((pitch) => pitch.pitchClass === 0);
}
