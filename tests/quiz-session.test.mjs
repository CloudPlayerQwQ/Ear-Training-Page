import assert from 'node:assert/strict';
import test from 'node:test';

import { QuizSession } from '../js/core/quiz-session.js';
import { absolutePitchFeature } from '../js/features/absolute-pitch.js';
import { intervalTrainingFeature } from '../js/features/interval-training.js';
import { relativePitchFeature } from '../js/features/relative-pitch.js';
import { features, getFeature } from '../js/features/index.js';

function sequenceRandom(values) {
  let index = 0;
  return () => values[index++ % values.length];
}

test('功能注册表为首页提供三个独立功能', () => {
  assert.deepEqual(
    features.map((feature) => feature.id),
    ['absolute-pitch', 'relative-pitch', 'interval-training'],
  );
  assert.equal(getFeature('absolute-pitch'), absolutePitchFeature);
  assert.equal(getFeature('relative-pitch'), relativePitchFeature);
  assert.equal(getFeature('interval-training'), intervalTrainingFeature);
  assert.equal(getFeature('missing'), null);

  for (const feature of features) {
    assert.equal(feature.options.length, feature.id === 'interval-training' ? 13 : 12);
    for (const key of [
      'id',
      'title',
      'englishTitle',
      'createQuestion',
      'getCorrectOptionId',
      'getCorrectAnswerLabel',
      'getRangeLabel',
      'getAutoPlay',
      'getListeningSteps',
      'isOptionAvailable',
    ]) {
      assert.ok(feature[key], `${feature.id} should expose ${key}`);
    }
  }
  assert.equal(new Set(features.map((feature) => feature.settings.storageKey)).size, 3);
});

test('设置中移除或当前音域内无法出现的音名不可选', () => {
  const options = absolutePitchFeature.options;
  const optionForPc = (pc) => options.find((option) => option.pc === pc);
  const defaults = absolutePitchFeature.settings.cloneDefaults();

  assert.equal(absolutePitchFeature.isOptionAvailable(optionForPc(0), defaults), true);

  const withoutC = {
    ...defaults,
    pitchClasses: defaults.pitchClasses.filter((pc) => pc !== 0),
  };
  assert.equal(absolutePitchFeature.isOptionAvailable(optionForPc(0), withoutC), false);
  assert.equal(absolutePitchFeature.isOptionAvailable(optionForPc(1), withoutC), true);

  const c4Only = { minMidi: 60, maxMidi: 60, pitchClasses: [...defaults.pitchClasses] };
  assert.equal(absolutePitchFeature.isOptionAvailable(optionForPc(0), c4Only), true);
  assert.equal(absolutePitchFeature.isOptionAvailable(optionForPc(2), c4Only), false);
});

test('绝对音高每道题自动播放目标音，点击圆圈也重听这个目标音', () => {
  const rng = sequenceRandom([0, 0.33, 0.999999]);
  const session = new QuizSession(absolutePitchFeature, absolutePitchFeature.settings.cloneDefaults(), {
    random: rng,
  });

  const low = session.nextRound();
  assert.deepEqual(low, { targetMidi: 48 });
  assert.equal(absolutePitchFeature.getCorrectOptionId(low), 'C');
  assert.equal(absolutePitchFeature.getCorrectAnswerLabel(low), 'C3');
  const lowNote = { midi: 48, duration: 1, waveform: 'sine' };
  assert.deepEqual(absolutePitchFeature.getAutoPlay(low), {
    notes: [lowNote],
    stepIndex: 0,
  });
  assert.deepEqual(absolutePitchFeature.getListeningSteps(low, { revealed: false }), [
    {
      label: '目标音',
      value: '?',
      role: 'target',
      replayLabel: '重听目标音',
      playback: [lowNote],
    },
  ]);
  assert.equal(absolutePitchFeature.getRangeLabel(session.settings), 'C3 — C6');

  const middle = session.nextRound();
  assert.equal(middle.targetMidi, 60);
  assert.equal(absolutePitchFeature.getCorrectOptionId(middle), 'C');
  const middleRevealed = absolutePitchFeature.getListeningSteps(middle, { revealed: true })[0];
  assert.equal(middleRevealed.value, 'C4');
  assert.deepEqual(middleRevealed.playback, [{ midi: 60, duration: 1, waveform: 'sine' }]);

  const high = session.nextRound();
  assert.equal(high.targetMidi, 84);
  assert.equal(absolutePitchFeature.getCorrectAnswerLabel(high), 'C6');
});

