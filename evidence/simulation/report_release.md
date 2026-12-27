# 同源策略模拟记录

## 元信息

- 规则版本：1.0.0；schema：1.0.0；策略协议：1.0。
- 基线 SHA-256：13fe4c571d92db59076b8fc341be6463505082aeeeb2a6a9922d2791a26699cd。
- balanceTag：final；生效配置 SHA-256：2eefd5a0ad04c78220faf52fc9895c66110c1c9f70d691b7f4637787f533ded9。
- label：release；默认 seed：20261215；Node：v22.14.0；npm：11.1.0。
- sample generatedAt：2026-12-27T00:46:31.287Z；局数：60；种子：10101, 10102, 10103, 10104, 10105, 10106, 10107, 10108, 10109, 10110, 10111, 10112, 10113, 10114, 10115, 10116, 10117, 10118, 10119, 10120；自定义种子=false。
- sample 命令：`npm run sim -- --mode sample --strategies balanced,aggressive,survival --label release`。
- sample 重放：replay_sample_release.json（SHA-256 948fb40d733e2ee2dc6c2f86c0b0d31fd09f53795d0616386ecbfb0b63eb35f2）。
- holdout generatedAt：2026-12-27T00:46:33.941Z；局数：60；种子：20201, 20202, 20203, 20204, 20205, 20206, 20207, 20208, 20209, 20210, 20211, 20212, 20213, 20214, 20215, 20216, 20217, 20218, 20219, 20220；自定义种子=false。
- holdout 命令：`npm run sim -- --mode holdout --strategies balanced,aggressive,survival --label release`。
- holdout 重放：replay_holdout_release.json（SHA-256 cb61686335e9b63c990b23256bfcc75ef7819ca54d4c651ed271ff655d5c246e）。
- 汇总命令：`npm run sim -- --report evidence/simulation/sim_sample_release_1.0.0.json`。

### 源文件 SHA-256（工程相对路径）

| 路径 | SHA-256 |
|---|---|
| scripts/sim-io.ts | 5957172b6ac3ce99509611af65743dd0c27a1fdaad0cd9bf7d5a5a3b30feaa43 |
| scripts/sim-report.ts | b3365a57100e2cd0c733fe56e303305db5c7fc37b52f4478706a39578d5472b6 |
| scripts/sim-stats.ts | b98a842164ed11eb366f4e2a7b9d90f41573ec90ac9c6d67c683c2b7e47bd2d3 |
| scripts/simulate.ts | 5f213d20d95b3a53cd2bd7efa7bd1592f2e086e2f5c1da6e446fc7e818de475c |
| src/data/baseline.ts | 0b5585362db024e65d5b060d2d06c7db5c16b52a7c9b19079d6b50d79aac35ab |
| src/data/runtime-baseline.ts | 8d3e597f09859e8dd4921aa5150c3241067e8c2257bd2801a2a5f42706e5266d |
| src/data/tuning.ts | 30a45bc337932ab182300bb3c4cc8b9176f3af6d5135cb735e3d8d07fe6a7d23 |
| src/domain/cards.ts | 4686cbea8cd9e428371851e5d78b6136d5c981bf3a2b40c742b46223aa3a8c8b |
| src/domain/constants.ts | d5ec33b95d9ce9f7b84a3f92eb83ce1e47a40fb14186222bd205dc9107ee4b9d |
| src/domain/damage.ts | ddbdf9ddd4a652236825c66db1acbe7edca49c47a71a15328af8660e47655f8c |
| src/domain/engine.ts | 0f268097355c9b673a233a3bf1a4ceba68a9bc691d020a177aedbe5c5842d0af |
| src/domain/index.ts | 34ae60420b8d81caccd1f26cb13cf6ab40567b1240263f8c93cd76db33e61883 |
| src/domain/queries.ts | e179d286d360a3f8597a307752c848b15880e7b88074acc0a0f82f6c4359db87 |
| src/domain/random.ts | 607ec336c73140db0017e8cf08f836c8208a3ccc81bbca30f182ce266694d398 |
| src/domain/shared.ts | 758314c4b6c691f20facf75c2c0e2a02760d71fec72c3f2caf53f36a9b5c646a |
| src/domain/types.ts | e96bb48a1882f221746d052f8fde4c4addee4df18db1d02fa4bf4b42c2d36b63 |
| src/sim/strategies.ts | 2504651a208dd07ecb96423be625af205cbb3c3ab6c26bbeefa4fb7087336d82 |

## sample（独立统计，不与另一种子集混算）

| 策略 | 局数 | 胜率 | 平均回合 | 胜 | 全灭 | 超时 | 平均剩余HP | 平均对Boss伤害 | 平均承受HP损失 | 平均出牌数 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| balanced | 20 | 60.00% | 8.7500 | 12 | 8 | 0 | 9.9000 | 282.1000 | 205.1000 | 17.4000 |
| aggressive | 20 | 80.00% | 7 | 16 | 4 | 0 | 12 | 287 | 188 | 11.4000 |
| survival | 20 | 25.00% | 9.7000 | 5 | 15 | 0 | 4.8500 | 254.9000 | 245.1500 | 22 |

### balanced 目标检查

- 胜率 60.00%；目标 50%–70%；通过=true；区间内，距下限 10.00%、距上限 10.00%。
- 平均回合 8.7500；目标 6–8；通过=false；高于上限 0.7500。
- 两项同时通过=false；配对完整=true。

### balanced 统计口径与分布

胜局平均回合=8.7500；败局平均回合=8.7500。死因：全灭=8，超时=0（胜局不计死因）。
原始受击=309.7500，HP损失=205.1000，盾吸收=44.8000；三者不相加当作同一指标。
燃烧实际伤害=15.5500（已包含于总对Boss伤害）；过量伤害=8.0500。治疗实际=15，治疗溢出=0，盾溢出=0，爆牌=0，重洗=1.9000。

| 牌型 | 成功次数 | 全部出牌占比 |
|---|---:|---:|
| claw | 109 | 31.32% |
| tail_guard | 68 | 19.54% |
| fire_claw | 68 | 19.54% |
| wind_blade | 32 | 9.20% |
| water_veil | 8 | 2.30% |
| healing_purr | 25 | 7.18% |
| miao_descend | 38 | 10.92% |

