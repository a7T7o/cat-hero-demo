// 规则基线配置（PDF v1.0 原规则：每回合能量固定 3 点、不累积，默认种子取题面示例 20261215）。
// CONFIG_SHA256 为下方 BASELINE_CONFIG 按 canonicalJson 序列化后的 SHA-256。
export const CONFIG_SHA256 = "13fe4c571d92db59076b8fc341be6463505082aeeeb2a6a9922d2791a26699cd";
export const RULES_VERSION = "1.0.0";
export const DEFAULT_SEED = 20261215;
export const BASELINE_CONFIG = {
  "schemaVersion": "1.0.0",
  "rulesVersion": "1.0.0",
  "project": "猫咪英雄·三回合试炼 H5 Demo",
  "source": "需求文档 v1.0",
  "defaultSeed": 20261215,
  "simulation": {
    "sampleSeeds": [
      10101,
      10102,
      10103,
      10104,
      10105,
      10106,
      10107,
      10108,
      10109,
      10110,
      10111,
      10112,
      10113,
      10114,
      10115,
      10116,
      10117,
      10118,
      10119,
      10120
    ],
    "holdoutSeeds": [
      20201,
      20202,
      20203,
      20204,
      20205,
      20206,
      20207,
      20208,
      20209,
      20210,
      20211,
      20212,
      20213,
      20214,
      20215,
      20216,
      20217,
      20218,
      20219,
      20220
    ],
    "targetWinRateMin": 0.5,
    "targetWinRateMax": 0.7,
    "targetTurnsMin": 6,
    "targetTurnsMax": 8,
    "maxTurns": 10,
    "targetPlaySecondsMin": 180,
    "targetPlaySecondsMax": 300,
    "primaryStrategy": "balanced",
    "diagnosticStrategies": [
      "aggressive",
      "survival"
    ]
  },
  "cats": [
    {
      "id": "orange",
      "name": "橘猫战士",
      "role": "坦克",
      "maxHp": 80,
      "passive": "orange_first_hit_minus_2_per_turn"
    },
    {
      "id": "black",
      "name": "黑猫刺客",
      "role": "单体输出",
      "maxHp": 60,
      "passive": "black_damage_plus_3_below_half_boss_hp"
    },
    {
      "id": "white",
      "name": "白猫祭司",
      "role": "治疗",
      "maxHp": 60,
      "passive": "white_heal_plus_2"
    }
  ],
  "tieOrder": [
    "orange",
    "black",
    "white"
  ],
  "boss": {
    "id": "rat_king",
    "name": "机械鼠王",
    "element": "wind",
    "maxHp": 260,
    "damageUsesRandom": false,
    "cycle": [
      {
        "turnType": "normal",
        "label": "普攻",
        "damage": 20,
        "targetRule": "highest_hp_alive"
      },
      {
        "turnType": "charge",
        "label": "蓄力",
        "damage": 0,
        "targetRule": null,
        "chargesNextHeavy": true
      },
      {
        "turnType": "heavy",
        "label": "重击",
        "baseDamage": 30,
        "chargedDamage": 45,
        "targetRule": "lowest_hp_alive"
      }
    ]
  },
  "cards": [
    {
      "id": "claw",
      "name": "爪击",
      "copies": 3,
      "cost": 1,
      "category": "damage",
      "element": "physical",
      "target": "boss",
      "damageBase": 12,
      "effects": []
    },
    {
      "id": "tail_guard",
      "name": "铁尾防御",
      "copies": 2,
      "cost": 1,
      "category": "shield",
      "element": "physical",
      "target": "ally_alive",
      "shieldBase": 12,
      "effects": []
    },
    {
      "id": "fire_claw",
      "name": "火焰爪",
      "copies": 2,
      "cost": 2,
      "category": "damage",
      "element": "fire",
      "target": "boss",
      "damageBase": 18,
      "effects": [
        {
          "type": "apply_boss_burn",
          "damagePerTick": 3,
          "ticks": 2,
          "stackMode": "refresh_to_max",
          "onlyIfBossAlive": true
        }
      ]
    },
    {
      "id": "wind_blade",
      "name": "风刃",
      "copies": 1,
      "cost": 1,
      "category": "damage",
      "element": "wind",
      "target": "boss",
      "damageBase": 10,
      "effects": [
        {
          "type": "draw",
          "count": 1,
          "timing": "after_damage_before_self_to_discard"
        }
      ]
    },
    {
      "id": "water_veil",
      "name": "水幕",
      "copies": 1,
      "cost": 1,
      "category": "shield",
      "element": "water",
      "target": "ally_alive",
      "shieldBase": 10,
      "effects": [
        {
          "type": "clear_cat_burn"
        }
      ]
    },
    {
      "id": "healing_purr",
      "name": "治愈呼噜",
      "copies": 2,
      "cost": 1,
      "category": "heal",
      "element": "natural",
      "target": "lowest_hp_ratio_alive_auto",
      "healBase": 10,
      "whiteBonus": 2,
      "effects": []
    },
    {
      "id": "miao_descend",
      "name": "喵神降临",
      "copies": 1,
      "cost": 3,
      "category": "damage",
      "element": "fire",
      "target": "boss",
      "damageBase": 30,
      "conditionalBaseBonus": 10,
      "conditionalOpponentState": "boss_burning_before_hit",
      "effects": []
    }
  ],
  "energy": {
    "perTurn": 3,
    "carryOver": false
  },
  "hand": {
    "openingDraw": 5,
    "firstTurnExtraDraw": 0,
    "drawPerTurnFromTurn2": 2,
    "maxSize": 8,
    "appendSide": "right",
    "overflowRule": "discard_rightmost_after_each_draw",
    "overflowDestination": "discard"
  },
  "deck": {
    "totalCards": 12,
    "shuffleAlgorithm": "fisher_yates",
    "reshuffleDiscardWhenDeckEmpty": true,
    "reshuffledCardsSource": "discard_only",
    "resolvingCardExcludedFromReshuffle": true,
    "drawStopsWhenDeckAndDiscardEmpty": true
  },
  "combo": {
    "damageCardThreshold": 3,
    "bonus": 5,
    "appliesToEachCardFromThreshold": true,
    "countsOnlyDirectDamageCards": true,
    "burnTickDoesNotCount": true,
    "resetAtStartOfPlayerTurn": true
  },
  "shield": {
    "perCatCap": 30,
    "persistsAcrossTurns": true,
    "excess": "ignored_and_logged",
    "absorbBeforeHp": true,
    "healDoesNotReduceShield": true
  },
  "healing": {
    "noRevive": true,
    "capAtMaxHp": true,
    "noTransferOverflow": true,
    "autoTarget": "lowest_hp_ratio_alive",
    "tieOrder": [
      "orange",
      "black",
      "white"
    ]
  },
  "burn": {
    "bossDamagePerTick": 3,
    "ticksPerApplication": 2,
    "stackMode": "refresh_to_max",
    "applyTiming": "after_fire_claw_direct_damage_if_boss_alive",
    "tickTiming": "end_of_player_turn_before_boss_action",
    "tickCountsOnApplyTurn": true,
    "affectedByElement": false,
    "affectedByRandom": false,
    "killsBossBeforeBossAction": true
  },
  "elements": {
    "bossElement": "wind",
    "multipliersForBossWind": [
      {
        "attacker": "fire",
        "defender": "wind",
        "numerator": 3,
        "denominator": 2,
        "label": "克制"
      },
      {
        "attacker": "wind",
        "defender": "wind",
        "numerator": 1,
        "denominator": 1,
        "label": "同属"
      },
      {
        "attacker": "water",
        "defender": "wind",
        "numerator": 3,
        "denominator": 4,
        "label": "逆克"
      },
      {
        "attacker": "physical",
        "defender": "wind",
        "numerator": 1,
        "denominator": 1,
        "label": "物理"
      }
    ],
    "fullTriangleForUnitTests": [
      {
        "attacker": "fire",
        "defender": "wind",
        "numerator": 3,
        "denominator": 2
      },
      {
        "attacker": "fire",
        "defender": "water",
        "numerator": 3,
        "denominator": 4
      },
      {
        "attacker": "fire",
        "defender": "fire",
        "numerator": 1,
        "denominator": 1
      },
      {
        "attacker": "wind",
        "defender": "water",
        "numerator": 3,
        "denominator": 2
      },
      {
        "attacker": "wind",
        "defender": "fire",
        "numerator": 3,
        "denominator": 4
      },
      {
        "attacker": "wind",
        "defender": "wind",
        "numerator": 1,
        "denominator": 1
      },
      {
        "attacker": "water",
        "defender": "fire",
        "numerator": 3,
        "denominator": 2
      },
      {
        "attacker": "water",
        "defender": "wind",
        "numerator": 3,
        "denominator": 4
      },
      {
        "attacker": "water",
        "defender": "water",
        "numerator": 1,
        "denominator": 1
      }
    ],
    "nonElementalOrSupportDoNotMultiply": true
  },
  "random": {
    "algorithm": "mulberry32",
    "damagePercent": {
      "min": 95,
      "max": 105,
      "step": 1,
      "count": 11,
      "indexFormula": "floor(u * 11)",
      "multiplierFormula": "percent / 100"
    },
    "shuffleStream": "mulberry32(seed >>> 0)",
    "damageStream": "mulberry32((seed ^ 0xA5A5A5A5) >>> 0)",
    "rounding": "exact_rational_half_up",
    "previewConsumesRng": false
  },
  "passives": {
    "orange": {
      "id": "orange_first_hit_minus_2_per_turn",
      "reduction": 2,
      "trigger": "first_damage_event_targeting_alive_orange_each_player_turn",
      "appliedBeforeShield": true,
      "consumedEvenIfShieldAbsorbsAll": true,
      "cannotGoBelowZero": true,
      "resetsAtStartOfEachPlayerTurn": true,
      "inactiveWhenDead": true
    },
    "black": {
      "id": "black_damage_plus_3_below_half_boss_hp",
      "bonus": 3,
      "thresholdRule": "bossHpBeforeHit < bossMaxHp / 2",
      "thresholdHpForBaseline": 130,
      "strict": true,
      "appliesTo": "direct_damage_cards",
      "appliedAfterRounding": true,
      "multipliedByElement": false,
      "affectedByRandom": false,
      "inactiveWhenDead": true
    },
    "white": {
      "id": "white_heal_plus_2",
      "bonus": 2,
      "appliesTo": "healing_purr_only",
      "inactiveWhenDead": true
    }
  },
  "intent": {
    "targetLockedAtRefresh": true,
    "targetLockedUntilBossAction": true,
    "refreshTiming": "after_previous_boss_action_or_at_game_start",
    "revealedBeforePlayerAction": true,
    "tieOrder": [
      "orange",
      "black",
      "white"
    ],
    "compareStat": "absolute_hp_alive_only",
    "ignoreShield": true,
    "heavyIfNotChargedFallbackDamage": 30
  },
  "turnOrder": {
    "opening": [
      "setup",
      "shuffle_deck",
      "draw_opening_5",
      "set_turn_1",
      "reveal_intent"
    ],
    "playerTurnStartFromTurn2": [
      "set_turn_number",
      "energy_reset_3",
      "combo_reset_0",
      "orange_reduction_flag_reset",
      "draw_2",
      "phase_player_action"
    ],
    "endTurn": [
      "phase_end_turn",
      "burn_tick",
      "check_boss_dead_victory",
      "boss_action",
      "check_all_cats_down_wipe",
      "check_turn10_timeout",
      "advance_turn_and_refresh_intent",
      "next_player_turn_start"
    ],
    "terminalPriority": [
      "VICTORY",
      "DEFEAT_WIPE",
      "DEFEAT_TIMEOUT"
    ]
  },
  "ui": {
    "title": "猫咪英雄·三回合试炼",
    "desktopViewport": "1280x720",
    "mobileViewport": "390x844",
    "touchTargetMinCssPx": 44,
    "noHoverDependency": true,
    "confirmPlayButton": true,
    "cancelSelection": true,
    "logDrawerOnMobile": true,
    "resultOverlay": true,
    "resultRestartSameDefaultSeed": true,
    "colors": {
      "paper": "#f6efe2",
      "ink": "#22303c",
      "orange": "#d9792b",
      "black": "#3b3f4a",
      "white": "#4b7fb5",
      "boss": "#55616b",
      "fire": "#cf5b32",
      "wind": "#3c8c7a",
      "water": "#3d6fb3",
      "danger": "#a23b3b",
      "ok": "#2f6f55"
    }
  },
  "baseStats": {
    "cardCostTotal": 16,
    "damageCardsCount": 7,
    "damageCardsCostTotal": 11,
    "nominalDirectDamage": 145,
    "nominalWithTwoFullBurns": 157,
    "nominalWithMiaoBurningAndTwoFullBurns": 172,
    "catTotalHp": 200,
    "zeroActionBossRawAttackTotal": 215,
    "zeroActionActualHpLoss": 174,
    "zeroActionEndState": {
      "orange": 26,
      "black": 0,
      "white": 0,
      "boss": 260,
      "result": "DEFEAT_TIMEOUT",
      "turn": 10
    }
  },
  "tuning": {
    "allowedParameters": [
      {
        "parameter": "boss.maxHp",
        "softRange": [
          220,
          300
        ],
        "step": 5
      },
      {
        "parameter": "boss.cycle[0].damage",
        "softRange": [
          16,
          24
        ],
        "step": 1
      },
      {
        "parameter": "boss.cycle[2].chargedDamage",
        "softRange": [
          38,
          50
        ],
        "step": 1
      },
      {
        "parameter": "cards[].damageBase|shieldBase|healBase|burn.damagePerTick",
        "softRange": "单卡基线 ±30% 内，取整；每次只改一项",
        "step": 1
      }
    ],
    "neverChangeWithoutRevalidation": [
      "energy.perTurn",
      "hand.openingDraw",
      "hand.drawPerTurnFromTurn2",
      "hand.maxSize",
      "boss.cycle turn order",
      "element multipliers",
      "random bounds",
      "combo threshold/bonus"
    ],
    "requiredLogFields": [
      "configHash",
      "rulesVersion",
      "baseline",
      "change",
      "hypothesis",
      "expected",
      "sampleResult",
      "holdoutResult",
      "decision",
      "remainingRisk"
    ],
    "maxTuningRounds": 12,
    "stopCondition": "tuning 只在 sampleSeeds 上进行（一次一项、最多 maxTuningRounds 轮）：目标达成、无新单项假设、连续两轮无改善、参数到边界或达轮次上限即冻结当前最佳；冻结后 sample 重跑标签 final，并以同一引擎/配置对 holdoutSeeds 仅验证一次；holdout 不用于再调参，未达目标如实记录胜率与差距。"
  }
} as const;