test('相对音高首次自动播放 C4 后接目标音，此后只自动播放目标音；两个圆圈各自重听对应的音', () => {
  const rng = sequenceRandom([0.46]);
  const session = new QuizSession(relativePitchFeature, relativePitchFeature.settings.cloneDefaults(), {
    random: rng,
  });
  const question = session.nextRound();

  const referenceNote = { midi: 60, duration: 1, waveform: 'sine' };
  const targetNote = { midi: 65, duration: 1, waveform: 'sine' };
  assert.deepEqual(question, { referenceMidi: 60, targetMidi: 65 });
  assert.deepEqual(relativePitchFeature.getAutoPlay(question), {
    notes: [referenceNote, targetNote],
    stepIndex: 0,
  });
  assert.deepEqual(relativePitchFeature.getAutoPlay(question, { roundNumber: 1 }), {
    notes: [referenceNote, targetNote],
    stepIndex: 0,
  });
  assert.deepEqual(relativePitchFeature.getAutoPlay(question, { roundNumber: 2 }), {
    notes: [targetNote],
    stepIndex: 1,
  });
  assert.deepEqual(relativePitchFeature.getListeningSteps(question, { revealed: false }), [
    {
      label: '中央 C 基准',
      value: 'C4',
      role: 'reference',
      replayLabel: '重听中央 C 基准音',
      playback: [referenceNote],
    },
    {
      label: '目标音',
      value: '?',
      role: 'target',
      replayLabel: '重听目标音',
      playback: [targetNote],
    },
  ]);
  assert.equal(relativePitchFeature.getRangeLabel(session.settings), 'C3 — C6');
  assert.equal(relativePitchFeature.getCorrectOptionId(question), 'F');
  assert.equal(relativePitchFeature.getCorrectAnswerLabel(question), 'F4');
  assert.equal(
    relativePitchFeature.getListeningSteps(question, { revealed: true })[1].value,
    'F4',
  );
});

test('计分只在第一次作答时更新，正确率按四舍五入显示整数百分比', () => {
  const rng = sequenceRandom([0, 0.33, 0.999999, 0]);
  const session = new QuizSession(absolutePitchFeature, absolutePitchFeature.settings.cloneDefaults(), {
    random: rng,
  });

  assert.deepEqual(session.statsSnapshot, { total: 0, correct: 0, accuracy: 0 });

  session.nextRound(); // C3
  let result = session.submitAnswer('D');
  assert.equal(result.correct, false);
  assert.equal(result.correctOptionId, 'C');
  assert.equal(result.optionId, 'D');
  assert.deepEqual(session.statsSnapshot, { total: 1, correct: 0, accuracy: 0 });
  assert.equal(session.submitAnswer('C'), null);
  assert.deepEqual(session.statsSnapshot, { total: 1, correct: 0, accuracy: 0 });

  session.nextRound(); // C4
  result = session.submitAnswer('C');
  assert.equal(result.correct, true);
  assert.deepEqual(session.statsSnapshot, { total: 2, correct: 1, accuracy: 50 });

  session.nextRound(); // C6
  session.submitAnswer('C');
  assert.deepEqual(session.statsSnapshot, { total: 3, correct: 2, accuracy: 67 });
  assert.equal(session.submitAnswer('D'), null);
});

test('新设置从下一题生效，不篡改当前题', () => {
  const session = new QuizSession(absolutePitchFeature, absolutePitchFeature.settings.cloneDefaults(), {
    random: () => 0,
  });
  const before = session.nextRound();
  assert.equal(before.targetMidi, 48);

  session.updateSettings({ minMidi: 72, maxMidi: 84, pitchClasses: [9] });
  assert.equal(before.targetMidi, 48);
  assert.equal(session.currentQuestion, before);

  const after = session.nextRound();
  assert.equal(after.targetMidi, 81);
  assert.equal(absolutePitchFeature.getCorrectOptionId(after), 'A');
  assert.equal(absolutePitchFeature.getCorrectAnswerLabel(after), 'A5');
});

test('相对音高设置只作用于目标音，基准音仍是 C4', () => {
  const session = new QuizSession(relativePitchFeature, relativePitchFeature.settings.cloneDefaults(), {
    random: () => 0.9,
  });
  session.updateSettings({ minMidi: 72, maxMidi: 84, pitchClasses: [9] });
  const question = session.nextRound();
  assert.equal(question.referenceMidi, 60);
  assert.equal(question.targetMidi, 81);
  assert.deepEqual(relativePitchFeature.getAutoPlay(question, { roundNumber: 1 }), {
    notes: [
      { midi: 60, duration: 1, waveform: 'sine' },
      { midi: 81, duration: 1, waveform: 'sine' },
    ],
    stepIndex: 0,
  });
  assert.deepEqual(relativePitchFeature.getAutoPlay(question, { roundNumber: 2 }), {
    notes: [{ midi: 81, duration: 1, waveform: 'sine' }],
    stepIndex: 1,
  });
  const steps = relativePitchFeature.getListeningSteps(question, { revealed: false });
  assert.deepEqual(steps[0].playback, [{ midi: 60, duration: 1, waveform: 'sine' }]);
  assert.deepEqual(steps[1].playback, [{ midi: 81, duration: 1, waveform: 'sine' }]);
});

test('随机抽取覆盖整个候选池，且不会越界', () => {
  const settings = { minMidi: 12, maxMidi: 108, pitchClasses: [0, 1] };
  const seen = new Set();
  for (let step = 0; step < 17; step += 1) {
    const session = new QuizSession(absolutePitchFeature, settings, {
      random: () => step / 17,
    });
    const question = session.nextRound();
    assert.ok(question.targetMidi >= 12 && question.targetMidi <= 108);
    assert.ok([0, 1].includes(question.targetMidi % 12));
    seen.add(question.targetMidi);
  }
  assert.equal(seen.size, 17);
});
