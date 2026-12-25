# Ear Training

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

一个无需构建、零运行时依赖的视唱练耳练习页。包含 **绝对音高**、**相对音高** 与 **音程训练** 三种辨认训练：使用 Web Audio 正弦波出题，带独立设置、点击音高圆圈重听、即时判题、计分与正确率。

![桌面首页](./preview/home-desktop.png)

## 运行

在线网页：https://cloudplayerqwq.github.io/Ear-Training-Page/

需要 Node.js 18+ 或任意静态文件服务器，以及支持 Web Audio 的现代浏览器（Chrome、Edge、Safari、Firefox）。

```bash
git clone <your-repository-url> ear-training
cd ear-training
npm start
# 打开 http://127.0.0.1:4173
```

`npm start` 不需要先安装依赖，它启动的是项目自带的零依赖静态服务器 `server.mjs`。也可以用 `PORT=8080 npm start` 指定端口，或使用 `python3 -m http.server 4173`。

请通过 HTTP 地址打开，不要直接双击 `index.html`：页面使用原生 ES Modules，`file://` 下浏览器会阻止模块加载。页面不加载任何 CDN、远程字体或外部请求；标题花体字已作为本地 `woff2` 字体随项目提供。

```bash
npm test
```

会用 Node 自带的测试运行器执行 `tests/` 里的 38 个单元测试，覆盖十二平均律换算、候选音池、音程组合、上下限只能是 C 音的校验、被移除选项的禁用判断、计分状态机、设置持久化与三个功能的隔离。

## 部署到 GitHub Pages

这是一个无构建的纯静态站点，全部资源使用相对路径。把仓库推送到 GitHub 后，在 **Settings → Pages → Build and deployment** 选择 **Deploy from a branch**，再选择 `main` 分支的 `/(root)` 目录即可。部署后可访问 `https://<用户名>.github.io/<仓库名>/`。

## 界面

- **首页**：暖白色背景（`#f2ede3`），只有黑色花体 `Ear Training` 标题，以及三个统一的深草绿色圆角矩形入口按钮。按钮上只有功能名和下方的小字英文名。
  - `绝对音高` / `ABSOLUTE PITCH`
  - `相对音高` / `RELATIVE PITCH`
  - `音程训练` / `INTERVAL TRAINING`
- **练习页**：保留深绿听音面板、金色圆环／声波、浅色选项面板的双栏结构。顶栏正上方放缩小的花体 `Ear Training`，其下是统计；去掉了题目标题、模式名称、说明文案、时长徽标和反馈段落。只保留：
  - 左上退出图标、正上方的缩小花体 `Ear Training`、居中的 `总局数 / 答对 / 正确率`、右上设置图标；
  - 左侧音高视觉：单音圆内为 `目标音` 和 `?`；相对音高为 `中央 C 基准` 的 `C4` 圆、箭头和 `目标音` 的 `?` 圆；音程训练为 `第一个音` 的 `?` 圆、箭头和 `第二个音` 的 `?` 圆（揭晓后都显示实际音名）。声波下方显示当前题的上下限（如 `C3 — C6`）。**没有“再听一次”按钮**，每个音高圆圈本身都是可点击的重听按钮；
  - 右侧音名或音程选项；答完后，正确选项显示 `正确答案`，错选显示 `你的选择`，下方出现 `下一题`。在设置中被移除的选项仍会显示，但会变灰且不可点击。
- **设置弹窗**：只保留标题“设置”、音域、选项多选、候选数量/错误提示以及恢复默认、取消、保存按钮。绝对音高和相对音高选择的是随机音名；音程训练选择的是随机音程种类。
- 手机端的首页与练习页同样去掉了多余内容；顶栏吸顶，帮助随时退出或打开设置。

## 功能与规则

### 1. 绝对音高

- 从设置范围内的候选音中随机抽取一个音，使用纯正弦波播放 **1 秒**。
- 进入练习、答完后点击“下一题”都会自动播放新题的目标音。
- 每次进入重新计数；任何阶段（包括播放中、揭晓答案后）点击目标音圆圈，都只重听这个目标音。
- 点击十二个音名之一后立即揭晓答案，所有选项锁定，并显示“下一题”。
- 答对时 `总局数 +1`、`答对 +1`；答错时只增加总局数。正确率按 `Math.round(答对 / 总局数 × 100)` 显示，0 题时为 `0%`。
- 左上角返回箭头随时会停止声音、回到首页，并丢弃本次统计。

### 2. 相对音高

