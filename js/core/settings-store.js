/**
 * 每个功能按自己的 storageKey 读写设置。
 * 浏览器禁用本地存储时，应用仍可正常运行，只是无法跨次记忆。
 */
export class SettingsStore {
  constructor({ storage } = {}) {
    if (storage !== undefined) {
      this.storage = storage;
    } else {
      try {
        this.storage = globalThis.localStorage;
      } catch {
        this.storage = null;
      }
    }
  }

  load(feature) {
    const key = feature.settings.storageKey;
    let raw = null;

    try {
      raw = this.storage?.getItem(key) ?? null;
    } catch {
      raw = null;
    }

    if (raw === null) return feature.settings.cloneDefaults();

    try {
      const parsed = JSON.parse(raw);
      return feature.settings.normalize(parsed);
    } catch {
      return feature.settings.cloneDefaults();
    }
  }

  save(feature, settings) {
    const normalized = feature.settings.normalize(settings);
    const key = feature.settings.storageKey;

    if (!this.storage) return { ok: false, settings: normalized };

    try {
      this.storage.setItem(key, JSON.stringify(normalized));
      return { ok: true, settings: normalized };
    } catch {
      return { ok: false, settings: normalized };
    }
  }
}
