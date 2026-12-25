import { AudioEngine } from './core/audio-engine.js';
import { QuizSession } from './core/quiz-session.js';
import { SettingsStore } from './core/settings-store.js';
import { features, getFeature } from './features/index.js';
import { SettingsDialog } from './ui/settings-dialog.js';
import { renderHome } from './ui/home-view.js';
import { TrainingView } from './ui/training-view.js';

function showToast(message, { tone = 'info', duration = 3000 } = {}) {
  const toast = document.getElementById('toast');
  if (!toast) return;

  window.clearTimeout(showToast.timer);
  toast.textContent = message;
  toast.dataset.tone = tone;
  toast.classList.add('is-visible');

  showToast.timer = window.setTimeout(() => {
    toast.classList.remove('is-visible');
  }, duration);
}

class EarTrainingApp {
  constructor({ root, featureList }) {
    this.root = root;
    this.featureList = featureList;
    this.audio = new AudioEngine();
    this.store = new SettingsStore();
    this.settingsDialog = new SettingsDialog();
    this.current = null; // { feature, session, view }
  }

  start() {
    this.showHome();
    window.addEventListener(
      'pagehide',
      () => {
        this.audio.stop();
      },
      { passive: true },
    );
  }

  showHome({ focusFeatureId = null } = {}) {
    this._disposeTraining();
    this.root.innerHTML = renderHome(this.featureList);
    document.title = 'Ear Training';
    window.scrollTo(0, 0);

    for (const button of this.root.querySelectorAll('[data-start-feature]')) {
      button.addEventListener('click', () => {
        this.startFeature(button.dataset.startFeature);
      });
    }

    if (focusFeatureId) {
      this.root
        .querySelector(`[data-start-feature="${CSS.escape(focusFeatureId)}"]`)
        ?.focus({ preventScroll: true });
    }
  }

  startFeature(featureId) {
    const feature = getFeature(featureId);
    if (!feature) return;

    this._disposeTraining();

    const settings = this.store.load(feature);
    const session = new QuizSession(feature, settings);
    const view = new TrainingView({
      root: this.root,
      feature,
      session,
      audio: this.audio,
      callbacks: {
        onExit: () => this.showHome({ focusFeatureId: feature.id }),
        onOpenSettings: () => this.openSettings(),
        onNotify: (message, options) => showToast(message, options),
      },
    });

    this.current = { feature, session, view };
    window.scrollTo(0, 0);
    view.mount({ autoplay: true });
  }

  _disposeTraining() {
    this.settingsDialog.close();
    document.documentElement.classList.remove('modal-open');

    if (this.current) {
      this.current.view.destroy();
      this.current = null;
    }
    this.audio.stop();
  }

  openSettings() {
    if (!this.current || this.settingsDialog.dialog.open) return;

    const { feature, session, view } = this.current;
    this.settingsDialog.open({
      feature,
      settings: session.settings,
      trigger: view.dom.settingsButton,
      onSave: (nextSettings) => {
        if (this.current?.feature.id !== feature.id) return;

        const result = this.store.save(feature, nextSettings);
        this.current.session.updateSettings(result.settings);
        showToast(
          result.ok ? '已保存' : '设置已应用，但无法本地保存',
          { tone: result.ok ? 'info' : 'error' },
        );
        this.current.view.refreshAfterSettingsChange();
      },
    });
  }
}

const root = document.getElementById('app');
if (root) {
  new EarTrainingApp({ root, featureList: features }).start();
}