- 每次进入本训练时，**第一次自动播放会先播基准音**（固定的中央 C：C4，MIDI 60，1 秒），间隔 0.25 秒后再自动播放目标音 1 秒。
- 此后（点击“下一题”、保存设置立即出的新题等）都**只自动播放随机目标音** 1 秒，不再自动播放基准音。
- 目标音的范围和音名由相对音高自己的设置决定；基准音始终是 C4，不受音域设置影响。
- 点击左侧 `中央 C 基准` 的 `C4` 圆圈，只重听基准音；点击右侧 `目标音` 的圆圈，只重听目标音；点击后只播放所点的那一个音。揭晓后 `?` 会变成目标音的实际音高，例如 `F4`。
- 选项、计分、正确率、下一题和退出规则与绝对音高相同。

### 3. 音程训练

- 每局先从已选的音程种类中等概率抽一种，再从该音程在范围内的所有合法根音中等概率抽一个作为第一个音；第二个音 = 第一个音 + 该音程的半音数，所以始终位于第一个音上方 0–12 个半音之间（最低同度、最高八度），两个音都必须落在设置音域内。
- 每局自动依次播放两个音：每个音各 1 秒，中间间隔 0.25 秒；**每一题都是两个音**，不会像相对音高那样只播目标音。
- 左侧用 `第一个音` → `第二个音` 两个 `?` 圆表示正在播放的两个音；答题前不显示它们的音名，答完后才显示两个实际音高。点击第一个/第二个圆圈，分别只重听那一个音。
- 答案有 13 个，按顺序是：`同度`、`小二度`、`大二度`、`小三度`、`大三度`、`纯四度`、`三全音`、`纯五度`、`小六度`、`大六度`、`小七度`、`大七度`、`八度`（对应 0–12 个半音）。
- 答完后，正确音程显示 `正确答案`，错选显示 `你的选择`，并出现 `下一题`；计分、正确率、退出规则与绝对音高相同。

### 4. 音名与音程约定

- 十二个选项固定为：`C`、`bD`、`D`、`bE`、`E`、`F`、`bG`、`G`、`bA`、`A`、`bB`、`B`。
- 其中 `b` 表示降号（如 `bD` = D♭）。界面把它排版成较小的上标样式，但复制文本和存储值仍是 `bD`。
- 音高按十二平均律计算：`f = 440 × 2^((MIDI − 69) / 12)`，A4 = 440 Hz，C4 ≈ 261.63 Hz。
- 音程按半音数确定：同度 = 0、小二度 = 1、……、纯五度 = 7、……、八度 = 12。`三全音` 即 6 个半音。

### 5. 设置

点击练习页右上角的滑杆图标。设置只会在点击“保存设置”后写回；点“取消”、右上角关闭或按 `Esc` 都会丢弃草稿。

- **随机音域**：最低音、最高音两个选择器都只能选择 **C 音**：`C0`、`C1`、`C2`、`C3`、`C4`、`C5`、`C6`、`C7`、`C8`，各 9 个选项；不能把 D、E、bD 等其他音作为上下限。两端都包含；如果最低音被调到最高音之上（或反之），另一端会自动跟随到同一音，始终保证 `min ≤ max`。旧数据中上下限不是 C 音时会回退为默认设置。音程训练里，这个范围**同时约束第一个音和第二个音**，两个音都不能超出范围。
- **绝对音高 / 相对音高：随机出现的音名**：十二个音名可任意开关，也可“全选”“清空”“恢复默认”。例如 `C0–C8 + 仅 C/bD` 共 17 个候选音；默认 `C3–C6`（MIDI 48–84）且全部十二个音名可选，共 37 个候选音。
- **音程训练：随机出现的音程种类**：13 个音程可任意开关，也可“全选”“清空”“恢复默认”。默认全部打开时，C3–C6 范围内共有 403 个 `(第一个音, 第二个音)` 组合；只选同度 / 大三度 / 八度时为 37 + 33 + 25 = 95 个组合。
- **组合规则**：音名类候选音 = 音域内、且音名被选中的所有音（边界之间仍包含升降音）。音程类候选组合 = 在音域内、两个音都合法的所有高低音对。弹窗底部会实时显示 `共 N 个可选音` 或 `共 N 个可选组合`。
- **置灰不可点击机制（三个功能统一）**：答题页始终显示完整的答案选项；只要某个选项在设置里被移除（对音名/音程而言），或者当前音域内根本无法出现它，对应按钮就会变灰并禁用，无法点击。例如只有 C/bD 时，其他十个音名选项会置灰；只保留同度/大三度/八度时，其余十个音程会置灰。已作答后，仍会说清 `正确答案 / 你的选择`。
- **范围文字**：听音面板声波下方显示当前题生成时使用的上下限，例如 `C3 — C6`。保存新范围后会立即按新设置重新出题，并同步刷新为新的上下限文字。
- **校验**：音名类至少要选一个音名，音程类至少要选一种音程；且当前音域内至少要有一个可用候选（音名类为音，音程类为音程组合），否则“保存设置”禁用，并显示 `至少选择一个音名` / `至少选择一种音程` 或 `这个范围内没有可出的音` / `这个范围内没有可出的音程组合`。
- **生效时间**：点击“保存设置”后立即丢弃当前题（无论是否已作答），按新设置生成并自动播放一道新题，同时刷新圆内的音高与上下限文字；相对音高此时属于进入训练后的后续题，因此只自动播放目标音，音程训练则仍自动播放两个音。总局数、答对、正确率保留。弹窗打开时会先停止原来正在播放的声音。
- **独立与记忆**：三个功能各用独立的 `localStorage` 键，互不影响；刷新或下次再进入仍会读取各自保存的设置。