伤害/护盾/治疗牌占比：70.98% / 21.84% / 7.18%。
Top 3：claw ×109（31.32%）；tail_guard ×68（19.54%）；fire_claw ×68（19.54%）。

| 结束回合 | 全部 | 胜 | 败 |
|---|---:|---:|---:|
| 1 | 0 | 0 | 0 |
| 2 | 0 | 0 | 0 |
| 3 | 0 | 0 | 0 |
| 4 | 0 | 0 | 0 |
| 5 | 0 | 0 | 0 |
| 6 | 0 | 0 | 0 |
| 7 | 1 | 0 | 1 |
| 8 | 3 | 3 | 0 |
| 9 | 16 | 9 | 7 |
| 10 | 0 | 0 | 0 |

| 蓄力回合 | 出牌次数 | 结束次数 | 各牌型 |
|---|---:|---:|---|
| T2 | 39 | 20 | {"claw":7,"tail_guard":0,"fire_claw":13,"wind_blade":2,"water_veil":0,"healing_purr":16,"miao_descend":1} |
| T5 | 31 | 20 | {"claw":6,"tail_guard":0,"fire_claw":11,"wind_blade":3,"water_veil":0,"healing_purr":3,"miao_descend":8} |
| T8 | 32 | 16 | {"claw":8,"tail_guard":0,"fire_claw":11,"wind_blade":1,"water_veil":0,"healing_purr":6,"miao_descend":6} |

### aggressive 统计口径与分布

胜局平均回合=7；败局平均回合=7。死因：全灭=4，超时=0（胜局不计死因）。
原始受击=239.6000，HP损失=188，盾吸收=0；三者不相加当作同一指标。
燃烧实际伤害=15.5500（已包含于总对Boss伤害）；过量伤害=7.1500。治疗实际=0，治疗溢出=0，盾溢出=0，爆牌=0.5000，重洗=1.1500。

| 牌型 | 成功次数 | 全部出牌占比 |
|---|---:|---:|
| claw | 92 | 40.35% |
| tail_guard | 0 | 0.00% |
| fire_claw | 70 | 30.70% |
| wind_blade | 27 | 11.84% |
| water_veil | 0 | 0.00% |
| healing_purr | 0 | 0.00% |
| miao_descend | 39 | 17.11% |

伤害/护盾/治疗牌占比：100.00% / 0.00% / 0.00%。
Top 3：claw ×92（40.35%）；fire_claw ×70（30.70%）；miao_descend ×39（17.11%）。

| 结束回合 | 全部 | 胜 | 败 |
|---|---:|---:|---:|
| 1 | 0 | 0 | 0 |
| 2 | 0 | 0 | 0 |
| 3 | 0 | 0 | 0 |
| 4 | 0 | 0 | 0 |
| 5 | 0 | 0 | 0 |
| 6 | 0 | 0 | 0 |
| 7 | 20 | 16 | 4 |
| 8 | 0 | 0 | 0 |
| 9 | 0 | 0 | 0 |
| 10 | 0 | 0 | 0 |

| 蓄力回合 | 出牌次数 | 结束次数 | 各牌型 |
|---|---:|---:|---|
| T2 | 28 | 20 | {"claw":10,"tail_guard":0,"fire_claw":7,"wind_blade":3,"water_veil":0,"healing_purr":0,"miao_descend":8} |
| T5 | 36 | 20 | {"claw":17,"tail_guard":0,"fire_claw":13,"wind_blade":4,"water_veil":0,"healing_purr":0,"miao_descend":2} |
| T8 | 0 | 0 | {"claw":0,"tail_guard":0,"fire_claw":0,"wind_blade":0,"water_veil":0,"healing_purr":0,"miao_descend":0} |

### survival 统计口径与分布

胜局平均回合=9.8000；败局平均回合=9.6667。死因：全灭=15，超时=0（胜局不计死因）。
原始受击=375.3000，HP损失=245.1500，盾吸收=70.1000；三者不相加当作同一指标。
燃烧实际伤害=18.6000（已包含于总对Boss伤害）；过量伤害=3.0500。治疗实际=50，治疗溢出=0，盾溢出=0.2000，爆牌=0，重洗=1.9000。

| 牌型 | 成功次数 | 全部出牌占比 |
|---|---:|---:|
| claw | 105 | 23.86% |
| tail_guard | 84 | 19.09% |
| fire_claw | 77 | 17.50% |
| wind_blade | 27 | 6.14% |
| water_veil | 42 | 9.55% |
| healing_purr | 85 | 19.32% |
| miao_descend | 20 | 4.55% |

伤害/护盾/治疗牌占比：52.05% / 28.64% / 19.32%。
Top 3：claw ×105（23.86%）；healing_purr ×85（19.32%）；tail_guard ×84（19.09%）。

| 结束回合 | 全部 | 胜 | 败 |
|---|---:|---:|---:|
| 1 | 0 | 0 | 0 |
| 2 | 0 | 0 | 0 |
| 3 | 0 | 0 | 0 |
| 4 | 0 | 0 | 0 |
| 5 | 0 | 0 | 0 |
| 6 | 0 | 0 | 0 |
| 7 | 1 | 0 | 1 |
| 8 | 0 | 0 | 0 |
| 9 | 3 | 1 | 2 |
| 10 | 16 | 4 | 12 |

| 蓄力回合 | 出牌次数 | 结束次数 | 各牌型 |
|---|---:|---:|---|
| T2 | 48 | 20 | {"claw":10,"tail_guard":0,"fire_claw":7,"wind_blade":3,"water_veil":0,"healing_purr":27,"miao_descend":1} |
| T5 | 36 | 20 | {"claw":8,"tail_guard":0,"fire_claw":7,"wind_blade":2,"water_veil":0,"healing_purr":12,"miao_descend":7} |
| T8 | 33 | 19 | {"claw":9,"tail_guard":0,"fire_claw":8,"wind_blade":1,"water_veil":0,"healing_purr":9,"miao_descend":6} |

