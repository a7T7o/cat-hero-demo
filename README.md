# 猫咪英雄·三回合试炼

## 1. 在线体验
- 链接：https://a7t7o.github.io/cat-hero-demo/
- 源码仓库：https://github.com/a7T7o/cat-hero-demo
- 纯静态 HTTPS，免登录、免安装、无端口，电脑浏览器与手机 4G 浏览器直接打开即玩。
- 默认固定种子 `20261215`，重开沿用同一种子且不刷新页面，满足可复现要求。

## 2. 本地运行
- 技术栈：TypeScript + Vite 6（纯前端静态 HTML/CSS/JS，零后端、零运行时第三方依赖）+ Vitest；Node.js ≥ 22。
- 安装依赖：`npm ci`。
- 本地开发：`npm run dev`（默认端口 5183）；本地预览生产包：先 `npm run build` 再 `npm run preview`（端口 4183）。
- 构建产物：`npm run build` 输出纯静态文件到 `dist/`（约 300 KB），任意静态服务器均可直接托管运行。
- 一键自检：`npm run check`（类型检查 + 176 项规则测试 + 99 项 UI 测试 + 构建 + 产物安全扫描）。

## 3. 玩法规则
- **未改动的规则全部以题面 v1.0 规则为准**：每回合固定 3 点能量不累积、牌库 12 张、起手 5 张之后每回合抽 2 张上限 8 张、三猫 80/60/60 血与各自被动、Boss 风属性与「普攻→蓄力→重击」循环、火→风 1.5× / 逆克 0.75×、第 3 张伤害牌起连击 +5、10 回合内击杀获胜/全灭或超时失败，均保持原样。
- **最终生效的规则改动只有 Boss 两处**：最大生命 `260 → 290`，普攻伤害 `20 → 68`；重击保持基础 `30` / 蓄力后 `45`，12 张卡牌一张未改。
- 下面只列**做过但放弃的历史尝试**与**最终方案的取舍理由**（为什么不改牌面、不改能量，只改 Boss 这两个数）。

| 试过的改动 | 为什么没采用（实测或机制后果） |
|---|---|
| 改能量：猫倒下后下回合少补 1 点能量（变成 2/1） | 违背题面“每回合 3 点，不累积”硬规则；且属于惩罚减员方的滚雪球机制，一旦掉人就再也出不起高费牌，败局只会加速崩盘，无法形成攻守博弈。 |
| 超模卡牌救场：铁尾 12→24 盾、水幕 1 费→0 费、治疗 10→12 | 把“Boss 威胁不够”转嫁成牌面数值膨胀：0 费水幕让 0 能量时也能白嫖护盾、失去结束回合的资源压力；铁尾 24 盾逼近 30 盾上限一半以上，容易变成数值互灌；还要额外解释为什么推翻题面原牌表。 |
| 改重击强度：重击基础 30→54、蓄力后 45→81 | 81 重击打 80 血橘猫接近秒杀，留给护盾/治疗的反应窗口太小，把博弈变成“必须提前抽到盾”的硬门槛。 |
| 加开局三选一构筑 | 属题面 §2.2 明确不做的超范围机制（§9.3“超范围不加分”），破坏 12 张固定牌库的数值可验证性，已彻底删除。 |
| 只调 Boss 血量：HP 260→290，普攻仍 20 | 20 局实测均衡胜率仍为 100%（样本/验证皆 100%），纯攻也 100%：普攻不破血线时，玩家 1 点能量的治疗/护盾就能抵消 Boss 威胁，拉长血量只是白送玩家输出回合。 |
| 只调普攻伤害：HP 保持 260，普攻 20→68 | 样本 20 局均衡胜率 80%，但换到独立验证 20 局飙到 **95%**，纯攻更是 95%–100%：Boss 只有 260 血死得太快，68 普攻没出手几次 Boss 就倒了，跨种子泛化极差。 |