```text
绝对音高：ear-training:settings:absolute-pitch:v1
相对音高：ear-training:settings:relative-pitch:v1
音程训练：ear-training:settings:interval-training:v1
```

保存的格式示例：

```json
{
  "minMidi": 12,
  "maxMidi": 108,
  "pitchClasses": [0, 1]
}
```

默认三个功能的音域都是 `minMidi: 48`（C3）、`maxMidi: 84`（C6）。绝对音高和相对音高的 `pitchClasses` 为 `[0,1,…,11]`（全部十二个音名）；音程训练的 `intervalTypes` 为 `[0,1,…,12]`（全部十三种音程）。如果浏览器禁用了本地存储，页面仍然可用，只是设置不会跨刷新记忆，保存时会提示“设置已应用，但无法本地保存”。

## 界面预览

| 绝对音高（播放中，点击圆圈可重听） | 相对音高（揭晓后） |
| --- | --- |
| ![绝对音高训练](./preview/training-absolute-playing.png) | ![相对音高训练](./preview/training-relative-correct.png) |

| 音程训练（播放中） | 音程训练（揭晓后） |
| --- | --- |
| ![音程训练播放中](./preview/training-interval-playing.png) | ![音程训练揭晓后](./preview/training-interval-correct.png) |

| 设置弹窗 | 手机端首页 |
| --- | --- |
| ![设置弹窗](./preview/settings-dialog.png) | <img src="./preview/mobile-home.png" width="260" alt="手机端首页" /> |

| 音程设置弹窗 | 音程选项被移除后的置灰状态 |
| --- | --- |
| ![音程设置弹窗](./preview/settings-interval.png) | ![被移除的音程选项置灰](./preview/training-interval-filtered.png) |

更多截图在 [`preview/`](./preview/)：桌面端三种训练、设置弹窗、390px 手机端首页、作答后的完整手机端页面与设置底部面板。

## 文件结构

```text
ear-training/
├── index.html                     页面壳、SVG 图标、字体预加载
├── css/styles.css                 全部样式、响应式与减少动态效果适配
├── js/
│   ├── app.js                     组合根：切页、会话、设置保存提示
│   ├── core/
│   │   ├── music.js               十二平均律、音名、频率与音域工具
│   │   ├── intervals.js           13 种音程（同度→八度）及半音数
│   │   ├── audio-engine.js        Web Audio 正弦波引擎（调度、淡入淡出、停止）
│   │   ├── quiz-session.js        与 DOM 无关的答题／计分状态机
│   │   └── settings-store.js      按功能独立读写 localStorage
│   ├── features/
│   │   ├── absolute-pitch.js      功能 1：出题、判题、自动播放与单圈重听
│   │   ├── relative-pitch.js      功能 2：C4 基准；首题播基准，之后播目标音；两圈分别重听
│   │   ├── interval-training.js   功能 3：随机高低两个音、13 种音程与每局自动双音
│   │   ├── pitch-settings.js      两个音高功能共用的设置结构校验
│   │   ├── interval-settings.js   音程训练的音域 + 音程种类设置与合法组合枚举
│   │   └── index.js               功能注册表
│   └── ui/
│       ├── home-view.js           极简首页模板
│       ├── training-view.js       通用答题页模板与交互
│       ├── settings-dialog.js     通用设置弹窗
│       └── format.js              转义、音名排版与图标
├── tests/                         Node 单元测试（零依赖，38 个）
├── preview/                       预览截图
├── assets/
│   ├── favicon.svg
│   └── fonts/                     Great Vibes 字体与 OFL 许可
├── server.mjs                     本地静态服务器
├── package.json
└── README.md
```

