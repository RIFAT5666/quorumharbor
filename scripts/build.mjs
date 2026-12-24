import { cp, mkdir, rm, readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
const roles=['organizer','guardian','evaluator'];
for(const role of roles) {
  const source=await readFile(`QuorumHarbor-Feasibility/web/wasm/${role}.wasm`);
  const release=await readFile(`public/wasm/${role}.wasm`);
  if(!source.equals(release)) throw new Error(`Role binary changed: ${role}`);
}
await rm('dist',{recursive:true,force:true}); await mkdir('dist'); await cp('public','dist',{recursive:true});
async function entries(dir) { const files=[]; for(const item of await readdir(dir,{withFileTypes:true})) {const path=join(dir,item.name); if(item.isDirectory()) files.push(...await entries(path)); else files.push(path);} return files.sort(); }
const hashes=[]; for(const path of await entries('dist')) hashes.push(`${createHash('sha256').update(await readFile(path)).digest('hex')}  ${path.slice(5)}`);
await writeFile('dist/SHA256SUMS',hashes.join('\n')+'\n'); console.log(`Built ${hashes.length} static assets; all Primus role binaries match the checkpoint.`);
