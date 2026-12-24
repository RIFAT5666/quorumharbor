import { chromium } from '../QuorumHarbor-Feasibility/node_modules/playwright/index.mjs';
import { readFile } from 'node:fs/promises';
const browser = await chromium.launch({executablePath:process.env.QUORUM_CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
try {
  for(const [asset,width,height] of [['mark',400,400],['wordmark',1320,300],['social',1200,630]]){
    const image=await readFile(`public/brand/${asset}.svg`,'utf8');
    const page=await browser.newPage({viewport:{width,height}});
    await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block;width:100vw;height:100vh}</style>${image}`);
    await page.screenshot({path:`public/brand/${asset}.png`,omitBackground:true});
    await page.close();
  }
} finally { await browser.close(); }
