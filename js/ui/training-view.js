import {
  escapeHtml,
  pitchAriaLabel,
  renderIcon,
  renderPitchMarkup,
  spokenPitchName,
} from './format.js';

const WAVE_BAR_HEIGHTS = [
  10, 16, 24, 34, 22, 14, 20, 32, 38, 26, 16, 12, 22, 36, 30, 18, 12, 20, 32, 26, 18, 14, 24, 34,
  22, 14, 18, 26, 16,
];

function optionAriaLabel(option) {
  return pitchAriaLabel(option.label);
}

/**
 * 通用训练界面。
 * 功能脚本提供题目、选项与播放序列；这里只负责交互与呈现。
 */
export class TrainingView {
  constructor({ root, feature, session, audio, callbacks = {} }) {
    this.root = root;
    this.feature = feature;
    this.session = session;
    this.audio = audio;
    this.callbacks = callbacks;

    this.dom = {};
    this.optionButtons = [];
    this.currentSteps = [];
    this.destroyed = false;
    this.roundNumber = 0;
    this.roundToken = 0;
    this.currentQuestion = null;

    this.playing = false;
    this.activeIndex = -1;
    this.playbackStepOffset = 0;
    this.progress = 0;

    this._syncTopbar = () => {
      if (this.destroyed || !this.dom.topbar) return;
      this.dom.topbar.classList.toggle('is-stuck', window.scrollY > 0);
    };
  }

  mount({ autoplay = true } = {}) {
    document.title = 'Ear Training';
    this.root.innerHTML = this._template();
    this._cacheDom();
    this._renderOptions();
    this._bindEvents();
    this._syncTopbar();
    this._showNextRound({ autoplay, focusMain: true });
  }

  destroy() {
    this.destroyed = true;
    this.roundToken += 1;
    window.removeEventListener('scroll', this._syncTopbar);
    this.audio.stop();
  }

  /** 设置保存后立即按新设置开始一道新题，累计统计保持不变。 */
  refreshAfterSettingsChange() {
    if (this.destroyed) return;
    this._showNextRound({ autoplay: true });
  }

  _template() {
    const bars = WAVE_BAR_HEIGHTS.map(
      (height, index) =>
        `<span style="--bar-height:${height}px;--bar-delay:${-((index * 73) % 650)}ms"></span>`,
    ).join('');

    return `
      <div class="training-page" data-feature="${escapeHtml(this.feature.id)}" data-round="0">
        <header class="training-topbar">
          <div class="training-topbar-inner shell">
            <button
              type="button"
              class="icon-control exit-button"
              data-action="exit"
              aria-label="退出训练"
              title="退出训练"
            >
              ${renderIcon('arrow-left')}
            </button>

            <h1 class="training-title" lang="en">Ear Training</h1>

            <dl class="compact-stats" aria-label="本次训练统计">
              <div class="compact-stat">
                <dt>总局数</dt>
                <dd data-stat="total">0</dd>
              </div>
              <div class="compact-stat">
                <dt>答对</dt>
                <dd data-stat="correct">0</dd>
              </div>
              <div class="compact-stat compact-stat--accuracy">
                <dt>正确率</dt>
                <dd><span data-stat="accuracy">0</span><span class="stat-unit">%</span></dd>
              </div>
            </dl>

            <button
              type="button"
              class="icon-control settings-button"
              data-action="settings"
              aria-label="设置"
              title="设置"
            >
              ${renderIcon('sliders')}
            </button>
          </div>
        </header>

        <main id="main-content" class="training-main shell" tabindex="-1">
          <div class="training-grid">
            <section class="listen-panel" aria-label="听音">
              <div class="listen-visual">
                <svg class="progress-orbit" viewBox="0 0 100 100" aria-hidden="true">
                  <circle class="orbit-track" cx="50" cy="50" r="47" pathLength="100"></circle>
                  <circle class="orbit-progress" cx="50" cy="50" r="47" pathLength="100"></circle>
                </svg>
                <div
                  class="tone-steps"
                  data-steps
                  data-step-count="1"
                  role="group"
                  aria-label="重听音高"
                ></div>
              </div>

              <div class="wave-bars" aria-hidden="true">${bars}</div>

              <p class="range-text" data-range-text hidden></p>
            </section>

            <section class="answer-panel" aria-label="${escapeHtml(this.feature.answerPanelLabel)}">
              <div
                class="pitch-grid${this.feature.optionKind === 'interval' ? ' pitch-grid--interval' : ''}"
                role="group"
                aria-label="${escapeHtml(this.feature.optionsAriaLabel)}"
                data-options
              ></div>

              <div class="response-dock">
                <span
                  class="sr-only"
                  data-feedback-text
                  role="status"
                  aria-live="polite"
                  aria-atomic="true"
                ></span>
                <button type="button" class="next-button" data-action="next" hidden>
                  <span>下一题</span>
                  ${renderIcon('arrow-right')}
                </button>
              </div>
            </section>
          </div>
        </main>
      </div>
    `;
  }