## 音频实现

`js/core/audio-engine.js` 直接用 `AudioContext` 调度 `OscillatorNode`：

- 波形固定为 `sine`，每个音独立建振荡器与增益包络。
- 时长在音频时钟上调度为 1.000 秒；包络包含 30ms 淡入和 55ms 淡出（都在这 1 秒内），避免起音与收音的咔哒声。
- 每次进入相对音高训练的第一次自动播放是基准音 + 目标音两个 1 秒正弦音（间隔 0.25 秒），此后每次自动播放或点击任一圆圈都只触发一个 1 秒正弦音。`AudioEngine.play()` 的带间隔序列调度也用于这第一次双音播放。
- 音程训练**每一题**都自动播放两个 1 秒正弦音（先低音/第一个音，再第二个音，间隔 0.25 秒）；点击某个圆圈时只播放该圆圈对应的单音。
- 点击圆圈重听、切换题目、保存设置、打开设置或退出时会调用 `stop()`，已调度的振荡器会被立即停止并断开。
- 播放进度和圆圈高亮由独立的短间隔计时器驱动，不使用会随后台标签页暂停的 `requestAnimationFrame`。
- 音频上下文只在用户操作时创建／恢复；不支持 Web Audio 或播放失败时，页面用短暂的 toast 提示，不会抛出未捕获异常。

## 如何继续添加功能

新增一个同类型听音功能通常只需要两步：

1. 在 `js/features/` 新建一个脚本，导出实现下面接口的对象；
2. 把它加入 `js/features/index.js` 的 `features` 数组。

首页会自动多出一个同样式的深绿入口按钮；练习页、音频播放、计分、设置弹窗和设置持久化会自动复用它。

```js
// js/features/melody-pitch.js（示意）
import { PITCH_OPTIONS, midiToNoteName, pitchOptionForMidi } from '../core/music.js';
import {
  createPitchSettingsDefinition,
  formatPitchRange,
  listCandidateMidis,
} from './pitch-settings.js';

export const melodyPitchFeature = {
  id: 'melody-pitch',
  title: '旋律音高',
  englishTitle: 'Melody pitch',
  optionKind: 'pitch',
  answerPanelLabel: '选择音名',
  optionsAriaLabel: '音名选项',

  settings: createPitchSettingsDefinition({
    storageKey: 'ear-training:settings:melody-pitch:v1', // 独立键
    defaultMinMidi: 48,
    defaultMaxMidi: 84,
  }),

  // 如果仍是十二音名，就能直接复用现有选项；其他题型可替换成自己的选项数组。
  options: PITCH_OPTIONS,
  playbackGap: 0.25,
  settingsSelection: {
    key: 'pitchClasses',
    label: '随机出现的音名',
    kind: 'pitch',
    options: PITCH_OPTIONS,
  },
  settingsCopy: {
    emptySelection: '至少选择一个音名',
    noCandidates: '这个范围内没有可出的音',
    countSummary: (count) => `共 ${count} 个可选音`,
  },

  // 返回你需要的题目数据。
  createQuestion(settings, random = Math.random) {
    const notes = listCandidateMidis(settings);
    return { targetMidi: notes[Math.floor(random() * notes.length)] };
  },
  getCorrectOptionId(question) {
    return pitchOptionForMidi(question.targetMidi).id;
  },
  getCorrectAnswerLabel(question) {
    return midiToNoteName(question.targetMidi);
  },
  // 听音面板声波下方的当前上下限文字。
  getRangeLabel(settings) {
    return formatPitchRange(settings);
  },
  isOptionAvailable(option, settings) {
    return (
      settings.pitchClasses.includes(option.pc) &&
      listCandidateMidis(settings).some((midi) => midi % 12 === option.pc)
    );
  },
  // 自动播放的音符列表，以及它对应哪个听音圆圈（0 = 基准圆，1 = 目标圆）。
  getAutoPlay(question) {
    return {
      notes: [{ midi: question.targetMidi, duration: 1, waveform: 'sine' }],
      stepIndex: 1,
    };
  },
  // 听音面板里的音高圆。每个圆圈都有自己的 playback（点击时只播这一个音）。
  // revealed 为 true 时把 ? 换成答案。
  getListeningSteps(question, { revealed = false } = {}) {
    return [
      {
        label: '基准音',
        value: 'C4',
        role: 'reference',
        replayLabel: '重听基准音',
        playback: [{ midi: 60, duration: 1, waveform: 'sine' }],
      },
      {
        label: '目标音',
        value: revealed ? midiToNoteName(question.targetMidi) : '?',
        role: 'target',
        replayLabel: '重听目标音',
        playback: [{ midi: question.targetMidi, duration: 1, waveform: 'sine' }],
      },
    ];
  },
};
```

