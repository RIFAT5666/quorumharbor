import { validateManifest } from './gate.mjs';
import { createRegistration, signNotice, verifyRoster, verifyReply } from './auth.mjs';

const role = new URL(location.href).searchParams.get('role');
let guardianKey, guardianFinished=false, evaluatorSession, queue = Promise.resolve();
const gate=globalThis.gate;
const methods={
  organizer:{start:gate.start,open:gate.open},
  guardian:{
    async register(setup,slot){
      if(guardianKey||guardianFinished)throw new Error('registration_duplicate');
      await validateManifest(setup?.manifest);
      guardianKey=await createRegistration(setup.manifest,slot);
      return guardianKey.registration;
    },
    async seal(setup,slot,answers){
      if(!guardianKey||guardianKey.registration.id!==setup?.manifest?.id||guardianKey.registration.slot!==slot)throw new Error('registration_missing');
      const result=await gate.seal(setup,slot,answers);
      const notice=await signNotice(setup.manifest,guardianKey.registration,guardianKey.privateKey,result.reply.digest);
      guardianKey=null; guardianFinished=true;
      return {reply:result.reply,notice};
    },
  },
  evaluator:{
    async start(bundle){
      if(evaluatorSession)throw new Error('evaluator_setup');
      await validateManifest(bundle?.setup?.manifest);
      const roster=await verifyRoster(bundle.setup.manifest,bundle.registrations);
      await gate.start(bundle.setup);
      evaluatorSession={manifest:bundle.setup.manifest,roster};
    },
    async accept(packet){
      if(!evaluatorSession)throw new Error('evaluator_closed');
      const reply=await verifyReply(evaluatorSession.manifest,packet,evaluatorSession.roster);
      return gate.accept(reply);
    },
    evaluate:gate.evaluate,
  },
}[role];

globalThis.addEventListener('message',({data})=>{
  queue=queue.then(async()=>{
    try{
      if(!Object.hasOwn(methods,data.method)||typeof methods[data.method]!=='function')throw new Error('role_operation');
      const result=await methods[data.method](...data.args);
      globalThis.postMessage({id:data.id,result});
    }catch(error){globalThis.postMessage({id:data.id,error:error.message});}
  });
});
globalThis.postMessage({ready:true});
