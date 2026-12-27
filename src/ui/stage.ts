// 桌面/平板战场统一缩放：把 1280×720 的逻辑版面等比缩放并铺满整个视口，
// 避免高窗口/大屏里战场缩成一条上下留空的横带，也避免元素不随屏幕放大。

export interface StageScale {
  /** 逻辑版面 → 物理像素的缩放倍率 */
  k: number;
  /** 逻辑版面宽高（CSS px）；DOM 内使用这套坐标，外层再乘 k */
  logicalW: number;
  logicalH: number;
  /** tablet：768–1099 用紧凑的三猫横排布局；desktop：≥1100 用 1280 基准布局 */
  mode: 'tablet' | 'desktop' | 'none';
}

/**
 * 计算战场缩放倍率。
 * - 手机（<768）走独立的 m-* 布局，不缩放。
 * - 平板/方屏 768–1099：逻辑画布至少 740×720；宽受限时等比放大并让高度自然变长；高度不足 720 时等比缩小（下限 0.4）。
 * - 桌面 ≥1100：逻辑高度固定不小于 720，逻辑宽度不小于 960；常见 16:9 / 16:10 屏幕上
 *   正好是 720 逻辑高，整屏按 k 放大（1280×720 → 1，1920×1080 → 1.5）。
 */
export function computeStageScale(w: number, h: number): StageScale {
  if (!(w > 0 && h > 0)) return { k: 1, logicalW: 1280, logicalH: 720, mode: 'none' };
  if (w < 768) return { k: 1, logicalW: w, logicalH: h, mode: 'none' };
  if (w < 1100) {
    // 矮窗口/宽平板（如 1024×600、1024×460）允许等比缩小，保证逻辑高不低于 720，避免战场被压扁后角色越界相压。
    const k = Math.max(0.4, Math.min(w / 740, h / 720, 1.5));
    return { k, logicalW: w / k, logicalH: h / k, mode: 'tablet' };
  }
  const k = Math.max(0.65, Math.min(h / 720, w / 960, 1.6));
  return { k, logicalW: w / k, logicalH: h / k, mode: 'desktop' };
}
