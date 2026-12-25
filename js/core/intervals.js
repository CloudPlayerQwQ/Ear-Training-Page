/**
 * 音程选项。半音数从 0（同度）到 12（八度），正好覆盖一个八度内的全部音程。
 * 顺序与界面中答案选项的顺序一致。
 */
export const INTERVAL_OPTIONS = Object.freeze(
  [
    ['unison', '同度', 0],
    ['minor-second', '小二度', 1],
    ['major-second', '大二度', 2],
    ['minor-third', '小三度', 3],
    ['major-third', '大三度', 4],
    ['perfect-fourth', '纯四度', 5],
    ['tritone', '三全音', 6],
    ['perfect-fifth', '纯五度', 7],
    ['minor-sixth', '小六度', 8],
    ['major-sixth', '大六度', 9],
    ['minor-seventh', '小七度', 10],
    ['major-seventh', '大七度', 11],
    ['octave', '八度', 12],
  ].map(([id, label, semitones]) =>
    Object.freeze({
      id,
      label,
      semitones,
    }),
  ),
);

export const ALL_INTERVAL_SEMITONES = Object.freeze(
  INTERVAL_OPTIONS.map((option) => option.semitones),
);

const BY_SEMITONES = new Map(INTERVAL_OPTIONS.map((option) => [option.semitones, option]));

export function intervalOptionForSemitones(semitones) {
  return BY_SEMITONES.get(semitones) ?? null;
}