**最终怎么做、为什么这么做**：放弃改牌面和能量，改为「HP 290 + 普攻 68」双参数同调——290 血让 Boss 能站满约 8–9 回合（撑过约 3 个招式循环），68 普攻越过黑/白猫 60 血上限，迫使玩家在奶/盾上花能量，而重击保持 45 留出“可救但不救会减员”的反应窗。这样做 **7 张卡 100% 保留题面原值**，完整保留五类体验，数值改动最小、最好解释。

## 4. 数值表
- **卡牌数值**：7 种 12 张牌的数量、费用、伤害/护盾/治疗 **全部未改，与题面 §3.4 数值表完全一致**（一张未调）。
- **Boss 最终数值（仅改动列）**：生命 `290`（题面 260）、普攻 `68`（题面 20）、重击 `30 / 45`（未改）；其余血量、护盾上限 30、燃烧 3×2、浮动 95%–105%、连击 +5 均未改。
- **20 局均衡模拟四项指标（样本 10101–10120）**：胜率 **60%**（12/20）、平均回合 **8.75**、平均剩余血量 **9.9**、最常用三张牌 **爪击 109 次 / 铁尾防御 68 次 / 火焰爪 68 次**；独立验证 20 局（20201–20220）胜率 **55%**、平均回合 **9.0**、平均剩余血量 **10.7**。
- **取舍验证结论**：独立验证中纯攻胜率回落到 **50%**（低于均衡 55%），过度防守仅 **25%（样本）/ 10%（验证）**，说明防守有价值、纯攻不是跨种子稳定必胜解。

| 策略（各 20 局） | 样本胜率 | 验证胜率 | 平均回合（样本/验证） | 证明什么 |
|---|---:|---:|---:|---|
| 均衡 balanced（主评估） | **60%** | **55%** | 8.75 / 9.0 | 两项胜率均落在 50%–70% |
| 纯攻对照（零盾零奶） | 80% | **50%**（低于均衡） | 7.0 / 7.0 | 样本领先是抽样偏差，换种子即回落，非单一必胜解 |
| 过度防守（重奶盾） | 25% | 10% | 9.7 / 9.8 | 只守不攻会耗尽输出窗口 |

> 如实说明：模拟脚本对“平均回合 6–8 参考区间”的自动检查项为 `false`（8.75/9.0 超上限约 0.75–1 回合）。原因是均衡策略两批 40 局**零超时**，败局全部在第 8–10 回合被集火减员结束，没有第 4–6 回合暴毙拉低均值；本次优先保证胜率区间与攻守取舍，不改阈值装达标。实际试玩单局时长仍在约 3 分钟区间。完整逐局数据与报告见 `evidence/simulation/`（含合并汇总 `report_release.md`）。
> 复现命令：`npm run sim -- --mode sample --strategies balanced,aggressive,survival --label mytest`（把 `mytest` 换成任意未用过的标签即可生成新一批报告，避免覆盖已归档结果）。

## 5. 部署说明
- 托管平台：GitHub Pages（`gh-pages` 分支根目录静态托管，HTTPS 自动签发，无后端实例休眠问题）。
- 构建命令：`npm run build`（先过 `tsc` 类型检查，再由 Vite 输出到 `dist/`）。
- 环境变量：**无**。不读取任何环境变量、不调用外部接口、不含任何 API Key/Token、不收集个人信息。
- 发布路径与方式：`https://a7t7o.github.io/cat-hero-demo/`；`vite.config.ts` 已配 `base: './'` 相对路径，只把 `dist/` 文件加 `.nojekyll` 推到 `gh-pages` 分支根目录即可上线或更新。

## 6. AI 工作流
- **工具与模型**：Claude Desktop 工具，配置 DeepSeek V4.1 Flash 模型；配合 Vitest 自动化测试与 Python 无头浏览器做规则、模拟与多分辨率真实点击验证。人负责玩法定义、数值方向判断、界面审美把关与最终验收。
- **总耗时与分工**：日历净投入约 **6.8 小时**（其中 AI 持续生成与跑批约 **4.2 小时**、人工设计与打磨约 **3.2 小时**，部分时段并行推进）。各环节拆分见下表。

