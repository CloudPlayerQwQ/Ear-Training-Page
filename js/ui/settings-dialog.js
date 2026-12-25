import { listRangeBoundaryPitches } from '../core/music.js';
import { escapeHtml, pitchAriaLabel, renderIcon, renderPitchMarkup } from './format.js';

const RANGE_PITCHES = listRangeBoundaryPitches();

/**
 * 通用设置弹窗：
 * - 音域上下限（只能选 C0–C8 的 C 音）
 * - 每个功能自己的选项多选（音名 / 音程种类）
 * 草稿在弹窗内修改，只有点“保存设置”才会写回并持久化；取消或 Esc 会丢弃修改。
 */
export class SettingsDialog {
  constructor() {
    this.dialog = document.createElement('dialog');
    this.dialog.className = 'settings-dialog';
    this.dialog.setAttribute('aria-labelledby', 'settings-title');
    document.body.append(this.dialog);

    this.activeFeature = null;
    this.draft = null;
    this.onSave = null;
    this.trigger = null;
    this.dom = null;

    this.dialog.addEventListener('click', (event) => this._handleClick(event));
    this.dialog.addEventListener('change', (event) => this._handleChange(event));
    this.dialog.addEventListener('submit', (event) => this._handleSubmit(event));
    this.dialog.addEventListener('close', () => this._handleClosed());
  }

  open({ feature, settings, onSave, trigger = null }) {
    if (this.dialog.open || !feature) return;

    this.activeFeature = feature;
    this.onSave = onSave;
    this.trigger = trigger;

    const selection = feature.settingsSelection;
    this.draft = {
      minMidi: settings.minMidi,
      maxMidi: settings.maxMidi,
      [selection.key]: [...settings[selection.key]],
    };

    this.dialog.innerHTML = this._template();
    this._cacheDom();
    this._sync();
    this.dialog.showModal();
    document.documentElement.classList.add('modal-open');
    this.dom.minSelect.focus({ preventScroll: true });
  }

  close() {
    if (this.dialog.open) this.dialog.close();
  }

  _template() {
    const rangeOptions = RANGE_PITCHES.map(
      (pitch) => `<option value="${pitch.midi}">${escapeHtml(pitch.noteName)}</option>`,
    ).join('');
    const selection = this.activeFeature.settingsSelection;

    const selectionToggles = selection.options
      .map((option) => {
        const isPitch = selection.kind === 'pitch';
        const value = isPitch ? option.pc : option.semitones;
        const display = isPitch
          ? renderPitchMarkup(option.label)
          : escapeHtml(option.label);
        const ariaLabel = isPitch ? pitchAriaLabel(option.label) : option.label;
        return `
          <button
            type="button"
            class="pitch-toggle"
            data-select-value="${value}"
            aria-pressed="false"
            aria-label="${escapeHtml(ariaLabel)}"
          >${display}</button>
        `;
      })
      .join('');

    const pickerClass =
      selection.kind === 'pitch'
        ? 'pitch-picker'
        : `pitch-picker pitch-picker--${escapeHtml(selection.kind)}`;

    return `
      <form class="settings-card" novalidate>
        <header class="dialog-header">
          <div>
            <h2 id="settings-title" class="dialog-title">设置</h2>
          </div>
          <button type="button" class="icon-button" data-action="close" aria-label="关闭设置">
            ${renderIcon('close')}
          </button>
        </header>

        <fieldset class="setting-block">
          <legend class="sr-only">随机音域</legend>
          <div class="setting-top">
            <span class="setting-label" aria-hidden="true">随机音域</span>
            <span class="setting-scale">C0 — C8</span>
          </div>
          <div class="range-row">
            <label class="range-field">
              <span>最低音</span>
              <span class="select-wrap">
                <select class="range-select" data-range="min" aria-label="最低音">
                  ${rangeOptions}
                </select>
              </span>
            </label>
            <span class="range-separator" aria-hidden="true">至</span>
            <label class="range-field">
              <span>最高音</span>
              <span class="select-wrap">
                <select class="range-select" data-range="max" aria-label="最高音">
                  ${rangeOptions}
                </select>
              </span>
            </label>
          </div>
        </fieldset>

        <fieldset class="setting-block">
          <legend class="sr-only">${escapeHtml(selection.label)}</legend>
          <div class="setting-top">
            <span class="setting-label" aria-hidden="true">${escapeHtml(selection.label)}</span>
            <span class="setting-actions">
              <button type="button" class="text-link" data-action="select-all">全选</button>
              <button type="button" class="text-link" data-action="clear-all">清空</button>
            </span>
          </div>
          <div class="${pickerClass}">${selectionToggles}</div>
        </fieldset>

        <p class="settings-summary" data-settings-summary aria-live="polite">
          <span class="summary-dot" aria-hidden="true"></span>
          <span data-settings-summary-text></span>
        </p>

        <footer class="dialog-footer">
          <button type="button" class="reset-button" data-action="reset">恢复默认</button>
          <div class="dialog-actions">
            <button type="button" class="button-ghost" data-action="close">取消</button>
            <button type="submit" class="button-primary" data-action="save">保存设置</button>
          </div>
        </footer>
      </form>
    `;
  }

