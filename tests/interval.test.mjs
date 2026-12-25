import assert from 'node:assert/strict';
import test from 'node:test';

import {
  ALL_INTERVAL_SEMITONES,
  INTERVAL_OPTIONS,
  intervalOptionForSemitones,
} from '../js/core/intervals.js';
import { QuizSession } from '../js/core/quiz-session.js';
import { absolutePitchFeature } from '../js/features/absolute-pitch.js';
import { intervalTrainingFeature } from '../js/features/interval-training.js';
import {
  countIntervalCandidates,
  hasIntervalCandidate,
  listIntervalCandidates,
  normalizeIntervalSettings,
} from '../js/features/interval-settings.js';

const allIntervals = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

function sequenceRandom(values) {
  let index = 0;
  return () => values[index++ % values.length];
}

test('音程选项顺序、名称与半音数一一对应', () => {
  assert.deepEqual(
    INTERVAL_OPTIONS.map((option) => option.label),
    [
      '同度',
      '小二度',
      '大二度',
      '小三度',
      '大三度',
      '纯四度',
      '三全音',
      '纯五度',
      '小六度',
      '大六度',
      '小七度',
      '大七度',
      '八度',
    ],
  );
  assert.deepEqual(
    INTERVAL_OPTIONS.map((option) => option.semitones),
    allIntervals,
  );
  assert.deepEqual(ALL_INTERVAL_SEMITONES, allIntervals);
  assert.equal(intervalOptionForSemitones(6).label, '三全音');
  assert.equal(intervalOptionForSemitones(12).label, '八度');
  assert.equal(intervalOptionForSemitones(13), null);
});

test('音程训练默认 C2–C6、全部 13 种音程，两个音都不越界', () => {
  const settings = intervalTrainingFeature.settings.cloneDefaults();
  assert.deepEqual(settings, {
    minMidi: 36,
    maxMidi: 84,
    intervalTypes: allIntervals,
  });
  assert.equal(countIntervalCandidates(settings), 559); // 49+48+…+37

  const candidates = listIntervalCandidates(settings);
  assert.equal(candidates.length, 559);
  for (const candidate of candidates) {
    assert.ok(candidate.firstMidi >= 36 && candidate.firstMidi <= 84);
    assert.ok(candidate.secondMidi >= 36 && candidate.secondMidi <= 84);
    assert.ok(candidate.secondMidi >= candidate.firstMidi);
    assert.equal(candidate.secondMidi - candidate.firstMidi, candidate.semitones);
  }
  assert.equal(new Set(candidates.map((candidate) => candidate.semitones)).size, 13);
  assert.notEqual(
    intervalTrainingFeature.settings.storageKey,
    absolutePitchFeature.settings.storageKey,
  );
});

test('音程设置同样只允许 C 音边界，并校验音程种类', () => {
  assert.equal(
    normalizeIntervalSettings({ minMidi: 37, maxMidi: 84, intervalTypes: [0] }),
    null,
  );
  assert.equal(
    normalizeIntervalSettings({ minMidi: 36, maxMidi: 86, intervalTypes: [0] }),
    null,
  );
  assert.equal(
    normalizeIntervalSettings({ minMidi: 36, maxMidi: 84, intervalTypes: [] }),
    null,
  );
  assert.equal(
    normalizeIntervalSettings({ minMidi: 36, maxMidi: 84, intervalTypes: [13] }),
    null,
  );
  assert.equal(
    normalizeIntervalSettings({ minMidi: 36, maxMidi: 84, intervalTypes: [1.5] }),
    null,
  );
  assert.equal(
    normalizeIntervalSettings({ minMidi: 60, maxMidi: 59, intervalTypes: [0] }),
    null,
  );
  assert.deepEqual(
    normalizeIntervalSettings({
      minMidi: 36,
      maxMidi: 84,
      intervalTypes: [12, 4, 4, 0],
    }),
    { minMidi: 36, maxMidi: 84, intervalTypes: [0, 4, 12] },
  );
});

test('音程设置无可用组合时回退默认设置', () => {
  const settings = intervalTrainingFeature.settings;
  assert.deepEqual(
    settings.normalize({ minMidi: 60, maxMidi: 60, intervalTypes: [2] }),
    settings.cloneDefaults(),
  );
  assert.deepEqual(
    settings.normalize({ minMidi: 37, maxMidi: 84, intervalTypes: [0] }),
    settings.cloneDefaults(),
  );
  assert.deepEqual(
    settings.normalize({ minMidi: 60, maxMidi: 72, intervalTypes: [0, 12] }),
    { minMidi: 60, maxMidi: 72, intervalTypes: [0, 12] },
  );
  assert.equal(settings.countCandidates(settings.cloneDefaults()), 559);
  assert.equal(settings.normalizeDraft({ minMidi: 60, maxMidi: 60, intervalTypes: [0] }).minMidi, 60);
});