| 环节 | 承担方式 | AI 工作时长 | 人工打磨时长 |
|---|---|---:|---:|
| 规则状态机与边界裁剪 | AI 按设计清单生成引擎与测试；人划定单局边界、砍掉超范围系统 | 0.6 h | 0.5 h |
| 数值建模与 20 局消融验证 | AI 编写模拟器并跑样本/独立验证；人提出血线阈值与能量假设、拍板参数 | 1.6 h | 1.0 h |
| 舞台站位、交互与横竖屏适配 | AI 生成组件与样式；人定义操作手感、卡牌信息层级并逐视口看图调整 | 1.2 h | 1.1 h |
| 部署上线、测试验收与文档 | AI 执行构建安检、无头浏览器回归与文档初稿；人做真机 4G 验收与材料审核 | 0.8 h | 0.6 h |
| **合计** | **人工净投入与 AI 工作部分时段并行，日历总净投入约 6.8 小时** | **4.2 h** | **3.2 h** |

- **模块清单（AI 生成 / 手改 / 自写）**：
  - **AI 生成后由人定向修改**：`src/domain/`（人定能量与结算规则、审核公式取整顺序）、`src/sim/strategies.ts`（人给出净生命收益与组合期望模型后重构）、`src/ui/scenes/` 与 `src/styles/`（人定舞台站位、信息层级、交互手势与视口参数）、`scripts/sim-*.ts`（人要求加入样本与独立验证隔离机制）。
  - **AI 直接生成**：`art-source/` 下 38 个 SVG 矢量图形代码、`tests/` 下测试用例（断言标准由人审定）。
  - **完全由人逐行手写、未借助 AI 的代码模块**：无（人的工作集中在设计决策、规则边界、失败归因和验收，而不是手敲重复代码）。

**关键提示词（5 条，已脱敏）**

**提示词 1：先读需求 PDF，拆清必做边界与评分点**
> 我发你一份这个笔试的需求 PDF，你先别急着写代码，先把它完整读一遍。帮我用大白话讲清楚三件事：①必须交的东西有哪些、格式是什么（特别是交付清单和 README 模板，别漏项也别自作主张加章节）；②哪些玩法是题面明确不让做或超范围不加分的；③评分标准和一票否决项分别看什么。我的初步判断是这题核心考单局战斗和数值平衡，不是让你堆外围系统——像开局三选一这种，PDF 如果不做要求就先别加，我觉得没想清楚它带来的局内取舍就塞进去反而会破坏平衡。你读完先把你理解的玩法循环和边界列给我确认。

**提示词 2：讲清单局玩法核心，牌面数值严格照题面**
> 规则细节以 PDF 原表为准，7 种牌的费用和数值一个都先别改，直接照原表建数据配置。我想清楚的核心体验是“资源不够时怎么取舍”：每回合就那点能量，拿来打伤害、叠盾还是奶人必须做选择，三只猫分工要明确——橘猫能抗、黑猫残血收割、白猫抬血线。玩家每回合应该先看到鼠王下回合打谁、大概打多疼，再决定怎么出牌。你把回合流程（开始补牌回能量→出牌→结束回合→鼠王按循环行动→胜负判定）写成一个干净的纯函数模块，重开时给同一个随机种子结果就必须一模一样，方便后面做数值验证。

**提示词 3：用模拟器做数值验证，而不是拍脑袋调牌**
> 卡牌游戏数值是核心，但你别拍脑袋报一个胜率给我。你写一个模拟器，同一份规则至少跑三组打法对比：攻守均衡的正常打法、只出伤害牌的纯攻打法、优先保命叠盾奶血的防守打法。我要看的是：纯攻是不是随便乱打都能 100% 赢？防守一味苟能不能苟赢？如果全攻必胜，那护盾和治疗这些牌就失去意义了。调平衡时优先不动玩家的卡表，先看 Boss 的血量和普攻节奏是不是太弱——太弱玩家感受不到威胁，只加血量又只是白送回合，这两个方向你可以做几组对照模拟给我看数据。注意样本跑 20 局，最后换一批没用过的新种子再验一次，别只在同一批种子上凑数，把每次试了什么、胜率多少、为什么没采用整理成表给我。

