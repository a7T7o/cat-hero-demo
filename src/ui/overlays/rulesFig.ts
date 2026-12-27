// “这怎么玩” 6 幅示意小图（AI 原创内联 SVG，同一色板）。每一幅只说明一条规矩。
import type { RulesPage } from '../../data/presentation/rulesCards';
import type { EngineConfig } from '../../domain';
import { RUNTIME_BASELINE } from '../../data/runtime-baseline';

const T = `fill="#f6efe2" font-family="inherit"`;

function goalFig(): string {
  return `<svg viewBox="0 0 320 300" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <text x="160" y="40" text-anchor="middle" ${T} font-size="14" font-weight="700">十响之内，打断发条</text>
    <rect x="56" y="62" width="208" height="22" rx="11" fill="#22303c" stroke="#93a5b0" stroke-width="2"/>
    <rect x="58" y="64" width="204" height="18" rx="9" fill="#93a5b0"/>
    <text x="160" y="108" text-anchor="middle" fill="#ffd79a" font-size="15" font-weight="800">机械鼠王 · 260 命</text>
    <g transform="translate(160,170)">
      <circle r="26" fill="#f0a44b"/>
      <circle cx="-12" cy="20" r="12" fill="#d9792b"/><circle cx="12" cy="20" r="12" fill="#d9792b"/><circle cx="0" cy="34" r="12" fill="#d9792b"/>
      <text x="0" y="6" text-anchor="middle" fill="#22303c" font-size="15" font-weight="800">10</text>
    </g>
    <text x="160" y="262" text-anchor="middle" fill="#cbbfa4" font-size="11.5">十响钟面；三盏猫火一盏都不能全灭</text>
  </svg>`;
}
function energyFig(): string {
  let orbs = '';
  for (let i = 0; i < 3; i++) orbs += `<circle cx="${104 + i * 56}" cy="52" r="19" fill="${i < 2 ? '#f0a44b' : '#2c3c40'}" stroke="#ffdca3" stroke-width="2"/>`;
  return `<svg viewBox="0 0 320 300" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    ${orbs}
    <text x="160" y="98" text-anchor="middle" ${T} font-size="13" font-weight="700">活猫 3 / 2 / 1 只 → 每回合 3 / 2 / 1 枚</text>
    <g transform="translate(40,118)">
      <rect width="84" height="110" rx="10" fill="#f6efe2"/>
      <circle cx="19" cy="19" r="12" fill="#d9792b"/><text x="19" y="24" text-anchor="middle" fill="#fff" font-size="13" font-weight="800">1</text>
      <text x="42" y="82" text-anchor="middle" fill="#22303c" font-size="13" font-weight="800">爪击</text>
    </g>
    <g transform="translate(138,118)">
      <rect width="84" height="110" rx="10" fill="#f6efe2"/>
      <circle cx="19" cy="19" r="12" fill="#d9792b"/><text x="19" y="24" text-anchor="middle" fill="#fff" font-size="13" font-weight="800">2</text>
      <text x="42" y="82" text-anchor="middle" fill="#22303c" font-size="13" font-weight="800">火焰爪</text>
    </g>
    <g transform="translate(236,118)" opacity=".55">
      <rect width="52" height="96" rx="10" fill="#f6efe2"/>
      <text x="26" y="54" text-anchor="middle" fill="#22303c" font-size="11" font-weight="700">下响</text>
    </g>
    <text x="160" y="270" text-anchor="middle" fill="#cbbfa4" font-size="11.5">没花完的火籽不带过去 · 手牌最多 8 张</text>
  </svg>`;
}
function intentFig(): string {
  return `<svg viewBox="0 0 320 300" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <rect x="48" y="22" width="224" height="56" rx="14" fill="#ffe9df" stroke="#b3482f" stroke-width="2"/>
    <text x="66" y="48" fill="#8f1f12" font-size="14" font-weight="800">重击</text>
    <text x="66" y="66" fill="#8f1f12" font-size="12" font-weight="700">已盯上 白猫</text>
    <text x="254" y="62" text-anchor="end" fill="#8f1f12" font-size="30" font-weight="800">45</text>
    <path d="M150 80 Q 200 130 238 188" fill="none" stroke="#ff6a55" stroke-width="4" stroke-dasharray="10 8" stroke-linecap="round"/>
    <g transform="translate(250,214)">
      <ellipse cx="0" cy="44" rx="34" ry="7" fill="#f0a44b" opacity=".35"/>
      <rect x="-18" y="0" width="36" height="40" rx="12" fill="#4b7fb5"/>
      <circle cx="0" cy="-6" r="16" fill="#4b7fb5"/>
      <path d="M-14 -16 L-10 -32 L-2 -20 M14 -16 L10 -32 L2 -20" fill="#4b7fb5"/>
      <circle cx="-6" cy="-6" r="2" fill="#fff"/><circle cx="6" cy="-6" r="2" fill="#fff"/>
    </g>
    <text x="16" y="104" text-anchor="start" fill="#ffd79a" font-size="11.5" font-weight="700">已盯上 = 不换人</text>
    <text x="16" y="124" text-anchor="start" fill="#cbbfa4" font-size="10.5">中途加壳、回命都不改目标</text>
    <text x="160" y="278" text-anchor="middle" fill="#cbbfa4" font-size="11.5">普攻 → 上发条 → 重击</text>
  </svg>`;
}
function shieldFig(): string {
  return `<svg viewBox="0 0 320 300" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <text x="24" y="34" fill="#e9e2d2" font-size="13" font-weight="700">给被盯上的猫加壳</text>
    <g transform="translate(92,132)">
      <rect x="-30" y="0" width="48" height="62" rx="14" fill="#4b7fb5"/>
      <circle cx="-6" cy="-6" r="21" fill="#4b7fb5"/>
      <path d="M-25 -18 L-20 -40 L-10 -24 M13 -18 L8 -40 L-2 -24" fill="#4b7fb5"/>
      <path d="M-56 20 Q -80 42 -58 70 L-8 70 Q 14 42 -10 20" fill="none" stroke="#9fd2ff" stroke-width="7" stroke-linecap="round"/>
      <text x="-6" y="98" text-anchor="middle" fill="#bcd8ff" font-size="13" font-weight="800">壳 24 → 30</text>
    </g>
    <text x="204" y="118" fill="#cbbfa4" font-size="11">重击 30（蓄力后 45）</text>
    <text x="208" y="138" fill="#8a8f93" font-size="11">− 壳 30</text>
    <text x="208" y="158" fill="#f6efe2" font-size="12">− 橘围裙 2</text>
    <line x1="204" y1="168" x2="300" y2="168" stroke="#6f8a90"/>
    <text x="208" y="190" fill="#ff9e78" font-size="15" font-weight="800">掉 13 点命</text>
    <text x="160" y="274" text-anchor="middle" fill="#cbbfa4" font-size="11.5">壳有边，最多 30；多的挡不住</text>
  </svg>`;
}
function fireFig(): string {
  return `<svg viewBox="0 0 320 300" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <text x="160" y="36" text-anchor="middle" fill="#ffb072" font-size="15" font-weight="800">火 ×1.5</text>
    <text x="82" y="92" text-anchor="middle" fill="#f6efe2" font-size="12">火焰爪</text>
    <text x="82" y="120" text-anchor="middle" fill="#ffb072" font-size="24" font-weight="800">27</text>
    <text x="82" y="140" text-anchor="middle" fill="#cbbfa4" font-size="10.5">18 × 1.5</text>
    <text x="238" y="92" text-anchor="middle" fill="#f6efe2" font-size="12">喵神降临</text>
    <text x="238" y="120" text-anchor="middle" fill="#ffb072" font-size="24" font-weight="800">60</text>
    <text x="238" y="140" text-anchor="middle" fill="#cbbfa4" font-size="10.5">(30+10) × 1.5</text>
    <path d="M28 170 Q 160 208 292 170" fill="none" stroke="#ff9e78" stroke-width="2" stroke-dasharray="4 6"/>
    <text x="160" y="200" text-anchor="middle" fill="#ffd79a" font-size="12" font-weight="700">它身上有火 → 喵神基础 +10</text>
    <g transform="translate(160,242)">
      <path d="M0 22 C-10 10 -5 0 0 -10 C4 -2 10 2 8 14 C6 20 3 22 0 22 Z" fill="#cf5b32"/>
      <path d="M0 17 C-4 11 -2 5 0 0 C3 6 5 10 4 15 C3 17 1 18 0 17 Z" fill="#f0a44b"/>
    </g>
    <text x="160" y="288" text-anchor="middle" fill="#cbbfa4" font-size="11">本响末 −3，下响末 −3（在它出手前烧）</text>
  </svg>`;
}
function comboFig(): string {
  let cards = '';
  for (let i = 0; i < 3; i++) cards += `<g transform="translate(${30 + i * 86},74)"><rect width="70" height="88" rx="9" fill="#f6efe2" opacity="${i < 2 ? '.55' : '1'}"/><text x="35" y="54" text-anchor="middle" fill="#22303c" font-size="11" font-weight="800">伤害</text><text x="35" y="74" text-anchor="middle" fill="${i < 2 ? '#6b7580' : '#c9631f'}" font-size="12" font-weight="800">${i < 2 ? '12' : '17'}</text></g>`;
  return `<svg viewBox="0 0 320 300" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <text x="160" y="42" text-anchor="middle" ${T} font-size="14" font-weight="800">第三张接上了：+5</text>
    ${cards}
    <g transform="translate(28,190)"><circle cx="18" cy="14" r="15" fill="#3b3f4a"/><text x="68" y="19" fill="#f6efe2" font-size="12" font-weight="700">鼠王半血以下 · 黑猫 +3</text></g>
    <g transform="translate(28,230)"><circle cx="18" cy="14" r="15" fill="#4b7fb5"/><text x="68" y="19" fill="#f6efe2" font-size="12" font-weight="700">白猫亮着 · 呼噜 +2</text></g>
    <text x="160" y="288" text-anchor="middle" fill="#cbbfa4" font-size="11">护盾、治疗和燃烧不凑连击</text>
  </svg>`;
}