test('被移除或当前音域无法出现的音程不可选', () => {
  const settings = intervalTrainingFeature.settings.cloneDefaults();
  const option = (semitones) =>
    intervalTrainingFeature.options.find((item) => item.semitones === semitones);

  assert.equal(intervalTrainingFeature.isOptionAvailable(option(0), settings), true);
  assert.equal(intervalTrainingFeature.isOptionAvailable(option(12), settings), true);

  const withoutMajorThird = {
    ...settings,
    intervalTypes: settings.intervalTypes.filter((semitones) => semitones !== 4),
  };
  assert.equal(
    intervalTrainingFeature.isOptionAvailable(option(4), withoutMajorThird),
    false,
  );
  assert.equal(
    intervalTrainingFeature.isOptionAvailable(option(5), withoutMajorThird),
    true,
  );

  const c4Only = { minMidi: 60, maxMidi: 60, intervalTypes: [...allIntervals] };
  assert.equal(intervalTrainingFeature.isOptionAvailable(option(0), c4Only), true);
  assert.equal(intervalTrainingFeature.isOptionAvailable(option(1), c4Only), false);
  assert.equal(intervalTrainingFeature.isOptionAvailable(option(12), c4Only), false);
  assert.equal(hasIntervalCandidate(c4Only, 0), true);
  assert.equal(hasIntervalCandidate(c4Only, 1), false);
});

test('每局随机生成一低一高两个音，两个音都在设置范围内', () => {
  const settings = { minMidi: 60, maxMidi: 72, intervalTypes: [4, 7] };
  const firstSession = new QuizSession(intervalTrainingFeature, settings, {
    random: () => 0,
  });
  const low = firstSession.nextRound();
  assert.deepEqual(low, { firstMidi: 60, secondMidi: 64 });
  assert.equal(intervalTrainingFeature.getCorrectOptionId(low), 'major-third');
  assert.equal(intervalTrainingFeature.getCorrectAnswerLabel(low), '大三度');

  const lastSession = new QuizSession(intervalTrainingFeature, settings, {
    random: () => 0.999999,
  });
  const high = lastSession.nextRound();
  assert.deepEqual(high, { firstMidi: 65, secondMidi: 72 });
  assert.equal(intervalTrainingFeature.getCorrectOptionId(high), 'perfect-fifth');
  assert.equal(intervalTrainingFeature.getCorrectAnswerLabel(high), '纯五度');

  for (let step = 0; step < 15; step += 1) {
    const session = new QuizSession(intervalTrainingFeature, settings, {
      random: () => step / 15,
    });
    const question = session.nextRound();
    assert.ok(question.firstMidi >= 60 && question.secondMidi <= 72);
    assert.ok(question.secondMidi >= question.firstMidi);
    assert.ok([4, 7].includes(question.secondMidi - question.firstMidi));
  }
});

test('同度两个音相同，八度两个音相差 12 个半音', () => {
  const unison = intervalTrainingFeature.getAutoPlay({ firstMidi: 60, secondMidi: 60 });
  const octave = intervalTrainingFeature.getAutoPlay({ firstMidi: 60, secondMidi: 72 });
  assert.deepEqual(unison, {
    notes: [
      { midi: 60, duration: 1, waveform: 'sine' },
      { midi: 60, duration: 1, waveform: 'sine' },
    ],
    stepIndex: 0,
  });
  assert.deepEqual(octave.notes.map((note) => note.midi), [60, 72]);
});

test('音程训练每局自动连播两个音，两个圆圈各自只重听一个音；揭晓后显示两个实际音高', () => {
  const question = { firstMidi: 60, secondMidi: 64 };
  const stepsHidden = intervalTrainingFeature.getListeningSteps(question, {
    revealed: false,
  });
  assert.deepEqual(stepsHidden, [
    {
      label: '第一个音',
      value: '?',
      role: 'reference',
      replayLabel: '重听第一个音',
      playback: [{ midi: 60, duration: 1, waveform: 'sine' }],
    },
    {
      label: '第二个音',
      value: '?',
      role: 'target',
      replayLabel: '重听第二个音',
      playback: [{ midi: 64, duration: 1, waveform: 'sine' }],
    },
  ]);
  const stepsRevealed = intervalTrainingFeature.getListeningSteps(question, {
    revealed: true,
  });
  assert.equal(stepsRevealed[0].value, 'C4');
  assert.equal(stepsRevealed[1].value, 'E4');
});

test('音程训练的计分走同一个 QuizSession', () => {
  const session = new QuizSession(intervalTrainingFeature, {
    minMidi: 60,
    maxMidi: 72,
    intervalTypes: [4],
  }, { random: () => 0 });
  session.nextRound();

  const answer = session.submitAnswer('major-third');
  assert.equal(answer.correct, true);
  assert.equal(answer.correctAnswer, '大三度');
  assert.deepEqual(session.statsSnapshot, { total: 1, correct: 1, accuracy: 100 });
  assert.equal(session.submitAnswer('perfect-fifth'), null);
});
