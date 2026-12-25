import { absolutePitchFeature } from './absolute-pitch.js';
import { intervalTrainingFeature } from './interval-training.js';
import { relativePitchFeature } from './relative-pitch.js';

/**
 * 功能注册表。
 * 新增一个同类型听音功能：在 features/ 新建脚本，导出同样接口的对象，
 * 然后在这里加入数组即可；首页、答题页、设置和计分无需改动。
 */
export const features = Object.freeze([
  absolutePitchFeature,
  relativePitchFeature,
  intervalTrainingFeature,
]);

export const featureMap = new Map(features.map((feature) => [feature.id, feature]));

export function getFeature(id) {
  return featureMap.get(id) ?? null;
}