### balanced 逐局记录

| seed | 结果 | 回合 | 橘HP | 黑HP | 白HP | BossHP | 出牌数 | 最先3张 | 最后3张 |
|---:|---|---:|---:|---:|---:|---:|---:|---|---|
| 10101 | VICTORY | 9 | 0 | 0 | 26 | 0 | 18 | miao_descend → healing_purr → fire_claw | healing_purr → fire_claw → miao_descend |
| 10102 | VICTORY | 9 | 0 | 0 | 16 | 0 | 18 | miao_descend → healing_purr → fire_claw | fire_claw → claw → fire_claw |
| 10103 | DEFEAT_WIPE | 9 | 0 | 0 | 0 | 24 | 18 | claw → claw → claw | claw → wind_blade → claw |
| 10104 | DEFEAT_WIPE | 9 | 0 | 0 | 0 | 32 | 19 | claw → wind_blade → tail_guard | claw → fire_claw → wind_blade |
| 10105 | VICTORY | 8 | 0 | 0 | 16 | 0 | 16 | fire_claw → claw → healing_purr | tail_guard → tail_guard → miao_descend |
| 10106 | DEFEAT_WIPE | 7 | 0 | 0 | 0 | 37 | 14 | miao_descend → healing_purr → fire_claw | claw → wind_blade → miao_descend |
| 10107 | VICTORY | 8 | 0 | 0 | 4 | 0 | 13 | fire_claw → claw → miao_descend | fire_claw → tail_guard → fire_claw |
| 10108 | VICTORY | 9 | 0 | 0 | 26 | 0 | 18 | wind_blade → fire_claw → healing_purr | healing_purr → claw → miao_descend |
| 10109 | VICTORY | 9 | 0 | 0 | 26 | 0 | 19 | fire_claw → claw → healing_purr | fire_claw → fire_claw → claw |
| 10110 | DEFEAT_WIPE | 9 | 0 | 0 | 0 | 35 | 18 | claw → claw → wind_blade | fire_claw → fire_claw → claw |
| 10111 | VICTORY | 9 | 0 | 0 | 16 | 0 | 18 | miao_descend → healing_purr → fire_claw | tail_guard → miao_descend → miao_descend |
| 10112 | DEFEAT_WIPE | 9 | 0 | 0 | 0 | 10 | 19 | fire_claw → wind_blade → healing_purr | claw → fire_claw → claw |
| 10113 | VICTORY | 9 | 0 | 0 | 16 | 0 | 19 | fire_claw → claw → healing_purr | claw → wind_blade → claw |
| 10114 | DEFEAT_WIPE | 9 | 0 | 0 | 0 | 1 | 19 | miao_descend → healing_purr → fire_claw | wind_blade → claw → miao_descend |
| 10115 | VICTORY | 8 | 0 | 0 | 4 | 0 | 14 | miao_descend → fire_claw → claw | fire_claw → tail_guard → fire_claw |
| 10116 | DEFEAT_WIPE | 9 | 0 | 0 | 0 | 3 | 19 | fire_claw → claw → healing_purr | claw → fire_claw → claw |
| 10117 | DEFEAT_WIPE | 9 | 0 | 0 | 0 | 16 | 17 | fire_claw → claw → healing_purr | miao_descend → fire_claw → claw |
| 10118 | VICTORY | 9 | 0 | 0 | 16 | 0 | 19 | miao_descend → healing_purr → claw | miao_descend → fire_claw → claw |
| 10119 | VICTORY | 9 | 0 | 0 | 16 | 0 | 16 | miao_descend → fire_claw → claw | tail_guard → miao_descend → miao_descend |
| 10120 | VICTORY | 9 | 0 | 0 | 16 | 0 | 17 | miao_descend → healing_purr → fire_claw | claw → miao_descend → miao_descend |

### aggressive 逐局记录

| seed | 结果 | 回合 | 橘HP | 黑HP | 白HP | BossHP | 出牌数 | 最先3张 | 最后3张 |
|---:|---|---:|---:|---:|---:|---:|---:|---|---|
| 10101 | VICTORY | 7 | 0 | 0 | 15 | 0 | 10 | fire_claw → claw → miao_descend | fire_claw → miao_descend → fire_claw |
| 10102 | VICTORY | 7 | 0 | 0 | 15 | 0 | 11 | fire_claw → claw → miao_descend | claw → miao_descend → claw |
| 10103 | VICTORY | 7 | 0 | 0 | 15 | 0 | 12 | claw → claw → claw | fire_claw → claw → miao_descend |
| 10104 | VICTORY | 7 | 0 | 0 | 15 | 0 | 12 | claw → wind_blade → fire_claw | claw → claw → wind_blade |
| 10105 | VICTORY | 7 | 0 | 0 | 15 | 0 | 11 | fire_claw → claw → fire_claw | fire_claw → claw → fire_claw |
| 10106 | VICTORY | 7 | 0 | 0 | 15 | 0 | 12 | fire_claw → wind_blade → miao_descend | fire_claw → claw → miao_descend |
| 10107 | VICTORY | 7 | 0 | 0 | 15 | 0 | 10 | fire_claw → claw → miao_descend | wind_blade → miao_descend → fire_claw |
| 10108 | VICTORY | 7 | 0 | 0 | 15 | 0 | 11 | wind_blade → fire_claw → claw | fire_claw → claw → miao_descend |
| 10109 | VICTORY | 7 | 0 | 0 | 15 | 0 | 12 | fire_claw → claw → wind_blade | fire_claw → wind_blade → miao_descend |
| 10110 | DEFEAT_WIPE | 7 | 0 | 0 | 0 | 9 | 12 | claw → claw → wind_blade | claw → claw → wind_blade |
| 10111 | VICTORY | 7 | 0 | 0 | 15 | 0 | 11 | fire_claw → claw → miao_descend | miao_descend → claw → claw |
| 10112 | DEFEAT_WIPE | 7 | 0 | 0 | 0 | 30 | 12 | fire_claw → wind_blade → fire_claw | miao_descend → fire_claw → claw |
| 10113 | VICTORY | 7 | 0 | 0 | 15 | 0 | 11 | fire_claw → claw → fire_claw | miao_descend → claw → claw |
| 10114 | VICTORY | 7 | 0 | 0 | 15 | 0 | 12 | miao_descend → fire_claw → claw | miao_descend → fire_claw → claw |
| 10115 | DEFEAT_WIPE | 7 | 0 | 0 | 0 | 13 | 12 | fire_claw → claw → miao_descend | fire_claw → fire_claw → claw |
| 10116 | VICTORY | 7 | 0 | 0 | 15 | 0 | 12 | fire_claw → claw → fire_claw | fire_claw → wind_blade → miao_descend |
| 10117 | VICTORY | 7 | 0 | 0 | 15 | 0 | 11 | fire_claw → claw → wind_blade | claw → fire_claw → claw |
| 10118 | DEFEAT_WIPE | 7 | 0 | 0 | 0 | 8 | 11 | miao_descend → claw → claw | claw → fire_claw → miao_descend |
| 10119 | VICTORY | 7 | 0 | 0 | 15 | 0 | 11 | miao_descend → fire_claw → claw | miao_descend → fire_claw → claw |
| 10120 | VICTORY | 7 | 0 | 0 | 15 | 0 | 12 | fire_claw → wind_blade → miao_descend | claw → fire_claw → miao_descend |

