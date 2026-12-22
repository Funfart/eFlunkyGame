/** Conservative CPU policy: same prices, permissions, research and royalty rules as human seats. */
import {innovationEnabled,getInnovation,innovationRecord,innovationQuote,executeInnovation,patentRegistry,licenseQuote,proposeLicense,respondLicense} from './innovation.mjs';
import {getEconomy,cycleProjection} from './economy.mjs';
export function aiInnovationRespond(s){
 const p=s.players[s.active];if(!innovationEnabled(s)||p.controller!=='computer')return;
 for(const l of getInnovation(s).licenses.filter(l=>l.status==='pending'&&l.recipient===p.idx)){
  const q=licenseQuote(s,l.patent,l.licensee,l.rate,l.id);
  const accept=q.ok&&(l.seller===p.idx?l.rate>=10:l.rate<=12);
  respondLicense(s,l.id,accept?'accept':'reject');
 }
}
export function aiInnovationEnd(s){
 const p=s.players[s.active];if(!innovationEnabled(s)||p.controller!=='computer')return;
 aiInnovationRespond(s);
 for(const c of p.companies){
  const e=getEconomy(c),r=innovationRecord(s,c.id);if(!e||!r)continue;
  const forecast=cycleProjection(c,s),reserve=Math.max(220,forecast.expenses*2);
  if(forecast.profit<=0)continue;
  const actions=[];
  if(r.quality<3&&r.research)actions.push('upgrade');
  if(r.quality&&r.research&&!r.patents.some(p=>p.level===r.quality))actions.unshift('patent');
  if(r.quality<3||r.quality&&!r.patents.some(p=>p.level===r.quality))actions.push('research');
  if(r.brand<5)actions.push('brand');
  for(const action of actions){const q=innovationQuote(s,c.id,action);if(q.ok&&e.cash>=q.cost+reserve){executeInnovation(s,c.id,action);break}}
 }
 // One proposal per CPU end phase, no repeated requests for existing contracts.
 const i=getInnovation(s);
 for(const c of p.companies){
  const e=getEconomy(c);if(!e||e.cash<Math.max(250,cycleProjection(c,s).expenses*2)+12||cycleProjection(c,s).profit<=0||i.licenses.some(l=>l.licensee===c.id&&['pending','scheduled','active'].includes(l.status)))continue;
  for(const patent of patentRegistry(s).filter(patent=>patent.active&&patent.owner!==p.idx)){
   if(proposeLicense(s,patent.id,c.id,12).ok)return;
  }
 }
}
