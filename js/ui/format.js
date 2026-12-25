/** 小型 HTML 转义工具：页面里的元数据都来自本项目的功能脚本。 */
export function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

/**
 * 把 "bD" / "bD4" / "C4" 渲染成排版更细致的音名。
 * 文本内容仍然严格等于原字符串，方便复制、搜索与读屏。
 */
export function renderPitchMarkup(value) {
  const source = String(value);
  if (source === '?') return '?';

  const match = /^(b?)([A-G])(\d*)$/.exec(source);
  if (!match) return escapeHtml(source);

  const accidental = match[1] ? `<span class="accidental">${match[1]}</span>` : '';
  const octave = match[3] ? `<span class="octave">${match[3]}</span>` : '';
  return `${accidental}<span class="letter">${match[2]}</span>${octave}`;
}

/** 给读屏用的自然读法，例如 bD -> 降D。 */
export function spokenPitchName(value) {
  const source = String(value);
  return source.replace(/^b([A-G])/, '降$1');
}

/**
 * 读屏名称以可见文字开头，再补充降号读法。
 * 这样既便于理解，也满足“可见标签需包含在无障碍名称中”的要求。
 */
export function pitchAriaLabel(value) {
  const source = String(value);
  const spoken = spokenPitchName(source);
  return spoken === source ? source : `${source}，读作“${spoken}”`;
}

export function renderIcon(name) {
  return `<svg class="icon" aria-hidden="true" focusable="false"><use href="#icon-${name}"></use></svg>`;
}