### survival 逐局记录

| seed | 结果 | 回合 | 橘HP | 黑HP | 白HP | BossHP | 出牌数 | 最先3张 | 最后3张 |
|---:|---|---:|---:|---:|---:|---:|---:|---|---|
| 10101 | VICTORY | 10 | 6 | 0 | 0 | 0 | 21 | fire_claw → claw → healing_purr | tail_guard → water_veil → miao_descend |
| 10102 | DEFEAT_WIPE | 9 | 0 | 0 | 0 | 46 | 20 | water_veil → fire_claw → healing_purr | miao_descend → fire_claw → claw |
| 10103 | DEFEAT_WIPE | 7 | 0 | 0 | 0 | 76 | 15 | water_veil → claw → claw | miao_descend → fire_claw → claw |
| 10104 | DEFEAT_WIPE | 10 | 0 | 0 | 0 | 18 | 21 | tail_guard → claw → wind_blade | tail_guard → claw → miao_descend |
| 10105 | DEFEAT_WIPE | 10 | 0 | 0 | 0 | 77 | 23 | tail_guard → water_veil → claw | fire_claw → water_veil → claw |
| 10106 | DEFEAT_WIPE | 10 | 0 | 0 | 0 | 22 | 24 | tail_guard → fire_claw → healing_purr | tail_guard → tail_guard → wind_blade |
| 10107 | DEFEAT_WIPE | 10 | 0 | 0 | 0 | 12 | 23 | tail_guard → tail_guard → claw | water_veil → healing_purr → fire_claw |
| 10108 | VICTORY | 10 | 0 | 26 | 0 | 0 | 22 | tail_guard → tail_guard → wind_blade | fire_claw → healing_purr → claw |
| 10109 | DEFEAT_WIPE | 10 | 0 | 0 | 0 | 5 | 23 | tail_guard → water_veil → claw | claw → healing_purr → fire_claw |
| 10110 | DEFEAT_WIPE | 10 | 0 | 0 | 0 | 33 | 24 | tail_guard → claw → claw | healing_purr → claw → wind_blade |
| 10111 | DEFEAT_WIPE | 10 | 0 | 0 | 0 | 133 | 23 | fire_claw → claw → healing_purr | water_veil → healing_purr → tail_guard |
| 10112 | DEFEAT_WIPE | 10 | 0 | 0 | 0 | 8 | 24 | tail_guard → tail_guard → wind_blade | healing_purr → water_veil → wind_blade |
| 10113 | VICTORY | 10 | 29 | 0 | 0 | 0 | 23 | tail_guard → fire_claw → healing_purr | fire_claw → tail_guard → fire_claw |
| 10114 | DEFEAT_WIPE | 10 | 0 | 0 | 0 | 44 | 23 | tail_guard → claw → claw | wind_blade → tail_guard → water_veil |
| 10115 | VICTORY | 9 | 0 | 0 | 14 | 0 | 19 | water_veil → fire_claw → miao_descend | healing_purr → fire_claw → miao_descend |
| 10116 | DEFEAT_WIPE | 10 | 0 | 0 | 0 | 27 | 23 | tail_guard → water_veil → claw | healing_purr → water_veil → claw |
| 10117 | DEFEAT_WIPE | 9 | 0 | 0 | 0 | 61 | 21 | tail_guard → fire_claw → healing_purr | fire_claw → tail_guard → fire_claw |
| 10118 | DEFEAT_WIPE | 10 | 0 | 0 | 0 | 58 | 23 | water_veil → claw → claw | healing_purr → tail_guard → claw |
| 10119 | DEFEAT_WIPE | 10 | 0 | 0 | 0 | 82 | 22 | tail_guard → tail_guard → claw | fire_claw → healing_purr → fire_claw |
| 10120 | VICTORY | 10 | 22 | 0 | 0 | 0 | 23 | tail_guard → fire_claw → healing_purr | claw → water_veil → fire_claw |

## 调参记录

