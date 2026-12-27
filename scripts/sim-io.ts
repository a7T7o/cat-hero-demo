import { createHash, randomUUID } from 'node:crypto';
import { closeSync, existsSync, lstatSync, mkdirSync, openSync, readFileSync, readdirSync, renameSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { basename, isAbsolute, join, relative, resolve } from 'node:path';

export type SeedsMode = 'sample' | 'holdout';
export const HOLDOUT_EXISTS = 'holdout 已运行过，按协议仅一次；如需重验须新开记录并更换保留集种子集';
/** 数组保序，对象递归按 en locale 排序；与构建脚本共用。拒绝会被 JSON 静默改变的数据。 */
export function canonicalJson(value: unknown): string {
  const seen = new Set<object>();
  const normalize = (v: unknown): unknown => {
    if (v === null || typeof v === 'string' || typeof v === 'boolean') return v;
    if (typeof v === 'number') { if (!Number.isFinite(v)) throw new Error('配置/证据含非有限数字'); return v; }
    if (typeof v !== 'object') throw new Error('配置/证据含不可 JSON 序列化的值');
    if (seen.has(v)) throw new Error('配置/证据包含循环引用');
    seen.add(v);
    let normalized: unknown;
    if (Array.isArray(v)) {
      if (Object.keys(v).length !== v.length) throw new Error('配置/证据含稀疏数组或额外数组属性');
      normalized = v.map(normalize);
    } else {
      if (Object.getPrototypeOf(v) !== Object.prototype && Object.getPrototypeOf(v) !== null) throw new Error('配置/证据只允许普通 JSON 对象');
      normalized = Object.fromEntries(Object.keys(v).sort((a, b) => a.localeCompare(b, 'en')).map(k => [k, normalize((v as Record<string, unknown>)[k])]));
    }
    seen.delete(v); return normalized;
  };
  return JSON.stringify(normalize(value));
}
export function sha256(value: string | Buffer): string { return createHash('sha256').update(value).digest('hex'); }
export function safeToken(value: string, name = 'label'): string {
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(value) || /^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/i.test(value)) throw new Error(`${name} 必须是 1–64 位安全 token（字母/数字开头，仅字母、数字、_、-）`);
  return value;
}
export function safeRulesVersion(value: string): string {
  // 下划线只作 label/version 分隔符，避免 base 与 base_r01 等 label 的证据互相匹配。
  if (!/^[A-Za-z0-9][A-Za-z0-9.-]{0,63}$/.test(value) || value.includes('..') || value.endsWith('.')) throw new Error('rulesVersion 不是安全文件名版本（版本不含下划线）');
  return value;
}
export function sourcePath(value: string): string {
  if (!value || value.includes('\\') || isAbsolute(value) || /^[A-Za-z]:/.test(value) || value.split('/').some(p => p === '..' || p === '.' || p === '')) throw new Error(`sourceHashes 只允许工程相对路径：${value}`);
  return value;
}
export function collectSourceHashes(root: string): Record<string, string> {
  const paths = new Set(['src/data/baseline.ts', 'src/data/runtime-baseline.ts', 'src/data/tuning.ts', 'src/sim/strategies.ts', 'scripts/simulate.ts']);
  // domain 全量纳入，避免核心文件名迁移/新增后仍误报同源。
  const visitTs = (dir: string): void => {
    for (const entry of readdirSync(resolve(root, dir), { withFileTypes: true })) {
      const child = `${dir}/${entry.name}`;
      if (entry.isDirectory() && !entry.isSymbolicLink()) visitTs(child);
      else if (entry.isFile() && entry.name.endsWith('.ts')) paths.add(child);
    }
  };
  visitTs('src/domain');
  for (const entry of readdirSync(resolve(root, 'scripts'), { withFileTypes: true })) {
    if (entry.isFile() && entry.name.startsWith('sim-') && entry.name.endsWith('.ts')) paths.add(`scripts/${entry.name}`);
  }
  return Object.fromEntries([...paths].sort((a, b) => a.localeCompare(b, 'en')).map(path => [sourcePath(path), sha256(readFileSync(resolve(root, path)))]));
}
export interface Artifact { name: string; content: string }
export interface Supersedes { files: { name: string; archivedAs: string; sha256: string }[]; reason: string }
export interface OutputPlan {
  dir: string; mode: SeedsMode; label: string; rulesVersion: string; names: string[];
  archive: Supersedes | null; old: { name: string; hash: string }[]; existingNames: string[];
}
export function modeNames(mode: SeedsMode, label: string, rulesVersion: string): string[] {
  safeToken(label); safeRulesVersion(rulesVersion);
  return [`sim_${mode}_${label}_${rulesVersion}.json`, `sim_${mode}_${label}_${rulesVersion}.csv`, `replay_${mode}_${label}.json`, `report_${mode}_${label}.md`];
}
function assertDirectory(dir: string): void {
  if (existsSync(dir) && (!lstatSync(dir).isDirectory() || lstatSync(dir).isSymbolicLink())) throw new Error('输出目录必须是非符号链接目录');
}
function namesIn(dir: string): string[] { assertDirectory(dir); return existsSync(dir) ? readdirSync(dir).sort() : []; }
function matchingSample(name: string, label: string): boolean {
  const version = '[A-Za-z0-9][A-Za-z0-9.-]{0,63}';
  return new RegExp(`^sim_sample_${label}_${version}[.](?:json|csv)$`).test(name)
    || name === `replay_sample_${label}.json` || name === `report_sample_${label}.md` || name === `report_${label}.md`
    || new RegExp(`^sim_merged_${label}_${version}[.]csv$`).test(name);
}
function matchingHoldout(name: string, label: string): boolean {
  return new RegExp(`^sim_holdout_${label}_[A-Za-z0-9][A-Za-z0-9.-]{0,63}[.](?:json|csv)$`).test(name)
    || name === `replay_holdout_${label}.json` || name === `report_holdout_${label}.md`;
}
function liveHoldout(name: string): boolean { return /^(sim_holdout_.*\.(json|csv)|replay_holdout_.*\.json|report_holdout_.*\.md)$/.test(name); }
function regularFile(dir: string, name: string): void {
  const stat = lstatSync(join(dir, name));
  if (!stat.isFile() || stat.isSymbolicLink()) throw new Error(`拒绝处理非普通文件：${name}`);
}
/** 在跑引擎之前调用；holdout 任一旧产物都拒绝，不因换 label/版本绕过。 */
export function planOutputs(dir: string, mode: SeedsMode, label: string, rulesVersion: string, allowOverwrite = false, reason = '显式 --allow-overwrite：以同 label 重跑 sample，旧 JSON/CSV/报告/重放全部归档保留'): OutputPlan {
  const names = modeNames(mode, label, rulesVersion), existingNames = namesIn(dir);
  if (mode === 'holdout' && allowOverwrite) throw new Error('holdout 不接受 --allow-overwrite');
  if (mode === 'holdout' && existingNames.some(liveHoldout)) throw new Error(HOLDOUT_EXISTS);
  // 一旦有保留集，冻结后的同 label sample 也不得改写。
  if (mode === 'sample' && existingNames.some(n => matchingHoldout(n, label))) throw new Error('同 label 已有 holdout，冻结 sample 不得覆盖');
  const oldNames = mode === 'sample' ? existingNames.filter(n => matchingSample(n, label)) : [];
  if (oldNames.length && !allowOverwrite) throw new Error(`sample 同 label 已存在，拒绝覆盖：${label}；显式 --allow-overwrite 才能先归档再替换`);
  for (const name of names) if (existingNames.includes(name) && !oldNames.includes(name)) throw new Error(`目标已存在，拒绝覆盖：${name}`);
  const old = oldNames.map(name => { regularFile(dir, name); return { name, hash: sha256(readFileSync(join(dir, name))) }; });
  let archive: Supersedes | null = null;
  if (old.length) {
    if (!reason.trim()) throw new Error('覆盖 sample 必须记录原因');
    const stamp = `${new Date().toISOString().replaceAll(/[-:.]/g, '')}_${randomUUID().slice(0, 8)}`;
    archive = { reason, files: old.map(file => {
      const dot = file.name.lastIndexOf('.');
      return { name: file.name, archivedAs: `${file.name.slice(0, dot)}_superseded_${stamp}${file.name.slice(dot)}`, sha256: file.hash };
    }) };
  }
  return { dir: resolve(dir), mode, label, rulesVersion, names, old, archive, existingNames };
}
function validateArtifacts(artifacts: readonly Artifact[]): void {
  if (!artifacts.length || new Set(artifacts.map(a => a.name)).size !== artifacts.length) throw new Error('输出文件为空或重名');
  for (const a of artifacts) {
    if (basename(a.name) !== a.name || a.name.includes('\\') || a.name.includes('/') || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(a.name) || a.name.includes('..')) throw new Error('输出文件名不安全');
    if (typeof a.content !== 'string' || !a.content.length) throw new Error(`输出文件为空：${a.name}`);
    if (a.name.endsWith('.json')) canonicalJson(JSON.parse(a.content));
  }
}
/** 先生成/校验全套内容，再独占锁+wx；失败回滚本次文件并恢复旧文件。JSON 最后写，作为完成记录。 */
export function writePlannedOutputs(plan: OutputPlan, artifacts: readonly Artifact[]): void {
  validateArtifacts(artifacts);
  if (canonicalJson([...artifacts.map(a => a.name)].sort()) !== canonicalJson([...plan.names].sort())) throw new Error('生成文件与预检清单不一致');
  assertDirectory(plan.dir); mkdirSync(plan.dir, { recursive: true });
  const lock = join(plan.dir, '.simulation-write.lock');
  mkdirSync(lock); // 原子排他；不清理不属于本次的锁。
  const created: string[] = [], archived: { name: string; archivedAs: string; removedOriginal: boolean }[] = [];
  try {
    const current = namesIn(plan.dir).filter(n => n !== '.simulation-write.lock');
    if (canonicalJson(current) !== canonicalJson(plan.existingNames)) throw new Error('输出目录在预检后发生变化，未写入；请检查后重试');
    if (plan.mode === 'holdout' && current.some(liveHoldout)) throw new Error(HOLDOUT_EXISTS);
    for (const old of plan.old) {
      regularFile(plan.dir, old.name);
      if (sha256(readFileSync(join(plan.dir, old.name))) !== old.hash) throw new Error('旧证据在预检后变化，拒绝覆盖');
    }
    for (const a of plan.archive?.files ?? []) {
      const source = join(plan.dir, a.name), dest = join(plan.dir, a.archivedAs);
      // 先 wx 保存原字节，再移走原名；部分写失败也能清除本次不完整备份。
      const original = readFileSync(source), fd = openSync(dest, 'wx');
      const entry = { ...a, removedOriginal: false }; archived.push(entry);
      try { writeFileSync(fd, original); } finally { closeSync(fd); }
      unlinkSync(source); entry.removedOriginal = true;
    }
    const ordered = [...artifacts].sort((a, b) => Number(a.name === plan.names[0]) - Number(b.name === plan.names[0]));
    for (const a of ordered) {
      const path = join(plan.dir, a.name);
      // open(wx) 成功后才属于本次；writeFileSync 失败也要清理部分文件。
      const fd = openSync(path, 'wx'); created.push(path);
      try { writeFileSync(fd, a.content, 'utf8'); } finally { closeSync(fd); }
    }
  } catch (error) {
    for (const path of created.reverse()) if (existsSync(path)) unlinkSync(path);
    for (const a of archived.reverse()) {
      const original = join(plan.dir, a.name), backup = join(plan.dir, a.archivedAs);
      if (!a.removedOriginal) { if (existsSync(backup)) unlinkSync(backup); }
      else if (!existsSync(original)) renameSync(backup, original);
      // 若非本次创建的冲突原名出现，保留完整备份，不覆盖别人的文件。
    }
    throw error;
  } finally { rmdirSync(lock); }
}
/** --report 仅创建派生 CSV/MD，不改 JSON/重放；现有派生文件同样拒绝覆盖。 */
export function writeReportOutputs(dir: string, artifacts: readonly Artifact[]): void {
  validateArtifacts(artifacts);
  if (artifacts.some(a => !/^(report_.*\.md|sim_merged_.*\.csv)$/.test(a.name))) throw new Error('--report 只允许写合并 CSV 与 MD');
  const names = artifacts.map(a => a.name), existingNames = namesIn(dir);
  for (const name of names) if (existingNames.includes(name)) throw new Error(`报告已存在，拒绝覆盖：${name}`);
  writePlannedOutputs({ dir: resolve(dir), mode: 'sample', label: 'report', rulesVersion: '1', names, archive: null, old: [], existingNames }, artifacts);
}
export function relativeDisplay(root: string, path: string): string {
  const result = relative(resolve(root), resolve(path)).replaceAll('\\', '/');
  return result.startsWith('../') || isAbsolute(result) ? basename(path) : result;
}
