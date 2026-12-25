import assert from 'node:assert/strict';
import test from 'node:test';

import { SettingsStore } from '../js/core/settings-store.js';
import { absolutePitchFeature } from '../js/features/absolute-pitch.js';
import { intervalTrainingFeature } from '../js/features/interval-training.js';
import { relativePitchFeature } from '../js/features/relative-pitch.js';

class MemoryStorage {
  constructor() {
    this.values = new Map();
  }

  getItem(key) {
    return this.values.has(key) ? this.values.get(key) : null;
  }

  setItem(key, value) {
    this.values.set(key, String(value));
  }
}

test('首次进入返回默认设置', () => {
  const store = new SettingsStore({ storage: new MemoryStorage() });
  assert.deepEqual(store.load(absolutePitchFeature), absolutePitchFeature.settings.cloneDefaults());
  assert.deepEqual(store.load(relativePitchFeature), relativePitchFeature.settings.cloneDefaults());
  assert.deepEqual(store.load(intervalTrainingFeature), intervalTrainingFeature.settings.cloneDefaults());
});

test('三个功能分别读写，互不覆盖', () => {
  const storage = new MemoryStorage();
  const store = new SettingsStore({ storage });

  const abs = { minMidi: 12, maxMidi: 108, pitchClasses: [0, 1] };
  const rel = { minMidi: 72, maxMidi: 84, pitchClasses: [9] };
  const interval = { minMidi: 60, maxMidi: 72, intervalTypes: [0, 4, 12] };
  assert.equal(store.save(absolutePitchFeature, abs).ok, true);
  assert.equal(store.save(relativePitchFeature, rel).ok, true);
  assert.equal(store.save(intervalTrainingFeature, interval).ok, true);

  assert.deepEqual(store.load(absolutePitchFeature), abs);
  assert.deepEqual(store.load(relativePitchFeature), rel);
  assert.deepEqual(store.load(intervalTrainingFeature), interval);
  assert.equal(storage.values.size, 3);
  assert.notEqual(absolutePitchFeature.settings.storageKey, relativePitchFeature.settings.storageKey);
  assert.notEqual(
    intervalTrainingFeature.settings.storageKey,
    relativePitchFeature.settings.storageKey,
  );
});

test('保存会规范化数据，读取时忽略空格与键顺序', () => {
  const storage = new MemoryStorage();
  const store = new SettingsStore({ storage });
  const result = store.save(absolutePitchFeature, {
    minMidi: 36,
    maxMidi: 84,
    pitchClasses: [1, 0, 1],
  });
  assert.deepEqual(result.settings, { minMidi: 36, maxMidi: 84, pitchClasses: [0, 1] });
  assert.deepEqual(store.load(absolutePitchFeature), {
    minMidi: 36,
    maxMidi: 84,
    pitchClasses: [0, 1],
  });
});

test('损坏的 JSON 或非法设置会安全回退到默认值', () => {
  const storage = new MemoryStorage();
  const store = new SettingsStore({ storage });
  const key = absolutePitchFeature.settings.storageKey;

  storage.setItem(key, '{broken');
  assert.deepEqual(store.load(absolutePitchFeature), absolutePitchFeature.settings.cloneDefaults());

  storage.setItem(key, JSON.stringify({ minMidi: 84, maxMidi: 36, pitchClasses: [0] }));
  assert.deepEqual(store.load(absolutePitchFeature), absolutePitchFeature.settings.cloneDefaults());

  storage.setItem(key, JSON.stringify({ minMidi: 36, maxMidi: 36, pitchClasses: [1] }));
  assert.deepEqual(store.load(absolutePitchFeature), absolutePitchFeature.settings.cloneDefaults());
});

test('浏览器禁用本地存储时仍可运行且返回默认／未持久化状态', () => {
  const store = new SettingsStore({ storage: null });
  assert.deepEqual(store.load(absolutePitchFeature), absolutePitchFeature.settings.cloneDefaults());
  const result = store.save(absolutePitchFeature, { minMidi: 12, maxMidi: 108, pitchClasses: [0] });
  assert.equal(result.ok, false);
  assert.deepEqual(result.settings, { minMidi: 12, maxMidi: 108, pitchClasses: [0] });
});

test('存储抛错时不会让页面崩溃，保存返回失败', () => {
  let getThrows = false;
  const storage = {
    getItem() {
      getThrows = true;
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('quota');
    },
  };
  const store = new SettingsStore({ storage });
  assert.deepEqual(store.load(absolutePitchFeature), absolutePitchFeature.settings.cloneDefaults());
  assert.equal(getThrows, true);
  const result = store.save(relativePitchFeature, { minMidi: 36, maxMidi: 84, pitchClasses: [0] });
  assert.equal(result.ok, false);
  assert.deepEqual(result.settings, { minMidi: 36, maxMidi: 84, pitchClasses: [0] });
});