**提示词 4：战斗界面要让玩家不算数也看得懂**
> 战斗界面要像一个桌面舞台，不要做成后台管理表单。上面是鼠王和它的行动预告，下面是我们三只猫，手牌放在底部最顺手的地方。我最在意的体验点：①牌面直接写当前打出去的实际伤害或护盾数字（吃不吃属性克制直接体现在牌面上），别把公式留给玩家心算；Boss 要打哪只猫、我套上盾实际掉多少血，场上连线加预告直接标出来；②选牌和打出分开——点一下先抬起预览，想换奶或盾的目标就点对应那只猫，确认后再打出，手机上没有鼠标悬停也必须点着顺手；③结算页把打了几回合、造成了多少伤害、挨了多少打、最后剩多少血写清楚，点“重开”就用同一个开局原地重来，不要刷新网页。

**提示词 5：按 PDF 做交付收口、多端适配与实测**
> 功能都齐了，现在按 PDF 做交付收口，对照最后附录的 README 模板和自检清单逐项检查：README 八个标题一字不改，没改的规则直接用一句“以题面 v1.0 为准”交代，重点写清楚我们最终改了哪两项、历史上试过哪些方向为什么放弃、数值模拟的三组策略对比结果，素材来源授权和 AI 工作流也按真实情况写全。界面帮我重点过一遍电脑横屏和手机竖屏（竖屏 390 宽、横屏矮屏都要看），三猫和按钮给刘海、灵动岛留出安全边距，手牌多的时候横滑不能顶出屏幕。最后你用无头浏览器真的去线上链接跑：从输入网址进游戏开始，完整打完一局看结算，再同种子重开，再切手机尺寸点一遍换目标和结束回合，有报错或者点不到的地方列出来修掉。

**真实失败案例（AI 错在哪 → 怎么发现 → 怎么修）**

**案例 1：模拟策略缺少治疗候选与收益方向错误，导致数值失真**
AI 生成的模拟器最初只为护盾动作生成了目标候选，漏掉了治疗动作的目标列表，同时把护盾“减少承伤”的收益正负号写反，导致模拟策略几乎不奶血、乱叠盾。现象是 Boss 参数怎么调，模拟胜率都在「100% 胜利」与「集体超时」两个极端跳变，完全失去指导意义。通过逐回合打印策略候选动作列表、与领域 `previewCard` 接口的真实回血量逐项对照，定位出候选生成与收益公式两处代码错误；修复后模拟胜率才首次真实反映参数变化。

**案例 2：出牌组合推演顺序颠倒，导致主策略胜率归零**
升级主策略的“整回合出牌组合推演”功能时，AI 把「扣减能量」写在了「预览校验费用合法性」之前，导致 3 能量回合选一张 2 费牌时先被扣成 1 能量，再被预览函数按规则判为能量不足而淘汰，2 费及以上卡牌全部无法进入方案，主策略胜率一度从 60% 跌至 0%。通过逐组打印每个候选出牌序列的得分与淘汰原因发现该顺序错误；修正为「先调用领域预览校验合法性，通过后再扣能量」，并为同名卡牌绑定独立手牌实例，修复后样本胜率准确回到 60%，同时补齐了防止同类错误回归的自动化测试。

## 7. 素材来源与授权
- 全部图形为 **38 项原创 SVG**（角色 3、Boss 1、卡面 7、意图 3、元素 5、状态 6、功能与网站图标 4、场景背景 3、特效图标 6），源文件在 `art-source/`，内联打包进页面，运行不请求外部图片。
- 全部由 AI（Claude Desktop）直接编写 SVG 路径代码生成，**非手绘、非图片模型生图，未下载或使用任何第三方图标库/商业美术**。
- 授权：**项目原创自制素材**，无第三方授权负担；字体用系统自带字体栈（不分发字体文件），音效为 WebAudio 代码实时合成（默认关闭、无音频文件），背景光效为原创 CSS 渐变。