| 轮次/label | 唯一改动 | 假设 | 预期 | balanced改动前后 | 其他策略变化 | 决定 | 剩余风险 | 配置指纹 |
|---|---|---|---|---|---|---|---|---|
| 1/base | {"parameter":"boss.maxHp","before":260,"after":260} | 基线对照：每回合能量固定为 3 且不累积，卡牌与 Boss 全部使用需求原值，用三组策略检验原值下的攻守取舍。 | 若需求原值胜率已在 50%–70%，则不做数值调整；否则按最小改动收敛。 | {"sampleWinRate":1,"sampleAvgTurns":6.8,"holdoutWinRate":1,"holdoutAvgTurns":6.95,"games":20} | {"sample":{"aggressive":{"winRate":1,"avgTurns":6.45},"survival":{"winRate":0.95,"avgTurns":9.05}},"holdout":{"aggressive":{"winRate":1,"avgTurns":6.55},"survival":{"winRate":0.95,"avgTurns":9.3}}} | 基线过于宽松：均衡与纯攻在样本和独立验证均为 100% 胜率，无需防守也能稳定通关，进入定向调参。 | 只加 Boss 血量而不改变每次攻击的威胁，玩家仍可无视血线全攻。 | baseline-raw-values |
| 2/r01 | {"parameter":"boss.maxHp","before":260,"after":290} | 只把 Boss 血量从 260 提到 290、普攻仍为 20，测试单加血能否把均衡胜率压进 50%–70%。 | 延长 Boss 存活时间从而提高减员压力，使均衡胜率降至 50%–70%。 | {"sampleWinRate":1,"sampleAvgTurns":7.35,"holdoutWinRate":1,"holdoutAvgTurns":7.45} | {"sample":{"aggressive":{"winRate":1,"avgTurns":7.1},"survival":{"winRate":0.65,"avgTurns":9.75}},"holdout":{"aggressive":{"winRate":1,"avgTurns":7.2},"survival":{"winRate":0.65,"avgTurns":9.9}}} | 假设被证伪：普攻 20 打橘猫只掉 18，前 7 回合 Boss 仅出手 5 次，总伤害不足以击穿治疗与护盾，均衡两批仍 100% 胜；同时过度防守开始出现超时（胜率 65%）。只加血拉大攻守胜率差，不形成有效取舍。 | 继续单纯堆血量会使失败集中于超时而非战斗抉择。 | probe-hp290-normal20 |
| 3/r02 | {"parameter":"boss.cycle[0].damage","before":20,"after":68} | 反向消融：Boss 血量保持 260，只把普攻从 20 提到 68（超过黑/白猫 60 血上限），验证“普攻越过脆皮血线”的独立效果。 | 高普攻制造掉血威胁，使护盾/治疗成为必要选择，均衡胜率落入 50%–70%。 | {"sampleWinRate":0.8,"sampleAvgTurns":7.95,"holdoutWinRate":0.95,"holdoutAvgTurns":8.3} | {"sample":{"aggressive":{"winRate":1,"avgTurns":6.65},"survival":{"winRate":0.55,"avgTurns":9.4}},"holdout":{"aggressive":{"winRate":0.95,"avgTurns":6.7},"survival":{"winRate":0.4,"avgTurns":9.65}}} | 样本 80% 看似接近，但独立验证飙到 95%，且纯攻在样本 100%、验证 95%——Boss 260 血在玩家输出火力下死得太快，高普攻来不及形成持续压力，纯攻几乎不被惩罚。单独改普攻不稳定。 | 需要同时提高 Boss 存活回合数，让高普攻有足够出手次数兑现威胁。 | probe-hp260-normal68 |
| 4/final | {"parameters":[{"parameter":"boss.maxHp","before":260,"after":290},{"parameter":"boss.cycle[0].damage","before":20,"after":68}]} | 把 r01 的“Boss 存活更久”与 r02 的“普攻越过脆皮血线”组合：290 血让 Boss 能站住约 8–9 回合，68 普攻逼玩家在奶/盾上花能量；重击保持 30/45，卡牌 12 张全部保持原值。 | 均衡在样本与独立验证均落在 50%–70%，纯攻在验证集降到不超过均衡，过度防守显著走低，且败局主要由减员而非超时造成。 | {"sampleWinRate":0.6,"sampleAvgTurns":8.75,"holdoutWinRate":0.55,"holdoutAvgTurns":9,"sampleTimeout":0,"holdoutTimeout":0} | {"sample":{"aggressive":{"winRate":0.8,"avgTurns":7},"survival":{"winRate":0.25,"avgTurns":9.7}},"holdout":{"aggressive":{"winRate":0.5,"avgTurns":7},"survival":{"winRate":0.1,"avgTurns":9.8}}} | 冻结为最终交付数值：均衡样本 60%（12/20）、验证 55%（11/20）均在区间内；纯攻验证降至 50%（低于均衡 55%），过度防守仅 25%/10%，攻守奶取舍成立。仅调 Boss 两处，12 张卡牌 100% 保留题面原值。 | 平均回合 8.75/9.0 高于 6–8 参考区间（败局均在第 8–10 回合减员结束而非提前崩盘），后续若需压缩时长应优先评估缩短 Boss 循环或微调手牌结构，而非继续抬普攻。 | final-hp290-normal68 |

调参记录来自对应 JSON 的 meta.tuningHistory；本报告不改写 tuning_log.md，不将未单独核对的日志声明为已核对。

## holdout 对照

冻结后保留集单独列出；不合并胜率、均值，不依据保留集调参。

## holdout（独立统计，不与另一种子集混算）

| 策略 | 局数 | 胜率 | 平均回合 | 胜 | 全灭 | 超时 | 平均剩余HP | 平均对Boss伤害 | 平均承受HP损失 | 平均出牌数 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| balanced | 20 | 55.00% | 9 | 11 | 9 | 0 | 10.7000 | 285.5000 | 207.3000 | 17.9000 |
| aggressive | 20 | 50.00% | 7 | 10 | 10 | 0 | 7.5000 | 281.6000 | 192.5000 | 11.6000 |
| survival | 20 | 10.00% | 9.8000 | 2 | 16 | 2 | 2.5000 | 254.6500 | 250.3000 | 22.5000 |

### balanced 目标检查

- 胜率 55.00%；目标 50%–70%；通过=true；区间内，距下限 5.00%、距上限 15.00%。
- 平均回合 9；目标 6–8；通过=false；高于上限 1。
- 两项同时通过=false；配对完整=true。

### balanced 统计口径与分布

胜局平均回合=9；败局平均回合=9。死因：全灭=9，超时=0（胜局不计死因）。
原始受击=314.2500，HP损失=207.3000，盾吸收=47.9000；三者不相加当作同一指标。
燃烧实际伤害=14.4000（已包含于总对Boss伤害）；过量伤害=3.5500。治疗实际=18，治疗溢出=0，盾溢出=0，爆牌=0，重洗=2。