  _cacheDom() {
    const page = this.root.querySelector('.training-page');
    this.dom = {
      page,
      topbar: page.querySelector('.training-topbar'),
      main: page.querySelector('.training-main'),
      statTotal: page.querySelector('[data-stat="total"]'),
      statCorrect: page.querySelector('[data-stat="correct"]'),
      statAccuracy: page.querySelector('[data-stat="accuracy"]'),
      listenPanel: page.querySelector('.listen-panel'),
      steps: page.querySelector('[data-steps]'),
      orbitProgress: page.querySelector('.orbit-progress'),
      rangeText: page.querySelector('[data-range-text]'),
      options: page.querySelector('[data-options]'),
      nextButton: page.querySelector('[data-action="next"]'),
      feedbackText: page.querySelector('[data-feedback-text]'),
      exitButton: page.querySelector('[data-action="exit"]'),
      settingsButton: page.querySelector('[data-action="settings"]'),
    };
  }

  _bindEvents() {
    window.addEventListener('scroll', this._syncTopbar, { passive: true });
    this.dom.steps.addEventListener('click', (event) => {
      const button = event.target.closest('.tone-token');
      if (!button) return;
      this._playStep(Number(button.dataset.stepIndex));
    });
    this.dom.exitButton.addEventListener('click', () => {
      this.audio.stop();
      this.callbacks.onExit?.();
    });
    this.dom.settingsButton.addEventListener('click', () => {
      this.audio.stop();
      this.callbacks.onOpenSettings?.();
    });
    this.dom.options.addEventListener('click', (event) => {
      const button = event.target.closest('[data-option-id]');
      if (!button || button.disabled) return;
      this._submit(button.dataset.optionId);
    });
    this.dom.nextButton.addEventListener('click', () => {
      this._showNextRound({ autoplay: true, focusTarget: true });
    });
  }

  _renderOptions() {
    const optionClass =
      this.feature.optionKind === 'interval' ? ' pitch-option--interval' : '';

    this.dom.options.innerHTML = this.feature.options
      .map(
        (option) => `
          <button
            type="button"
            class="pitch-option${optionClass}"
            data-option-id="${escapeHtml(option.id)}"
            aria-label="${escapeHtml(optionAriaLabel(option))}"
          >
            <span class="pitch-label">${renderPitchMarkup(option.label)}</span>
            <span class="option-status" aria-hidden="true"></span>
          </button>
        `,
      )
      .join('');

    this.optionButtons = [...this.dom.options.querySelectorAll('[data-option-id]')];
  }

