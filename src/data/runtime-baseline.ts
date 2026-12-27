export const RUNTIME_BASELINE = {
  "schemaVersion": "1.0.0",
  "rulesVersion": "1.0.0",
  "defaultSeed": 20261215,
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
  }
} as const;