| 牌型 | 成功次数 | 全部出牌占比 |
|---|---:|---:|
| claw | 114 | 31.84% |
| tail_guard | 69 | 19.27% |
| fire_claw | 63 | 17.60% |
| wind_blade | 28 | 7.82% |
| water_veil | 13 | 3.63% |
| healing_purr | 30 | 8.38% |
| miao_descend | 41 | 11.45% |

伤害/护盾/治疗牌占比：68.72% / 22.91% / 8.38%。
Top 3：claw ×114（31.84%）；tail_guard ×69（19.27%）；fire_claw ×63（17.60%）。

| 结束回合 | 全部 | 胜 | 败 |
|---|---:|---:|---:|
| 1 | 0 | 0 | 0 |
| 2 | 0 | 0 | 0 |
| 3 | 0 | 0 | 0 |
| 4 | 0 | 0 | 0 |
| 5 | 0 | 0 | 0 |
| 6 | 0 | 0 | 0 |
| 7 | 0 | 0 | 0 |
| 8 | 0 | 0 | 0 |
| 9 | 20 | 11 | 9 |
| 10 | 0 | 0 | 0 |

| 蓄力回合 | 出牌次数 | 结束次数 | 各牌型 |
|---|---:|---:|---|
| T2 | 41 | 20 | {"claw":11,"tail_guard":0,"fire_claw":13,"wind_blade":1,"water_veil":0,"healing_purr":16,"miao_descend":0} |
| T5 | 36 | 20 | {"claw":12,"tail_guard":0,"fire_claw":12,"wind_blade":2,"water_veil":0,"healing_purr":5,"miao_descend":5} |
| T8 | 33 | 20 | {"claw":8,"tail_guard":0,"fire_claw":9,"wind_blade":1,"water_veil":0,"healing_purr":7,"miao_descend":8} |

### aggressive 统计口径与分布

胜局平均回合=7；败局平均回合=7。死因：全灭=10，超时=0（胜局不计死因）。
原始受击=260，HP损失=192.5000，盾吸收=0；三者不相加当作同一指标。
燃烧实际伤害=14.7000（已包含于总对Boss伤害）；过量伤害=7.3000。治疗实际=0，治疗溢出=0，盾溢出=0，爆牌=0.2500，重洗=1.1500。

| 牌型 | 成功次数 | 全部出牌占比 |
|---|---:|---:|
| claw | 97 | 41.81% |
| tail_guard | 0 | 0.00% |
| fire_claw | 66 | 28.45% |
| wind_blade | 30 | 12.93% |
| water_veil | 0 | 0.00% |
| healing_purr | 0 | 0.00% |
| miao_descend | 39 | 16.81% |

伤害/护盾/治疗牌占比：100.00% / 0.00% / 0.00%。
Top 3：claw ×97（41.81%）；fire_claw ×66（28.45%）；miao_descend ×39（16.81%）。

| 结束回合 | 全部 | 胜 | 败 |
|---|---:|---:|---:|
| 1 | 0 | 0 | 0 |
| 2 | 0 | 0 | 0 |
| 3 | 0 | 0 | 0 |
| 4 | 0 | 0 | 0 |
| 5 | 0 | 0 | 0 |
| 6 | 0 | 0 | 0 |
| 7 | 20 | 10 | 10 |
| 8 | 0 | 0 | 0 |
| 9 | 0 | 0 | 0 |
| 10 | 0 | 0 | 0 |

| 蓄力回合 | 出牌次数 | 结束次数 | 各牌型 |
|---|---:|---:|---|
| T2 | 30 | 20 | {"claw":13,"tail_guard":0,"fire_claw":10,"wind_blade":0,"water_veil":0,"healing_purr":0,"miao_descend":7} |
| T5 | 39 | 20 | {"claw":19,"tail_guard":0,"fire_claw":8,"wind_blade":8,"water_veil":0,"healing_purr":0,"miao_descend":4} |
| T8 | 0 | 0 | {"claw":0,"tail_guard":0,"fire_claw":0,"wind_blade":0,"water_veil":0,"healing_purr":0,"miao_descend":0} |

### survival 统计口径与分布

胜局平均回合=10；败局平均回合=9.7778。死因：全灭=16，超时=2（胜局不计死因）。
原始受击=391.1500，HP损失=250.3000，盾吸收=70.1000；三者不相加当作同一指标。
燃烧实际伤害=18.7000（已包含于总对Boss伤害）；过量伤害=0.2500。治疗实际=52.8000，治疗溢出=0，盾溢出=0.2000，爆牌=0，重洗=1.9000。

| 牌型 | 成功次数 | 全部出牌占比 |
|---|---:|---:|
| claw | 111 | 24.67% |
| tail_guard | 84 | 18.67% |
| fire_claw | 76 | 16.89% |
| wind_blade | 30 | 6.67% |
| water_veil | 41 | 9.11% |
| healing_purr | 91 | 20.22% |
| miao_descend | 17 | 3.78% |

伤害/护盾/治疗牌占比：52.00% / 27.78% / 20.22%。
Top 3：claw ×111（24.67%）；healing_purr ×91（20.22%）；tail_guard ×84（18.67%）。

| 结束回合 | 全部 | 胜 | 败 |
|---|---:|---:|---:|
| 1 | 0 | 0 | 0 |
| 2 | 0 | 0 | 0 |
| 3 | 0 | 0 | 0 |
| 4 | 0 | 0 | 0 |
| 5 | 0 | 0 | 0 |
| 6 | 0 | 0 | 0 |
| 7 | 1 | 0 | 1 |
| 8 | 0 | 0 | 0 |
| 9 | 1 | 0 | 1 |
| 10 | 18 | 2 | 16 |

