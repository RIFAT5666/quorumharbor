import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { chromium, devices } from '../QuorumHarbor-Feasibility/node_modules/playwright/index.mjs';
import { serve } from '../scripts/serve.mjs';
import { createRegistration, signNotice } from '../public/auth.mjs';
const local=process.env.QUORUM_ORIGIN?null:await serve();
const origin=(process.env.QUORUM_ORIGIN||local.origin).replace(/\/$/,'');const server=local?.server;
const installedChrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const browser=await chromium.launch({executablePath:process.env.QUORUM_CHROME||(existsSync(installedChrome)?installedChrome:undefined),headless:true});
const checks=[]; const errors=[]; const contexts=[];
const evidence={status:'FAIL',checks,errors, browser:browser.version(),origin};
const check=(name)=>{checks.push(name);console.log('PASS',name);};
const click=(page, action)=>page.locator(`[data-action="${action}"]`).first().click();
const visible=(page,text)=>page.getByText(text,{exact:true}).first().waitFor({state:'visible'});
async function page(role,options={}){const context=await browser.newContext({acceptDownloads:true,...options});contexts.push(context);const p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+(role?`/?role=${role}`:'/'));return p;}
async function download(p,action){const [file]=await Promise.all([p.waitForEvent('download'),click(p,action)]);const bytes=await readFile(await file.path());return bytes;}
async function upload(p,kind,bytes){await p.locator(`[data-file="${kind}"]`).setInputFiles({name:`${kind}.json`,mimeType:'application/json',buffer:bytes});}
const waitStatus=async(p,pattern)=>{try{await p.locator('.status').filter({hasText:pattern}).waitFor({state:'visible',timeout:8000});}catch(e){console.log('Status actual:',await p.locator('.status').allTextContents());throw e;}};
try {
 await mkdir('evidence',{recursive:true});
 const organizer=await page();
 assert.equal(await organizer.locator('#intro').count(),0);await organizer.getByRole('heading',{name:'Ready for rough waters.'}).waitFor();check('Integrated homepage without automatic intro');
 await organizer.screenshot({path:`evidence/${local?'local':'production'}-desktop.png`,fullPage:true});
 await organizer.locator('.skip').focus();await organizer.locator('.skip').press('Enter');assert.equal(await organizer.evaluate(()=>document.activeElement.id),'main');check('Keyboard skip navigation');
 await organizer.locator('[data-node="evaluator"]').click();await visible(organizer,'Checks the registered signatures and calculates the two encrypted outcomes.');check('Interactive nautical chart role details');
 await click(organizer,'create');await visible(organizer,'1 / 6');await click(organizer,'initialize');await visible(organizer,'2 / 6');
 const invite=await download(organizer,'invitation');const manifest=JSON.parse(invite).payload.manifest;
 assert.equal(await organizer.locator('[data-action="evaluator-setup"]').isDisabled(),true);
 const fixture=[[1,1],[1,0],[0,0]], packets=[];
 for(let i=0;i<3;i++){
  const slot='ABC'[i],g=await page('guardian');await upload(g,'guardian-setup',invite);await waitStatus(g,'Invitation loaded');await g.locator(`[data-slot="${slot}"]`).click();await click(g,'register');await waitStatus(g,'Signing key created');
  const registration=await download(g,'registration');
  if(i===0){const bad=JSON.parse(registration);bad.payload.proof='A'.repeat(86)+'==';await upload(organizer,'registration',Buffer.from(JSON.stringify(bad)));await waitStatus(organizer,'registration proof');check('Altered registration proof rejected');}
  await upload(organizer,'registration',registration);await waitStatus(organizer,`Guardian ${slot} public key registered`);
  if(i===0){await upload(organizer,'registration',registration);await waitStatus(organizer,'already registered');check('Duplicate or replacement registration rejected');}
  for(let j=0;j<2;j++)await g.locator(`[data-answer="${j}"][value="${fixture[i][j]}"]`).check();await click(g,'seal');await waitStatus(g,'Both answers sealed and signed');assert.equal(await g.locator('[data-answer]').count(),0);
  packets.push({reply:await download(g,'reply'),notice:await download(g,'notice')});
 }
 check('Three separate browser guardian sessions registered, encrypted and signed');
 const evalSetup=await download(organizer,'evaluator-setup');const evaluator=await page('evaluator');
 await upload(evaluator,'evaluator-setup',Buffer.from('invalid json'));await waitStatus(evaluator,'not valid JSON');await upload(evaluator,'evaluator-setup',Buffer.alloc(513*1024,97));await waitStatus(evaluator,'under 512 KB');check('Malformed and oversized files rejected');
 const incomplete=JSON.parse(evalSetup);incomplete.payload.registrations.pop();await upload(evaluator,'evaluator-setup',Buffer.from(JSON.stringify(incomplete)));await waitStatus(evaluator,'All three registered public keys');check('Incomplete registered cohort rejected');
 await upload(evaluator,'evaluator-setup',evalSetup);await waitStatus(evaluator,'All three registered keys verified');assert.equal(await evaluator.locator('[data-action="evaluate"]').isDisabled(),true);check('Incomplete ciphertext cohort blocked');
 const first=JSON.parse(packets[0].reply),original=JSON.parse(packets[0].notice);
 const unauthorized=await createRegistration(manifest,'A');const forged=await signNotice(manifest,unauthorized.registration,unauthorized.privateKey,first.payload.reply.digest);
 const badSignature=structuredClone(first);badSignature.payload.notice=forged;await upload(evaluator,'reply',Buffer.from(JSON.stringify(badSignature)));await waitStatus(evaluator,'Signature verification failed');check('Unauthorized replacement signing key rejected');
 const wrong=structuredClone(original);wrong.payload.id='0'.repeat(64);await upload(organizer,'notice',Buffer.from(JSON.stringify(wrong)));await waitStatus(organizer,'another rehearsal');check('Wrong-session signed notice rejected');
 const bound=structuredClone(first);bound.payload.reply.slot='B';await upload(evaluator,'reply',Buffer.from(JSON.stringify(bound)));await waitStatus(evaluator,'does not match this response');check('Signed slot substitution rejected');
 const altered=structuredClone(first);altered.payload.reply.ciphertexts[0]=altered.payload.reply.ciphertexts[1];await upload(evaluator,'reply',Buffer.from(JSON.stringify(altered)));await waitStatus(evaluator,'response consistency digest');check('Altered ciphertext rejected');
 const tampered=structuredClone(original);tampered.payload.digest='0'.repeat(64);await upload(organizer,'notice',Buffer.from(JSON.stringify(tampered)));await waitStatus(organizer,'Signature verification failed');check('Altered signed notice rejected');
 for(let i=0;i<3;i++){
  const slot='ABC'[i];await upload(evaluator,'reply',packets[i].reply);await waitStatus(evaluator,`Guardian ${slot} signed reply accepted`);await upload(organizer,'notice',packets[i].notice);await waitStatus(organizer,`Guardian ${slot} signed notice accepted`);
  if(i===0){await upload(evaluator,'reply',packets[i].reply);await waitStatus(evaluator,'already responded');await upload(organizer,'notice',packets[i].notice);await waitStatus(organizer,'already present');check('Duplicate signed reply and notice rejected');}
 }
 await visible(organizer,'3 / 6');assert.equal(await evaluator.locator('[data-action="open"]').count(),0);await click(evaluator,'evaluate');await waitStatus(evaluator,'Both encrypted decisions computed');const result=await download(evaluator,'export-result');
 const invalid=JSON.parse(result);invalid.payload.digest='0'.repeat(64);await upload(organizer,'result',Buffer.from(JSON.stringify(invalid)));await waitStatus(organizer,'failed its consistency check');check('Invalid result rejected before decryption');
 await organizer.clock.setFixedTime(new Date(manifest.expires+1));await upload(organizer,'result',result);await waitStatus(organizer,'has expired');await organizer.clock.setFixedTime(new Date(manifest.expires-60000));await click(organizer,'studio');check('Stale result rejected');
 await upload(organizer,'result',result);await visible(organizer,'4 / 6');await click(organizer,'open');await visible(organizer,'5 / 6');await visible(organizer,'Policy satisfied');await visible(organizer,'Policy not satisfied');check('Real mixed BFV verdicts after signed handoffs');
 const html=(await download(organizer,'report-html')).toString();assert.match(html,/Recommended coordination steps/);assert.match(html,/Policy satisfied/);assert.doesNotMatch(html,/publicKey|ciphertexts|signature:/);
 const report=JSON.parse(await download(organizer,'report'));assert.deepEqual(report.scenarios.map(s=>s.outcome),['Policy satisfied','Policy not satisfied']);assert.equal(report.recommendations.length,2);for(const key of ['ciphertexts','publicKey','digest','signature:'])assert.equal(JSON.stringify(report).includes(key),false);await visible(organizer,'6 / 6');check('Minimized reports and actionable findings, six actual milestones');
 await organizer.screenshot({path:`evidence/${local?'local':'production'}-results.png`,fullPage:true});
 await click(organizer,'reset');await click(organizer,'guide');await visible(organizer,'5 / 6');await visible(organizer,'Policy satisfied');await visible(organizer,'Policy not satisfied');await click(organizer,'compare');await visible(organizer,'Latest findings');assert.equal(await organizer.locator('tbody tr').count(),2);assert.equal(new Set(await organizer.locator('tbody th').allTextContents()).size,2);check('Fresh guided rehearsal and actionable independent comparison');
 const mobile=await page(null,{...devices['Pixel 7'],reducedMotion:'reduce'});assert.equal(await mobile.locator('#intro').count(),0);assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await mobile.screenshot({path:`evidence/${local?'local':'production'}-mobile.png`,fullPage:true});await click(mobile,'guide');await visible(mobile,'5 / 6');assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.equal(await mobile.locator('.route-lines').evaluate(el=>getComputedStyle(el).animationName),'none');await mobile.screenshot({path:`evidence/${local?'local':'production'}-mobile-results.png`,fullPage:true});check('Mobile and reduced-motion guided workflow');
 assert.deepEqual(errors,[]);evidence.status='PASS';
} catch(error){evidence.failure=String(error.stack||error);console.error(error);process.exitCode=1;}
finally{await browser.close();server?.close();await writeFile(`evidence/${local?'product-test':'production-test'}.json`,JSON.stringify(evidence,null,2)+'\n');}
