import { escapeHtml } from './format.js';

function renderFeatureButton(feature, index) {
  return `
    <button
      type="button"
      class="home-entry"
      data-start-feature="${escapeHtml(feature.id)}"
      style="--entry-order:${index}"
    >
      <span class="home-entry-name">${escapeHtml(feature.title)}</span>
      <span class="home-entry-en" lang="en">${escapeHtml(feature.englishTitle)}</span>
    </button>
  `;
}

export function renderHome(features) {
  const entries = features.map(renderFeatureButton).join('');

  return `
    <div class="home-page">
      <main id="main-content" class="home-minimal">
        <h1 class="home-title" lang="en">Ear Training</h1>
        <div class="home-entries">${entries}</div>
      </main>
    </div>
  `;
}
