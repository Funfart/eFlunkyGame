/** Fictional company-owned R&D, brand, patents and round-settled licenses. */
import {CARDS} from './data.mjs';
import {gameRound} from './market.mjs';
import {getEconomy,recordStrategyCash,recordInnovationSpend} from './economy.mjs';
import {companyFinance} from './strategy.mjs';
const ipOK=(message,extra={})=>({ok:true,message,...extra});
const ipFail=message=>({ok:false,message});
const ipInt=n=>Number.isSafeInteger(n)&&n>=0;
const ipBound=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const ipCompanies=s=>(s?.players||[]).flatMap(p=>p.companies.map(c=>({p,c,e:getEconomy(c)})));
function ipFind(s,id){for(const p of s?.players||[]){const c=p.companies.find(c=>c.id===id);if(c)return {p,c,e:getEconomy(c)}}return null}
const ipBlank=()=>({research:0,completed:0,project:null,quality:0,brand:0,patents:[],spent:0,royaltiesIn:0,royaltiesOut:0});
export const INNOVATION_RULES=Object.freeze({researchCost:90,researchRounds:2,researchYield:2,researchCap:4,qualityMax:3,brandMax:5,patentCost:60,patentRounds:12,licenseRounds:4,minRoyalty:5,maxRoyalty:40,reserve:150});
export function getInnovation(s){
 const i=s?.innovation;
 return i?.version===1&&typeof i.enabled==='boolean'&&ipInt(i.round)&&i.records&&i.shares&&Array.isArray(i.licenses)&&Array.isArray(i.history)&&ipInt(i.seq)&&ipInt(i.patentSeq)&&ipInt(i.licenseSeq)&&ipInt(i.stats?.spent)&&ipInt(i.stats.royalties)&&ipInt(i.stats.projects)&&ipInt(i.stats.upgrades)&&ipInt(i.stats.brands)&&ipInt(i.stats.patents)&&ipInt(i.stats.accepted)&&ipInt(i.stats.payments)?i:null;
}
export function initializeInnovation(s,enabled=true){
 if(!Object.hasOwn(s,'innovation'))s.innovation={version:1,enabled:!!enabled,round:gameRound(s),records:{},shares:{},licenses:[],history:[],seq:0,patentSeq:0,licenseSeq:0,stats:{spent:0,royalties:0,projects:0,upgrades:0,brands:0,patents:0,accepted:0,payments:0}};
 return getInnovation(s);
}
export const innovationEnabled=s=>getInnovation(s)?.enabled===true;
export function innovationRecord(s,id){
 const i=getInnovation(s);
 if(!i||!ipFind(s,id))return null;
 const r=Object.hasOwn(i.records,id)?i.records[id]:ipBlank();
 if(!r||!ipInt(r.research)||r.research>4||!ipInt(r.completed)||!ipInt(r.quality)||r.quality>3||!ipInt(r.brand)||r.brand>5||!ipInt(r.spent)||!ipInt(r.royaltiesIn)||!ipInt(r.royaltiesOut)||!Array.isArray(r.patents)||r.patents.some(p=>!p||!ipInt(p.id)||p.id<1||p.company!==id||!ipInt(p.level)||p.level<1||p.level>r.quality||!ipInt(p.expiresRound)||!ipInt(p.filedRound)||p.expiresRound!==p.filedRound+12)||new Set(r.patents.map(p=>p.level)).size!==r.patents.length||r.project!==null&&(!r.project||!ipInt(r.project.completeRound)||!ipInt(r.project.startRound)||r.project.completeRound!==r.project.startRound+2))return null;
 return r;
}
function ipMutable(s,id){const i=getInnovation(s);if(!Object.hasOwn(i.records,id))i.records[id]=ipBlank();return i.records[id]}
function ipLog(s,type,company,message,fields={}){const i=getInnovation(s);i.history.push({id:++i.seq,round:gameRound(s),turn:s.turn,type,company,message,...fields});if(i.history.length>240)i.history=i.history.slice(-240)}
function ipCanSpend(s,x,cost){const f=companyFinance(s,x.c.id);return !!x.e&&!x.e.payables&&!f?.loan?.arrears&&!f?.investor?.owed&&x.e.cash>=cost+INNOVATION_RULES.reserve}
function ipPhase(s){return innovationEnabled(s)&&['roll','end'].includes(s.phase)}
export function innovationQuote(s,id,action){
 if(!innovationEnabled(s))return ipFail('Innovation is disabled.');
 const x=ipFind(s,id),r=innovationRecord(s,id);if(!x?.e||!r)return ipFail('Company innovation record unavailable.');
 let cost=0,reason='';
 if(action==='research'){cost=90;if(r.project)reason='A research project is already in progress.';else if(r.research>2)reason='Spend research credits before starting another project.'}
 else if(action==='upgrade'){cost=90+40*r.quality;if(r.quality>=3)reason='Maximum product generation reached.';else if(r.research<1)reason='Requires one research credit.'}
 else if(action==='patent'){cost=60;if(!r.quality)reason='Develop a product upgrade first.';else if(r.patents.some(p=>p.level===r.quality))reason='This product generation has already been patented.';else if(r.research<1)reason='Requires one research credit.'}
 else if(action==='brand'){cost=65+35*r.brand;if(r.brand>=5)reason='Maximum brand recognition reached.'}
 else return ipFail('Unknown innovation action.');
 if(!reason&&!ipCanSpend(s,x,cost))reason='Requires company cash, FC 150 reserve, and no overdue obligations.';
 return {ok:!reason,message:reason||'Available.',cost};
}
export function executeInnovation(s,id,action){
 if(!ipPhase(s))return ipFail('Manage innovation before rolling or after landing.');
 const x=ipFind(s,id);if(x?.p!==s.players[s.active])return ipFail('Select a company controlled by the active player.');
 const q=innovationQuote(s,id,action);if(!q.ok)return q;
 const i=getInnovation(s),r=ipMutable(s,id),round=gameRound(s);
 const labels={research:'R&D project started',upgrade:'Product generation upgraded',patent:'Patent registered',brand:'Brand campaign completed'};
 recordInnovationSpend(x.c,s.turn,action,labels[action],q.cost);r.spent+=q.cost;i.stats.spent+=q.cost;
 if(action==='research')r.project={startRound:round,completeRound:round+2};
 if(action==='upgrade'){r.research--;r.quality++;i.stats.upgrades++}
 if(action==='patent'){r.research--;r.patents.push({id:++i.patentSeq,company:id,level:r.quality,filedRound:round,expiresRound:round+12});i.stats.patents++}
 if(action==='brand'){r.brand++;i.stats.brands++}
 ipLog(s,action,id,labels[action],{cost:q.cost});return ipOK(labels[action]+'.');
}
export function patentRegistry(s){
 if(!innovationEnabled(s))return [];
 return ipCompanies(s).flatMap(x=>(innovationRecord(s,x.c.id)?.patents||[]).map(p=>({...p,name:CARDS[x.c.cards.product]?.title+' · Gen '+p.level,owner:x.p.idx,active:gameRound(s)<p.expiresRound})));
}
const ipPatent=(s,id)=>patentRegistry(s).find(p=>p.id===id);
const ipLive=l=>['scheduled','active'].includes(l.status);
export function licenseQuote(s,patentId,licensee,rate,ignoreId=null){
 if(!innovationEnabled(s)||!ipInt(rate)||rate<5||rate>40)return ipFail('Enter a royalty of FC 5–40 per round.');
 const patent=ipPatent(s,patentId),buyer=ipFind(s,licensee),seller=patent&&ipFind(s,patent.company),round=gameRound(s);
 if(!patent?.active||patent.expiresRound<round+2||!buyer?.e||!seller?.e||!innovationRecord(s,licensee)||buyer.c.id===seller.c.id||buyer.p===seller.p)return ipFail('Choose an active patent and a company controlled by another player.');
 const licenses=getInnovation(s).licenses.filter(l=>l.id!==ignoreId);
 if(licenses.some(l=>l.licensee===licensee&&ipLive(l)))return ipFail('Each company can hold only one scheduled or active license.');
 if(licenses.filter(l=>l.patent===patentId&&ipLive(l)).length>=2)return ipFail('This patent has reached its two-license capacity.');
 if(licenses.some(l=>l.patent===patentId&&l.licensee===licensee&&l.status==='pending'&&round<l.expiresRound))return ipFail('A matching request is already pending.');
 if(!ipCanSpend(s,buyer,rate))return ipFail('Licensee needs royalty cash, FC 150 reserve and no overdue obligations.');
 return ipOK('License available.',{patent,from:buyer.p.idx,to:seller.p.idx,startRound:round+1,endRound:Math.min(round+5,patent.expiresRound)});
}
export function proposeLicense(s,patentId,licensee,rate){
 if(!ipPhase(s))return ipFail('Licensing is unavailable in this phase.');
 const q=licenseQuote(s,patentId,licensee,rate);if(!q.ok)return q;
 const actor=s.players[s.active].idx;if(actor!==q.from&&actor!==q.to)return ipFail('Only a participating controller can request a license.');
 const i=getInnovation(s),round=gameRound(s);
 if(i.licenses.filter(l=>l.requester===actor&&l.status==='pending'&&round<l.expiresRound).length>=5)return ipFail('Maximum five pending license requests.');
 const l={id:++i.licenseSeq,patent:patentId,licensor:q.patent.company,licensee,rate,requester:actor,recipient:actor===q.from?q.to:q.from,buyer:q.from,seller:q.to,status:'pending',createdRound:round,expiresRound:round+2,startRound:null,endRound:null,lastPaidRound:null,paid:0,payments:0};
 i.licenses.push(l);ipLog(s,'license-request',licensee,'License request #'+l.id,{license:l.id});return ipOK('License proposal sent.',{license:l});
}
export function respondLicense(s,id,action){
 if(!ipPhase(s))return ipFail('Licensing is unavailable in this phase.');
 const i=getInnovation(s),l=i.licenses.find(l=>l.id===id),actor=s.players[s.active].idx,round=gameRound(s);
 if(!l||l.status!=='pending'||round>=l.expiresRound)return ipFail('License proposal no longer pending.');
 if(action==='cancel'&&actor===l.requester){l.status='cancelled';return ipOK('Proposal cancelled.')}
 if(actor!==l.recipient)return ipFail('Only the recipient can respond.');
 if(action==='reject'){l.status='rejected';return ipOK('Proposal rejected.')}
 if(action!=='accept')return ipFail('Unknown response.');
 const q=licenseQuote(s,l.patent,l.licensee,l.rate,l.id);
 if(!q.ok||q.from!==l.buyer||q.to!==l.seller||q.patent.company!==l.licensor)return ipFail(q.ok?'Control has changed; submit a new proposal.':q.message);
 l.status='scheduled';l.startRound=q.startRound;l.endRound=q.endRound;i.stats.accepted++;
 ipLog(s,'license-accepted',l.licensee,'License #'+id+' accepted',{license:id});return ipOK('License accepted; royalties begin next round.',{license:l});
}
export function innovationRoyaltyNet(s,id){const r=innovationEnabled(s)&&innovationRecord(s,id);return r?r.royaltiesIn-r.royaltiesOut:0}
export function innovationImpact(s,c){
 const neutral={enabled:false,quality:0,brand:0,patents:0,licenses:0,revenue:0,overhead:0,share:0,shareBonus:0,weight:100,royaltiesIn:0,royaltiesOut:0};
 if(!innovationEnabled(s))return neutral;
 const i=getInnovation(s),r=innovationRecord(s,c.id);if(!r)return neutral;
 const round=gameRound(s),patents=r.patents.filter(p=>round<p.expiresRound).length,licenses=i.licenses.filter(l=>l.licensee===c.id&&l.status==='active'&&l.lastPaidRound===round&&round<l.endRound).length;
 const entry=Object.hasOwn(i.shares,c.id)?i.shares[c.id]:null;
 return {enabled:true,quality:r.quality,brand:r.brand,patents,licenses,revenue:r.quality*26+r.brand*12+patents*6+licenses*24,overhead:r.quality*4+r.brand*2+licenses*2,share:entry?.basisPoints||0,shareBonus:entry?.bonus||0,weight:100+r.quality*25+r.brand*12+patents*10+licenses*15,royaltiesIn:r.royaltiesIn,royaltiesOut:r.royaltiesOut};
}
/** Largest-remainder allocation: each industry totals exactly 10,000 basis points. */
export function innovationMarketSnapshot(s){
 const i=getInnovation(s);if(!i?.enabled)return {};
 const groups=new Map();
 for(const {p,c,e} of ipCompanies(s)){if(!e)continue;const industry=CARDS[c.cards.plan]?.title;if(!industry)continue;const weight=innovationImpact(s,c).weight;const rows=groups.get(industry)||[];rows.push({id:c.id,owner:p.idx,industry,weight});groups.set(industry,rows)}
 const snapshot={};
 for(const rows of groups.values()){
  const total=rows.reduce((a,r)=>a+r.weight,0);
  for(const r of rows){r.basisPoints=Math.floor(r.weight*10000/total);r.remainder=r.weight*10000%total;r.bonus=ipBound(Math.round((r.weight*rows.length/total-1)*20),-12,12)}
  const left=10000-rows.reduce((a,r)=>a+r.basisPoints,0);
  rows.sort((a,b)=>b.remainder-a.remainder||a.id.localeCompare(b.id));
  for(let n=0;n<left;n++)rows[n].basisPoints++;
  for(const {id,remainder,...entry} of rows)snapshot[id]=entry;
 }
 return snapshot;
}
export function advanceInnovation(s){
 const i=getInnovation(s),round=gameRound(s);if(!i?.enabled||round<=i.round)return [];
 i.round=round;const events=[];
 for(const {c} of ipCompanies(s)){
  const r=innovationRecord(s,c.id);
  if(r?.project&&round>=r.project.completeRound){r.research=Math.min(4,r.research+2);r.completed++;r.project=null;i.stats.projects++;ipLog(s,'research-complete',c.id,'R&D completed · +2 credits');events.push(c.name+' completed R&D.')}
 }
 // Licenses stay attached to operating companies during control transfers.
 // Pay once per round, in license ID order. No retrospective charges or royalty debt.
 for(const l of i.licenses){
  if(l.status==='pending'&&round>=l.expiresRound){l.status='expired';continue}
  if(!ipLive(l))continue;
  if(round>=l.endRound){l.status='completed';continue}
  if(round<l.startRound||l.lastPaidRound===round)continue;
  const buyer=ipFind(s,l.licensee),seller=ipFind(s,l.licensor),patent=ipPatent(s,l.patent);
  if(!buyer?.e||!seller?.e||!patent?.active||patent.company!==l.licensor||!innovationRecord(s,l.licensee)||!innovationRecord(s,l.licensor)||!ipCanSpend(s,buyer,l.rate)){
   l.status='terminated';ipLog(s,'license-terminated',l.licensee,'License #'+l.id+' ended without payment');events.push('License #'+l.id+' ended; royalty unavailable.');continue;
  }
  recordStrategyCash(buyer.c,s.turn,'royalty-out','Patent license #'+l.id,-l.rate,{license:l.id});
  recordStrategyCash(seller.c,s.turn,'royalty-in','Patent royalty #'+l.id,l.rate,{license:l.id});
  ipMutable(s,l.licensee).royaltiesOut+=l.rate;ipMutable(s,l.licensor).royaltiesIn+=l.rate;
  l.status='active';l.lastPaidRound=round;l.paid+=l.rate;l.payments++;i.stats.royalties+=l.rate;i.stats.payments++;ipLog(s,'royalty',l.licensor,'License #'+l.id+' royalty received',{license:l.id,amount:l.rate});events.push(seller.c.name+' received FC '+l.rate+' patent royalty.');
 }
 i.shares=innovationMarketSnapshot(s);return events;
}
