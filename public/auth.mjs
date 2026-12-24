// Application-layer authentication for the existing BFV wire format.
const curve = {name:'ECDSA', namedCurve:'P-256'};
const algorithm = {name:'ECDSA', hash:'SHA-256'};
const encode = value => new TextEncoder().encode(JSON.stringify(value));
const hex = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const exact = (value, keys) => value && Object.keys(value).sort().join(',')===keys;
const slots = ['A','B','C'];
const toBase64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));
function signatureBytes(value) {
  if(typeof value!=='string'||value.length!==88) throw new Error('signature_shape');
  try {const raw=Uint8Array.from(atob(value),c=>c.charCodeAt(0));if(raw.length!==64||toBase64(raw)!==value)throw new Error();return raw;} catch {throw new Error('signature_shape');}
}
function checkSession(manifest, packet) {
  if (!manifest || packet?.id!==manifest.id || !slots.includes(packet.slot)) throw new Error('signed_session');
  if (Date.now()>=manifest.expires) throw new Error('expired_drill');
}
function context(manifest) {
  return [manifest.id,manifest.policy,manifest.scenarios,manifest.contextHash,manifest.keyHash,manifest.relinHash,manifest.expires];
}
const keyValue = key => [key.x,key.y];
const registrationMessage = (manifest,registration) => ['quorumharbor-registration-v1',...context(manifest),registration.slot,...keyValue(registration.publicKey)];
const responseMessage = (manifest,notice) => ['quorumharbor-response-v1',...context(manifest),notice.slot,notice.digest];
async function publicCryptoKey(key) {
  if(!exact(key,'crv,kty,x,y')||key.kty!=='EC'||key.crv!=='P-256'||![key.x,key.y].every(v=>typeof v==='string'&&/^[A-Za-z0-9_-]{43}$/.test(v))) throw new Error('registration_shape');
  try {return await crypto.subtle.importKey('jwk',key,curve,false,['verify']);} catch {throw new Error('registration_shape');}
}
async function sign(privateKey,value) {return toBase64(await crypto.subtle.sign(algorithm,privateKey,encode(value)));}
async function verify(key,value,signature) {return crypto.subtle.verify(algorithm,key,signatureBytes(signature),encode(value));}
export async function createRegistration(manifest,slot) {
  checkSession(manifest,{id:manifest.id,slot});
  const pair=await crypto.subtle.generateKey(curve,false,['sign','verify']);
  const {kty,crv,x,y}=await crypto.subtle.exportKey('jwk',pair.publicKey);
  const registration={id:manifest.id,slot,publicKey:{kty,crv,x,y}};
  registration.proof=await sign(pair.privateKey,registrationMessage(manifest,registration));
  return {registration,privateKey:pair.privateKey};
}
export async function registerKey(manifest,registration,roster) {
  if(!exact(registration,'id,proof,publicKey,slot'))throw new Error('registration_shape');
  checkSession(manifest,registration);
  if(roster.has(registration.slot))throw new Error('registration_duplicate');
  const key=await publicCryptoKey(registration.publicKey);
  if(!await verify(key,registrationMessage(manifest,registration),registration.proof))throw new Error('registration_proof');
  if([...roster.values()].some(r=>JSON.stringify(keyValue(r.publicKey))===JSON.stringify(keyValue(registration.publicKey))))throw new Error('registration_key_reused');
  roster.set(registration.slot,registration);
}
export async function verifyRoster(manifest,registrations) {
  if(!Array.isArray(registrations)||registrations.length!==3)throw new Error('registration_incomplete');
  const roster=new Map();
  for(const registration of registrations)await registerKey(manifest,registration,roster);
  return roster;
}
export async function signNotice(manifest,registration,privateKey,digest) {
  checkSession(manifest,registration);
  if(!hex(digest))throw new Error('notice_shape');
  const notice={id:registration.id,slot:registration.slot,digest};
  notice.signature=await sign(privateKey,responseMessage(manifest,notice));
  return notice;
}
export async function verifyNotice(manifest,notice,roster) {
  if(!exact(notice,'digest,id,signature,slot')||!hex(notice.digest))throw new Error('notice_shape');
  checkSession(manifest,notice);
  const registration=roster.get(notice.slot);
  if(!registration)throw new Error('registration_missing');
  const key=await publicCryptoKey(registration.publicKey);
  if(!await verify(key,responseMessage(manifest,notice),notice.signature))throw new Error('signature_invalid');
  return notice;
}
export async function verifyReply(manifest,packet,roster) {
  if(!exact(packet,'notice,reply')||!packet.reply)throw new Error('packet_shape');
  const notice=await verifyNotice(manifest,packet.notice,roster);
  if(packet.reply.id!==notice.id||packet.reply.slot!==notice.slot||packet.reply.digest!==notice.digest)throw new Error('signature_binding');
  // The evaluator's existing gate recomputes the digest over the actual ciphertext pair
  // and imports both ciphertexts before accepting a response.
  return packet.reply;
}
