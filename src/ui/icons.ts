/// <reference types="vite/client" />

// 原始 SVG 是唯一图形源；此处只登记稳定 key，不维护另一份路径字符串。
// 全部由 AI 原创编写 SVG 代码；来源与授权清单见 README「素材来源与授权」。
import orange from '../../art-source/cat/orange.svg?raw';
import black from '../../art-source/cat/black.svg?raw';
import white from '../../art-source/cat/white.svg?raw';
import rat from '../../art-source/boss/rat.svg?raw';
import claw from '../../art-source/card/claw.svg?raw';
import tailGuard from '../../art-source/card/tail_guard.svg?raw';
import fireClaw from '../../art-source/card/fire_claw.svg?raw';
import windBlade from '../../art-source/card/wind_blade.svg?raw';
import waterVeil from '../../art-source/card/water_veil.svg?raw';
import healingPurr from '../../art-source/card/healing_purr.svg?raw';
import miaoDescend from '../../art-source/card/miao_descend.svg?raw';
import normal from '../../art-source/intent/normal.svg?raw';
import charge from '../../art-source/intent/charge.svg?raw';
import heavy from '../../art-source/intent/heavy.svg?raw';
import fire from '../../art-source/elem/fire.svg?raw';
import wind from '../../art-source/elem/wind.svg?raw';
import water from '../../art-source/elem/water.svg?raw';
import physical from '../../art-source/elem/physical.svg?raw';
import natural from '../../art-source/elem/natural.svg?raw';
import shield from '../../art-source/status/shield.svg?raw';
import heal from '../../art-source/status/heal.svg?raw';
import energy from '../../art-source/status/energy.svg?raw';
import burn from '../../art-source/status/burn.svg?raw';
import draw from '../../art-source/status/draw.svg?raw';
import combo from '../../art-source/status/combo.svg?raw';
import restart from '../../art-source/misc/restart.svg?raw';
import log from '../../art-source/misc/log.svg?raw';
import info from '../../art-source/misc/info.svg?raw';
import sceneForecourt from '../../art-source/scene/forecourt.svg?raw';
import sceneForecourtMobile from '../../art-source/scene/forecourt-mobile.svg?raw';
import sceneHall from '../../art-source/scene/hall.svg?raw';
import fxEmber from '../../art-source/fx/ember.svg?raw';
import fxGear from '../../art-source/fx/gear.svg?raw';
import fxShieldArc from '../../art-source/fx/shield-arc.svg?raw';
import fxHealGlow from '../../art-source/fx/heal-glow.svg?raw';
import fxSpark from '../../art-source/fx/spark.svg?raw';
import fxHeart from '../../art-source/fx/heart.svg?raw';

const sources = {
  'cat/orange': orange,
  'cat/black': black,
  'cat/white': white,
  'boss/rat': rat,
  'card/claw': claw,
  'card/tail_guard': tailGuard,
  'card/fire_claw': fireClaw,
  'card/wind_blade': windBlade,
  'card/water_veil': waterVeil,
  'card/healing_purr': healingPurr,
  'card/miao_descend': miaoDescend,
  'intent/normal': normal,
  'intent/charge': charge,
  'intent/heavy': heavy,
  'elem/fire': fire,
  'elem/wind': wind,
  'elem/water': water,
  'elem/physical': physical,
  'elem/natural': natural,
  'status/shield': shield,
  'status/heal': heal,
  'status/energy': energy,
  'status/burn': burn,
  'status/draw': draw,
  'status/combo': combo,
  'misc/restart': restart,
  'misc/log': log,
  'misc/info': info,
  'scene/forecourt': sceneForecourt,
  'scene/forecourt-mobile': sceneForecourtMobile,
  'scene/hall': sceneHall,
  'fx/ember': fxEmber,
  'fx/gear': fxGear,
  'fx/shield-arc': fxShieldArc,
  'fx/heal-glow': fxHealGlow,
  'fx/spark': fxSpark,
  'fx/heart': fxHeart,
} as const;

export type IconName = keyof typeof sources;

/** 可信本地 SVG 的只读集合；图形内部无 id/defs/url 引用，可重复内联。 */
export const ICONS: Readonly<Record<IconName, string>> = Object.freeze(sources);

function escapeAttribute(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    switch (character) {
      case '&': return '&amp;';
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '"': return '&quot;';
      default: return '&#39;';
    }
  });
}

/**
 * 返回可内联的装饰性 SVG；文字标签/可访问名称由调用方提供。
 * 默认 class="icon"，可追加类名；不写固定宽高，由调用方 CSS 决定尺寸。
 * 三猫与 Boss 的 viewBox 为 160×180，其余符号为 48×48（场景图见各自 viewBox）。
 * 未知 key 回退为 misc/info；className 仅作为已转义的 class 属性值。
 */
export function icon(id: string, className?: string): string {
  const key: IconName = Object.prototype.hasOwnProperty.call(ICONS, id)
    ? id as IconName
    : 'misc/info';
  const classes = className?.trim() ? `icon ${className.trim()}` : 'icon';
  return ICONS[key].replace('<svg ', `<svg class="${escapeAttribute(classes)}" data-icon="${key}" `);
}
