/**
 * 与界面、音频无关的答题状态机。
 * 新功能只要实现同样的 feature 接口，就能直接复用它。
 */
export class QuizSession {
  constructor(feature, settings, { random = Math.random } = {}) {
    if (!feature) throw new Error('QuizSession 需要一个 feature');
    this.feature = feature;
    this.settings = settings ?? feature.settings.cloneDefaults();
    this.random = random;
    this.currentQuestion = null;
    this.answered = false;
    this.lastResult = null;
    this.stats = { total: 0, correct: 0 };
  }

  nextRound() {
    this.currentQuestion = this.feature.createQuestion(this.settings, this.random);
    this.answered = false;
    this.lastResult = null;
    return this.currentQuestion;
  }

  updateSettings(settings) {
    this.settings = settings;
    // 当前题保持原样；新设置从下一题开始生效。
  }

  submitAnswer(optionId) {
    if (!this.currentQuestion) throw new Error('当前没有可作答的题目');
    if (this.answered) return null;

    const correctOptionId = this.feature.getCorrectOptionId(this.currentQuestion);
    const correct = optionId === correctOptionId;

    this.answered = true;
    this.stats.total += 1;
    if (correct) this.stats.correct += 1;

    this.lastResult = {
      optionId,
      correctOptionId,
      correct,
      correctAnswer: this.feature.getCorrectAnswerLabel(this.currentQuestion),
    };
    return this.lastResult;
  }

  get accuracy() {
    if (this.stats.total === 0) return 0;
    return Math.round((this.stats.correct / this.stats.total) * 100);
  }

  get statsSnapshot() {
    return {
      total: this.stats.total,
      correct: this.stats.correct,
      accuracy: this.accuracy,
    };
  }
}