| 分类 | 数量 | 用途 | 来源/工具 | 授权 | 文件链接示例（其余见 `art-source/` 同名目录） |
|---|---:|---|---|---|---|
| 角色（橘/黑/白猫） | 3 | 我方三猫立绘与头像 | AI 编写 SVG 代码 | 原创自制 | [cat/orange.svg](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/cat/orange.svg)、`cat/black.svg`、`cat/white.svg` |
| Boss（机械鼠王） | 1 | 敌方鼠王与舞台形象 | AI 编写 SVG 代码 | 原创自制 | [boss/rat.svg](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/boss/rat.svg) |
| 卡牌图标（7 种） | 7 | 爪击/铁尾/火焰爪/风刃/水幕/治愈呼噜/喵神卡面图标 | AI 编写 SVG 代码 | 原创自制 | [card/claw.svg](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/card/claw.svg)（其余 6 个在 `art-source/card/`） |
| 意图与元素图标 | 8 | 普攻/蓄力/重击意图；火/风/水/物理/自然元素标签 | AI 编写 SVG 代码 | 原创自制 | [intent/normal.svg](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/intent/normal.svg)、[elem/fire.svg](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/elem/fire.svg) |
| 状态与功能图标 | 10 | 护盾/治疗/能量/燃烧/抽牌/连击状态；重开/日志/详情/favicon | AI 编写 SVG 代码 | 原创自制 | [status/shield.svg](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/status/shield.svg)、[misc/favicon.svg](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/misc/favicon.svg) |
| 场景背景（3 幅） | 3 | 前庭宽屏/竖屏背景、战斗大厅背景 | AI 编写 SVG 代码 | 原创自制 | [scene/hall.svg](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/scene/hall.svg)（`scene/forecourt.svg`、`scene/forecourt-mobile.svg`） |
| 特效图标（6 个） | 6 | 余烬、齿轮、治疗柔光、爱心、护盾弧光、火花 | AI 编写 SVG 代码 | 原创自制 | [fx/shield-arc.svg](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/fx/shield-arc.svg)（其余 5 个在 `art-source/fx/`） |
| CSS 渐变与 WebAudio 音效 | — | 背景光效 / 操作与受击音效（默认关） | AI 编写 CSS / JS 合成代码 | 原创自制，无音频与图片文件 | [src/styles](https://github.com/a7T7o/cat-hero-demo/tree/main/src/styles)、[sfx.ts](https://github.com/a7T7o/cat-hero-demo/blob/main/src/audio/sfx.ts) |

<details>
<summary>展开核对：38 项原创 SVG 逐项名称与链接表</summary>

| 名称 | 用途 | 来源/工具 | 授权 | 链接 |
|---|---|---|---|---|
| 机械鼠王 Boss | 固定 Boss 机械鼠王 | AI（Claude Desktop）编写 SVG 路径代码 | 原创自制，无第三方素材 | [查看源文件](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/boss/rat.svg) |
| 爪击图标 | 爪击卡面符号 | AI（Claude Desktop）编写 SVG 路径代码 | 原创自制，无第三方素材 | [查看源文件](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/card/claw.svg) |
| 火焰爪图标 | 火焰爪卡面符号 | AI（Claude Desktop）编写 SVG 路径代码 | 原创自制，无第三方素材 | [查看源文件](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/card/fire_claw.svg) |
| 治愈呼噜图标 | 治愈呼噜卡面符号 | AI（Claude Desktop）编写 SVG 路径代码 | 原创自制，无第三方素材 | [查看源文件](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/card/healing_purr.svg) |
| 喵神降临图标 | 喵神降临卡面符号 | AI（Claude Desktop）编写 SVG 路径代码 | 原创自制，无第三方素材 | [查看源文件](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/card/miao_descend.svg) |
| 铁尾防御图标 | 铁尾防御卡面符号 | AI（Claude Desktop）编写 SVG 路径代码 | 原创自制，无第三方素材 | [查看源文件](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/card/tail_guard.svg) |
| 水幕图标 | 水幕卡面符号 | AI（Claude Desktop）编写 SVG 路径代码 | 原创自制，无第三方素材 | [查看源文件](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/card/water_veil.svg) |
| 风刃图标 | 风刃卡面符号 | AI（Claude Desktop）编写 SVG 路径代码 | 原创自制，无第三方素材 | [查看源文件](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/card/wind_blade.svg) |
| 黑猫刺客角色 | 完整尖耳黑猫；青色面巾、短刃、长尾 | AI（Claude Desktop）编写 SVG 路径代码 | 原创自制，无第三方素材 | [查看源文件](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/cat/black.svg) |
| 橘猫战士角色 | 完整圆润橘猫；圆盾、分段铁尾、护胸 | AI（Claude Desktop）编写 SVG 路径代码 | 原创自制，无第三方素材 | [查看源文件](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/cat/orange.svg) |
| 白猫祭司角色 | 完整白猫；叶形法杖、叶披领 | AI（Claude Desktop）编写 SVG 路径代码 | 原创自制，无第三方素材 | [查看源文件](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/cat/white.svg) |
| 火元素图标 | 火元素标签 | AI（Claude Desktop）编写 SVG 路径代码 | 原创自制，无第三方素材 | [查看源文件](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/elem/fire.svg) |
| 自然元素图标 | 自然元素标签 | AI（Claude Desktop）编写 SVG 路径代码 | 原创自制，无第三方素材 | [查看源文件](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/elem/natural.svg) |
| 物理元素图标 | 物理元素标签 | AI（Claude Desktop）编写 SVG 路径代码 | 原创自制，无第三方素材 | [查看源文件](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/elem/physical.svg) |
| 水元素图标 | 水元素标签 | AI（Claude Desktop）编写 SVG 路径代码 | 原创自制，无第三方素材 | [查看源文件](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/elem/water.svg) |
| 风元素图标 | 风元素标签 | AI（Claude Desktop）编写 SVG 路径代码 | 原创自制，无第三方素材 | [查看源文件](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/elem/wind.svg) |
| 火焰余烬特效图标 | 余烬/火焰光点与胜利徽章装饰 | AI（Claude Desktop）编写 SVG 路径代码 | 原创自制，无第三方素材 | [查看源文件](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/fx/ember.svg) |
| 设置齿轮图标 | 齿轮设置与机械装饰图标 | AI（Claude Desktop）编写 SVG 路径代码 | 原创自制，无第三方素材 | [查看源文件](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/fx/gear.svg) |
| 治疗柔光特效 | 治疗时的柔光扩散特效 | AI（Claude Desktop）编写 SVG 路径代码 | 原创自制，无第三方素材 | [查看源文件](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/fx/heal-glow.svg) |
| 生命爱心图标 | 生命/治疗飘心图标 | AI（Claude Desktop）编写 SVG 路径代码 | 原创自制，无第三方素材 | [查看源文件](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/fx/heart.svg) |
| 护盾弧光特效 | 护盾受击时的弧形光盾特效 | AI（Claude Desktop）编写 SVG 路径代码 | 原创自制，无第三方素材 | [查看源文件](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/fx/shield-arc.svg) |
| 火花粒子特效 | 受击火花与结算装饰粒子 | AI（Claude Desktop）编写 SVG 路径代码 | 原创自制，无第三方素材 | [查看源文件](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/fx/spark.svg) |
| 蓄力意图图标 | 蓄力意图符号 | AI（Claude Desktop）编写 SVG 路径代码 | 原创自制，无第三方素材 | [查看源文件](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/intent/charge.svg) |
| 重击意图图标 | 重击意图符号 | AI（Claude Desktop）编写 SVG 路径代码 | 原创自制，无第三方素材 | [查看源文件](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/intent/heavy.svg) |
| 普攻意图图标 | 普攻意图符号 | AI（Claude Desktop）编写 SVG 路径代码 | 原创自制，无第三方素材 | [查看源文件](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/intent/normal.svg) |
| 浏览器图标（favicon） | 浏览器标签页网站图标（favicon） | AI（Claude Desktop）编写 SVG 路径代码 | 原创自制，无第三方素材 | [查看源文件](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/misc/favicon.svg) |
| 详情说明图标 | 说明按钮与未知 key 后备符号 | AI（Claude Desktop）编写 SVG 路径代码 | 原创自制，无第三方素材 | [查看源文件](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/misc/info.svg) |
| 战斗日志图标 | 日志按钮符号 | AI（Claude Desktop）编写 SVG 路径代码 | 原创自制，无第三方素材 | [查看源文件](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/misc/log.svg) |
| 重开按钮图标 | 重开按钮符号 | AI（Claude Desktop）编写 SVG 路径代码 | 原创自制，无第三方素材 | [查看源文件](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/misc/restart.svg) |
| 前庭背景（竖屏） | 前庭备战场景背景（竖屏） | AI（Claude Desktop）编写 SVG 路径代码 | 原创自制，无第三方素材 | [查看源文件](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/scene/forecourt-mobile.svg) |
| 前庭背景（宽屏） | 前庭备战场景背景（宽屏） | AI（Claude Desktop）编写 SVG 路径代码 | 原创自制，无第三方素材 | [查看源文件](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/scene/forecourt.svg) |
| 九命炉厅战斗背景 | 九命炉厅战斗背景（横向长卷） | AI（Claude Desktop）编写 SVG 路径代码 | 原创自制，无第三方素材 | [查看源文件](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/scene/hall.svg) |
| 燃烧状态图标 | 燃烧状态 | AI（Claude Desktop）编写 SVG 路径代码 | 原创自制，无第三方素材 | [查看源文件](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/status/burn.svg) |
| 连击状态图标 | 连击状态 | AI（Claude Desktop）编写 SVG 路径代码 | 原创自制，无第三方素材 | [查看源文件](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/status/combo.svg) |
| 抽牌状态图标 | 抽牌状态 | AI（Claude Desktop）编写 SVG 路径代码 | 原创自制，无第三方素材 | [查看源文件](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/status/draw.svg) |
| 能量状态图标 | 能量状态 | AI（Claude Desktop）编写 SVG 路径代码 | 原创自制，无第三方素材 | [查看源文件](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/status/energy.svg) |
| 治疗状态图标 | 治疗状态 | AI（Claude Desktop）编写 SVG 路径代码 | 原创自制，无第三方素材 | [查看源文件](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/status/heal.svg) |
| 护盾状态图标 | 护盾状态 | AI（Claude Desktop）编写 SVG 路径代码 | 原创自制，无第三方素材 | [查看源文件](https://github.com/a7T7o/cat-hero-demo/blob/main/art-source/status/shield.svg) |

</details>

## 8. 已知问题
- **真机 4G 与移动端实机打开已验证**：已在本人及其他人的手机移动 4G 网络下实测通过，可直接打开公网链接并正常游玩、出牌与重开，无登录或端口阻碍。
- **已完成的分辨率适配范围**：桌面 1280×720（及 16:10/笔记本等比缩放区间）、手机竖屏 390×844 与 360×640、手机横屏 844×390 与 667×375，以及平板宽度段（通过 `computeStageScale` 等比缩放保持战场比例）均已做专门布局与无头浏览器实测回归，手牌横滑、意图提示和锁定线在这些视口下无遮挡。
- **尚未穷尽实机检验的分辨率场景（未完成项）**：超宽带鱼屏（21:9 及以上）、折叠屏完全展开态或系统分屏导致的极窄/极扁半屏、以及部分小众手机浏览器自带页面缩放下的组合比例，尚未逐一做真机实机截图检验；这些极端比例目前依赖舞台等比缩放兜底，可能出现留白偏大或局部字距偏紧，但不影响核心循环运行。
- **均衡模拟平均回合 8.75 / 9.0 略高于 6–8 参考值**：胜率与攻守取舍均达标、无超时，仅回合均值偏高（原因见第 4 节）；此外水幕的“清除燃烧”因当前 Boss 不会点燃猫，属于题面原牌效果保留，对局内主要作为 1 费 10 护盾使用。