  _showNextRound({ autoplay = false, focusMain = false, focusTarget = false } = {}) {
    if (this.destroyed) return;

    this.roundToken += 1;
    this.roundNumber += 1;
    this.dom.page.dataset.round = String(this.roundNumber);

    const roundSettings = this.session.settings;
    this.currentQuestion = this.session.nextRound();
    this.playing = false;
    this.activeIndex = -1;
    this.playbackStepOffset = 0;
    this.progress = 0;

    this._renderRange(roundSettings);
    this._renderSteps({ revealed: false });
    this._resetOptions(roundSettings);
    this._setStats(this.session.statsSnapshot);
    this._resetResponse();
    this._renderPlaybackState();

    if (autoplay) this._playAuto();

    if (focusMain) {
      this.dom.main.focus({ preventScroll: true });
    } else if (focusTarget) {
      this.dom.steps.querySelector('.tone-token--target')?.focus({ preventScroll: true });
    }
  }

  _renderSteps({ revealed }) {
    const steps = this.feature.getListeningSteps(this.currentQuestion, { revealed });
    this.currentSteps = steps;
    this.dom.steps.dataset.stepCount = String(steps.length);

    this.dom.steps.innerHTML = steps
      .map((step, index) => {
        const connector =
          index > 0
            ? `<span class="tone-connector" aria-hidden="true">${renderIcon('arrow-right')}</span>`
            : '';
        const stateClass = step.value === '?' ? ' is-hidden' : '';
        const activeClass = index === this.activeIndex ? ' is-active' : '';
        const replayLabel = step.replayLabel ?? `重听${step.label}`;

        return `
          ${connector}
          <button
            type="button"
            class="tone-token tone-token--${escapeHtml(step.role)}${stateClass}${activeClass}"
            data-step-index="${index}"
            title="${escapeHtml(replayLabel)}"
          >
            <span class="tone-label">${escapeHtml(step.label)}</span>
            <strong class="tone-value">${renderPitchMarkup(step.value)}</strong>
            <span class="sr-only">，点击重听</span>
          </button>
        `;
      })
      .join('');
  }

  _renderRange(settings) {
    const rangeLabel = this.feature.getRangeLabel?.(settings) ?? '';
    this.dom.rangeText.textContent = rangeLabel;
    this.dom.rangeText.hidden = !rangeLabel;
  }

  _resetOptions(settings) {
    for (const button of this.optionButtons) {
      const option = this.feature.options.find((item) => item.id === button.dataset.optionId);
      const isAvailable = this.feature.isOptionAvailable?.(option, settings) ?? true;

      button.disabled = !isAvailable;
      button.classList.remove('is-correct', 'is-wrong', 'is-faded');
      button.classList.toggle('is-unavailable', !isAvailable);
      button.dataset.unavailable = String(!isAvailable);
      button.setAttribute(
        'aria-label',
        isAvailable ? optionAriaLabel(option) : `${optionAriaLabel(option)}，未启用`,
      );
      if (isAvailable) button.removeAttribute('title');
      else button.title = '已在设置中移除，或当前音域内不可用';

      const status = button.querySelector('.option-status');
      if (status) status.textContent = '';
    }
  }

  _setStats(stats) {
    this.dom.statTotal.textContent = String(stats.total);
    this.dom.statCorrect.textContent = String(stats.correct);
    this.dom.statAccuracy.textContent = String(stats.accuracy);
  }

  _resetResponse() {
    this.dom.nextButton.hidden = true;
    this.dom.feedbackText.textContent = '';
  }

  _playAuto() {
    if (this.destroyed || !this.currentQuestion) return;
    const autoPlay = this.feature.getAutoPlay(this.currentQuestion, {
      roundNumber: this.roundNumber,
    });
    this._playNotes(autoPlay.notes, autoPlay.stepIndex ?? 0);
  }

  _playStep(stepIndex) {
    if (this.destroyed || !this.currentQuestion) return;
    const step = this.currentSteps[stepIndex];
    if (!step?.playback?.length) return;
    this._playNotes(step.playback, stepIndex);
  }