  _cacheDom() {
    this.dom = {
      form: this.dialog.querySelector('form'),
      minSelect: this.dialog.querySelector('[data-range="min"]'),
      maxSelect: this.dialog.querySelector('[data-range="max"]'),
      selectionToggles: [...this.dialog.querySelectorAll('[data-select-value]')],
      selectAll: this.dialog.querySelector('[data-action="select-all"]'),
      clearAll: this.dialog.querySelector('[data-action="clear-all"]'),
      save: this.dialog.querySelector('[data-action="save"]'),
      summary: this.dialog.querySelector('[data-settings-summary]'),
      summaryText: this.dialog.querySelector('[data-settings-summary-text]'),
    };
  }

  _sync() {
    if (!this.draft || !this.dom) return;

    const feature = this.activeFeature;
    const selection = feature.settingsSelection;
    const selected = new Set(this.draft[selection.key]);
    const copy = feature.settingsCopy ?? {
      emptySelection: '至少保留一个选项',
      noCandidates: '当前设置下没有可出的题',
      countSummary: (count) => `共 ${count} 个可选题目`,
    };

    this.dom.minSelect.value = String(this.draft.minMidi);
    this.dom.maxSelect.value = String(this.draft.maxMidi);

    for (const button of this.dom.selectionToggles) {
      const isSelected = selected.has(Number(button.dataset.selectValue));
      button.classList.toggle('is-selected', isSelected);
      button.setAttribute('aria-pressed', String(isSelected));
    }

    this.dom.selectAll.disabled = selected.size === selection.options.length;
    this.dom.clearAll.disabled = selected.size === 0;

    const candidateCount = feature.settings.countCandidates(this.draft);
    const isValidDraft = Boolean(feature.settings.normalizeDraft(this.draft));
    const invalid = !isValidDraft || candidateCount === 0;

    this.dom.summary.classList.toggle('is-invalid', invalid);
    this.dom.save.disabled = invalid;

    if (selected.size === 0) {
      this.dom.summaryText.textContent = copy.emptySelection;
    } else if (!isValidDraft) {
      this.dom.summaryText.textContent = copy.emptySelection;
    } else if (candidateCount === 0) {
      this.dom.summaryText.textContent = copy.noCandidates;
    } else {
      this.dom.summaryText.textContent = copy.countSummary(candidateCount);
    }
  }

  _handleClick(event) {
    const button = event.target.closest('button');
    if (!button || button.disabled) return;

    const action = button.dataset.action;
    if (action === 'close') {
      this.close();
      return;
    }

    const selection = this.activeFeature.settingsSelection;

    if (action === 'reset') {
      this.draft = this.activeFeature.settings.cloneDefaults();
      this._sync();
      return;
    }

    if (action === 'select-all') {
      this.draft[selection.key] = selection.options.map((option) =>
        selection.kind === 'pitch' ? option.pc : option.semitones,
      );
      this._sync();
      return;
    }

    if (action === 'clear-all') {
      this.draft[selection.key] = [];
      this._sync();
      return;
    }

    if (button.dataset.selectValue !== undefined) {
      const value = Number(button.dataset.selectValue);
      const next = new Set(this.draft[selection.key]);
      if (next.has(value)) next.delete(value);
      else next.add(value);
      this.draft[selection.key] = [...next].sort((a, b) => a - b);
      this._sync();
    }
  }

  _handleChange(event) {
    const select = event.target.closest('select[data-range]');
    if (!select || !this.draft) return;

    const value = Number(select.value);
    if (!Number.isInteger(value)) return;

    if (select.dataset.range === 'min') {
      this.draft.minMidi = value;
      if (this.draft.maxMidi < value) this.draft.maxMidi = value;
    } else {
      this.draft.maxMidi = value;
      if (this.draft.minMidi > value) this.draft.minMidi = value;
    }

    this._sync();
  }

  _handleSubmit(event) {
    event.preventDefault();
    if (!this.draft || this.dom.save.disabled) return;

    const cleanSettings = this.activeFeature.settings.normalizeDraft(this.draft);
    if (
      !cleanSettings ||
      this.activeFeature.settings.countCandidates(cleanSettings) === 0
    ) {
      return;
    }

    const saveCallback = this.onSave;
    this.close();
    saveCallback?.(cleanSettings);
  }

  _handleClosed() {
    document.documentElement.classList.remove('modal-open');
    const trigger = this.trigger;
    this.activeFeature = null;
    this.draft = null;
    this.onSave = null;
    this.trigger = null;

    if (trigger?.isConnected) {
      trigger.focus({ preventScroll: true });
    }
  }
}
