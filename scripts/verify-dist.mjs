import { readdirSync, readFileSync, statSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, relative, posix } from 'node:path';
import { createHash } from 'node:crypto';
const errors=[];
const root='dist';
if (!existsSync(join(root,'index.html'))) { console.error('dist/index.html 不存在'); process.exit(1); }
function walk(p) { return readdirSync(p).sort().flatMap(n=>statSync(join(p,n)).isDirectory()?walk(join(p,n)):[join(p,n)]); }
const files=walk(root); const entries=[];
for(const file of files) {
 const path=relative(root,file).replaceAll('\\','/');
 const bytes=readFileSync(file); const text=bytes.toString('utf8');
 if(!/\.(?:html|js|css|svg|txt|ico|webp|png|jpg)$/.test(path)) errors.push(`非白名单文件：${path}`);
 if(/\.map$|\.env|\.pdf$|fixtures|node_modules/i.test(path)) errors.push(`不应发布：${path}`);
 const scan=text.replaceAll('http://www.w3.org/2000/svg','');
 for(const pattern of [/https?:\/\//i,/sourceMappingURL/i,/API_KEY|SECRET_KEY|BEGIN PRIVATE KEY|Authorization:\s*Bearer|sk-[A-Za-z0-9]{16}/,new RegExp(String.raw`C:[\\/]Users|D:[\\/]|` + String.raw`\.cl` + 'aude|HR-REC', 'i')]) {
  if(pattern.test(scan)) errors.push(`${path} 命中禁止发布模式：${pattern.source}`);
 }
 if(/(?:src|href)=["']\s*\/\/|url\(\s*["']?\/\//i.test(scan)) errors.push(`${path} 含协议相对外链`);
 const refs=[];
 if(path.endsWith('.html')) {
  for(const m of text.matchAll(/(?:src|href)=["']([^"'#]+)["']/g)) refs.push(m[1]);
 }
 if(path.endsWith('.css')) for(const m of text.matchAll(/url\(\s*["']?([^\s"')]+)["']?\s*\)/g)) refs.push(m[1]);
 for(const ref of refs) {
  if(!ref || ref.startsWith('data:') || ref.startsWith('#')) continue;
  if(/^(?:https?:|\/\/)/i.test(ref)) {errors.push(`${path} 外链引用`); continue;}
  const resolved=ref.startsWith('/')?ref.slice(1):posix.normalize(posix.join(posix.dirname(path),ref));
  if(resolved.startsWith('../')||!existsSync(join(root,resolved))) errors.push(`${path} 资源不存在：${ref}`);
 }
 entries.push({path,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});
}
if(!entries.some(x=>/^assets\/.+\.js$/.test(x.path))) errors.push('缺少打包 JS');
if(!entries.some(x=>/^assets\/.+\.css$/.test(x.path))) errors.push('缺少打包 CSS');
const distManifestSha256=createHash('sha256').update(entries.map(x=>`${x.path}\t${x.bytes}\t${x.sha256}\n`).join('')).digest('hex');
const report={generatedAt:new Date().toISOString(),level:'L2',scope:'本地静态构建检查，不代表线上或版权终验',files:entries,totalBytes:entries.reduce((a,b)=>a+b.bytes,0),distManifestSha256,errors};
console.log(JSON.stringify(report,null,2));
if(errors.length) process.exitCode=1;
else {
 mkdirSync('evidence/deployment',{recursive:true});
 writeFileSync('evidence/deployment/dist_manifest.sha256',entries.map(x=>`${x.sha256}  ${x.path}`).join('\n')+`\nmanifest ${distManifestSha256}\n`);
 writeFileSync('evidence/deployment/dist-inspection.json',JSON.stringify(report,null,2)+'\n');
}
