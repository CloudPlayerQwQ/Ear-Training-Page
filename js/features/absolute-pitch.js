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

const settings = createPitchSettingsDefinition({
  storageKey: 'ear-training:settings:absolute-pitch:v1',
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
 * 功能接口（新功能可参考此对象）：
 * id / 中英文名 / 独立设置 / 选项 / 出题 / 判题 / 揭晓（含点击重听）/ 自动播放列表。
 */
export const absolutePitchFeature = Object.freeze({
  id: 'absolute-pitch',
  title: '绝对音高',
  englishTitle: 'Absolute pitch',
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
   * 自动播放的音符，以及它对应的听音圆圈。
   * 绝对音高每道新题都自动播放目标音。
   */
  getAutoPlay(question) {
    return {
      notes: [singleNote(question.targetMidi)],
      stepIndex: 0,
    };
  },

  getListeningSteps(question, { revealed = false } = {}) {
    return [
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
