import assert from 'node:assert/strict';
import test from 'node:test';

import { listRangeBoundaryPitches } from '../js/core/music.js';
import { absolutePitchFeature } from '../js/features/absolute-pitch.js';
import { relativePitchFeature } from '../js/features/relative-pitch.js';
import {
  formatPitchRange,
  listCandidateMidis,
  normalizePitchSettings,
} from '../js/features/pitch-settings.js';

const allPitchClasses = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

test('设置上下限只提供 C0–C8 九个 C 音', () => {
  const boundaries = listRangeBoundaryPitches();
  assert.deepEqual(
    boundaries.map((pitch) => pitch.noteName),
    ['C0', 'C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8'],
  );
  assert.deepEqual(
    boundaries.map((pitch) => pitch.midi),
    [12, 24, 36, 48, 60, 72, 84, 96, 108],
  );
  assert.ok(boundaries.every((pitch) => pitch.pitchClass === 0));
});

test('两个功能默认都是 C3–C6 且包含全部十二个音名', () => {
  for (const feature of [absolutePitchFeature, relativePitchFeature]) {
    assert.deepEqual(feature.settings.defaults, {
      minMidi: 48,
      maxMidi: 84,
      pitchClasses: allPitchClasses,
    });
    assert.equal(listCandidateMidis(feature.settings.cloneDefaults()).length, 37);
    assert.equal(listCandidateMidis(feature.settings.cloneDefaults())[0], 48);
    assert.equal(listCandidateMidis(feature.settings.cloneDefaults()).at(-1), 84);
  }
});

test('两个功能的设置键不同，默认值副本互不共享', () => {
  assert.notEqual(absolutePitchFeature.settings.storageKey, relativePitchFeature.settings.storageKey);
  const a = absolutePitchFeature.settings.cloneDefaults();
  const b = relativePitchFeature.settings.cloneDefaults();
  a.pitchClasses.pop();
  a.minMidi = 100;
  assert.equal(b.pitchClasses.length, 12);
  assert.equal(b.minMidi, 48);
  assert.equal(absolutePitchFeature.settings.cloneDefaults().pitchClasses.length, 12);
});

test('严格校验会拒绝越界、倒置、空音名与非法音级', () => {
  assert.equal(normalizePitchSettings(null), null);
  assert.equal(normalizePitchSettings({}), null);
  assert.equal(normalizePitchSettings({ minMidi: 11, maxMidi: 84, pitchClasses: [0] }), null);
  assert.equal(normalizePitchSettings({ minMidi: 36, maxMidi: 109, pitchClasses: [0] }), null);
  assert.equal(normalizePitchSettings({ minMidi: 60, maxMidi: 59, pitchClasses: [0] }), null);
  assert.equal(normalizePitchSettings({ minMidi: 36, maxMidi: 84, pitchClasses: [] }), null);
  assert.equal(normalizePitchSettings({ minMidi: 36, maxMidi: 84, pitchClasses: [12] }), null);
  assert.equal(normalizePitchSettings({ minMidi: 36, maxMidi: 84, pitchClasses: [-1] }), null);
  assert.equal(normalizePitchSettings({ minMidi: 36.5, maxMidi: 84, pitchClasses: [0] }), null);
});

test('上下限不是 C 音的设置会被拒绝', () => {
  assert.equal(normalizePitchSettings({ minMidi: 37, maxMidi: 84, pitchClasses: [0] }), null);
  assert.equal(normalizePitchSettings({ minMidi: 36, maxMidi: 86, pitchClasses: [0] }), null);
  assert.equal(normalizePitchSettings({ minMidi: 60, maxMidi: 64, pitchClasses: [0] }), null);
  assert.deepEqual(
    normalizePitchSettings({ minMidi: 12, maxMidi: 108, pitchClasses: [0, 1] }),
    { minMidi: 12, maxMidi: 108, pitchClasses: [0, 1] },
  );
  assert.deepEqual(
    normalizePitchSettings({ minMidi: 36, maxMidi: 36, pitchClasses: [0] }),
    { minMidi: 36, maxMidi: 36, pitchClasses: [0] },
  );
});

test('音级会去重并按升序保存', () => {
  assert.deepEqual(
    normalizePitchSettings({ minMidi: 36, maxMidi: 84, pitchClasses: [11, 1, 11, 0, 1] }),
    { minMidi: 36, maxMidi: 84, pitchClasses: [0, 1, 11] },
  );
});

test('候选音池同时遵守音域与音名，并包含两端', () => {
  assert.equal(listCandidateMidis({ minMidi: 12, maxMidi: 108, pitchClasses: allPitchClasses }).length, 97);
  assert.deepEqual(
    listCandidateMidis({ minMidi: 12, maxMidi: 108, pitchClasses: [0, 1] }),
    [12, 13, 24, 25, 36, 37, 48, 49, 60, 61, 72, 73, 84, 85, 96, 97, 108],
  );
  assert.deepEqual(
    listCandidateMidis({ minMidi: 72, maxMidi: 84, pitchClasses: [9] }),
    [81],
  );
  assert.deepEqual(listCandidateMidis({ minMidi: 36, maxMidi: 36, pitchClasses: [1] }), []);
  assert.deepEqual(listCandidateMidis({ minMidi: 108, maxMidi: 108, pitchClasses: [0] }), [108]);
});

test('范围文字使用此刻的 C 音上下限', () => {
  assert.equal(formatPitchRange({ minMidi: 36, maxMidi: 84 }), 'C2 — C6');
  assert.equal(formatPitchRange({ minMidi: 12, maxMidi: 108 }), 'C0 — C8');
  assert.equal(formatPitchRange({ minMidi: 60, maxMidi: 60 }), 'C4 — C4');
});

test('宽松读取遇到非法内容或零候选时回退默认值', () => {
  const settings = absolutePitchFeature.settings;
  assert.deepEqual(settings.normalize(null), settings.cloneDefaults());
  assert.deepEqual(settings.normalize({ minMidi: 200 }), settings.cloneDefaults());
  assert.deepEqual(
    settings.normalize({ minMidi: 36, maxMidi: 36, pitchClasses: [1] }),
    settings.cloneDefaults(),
  );
  assert.deepEqual(
    settings.normalize({ minMidi: 37, maxMidi: 84, pitchClasses: [0, 1] }),
    settings.cloneDefaults(),
  );
  assert.deepEqual(
    settings.normalize({ minMidi: 12, maxMidi: 108, pitchClasses: [1, 0] }).pitchClasses,
    [0, 1],
  );
});

test('小音域只取范围内命中的音名', () => {
  assert.deepEqual(
    listCandidateMidis({ minMidi: 60, maxMidi: 72, pitchClasses: [0, 2, 4, 5, 7, 9, 11] }),
    [60, 62, 64, 65, 67, 69, 71, 72],
  );
});