  _playNotes(notes, stepIndex = 0) {
    if (this.destroyed || !notes?.length) return;
    if (!this.audio.supported) {
      this.callbacks.onNotify?.('当前浏览器无法播放声音', { tone: 'error' });
      return;
    }

    this.playbackStepOffset = stepIndex;
    const token = this.roundToken;

    void this.audio.play(notes, {
      gap: this.feature.playbackGap,
      onUpdate: (event) => {
        if (this.destroyed || token !== this.roundToken) return;
        this._handleAudioUpdate(event);
      },
    });
  }

  _handleAudioUpdate(event) {
    switch (event.type) {
      case 'start':
      case 'progress':
        this.playing = true;
        this.activeIndex =
          Number.isInteger(event.activeIndex) && event.activeIndex >= 0
            ? event.activeIndex + this.playbackStepOffset
            : -1;
        this.progress = Number.isFinite(event.progress) ? event.progress : 0;
        break;
      case 'finish':
      case 'stop':
        this.playing = false;
        this.activeIndex = -1;
        this.progress = 0;
        break;
      case 'error':
        this.playing = false;
        this.activeIndex = -1;
        this.progress = 0;
        this.callbacks.onNotify?.('声音没有播放成功，请检查浏览器的声音设置', {
          tone: 'error',
        });
        break;
      default:
        return;
    }

    this._renderPlaybackState();
  }

  _renderPlaybackState() {
    this.dom.page.classList.toggle('is-playing', this.playing);
    this.dom.listenPanel.classList.toggle('is-playing', this.playing);
    this.dom.orbitProgress.style.strokeDashoffset = String(100 - this.progress * 100);

    for (const token of this.dom.steps.querySelectorAll('.tone-token')) {
      token.classList.toggle(
        'is-active',
        this.playing && Number(token.dataset.stepIndex) === this.activeIndex,
      );
    }
  }

  _submit(optionId) {
    if (!this.currentQuestion || this.session.answered) return;

    const result = this.session.submitAnswer(optionId);
    if (!result) return;

    this._renderSteps({ revealed: true });
    this._markOptions(result);
    this._setStats(this.session.statsSnapshot);
    this._renderPlaybackState();
    this._showFeedback(result);
  }

  _markOptions(result) {
    for (const button of this.optionButtons) {
      const optionId = button.dataset.optionId;
      const option = this.feature.options.find((item) => item.id === optionId);
      const isCorrect = optionId === result.correctOptionId;
      const isChosenWrong = optionId === result.optionId && !result.correct;

      if (button.dataset.unavailable === 'true') {
        button.disabled = true;
        continue;
      }

      button.disabled = true;
      button.classList.toggle('is-correct', isCorrect);
      button.classList.toggle('is-wrong', isChosenWrong);
      button.classList.toggle('is-faded', !isCorrect && !isChosenWrong);

      const status = button.querySelector('.option-status');
      if (status) {
        status.textContent = isCorrect ? '正确答案' : isChosenWrong ? '你的选择' : '';
      }

      const spoken = spokenPitchName(option.label);
      const pronunciation = spoken === option.label ? '' : `，读作“${spoken}”`;
      const stateLabel = isCorrect ? '正确答案' : isChosenWrong ? '你的选择，错误' : '';
      button.setAttribute('aria-label', `${option.label}${stateLabel}${pronunciation}`);
    }
  }

  _showFeedback(result) {
    const chosenOption = this.feature.options.find((item) => item.id === result.optionId);
    const correctAnswer = spokenPitchName(result.correctAnswer);
    const chosenName = chosenOption ? spokenPitchName(chosenOption.label) : '';

    this.dom.feedbackText.textContent = result.correct
      ? `回答正确，正确答案是 ${correctAnswer}。`
      : `回答错误，正确答案是 ${correctAnswer}，你选择的是 ${chosenName}。`;

    this.dom.nextButton.hidden = false;
    this.dom.nextButton.focus({ preventScroll: true });
  }
}