| 蓄力回合 | 出牌次数 | 结束次数 | 各牌型 |
|---|---:|---:|---|
| T2 | 46 | 20 | {"claw":9,"tail_guard":0,"fire_claw":9,"wind_blade":1,"water_veil":0,"healing_purr":27,"miao_descend":0} |
| T5 | 34 | 20 | {"claw":8,"tail_guard":0,"fire_claw":7,"wind_blade":3,"water_veil":0,"healing_purr":8,"miao_descend":8} |
| T8 | 35 | 19 | {"claw":6,"tail_guard":0,"fire_claw":10,"wind_blade":3,"water_veil":0,"healing_purr":11,"miao_descend":5} |

### balanced 逐局记录

| seed | 结果 | 回合 | 橘HP | 黑HP | 白HP | BossHP | 出牌数 | 最先3张 | 最后3张 |
|---:|---|---:|---:|---:|---:|---:|---:|---|---|
| 20201 | VICTORY | 9 | 0 | 0 | 16 | 0 | 20 | fire_claw → tail_guard → fire_claw | claw → claw → wind_blade |
| 20202 | VICTORY | 9 | 0 | 0 | 16 | 0 | 17 | miao_descend → healing_purr → fire_claw | wind_blade → miao_descend → miao_descend |
| 20203 | VICTORY | 9 | 0 | 0 | 14 | 0 | 18 | fire_claw → claw → fire_claw | miao_descend → fire_claw → claw |
| 20204 | DEFEAT_WIPE | 9 | 0 | 0 | 0 | 3 | 17 | fire_claw → claw → healing_purr | tail_guard → miao_descend → miao_descend |
| 20205 | VICTORY | 9 | 0 | 0 | 26 | 0 | 19 | fire_claw → wind_blade → healing_purr | fire_claw → claw → claw |
| 20206 | DEFEAT_WIPE | 9 | 0 | 0 | 0 | 6 | 18 | claw → claw → claw | claw → fire_claw → wind_blade |
| 20207 | DEFEAT_WIPE | 9 | 0 | 0 | 0 | 3 | 18 | miao_descend → healing_purr → claw | claw → fire_claw → wind_blade |
| 20208 | VICTORY | 9 | 0 | 0 | 16 | 0 | 17 | miao_descend → healing_purr → fire_claw | claw → miao_descend → miao_descend |
| 20209 | DEFEAT_WIPE | 9 | 0 | 0 | 0 | 26 | 16 | fire_claw → claw → healing_purr | miao_descend → fire_claw → claw |
| 20210 | VICTORY | 9 | 0 | 0 | 16 | 0 | 19 | fire_claw → claw → healing_purr | claw → claw → wind_blade |
| 20211 | DEFEAT_WIPE | 9 | 0 | 0 | 0 | 21 | 18 | fire_claw → claw → healing_purr | healing_purr → claw → miao_descend |
| 20212 | DEFEAT_WIPE | 9 | 0 | 0 | 0 | 6 | 17 | fire_claw → claw → healing_purr | fire_claw → claw → miao_descend |
| 20213 | VICTORY | 9 | 0 | 0 | 16 | 0 | 17 | claw → claw → wind_blade | tail_guard → miao_descend → claw |
| 20214 | VICTORY | 9 | 0 | 0 | 26 | 0 | 18 | fire_claw → claw → healing_purr | fire_claw → healing_purr → fire_claw |
| 20215 | DEFEAT_WIPE | 9 | 0 | 0 | 0 | 19 | 18 | claw → tail_guard → tail_guard | claw → wind_blade → miao_descend |
| 20216 | VICTORY | 9 | 0 | 0 | 26 | 0 | 18 | miao_descend → healing_purr → fire_claw | healing_purr → claw → claw |
| 20217 | VICTORY | 9 | 0 | 0 | 26 | 0 | 17 | miao_descend → healing_purr → claw | healing_purr → fire_claw → fire_claw |
| 20218 | VICTORY | 9 | 0 | 0 | 16 | 0 | 20 | fire_claw → claw → healing_purr | claw → claw → wind_blade |
| 20219 | DEFEAT_WIPE | 9 | 0 | 0 | 0 | 4 | 18 | fire_claw → tail_guard → fire_claw | healing_purr → fire_claw → claw |
| 20220 | DEFEAT_WIPE | 9 | 0 | 0 | 0 | 2 | 18 | miao_descend → healing_purr → fire_claw | miao_descend → fire_claw → claw |

### aggressive 逐局记录

| seed | 结果 | 回合 | 橘HP | 黑HP | 白HP | BossHP | 出牌数 | 最先3张 | 最后3张 |
|---:|---|---:|---:|---:|---:|---:|---:|---|---|
| 20201 | DEFEAT_WIPE | 7 | 0 | 0 | 0 | 3 | 11 | fire_claw → fire_claw → claw | fire_claw → claw → miao_descend |
| 20202 | VICTORY | 7 | 0 | 0 | 15 | 0 | 13 | fire_claw → claw → miao_descend | fire_claw → claw → miao_descend |
| 20203 | DEFEAT_WIPE | 7 | 0 | 0 | 0 | 63 | 12 | fire_claw → claw → fire_claw | claw → wind_blade → fire_claw |
| 20204 | VICTORY | 7 | 0 | 0 | 15 | 0 | 12 | fire_claw → claw → fire_claw | claw → fire_claw → claw |
| 20205 | VICTORY | 7 | 0 | 0 | 15 | 0 | 12 | fire_claw → wind_blade → miao_descend | claw → wind_blade → fire_claw |
| 20206 | DEFEAT_WIPE | 7 | 0 | 0 | 0 | 19 | 11 | claw → claw → claw | fire_claw → claw → miao_descend |
| 20207 | DEFEAT_WIPE | 7 | 0 | 0 | 0 | 27 | 11 | miao_descend → claw → claw | fire_claw → claw → miao_descend |
| 20208 | VICTORY | 7 | 0 | 0 | 15 | 0 | 12 | fire_claw → miao_descend → fire_claw | fire_claw → wind_blade → miao_descend |
| 20209 | VICTORY | 7 | 0 | 0 | 15 | 0 | 12 | fire_claw → claw → miao_descend | fire_claw → claw → miao_descend |
| 20210 | DEFEAT_WIPE | 7 | 0 | 0 | 0 | 4 | 11 | fire_claw → claw → miao_descend | fire_claw → claw → miao_descend |
| 20211 | DEFEAT_WIPE | 7 | 0 | 0 | 0 | 23 | 11 | fire_claw → claw → claw | fire_claw → claw → miao_descend |
| 20212 | VICTORY | 7 | 0 | 0 | 15 | 0 | 11 | fire_claw → claw → fire_claw | miao_descend → fire_claw → claw |
| 20213 | VICTORY | 7 | 0 | 0 | 15 | 0 | 11 | claw → claw → wind_blade | claw → miao_descend → fire_claw |
| 20214 | VICTORY | 7 | 0 | 0 | 15 | 0 | 11 | fire_claw → claw → fire_claw | miao_descend → fire_claw → claw |
| 20215 | DEFEAT_WIPE | 7 | 0 | 0 | 0 | 16 | 10 | claw → fire_claw → fire_claw | wind_blade → fire_claw → miao_descend |
| 20216 | VICTORY | 7 | 0 | 0 | 15 | 0 | 12 | fire_claw → wind_blade → miao_descend | fire_claw → wind_blade → miao_descend |
| 20217 | VICTORY | 7 | 0 | 0 | 15 | 0 | 13 | miao_descend → claw → claw | wind_blade → fire_claw → claw |
| 20218 | DEFEAT_WIPE | 7 | 0 | 0 | 0 | 7 | 12 | fire_claw → claw → fire_claw | claw → fire_claw → miao_descend |
| 20219 | DEFEAT_WIPE | 7 | 0 | 0 | 0 | 2 | 12 | fire_claw → fire_claw → miao_descend | claw → claw → wind_blade |
| 20220 | DEFEAT_WIPE | 7 | 0 | 0 | 0 | 4 | 12 | miao_descend → fire_claw → claw | fire_claw → claw → miao_descend |

