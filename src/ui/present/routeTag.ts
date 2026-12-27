// 路线标签：只读派生，只看本局 stats/log；不猜牌、不排序、不评分、不改 state。
// 四条线索对应 03 §三：连击抢攻 / 铁壁磨血 / 双火引爆 / 控牌保灯。
// 只有本局真的出现对应数据才出标签；没出现就直接为空。
import type { EngineConfig, GameState } from '../../domain';
import { COPY } from '../../data/presentation/copy';

export type RouteTagKey = 'combo' | 'brace' | 'burn' | 'keepalive';

export interface RouteTag {
  key: RouteTagKey;
  label: string;
  text: string;
}

export function routeTagsOf(state: GameState, config: EngineConfig): RouteTag[] {
  const s = state.stats;
  const out: RouteTag[] = [];

  const comboHits = state.log.filter(ev => ev.type === 'BOSS_DAMAGED' && ev.breakdown.comboBonus > 0).length;
  if (comboHits > 0) {
    out.push({ key: 'combo', label: COPY.routeTag.label.combo, text: COPY.routeTag.text.combo(comboHits) });
  }

  const shieldPlays = (s.playedByName.tail_guard ?? 0) + (s.playedByName.water_veil ?? 0);
  if (s.shieldAbsorbed > 0 && shieldPlays > 0) {
    out.push({ key: 'brace', label: COPY.routeTag.label.brace, text: COPY.routeTag.text.brace(s.shieldAbsorbed) });
  }

  if (s.burnDamageDealt > 0 && (s.playedByName.fire_claw ?? 0) > 0) {
    out.push({ key: 'burn', label: COPY.routeTag.label.burn, text: COPY.routeTag.text.burn(s.burnDamageDealt) });
  }

  // 只在三盏灯都亮着时才说“三盏灯都亮着”；救过命但仍有猫灯灭时不出这条。
  if (s.healingDone > 0 && (s.playedByName.healing_purr ?? 0) > 0
    && state.cats.orange.alive && state.cats.black.alive && state.cats.white.alive) {
    out.push({ key: 'keepalive', label: COPY.routeTag.label.keepalive, text: COPY.routeTag.text.keepalive(s.healingDone) });
  }

  return out;
}
