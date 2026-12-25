import assert from 'node:assert/strict';
import test from 'node:test';

import {
  ALL_PITCH_CLASSES,
  MAX_MIDI,
  MIN_MIDI,
  PITCH_OPTIONS,
  frequencyFromMidi,
  listRangeBoundaryPitches,
  listRangePitches,
  midiToNoteName,
  pitchOptionForMidi,
} from '../js/core/music.js';

test('标准十二平均律：A4 = 440 Hz，八度翻倍', () => {
  assert.equal(frequencyFromMidi(69), 440);
  assert.equal(frequencyFromMidi(81), 880);
  assert.ok(Math.abs(frequencyFromMidi(57) - 220) < 1e-10);
  assert.ok(Math.abs(frequencyFromMidi(45) - 110) < 1e-10);
  assert.ok(Math.abs(frequencyFromMidi(60) - 261.6255653005986) < 1e-10);
  assert.ok(Math.abs(frequencyFromMidi(12) - 16.351597831287414) < 1e-10);
  assert.ok(Math.abs(frequencyFromMidi(108) - 4186.009044809578) < 1e-9);

  for (let midi = MIN_MIDI; midi < MAX_MIDI; midi += 1) {
    assert.ok(
      Math.abs(frequencyFromMidi(midi + 12) / frequencyFromMidi(midi) - 2) < 1e-12,
      `octave ratio at MIDI ${midi}`,
    );
    assert.ok(
      Math.abs(frequencyFromMidi(midi + 1) / frequencyFromMidi(midi) - 2 ** (1 / 12)) < 1e-12,
      `semitone ratio at MIDI ${midi}`,
    );
  }
});

test('选项固定为 C、bD、D…B 十二个音名音级', () => {
  assert.deepEqual(
    PITCH_OPTIONS.map((option) => option.label),
    ['C', 'bD', 'D', 'bE', 'E', 'F', 'bG', 'G', 'bA', 'A', 'bB', 'B'],
  );
  assert.deepEqual(
    PITCH_OPTIONS.map((option) => option.pc),
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  );
  assert.deepEqual(ALL_PITCH_CLASSES, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
});

test('MIDI 到音名的换算覆盖 C0 到 C8', () => {
  assert.equal(midiToNoteName(12), 'C0');
  assert.equal(midiToNoteName(36), 'C2');
  assert.equal(midiToNoteName(60), 'C4');
  assert.equal(midiToNoteName(61), 'bD4');
  assert.equal(midiToNoteName(70), 'bB4');
  assert.equal(midiToNoteName(71), 'B4');
  assert.equal(midiToNoteName(84), 'C6');
  assert.equal(midiToNoteName(108), 'C8');

  assert.equal(pitchOptionForMidi(60).label, 'C');
  assert.equal(pitchOptionForMidi(61).label, 'bD');
  assert.equal(pitchOptionForMidi(70).label, 'bB');
  assert.equal(pitchOptionForMidi(71).label, 'B');
  assert.equal(pitchOptionForMidi(12 + 11).label, 'B');
});

test('C0–C8 的完整音高表包含 97 个半音且两端正确', () => {
  const pitches = listRangePitches();
  assert.equal(pitches.length, 97);
  assert.equal(pitches[0].midi, 12);
  assert.equal(pitches[0].noteName, 'C0');
  assert.equal(pitches.at(-1).midi, 108);
  assert.equal(pitches.at(-1).noteName, 'C8');
  assert.equal(new Set(pitches.map((pitch) => pitch.midi)).size, 97);
  for (let index = 0; index < pitches.length; index += 1) {
    assert.equal(pitches[index].midi, 12 + index);
    assert.equal(pitches[index].pitchClass, index % 12);
  }
});

test('设置边界只从完整音高表里取 C 音，共九个', () => {
  const boundaries = listRangeBoundaryPitches();
  assert.equal(boundaries.length, 9);
  assert.deepEqual(
    boundaries.map((pitch) => pitch.midi),
    [12, 24, 36, 48, 60, 72, 84, 96, 108],
  );
  assert.ok(boundaries.every((pitch) => pitch.pitchClass === 0));
});