export function cardFaceRules(kind: RulesPage['fig'], config: EngineConfig = RUNTIME_BASELINE): string {
  let svg: string;
  switch (kind) {
    case 'goal': svg = goalFig(); break;
    case 'energy': svg = energyFig(); break;
    case 'intent': svg = intentFig(); break;
    case 'shield': svg = shieldFig(); break;
    case 'fire': svg = fireFig(); break;
    case 'combo': svg = comboFig(); break;
  }
  const heavy = config.boss.cycle.find(c => c.turnType === 'heavy')!;
  const fire = config.cards.find(c => c.id === 'fire_claw')!;
  const miao = config.cards.find(c => c.id === 'miao_descend')!;
  const base = 'baseDamage' in heavy ? heavy.baseDamage : 0;
  const charged = 'chargedDamage' in heavy ? heavy.chargedDamage : 0;
  const f = 'damageBase' in fire ? fire.damageBase : 0;
  const m = 'damageBase' in miao ? miao.damageBase : 0;
  const bonus = 'conditionalBaseBonus' in miao ? miao.conditionalBaseBonus : 0;
  // 图示也使用当前数值，绝不让旧版 20/45/18/30 混入新规则说明。
  if (kind === 'goal') svg = svg.replace('260 命', `${config.boss.maxHp} 血量`);
  if (kind === 'intent') svg = svg.replace('>45<', `>${charged}<`);
  if (kind === 'shield') svg = svg.replace('重击 30（蓄力后 45）', `蓄力重击 ${charged}`)
    .replace('壳 24 → 30', `壳 ${Math.max(0, config.shield.perCatCap - 6)} → ${config.shield.perCatCap}`)
    .replace('− 壳 30', `− 护盾 ${config.shield.perCatCap}`)
    .replace('掉 13 点命', `掉 ${Math.max(0, charged - config.shield.perCatCap - config.passives.orange.reduction)} 血量`)
    .replace('最多 30', `最多 ${config.shield.perCatCap}`);
  if (kind === 'fire') svg = svg.replace('>27<', `>${Math.round(f * 1.5)}<`).replace('18 × 1.5', `${f} × 1.5`)
    .replace('>60<', `>${Math.round((m + bonus) * 1.5)}<`).replace('(30+10) × 1.5', `(${m}+${bonus}) × 1.5`)
    .replace('喵神基础 +10', `喵神基础 +${bonus}`);
  void base;
  return svg;
}
