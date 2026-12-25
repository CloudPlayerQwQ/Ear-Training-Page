import {
  PITCH_OPTIONS,
  midiToNoteName,
  pitchOptionForMidi,
} from '../core/music.js';
import {
  formatPitchRange,
  createPitchSettingsDefinition,
  listCandidateMidis,
} from './pitch-settings.js';

export const CENTRAL_C_MIDI = 60; // C4，中央 C

const settings = createPitchSettingsDefinition({
  storageKey: 'ear-training:settings:relative-pitch:v1',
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
 * 和绝对音高共用答题状态机、音频引擎与页面外壳。
 * 每次打开训练：第一次自动播放先播固定基准音 C4，再播目标音；之后的新题只自动播放目标音。
 * 两个听音圆圈各自可点击，点击哪个就只播放对应的那个音。
 */
export const relativePitchFeature = Object.freeze({
  id: 'relative-pitch',
  title: '相对音高',
  englishTitle: 'Relative pitch',
  optionKind: 'pitch',
  answerPanelLabel: '选择音名',
  optionsAriaLabel: '音名选项',
  settings,
  options: PITCH_OPTIONS,
  playbackGap: 0.25,
  settingsSelection: {
    key: 'pitchClasses',
    label: '随机出现的音名',
    kind: 'pitch',
    options: PITCH_OPTIONS,
  },
  settingsCopy: {
    emptySelection: '至少选择一个音名',
    noCandidates: '这个范围内没有可出的音',
    countSummary: (count) => `共 ${count} 个可选音`,
  },

  createQuestion(currentSettings, random = Math.random) {
    const candidates = listCandidateMidis(currentSettings);
    if (candidates.length === 0) {
      throw new Error('当前设置范围内没有可播放的音');
    }
    return {
      referenceMidi: CENTRAL_C_MIDI,
      targetMidi: pickOne(candidates, random),
    };
  },

  getCorrectOptionId(question) {
    return pitchOptionForMidi(question.targetMidi).id;
  },

  getCorrectAnswerLabel(question) {
    return midiToNoteName(question.targetMidi);
  },

  getRangeLabel(currentSettings) {
    return formatPitchRange(currentSettings);
  },

  isOptionAvailable(option, currentSettings) {
    if (!currentSettings.pitchClasses.includes(option.pc)) return false;
    return listCandidateMidis(currentSettings).some((midi) => midi % 12 === option.pc);
  },

  /**
   * 每次进入训练后的第一次播放先自动播放基准音，随后自动播放目标音；
   * 此后（下一题、保存设置后的新题）只自动播放目标音（stepIndex: 1）。
   */
  getAutoPlay(question, { roundNumber = 1 } = {}) {
    if (roundNumber <= 1) {
      return {
        notes: [singleNote(question.referenceMidi), singleNote(question.targetMidi)],
        stepIndex: 0,
      };
    }
    return {
      notes: [singleNote(question.targetMidi)],
      stepIndex: 1,
    };
  },

  getListeningSteps(question, { revealed = false } = {}) {
    return [
      {
        label: '中央 C 基准',
        value: 'C4',
        role: 'reference',
        replayLabel: '重听中央 C 基准音',
        playback: [singleNote(question.referenceMidi)],
      },
      {
        label: '目标音',
        value: revealed ? midiToNoteName(question.targetMidi) : '?',
        role: 'target',
        replayLabel: '重听目标音',
        playback: [singleNote(question.targetMidi)],
      },
    ];
  },
});