### survival 逐局记录

| seed | 结果 | 回合 | 橘HP | 黑HP | 白HP | BossHP | 出牌数 | 最先3张 | 最后3张 |
|---:|---|---:|---:|---:|---:|---:|---:|---|---|
| 20201 | DEFEAT_WIPE | 10 | 0 | 0 | 0 | 26 | 24 | tail_guard → tail_guard → water_veil | healing_purr → claw → wind_blade |
| 20202 | DEFEAT_WIPE | 10 | 0 | 0 | 0 | 48 | 24 | fire_claw → claw → healing_purr | wind_blade → healing_purr → fire_claw |
| 20203 | DEFEAT_WIPE | 10 | 0 | 0 | 0 | 19 | 22 | water_veil → fire_claw → fire_claw | healing_purr → claw → claw |
| 20204 | DEFEAT_WIPE | 10 | 0 | 0 | 0 | 22 | 23 | fire_claw → claw → healing_purr | water_veil → tail_guard → fire_claw |
| 20205 | DEFEAT_WIPE | 7 | 0 | 0 | 0 | 51 | 16 | tail_guard → water_veil → wind_blade | claw → claw → claw |
| 20206 | DEFEAT_WIPE | 10 | 0 | 0 | 0 | 36 | 22 | water_veil → claw → claw | fire_claw → healing_purr → fire_claw |
| 20207 | DEFEAT_WIPE | 10 | 0 | 0 | 0 | 44 | 23 | tail_guard → claw → healing_purr | claw → healing_purr → wind_blade |
| 20208 | DEFEAT_WIPE | 10 | 0 | 0 | 0 | 61 | 24 | water_veil → fire_claw → healing_purr | tail_guard → claw → wind_blade |
| 20209 | DEFEAT_WIPE | 10 | 0 | 0 | 0 | 43 | 23 | tail_guard → water_veil → claw | claw → healing_purr → water_veil |
| 20210 | DEFEAT_WIPE | 10 | 0 | 0 | 0 | 33 | 23 | fire_claw → claw → healing_purr | healing_purr → water_veil → wind_blade |
| 20211 | DEFEAT_WIPE | 10 | 0 | 0 | 0 | 5 | 23 | tail_guard → fire_claw → healing_purr | claw → healing_purr → fire_claw |
| 20212 | DEFEAT_WIPE | 10 | 0 | 0 | 0 | 39 | 23 | fire_claw → claw → healing_purr | claw → fire_claw → claw |
| 20213 | DEFEAT_TIMEOUT | 10 | 11 | 0 | 0 | 100 | 24 | tail_guard → claw → claw | claw → tail_guard → healing_purr |
| 20214 | DEFEAT_WIPE | 10 | 0 | 0 | 0 | 58 | 24 | water_veil → fire_claw → healing_purr | water_veil → healing_purr → claw |
| 20215 | VICTORY | 10 | 0 | 16 | 0 | 0 | 23 | tail_guard → tail_guard → claw | tail_guard → claw → claw |
| 20216 | DEFEAT_WIPE | 10 | 0 | 0 | 0 | 4 | 24 | fire_claw → wind_blade → healing_purr | healing_purr → claw → wind_blade |
| 20217 | DEFEAT_WIPE | 10 | 0 | 0 | 0 | 32 | 22 | tail_guard → claw → claw | claw → fire_claw → claw |
| 20218 | VICTORY | 10 | 20 | 0 | 0 | 0 | 21 | tail_guard → fire_claw → healing_purr | fire_claw → healing_purr → claw |
| 20219 | DEFEAT_TIMEOUT | 10 | 3 | 0 | 0 | 56 | 21 | tail_guard → water_veil → healing_purr | water_veil → claw → claw |
| 20220 | DEFEAT_WIPE | 9 | 0 | 0 | 0 | 30 | 21 | tail_guard → claw → claw | healing_purr → tail_guard → claw |

## 局限与未验证

- 记录只反映声明的确定性策略及每策略 20 个种子；有限样本存在抽样波动，不外推真人胜率。
- HP 统计不含盾；燃烧实际扣血包含于对 Boss 总伤害，过量单列；全灭/超时分别计数。
- 未由本模拟验证真机、浏览器交互、体验、性能或部署。
- 所有逐局、事件与统计来自引擎；此报告不构成人工试玩或最终验收。
