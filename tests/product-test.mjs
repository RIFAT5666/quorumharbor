import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { chromium, devices } from '../QuorumHarbor-Feasibility/node_modules/playwright/index.mjs';
import { serve } from '../scripts/serve.mjs';
const local=process.env.QUORUM_ORIGIN?null:await serve();
const origin=process.env.QUORUM_ORIGIN||local.origin;const server=local?.server;
const browser=await chromium.launch({executablePath:process.env.QUORUM_CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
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
 const organizer=await page();await organizer.locator('#intro-skip').click();check('Animated introduction skip');
 await organizer.locator('#intro-replay').click();await organizer.locator('#intro-done').click();check('Introduction replay');
 await organizer.screenshot({path:`evidence/${local?'local':'production'}-desktop.png`,fullPage:true});
 await organizer.locator('[data-node="evaluator"]').click();await visible(organizer,'The evaluator computes the two majority circuits using ciphertext and public evaluation material.');check('Interactive network role details');
 await click(organizer,'create');await visible(organizer,'1 / 6 complete');await click(organizer,'initialize');await visible(organizer,'2 / 6 complete');
 const invite=await download(organizer,'invitation');const evalSetup=await download(organizer,'evaluator-setup');
 const evalPage=await page('evaluator');await upload(evalPage,'evaluator-setup',evalSetup);await waitStatus(evalPage,'Evaluator setup accepted');
 assert.equal(await evalPage.locator('[data-action="evaluate"]').isDisabled(),true);check('Separate evaluator rejects incomplete UI cohort');
 const fixture=[[1,1],[1,0],[0,0]], replies=[];
 for(let i=0;i<3;i++){const guardian=await page('guardian');await upload(guardian,'guardian-setup',invite);await waitStatus(guardian,'Invitation loaded');await guardian.locator(`[data-slot="${'ABC'[i]}"]`).click();for(let j=0;j<2;j++) await guardian.locator(`[data-answer="${j}"][value="${fixture[i][j]}"]`).check();await click(guardian,'seal');await waitStatus(guardian,'Both answers encrypted');assert.equal(await guardian.locator('[data-answer]').count(),0);assert.equal(await guardian.locator('[data-action="open"]').count(),0);const reply=await download(guardian,'reply');const notice=await download(guardian,'notice');replies.push(reply);await upload(evalPage,'reply',reply);await waitStatus(evalPage,`Guardian ${'ABC'[i]} encrypted reply accepted`);await upload(organizer,'notice',notice);await waitStatus(organizer,`Guardian ${'ABC'[i]} digest notice accepted`);if(i===0){await upload(evalPage,'reply',reply);await waitStatus(evalPage,'already responded');await upload(organizer,'notice',notice);await waitStatus(organizer,'already present');check('Duplicate ciphertext and digest notice rejected');}}
 check('Three independently isolated guardian browser contexts; real encrypted files and separate digest notices');
 await visible(organizer,'3 / 6 complete');assert.equal(await evalPage.locator('[data-action="open"]').count(),0);await click(evalPage,'evaluate');await waitStatus(evalPage,'Both encrypted decisions computed');const result=await download(evalPage,'export-result');
 const invalid=JSON.parse(result);invalid.payload.digest='0'.repeat(64);await upload(organizer,'result',Buffer.from(JSON.stringify(invalid)));await waitStatus(organizer,'failed its consistency check');check('Invalid result rejected before decryption');
 await upload(organizer,'result',result);await visible(organizer,'4 / 6 complete');await click(organizer,'open');await visible(organizer,'5 / 6 complete');await visible(organizer,'Policy satisfied');await visible(organizer,'Policy not satisfied');check('Mixed threshold verdicts through manual browser workflow');
 const report=JSON.parse(await download(organizer,'report'));assert.deepEqual(report.scenarios.map(s=>s.outcome),['Policy satisfied','Policy not satisfied']);assert.equal(JSON.stringify(report).includes('ciphertexts'),false);assert.equal(JSON.stringify(report).includes('publicKey'),false);assert.equal(JSON.stringify(report).includes('digest'),false);await visible(organizer,'6 / 6 complete');check('Minimized export and six actual milestones');
 await organizer.screenshot({path:`evidence/${local?'local':'production'}-results.png`,fullPage:true});
 await click(organizer,'reset');await click(organizer,'guide');await visible(organizer,'5 / 6 complete');await visible(organizer,'Policy satisfied');await visible(organizer,'Policy not satisfied');await click(organizer,'compare');assert.equal(await organizer.locator('tbody tr').count(),2);check('Guided example performs real operations; comparison has two distinct sessions');
 const mobile=await page(null,{...devices['Pixel 7'],reducedMotion:'reduce'});assert.equal(await mobile.locator('#intro').evaluate(d=>d.open),false);assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await mobile.screenshot({path:`evidence/${local?'local':'production'}-mobile.png`,fullPage:true});await click(mobile,'guide');await visible(mobile,'5 / 6 complete');assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await mobile.screenshot({path:`evidence/${local?'local':'production'}-mobile-results.png`,fullPage:true});check('Mobile emulation and reduced-motion guided workflow without horizontal overflow');
 assert.deepEqual(errors,[]);evidence.status='PASS';
} catch(error){evidence.failure=String(error.stack||error);console.error(error);process.exitCode=1;}
finally{await browser.close();server?.close();await writeFile(`evidence/${local?'product-test':'production-test'}.json`,JSON.stringify(evidence,null,2)+'\n');}