然后在注册表里追加即可：

```js
// js/features/index.js
import { melodyPitchFeature } from './melody-pitch.js';
export const features = Object.freeze([
  absolutePitchFeature,
  relativePitchFeature,
  intervalTrainingFeature,
  melodyPitchFeature,
]);
```

可复用的层次：

- **纯逻辑**：`QuizSession` 只依赖功能对象的 `createQuestion`、`getCorrectOptionId`、`getCorrectAnswerLabel`，与界面、声音无关。
- **音频**：`AudioEngine.play(notes, { gap })` 接受任意 `{ midi, duration }` 序列，不限定两个音。
- **设置**：`createPitchSettingsDefinition`（音域 + 音名）和 `createIntervalSettingsDefinition`（音域 + 音程种类）都提供 `normalize`、`normalizeDraft`、`countCandidates`。`SettingsDialog` 从 `settingsSelection`（设置键、标签与选项）和 `settingsCopy`（空选/无候选/计数文案）渲染弹窗，因此两种设置共用同一套界面。若未来设置超出这两种类型，可在弹窗里按 `feature.id` 扩展独立面板。
- **界面**：答题页从功能对象读取左侧步骤、选项、正确答案、自动播放和每步重听音频，所以只要沿用现有选项结构，新功能不用修改 `training-view.js`。`getAutoPlay()` 决定自动播什么（`notes` + 对应圆圈 `stepIndex`），点击圆圈时则播放该步骤自己的 `playback`。`isOptionAvailable(option, settings)` 决定答案选项是否启用：返回 `false` 的选项会在答题页置灰并禁用。当前听音圆是给 1–2 个步骤设计的（单音 / 双音）。

## 设计与实现说明

- 首页背景为暖白色 `#f2ede3`；标题为本地打包的 **Great Vibes** 花体（SIL OFL 1.1，许可见 `assets/fonts/OFL-GreatVibes.txt`），颜色近黑，三个入口按钮统一使用练习页的深草绿 `#1d3c2f`。首页没有导航、页脚、标签、装饰图形或阴影。练习页顶部复用同一花体字并缩小为约 58px，放在统计正上方。
- 练习页保留深绿 + 金色 + 米白的配色和双栏主结构；统计、反馈、退出与设置只保留必要信息。圆内显示 `目标音` / `中央 C 基准`，音程训练显示 `第一个音` / `第二个音`，声波下方显示当前题的上下限范围。实际结果通过选项配色、`正确答案 / 你的选择` 状态和金色圆环呈现；答对的读屏播报放在视觉隐藏的 `role="status"` 区域中。
- 音程训练用 5 列（手机端 3 列）的 13 个音程选项，和前面的音名选项保持同一套按钮样式；`同度` → `八度` 按半音数排列。被设置移除（或当前音域无法出现）的选项保留在原位、降低对比度并使用原生 `disabled`，悬停提示和读屏名称也会说明它未启用。
- 在 1440×900 视口与 390px / 320px 宽度下验证过布局，无横向滚动；练习页在桌面一屏完成，顶栏在所有尺寸吸顶。
- 设置了可见的 `:focus-visible` 样式、原生模态 `<dialog>` 焦点约束、`Esc` 关闭、跳过导航链接，以及音名的自然语言读法（如 `bD，读作“降D”`）。
- 支持 `prefers-reduced-motion`：关闭声波跳动和图标旋转等非必要动画。
- 不收集、不上传任何数据；唯一持久化内容是上述三个 `localStorage` 设置键。

## 许可证

- 本项目的源代码和文档采用 [MIT License](./LICENSE) 开源。
- `assets/fonts/` 下的 **Great Vibes** 字体采用 [SIL Open Font License 1.1](./assets/fonts/OFL-GreatVibes.txt)，其版权声明和许可证全文随字体一同保留；字体许可不适用于本项目其余代码。
