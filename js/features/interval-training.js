import {
  INTERVAL_OPTIONS,
  intervalOptionForSemitones,
} from '../core/intervals.js';
import { midiToNoteName } from '../core/music.js';
import {
  createIntervalSettingsDefinition,
  hasIntervalCandidate,
  listIntervalCandidates,
} from './interval-settings.js';
import { formatPitchRange } from './pitch-settings.js';

const settings = createIntervalSettingsDefinition({
  storageKey: 'ear-training:settings:interval-training:v1',
  defaultMinMidi: 48, // C3
  defaultMaxMidi: 84, // C6
});

function pickOne(items, random) {
  const index = Math.min(items.length - 1, Math.floor(random() * items.length));
  return items[index];
}

function singleNote(midi) {
  return {
    midi,
    duration: 1,
    waveform: 'sine',
  };
}

/**
 * 音程训练。
 * 随机抽取一个音，再抽取它上方 0–12 个半音以内的第二个音；
 * 两个音都在设置音域内，每局自动依次播放两个音。
 */
export const intervalTrainingFeature = Object.freeze({
  id: 'interval-training',
  title: '音程训练',
  englishTitle: 'Interval training',
  optionKind: 'interval',
  answerPanelLabel: '选择音程',
  optionsAriaLabel: '音程选项',
  settings,
  options: INTERVAL_OPTIONS,
  playbackGap: 0.25,
  settingsSelection: {
    key: 'intervalTypes',
    label: '随机出现的音程种类',
    kind: 'interval',
    options: INTERVAL_OPTIONS,
  },
  settingsCopy: {
    emptySelection: '至少选择一种音程',
    noCandidates: '这个范围内没有可出的音程组合',
    countSummary: (count) => `共 ${count} 个可选组合`,
  },

  createQuestion(currentSettings, random = Math.random) {
    const candidates = listIntervalCandidates(currentSettings);
    if (candidates.length === 0) {
      throw new Error('当前设置范围内没有可出的音程组合');
    }
    // 先等概率抽一个所选音程，再从该音程的所有合法根音中等概率抽一个。
    const semitonesOptions = [...new Set(candidates.map((candidate) => candidate.semitones))];
    const semitones = pickOne(semitonesOptions, random);
    const candidate = pickOne(
      candidates.filter((item) => item.semitones === semitones),
      random,
    );
    return {
      firstMidi: candidate.firstMidi,
      secondMidi: candidate.secondMidi,
    };
  },

  getCorrectOptionId(question) {
    return intervalOptionForSemitones(question.secondMidi - question.firstMidi).id;
  },

  getCorrectAnswerLabel(question) {
    return intervalOptionForSemitones(question.secondMidi - question.firstMidi).label;
  },

  getRangeLabel(currentSettings) {
    return formatPitchRange(currentSettings);
  },

  isOptionAvailable(option, currentSettings) {
    return (
      currentSettings.intervalTypes.includes(option.semitones) &&
      hasIntervalCandidate(currentSettings, option.semitones)
    );
  },

  /** 每局都先播第一个音，再播第二个音；两个音各 1 秒，间隔 0.25 秒。 */
  getAutoPlay(question) {
    return {
      notes: [singleNote(question.firstMidi), singleNote(question.secondMidi)],
      stepIndex: 0,
    };
  },

  getListeningSteps(question, { revealed = false } = {}) {
    return [
      {
        label: '第一个音',
        value: revealed ? midiToNoteName(question.firstMidi) : '?',
        role: 'reference',
        replayLabel: '重听第一个音',
        playback: [singleNote(question.firstMidi)],
      },
      {
        label: '第二个音',
        value: revealed ? midiToNoteName(question.secondMidi) : '?',
        role: 'target',
        replayLabel: '重听第二个音',
        playback: [singleNote(question.secondMidi)],
      },
    ];
  },
});
