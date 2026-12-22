/** Fictional competitive pressure, price campaigns and terminal company closure. */
import {CARDS} from './data.mjs';
import {companyViability} from './viability.mjs';
import {getEconomy,cycleProjection} from './economy.mjs';
import {companyFinance,getStrategy,transferCapital,walletBalance} from './strategy.mjs';
import {corporateRecord,getGovernance} from './governance.mjs';
import {getExchange} from './exchange.mjs';
import {gameRound,getMarket} from './market.mjs';
import {innovationMarketSnapshot,getInnovation} from './innovation.mjs';
export const RIVALRY_RULES=Object.freeze({viabilityGap:10,maxViabilityPenalty:45,campaignPressure:22,maxPressure:65,priceFactor:70,demandBoost:115,campaignCycles:2,cooldownCycles:2,reserve:150,bustCycles:2});
export function initializeRivalry(s,enabled=true){
 if(!Object.hasOwn(s,'rivalry'))s.rivalry={version:1,enabled:!!enabled,records:{},events:[],sequence:0};
 for(const p of s.players)p.bustCompanies??=[];
 return getRivalry(s);
}
export function getRivalry(s){const r=s?.rivalry;return r?.version===1&&typeof r.enabled==='boolean'&&r.records&&Array.isArray(r.events)&&Number.isSafeInteger(r.sequence)?r:null}
export const rivalryEnabled=s=>getRivalry(s)?.enabled===true;
export const allHistoricalCompanies=p=>[...p.companies,...(p.bustCompanies||[])];
const rivalBlank=()=>({campaignUntil:0,cooldownUntil:0,distress:0,lastTurn:null,lastPressure:0});
export function rivalryRecord(s,id){return getRivalry(s)?.records[id]||rivalBlank()}
function rivalMutable(s,id){const r=getRivalry(s);return r.records[id]??=rivalBlank()}
const rivalFind=(s,id)=>{for(const p of s?.players||[]){const c=p.companies.find(c=>c.id===id);if(c)return {p,c,e:getEconomy(c)}}return null};
const rivalIndustry=c=>CARDS[c.cards.plan]?.title;
function rivalEvent(s,type,c,message,extra={}){const r=getRivalry(s);const event={id:++r.sequence,turn:s.turn,type,company:c.id,name:c.name,message,...extra};r.events.push(event);if(r.events.length>200)r.events.shift();return event}
export function campaignActive(s,c){return rivalryEnabled(s)&&rivalryRecord(s,c.id).campaignUntil>(getEconomy(c)?.cycles??0)}
export function rivalImpact(s,c){
 const neutral={enabled:false,industry:rivalIndustry(c),pressure:0,viabilityPressure:0,campaignPressure:0,priceFactor:100,demandFactor:100,rival:null,rivalScore:null,activeCampaign:false,rivalCampaign:false};
 if(!rivalryEnabled(s))return neutral;
 const x=rivalFind(s,c.id);if(!x)return neutral;
 const score=companyViability(c).score??0,industry=rivalIndustry(c);
 let best=null,discountRival=null;
 for(const p of s.players)if(p!==x.p)for(const other of p.companies){
  if(rivalIndustry(other)!==industry||!getEconomy(other))continue;
  const otherScore=companyViability(other).score??0;
  if(otherScore-score>=RIVALRY_RULES.viabilityGap&&(!best||otherScore>best.score))best={id:other.id,name:other.name,score:otherScore};
  if(campaignActive(s,other)&&!discountRival)discountRival={id:other.id,name:other.name,score:otherScore};
 }
 const viabilityPressure=best?Math.min(45,10+Math.floor((best.score-score)*.8)):0,campaignPressure=discountRival?22:0;
 const pressure=Math.min(65,viabilityPressure+campaignPressure),activeCampaign=campaignActive(s,c),dominant=best||discountRival;
 return {...neutral,enabled:true,pressure,viabilityPressure,campaignPressure,rival:dominant?.name||null,rivalId:dominant?.id||null,rivalScore:dominant?.score??null,activeCampaign,rivalCampaign:!!discountRival,priceFactor:activeCampaign?70:100,demandFactor:Math.round((100-pressure)*(activeCampaign?115:100)/100)};
}
export function campaignQuote(s,id){
 const x=rivalFind(s,id),r=rivalryRecord(s,id);
 if(!rivalryEnabled(s)||!x?.e)return {ok:false,message:'Competition is unavailable.'};
 if(campaignActive(s,x.c))return {ok:false,message:'Price campaign is already running.'};
 if(x.e.cycles<r.cooldownUntil)return {ok:false,message:'Price campaign cooldown is active.'};
 if(x.e.cash<RIVALRY_RULES.reserve||x.e.payables||companyFinance(s,id)?.loan?.arrears||companyFinance(s,id)?.investor?.owed)return {ok:false,message:'Requires FC 150 cash and no overdue obligations.'};
 if(!s.players.some(p=>p!==x.p&&p.companies.some(c=>rivalIndustry(c)===rivalIndustry(x.c))))return {ok:false,message:'Requires an opposing business in the same industry.'};
 return {ok:true,message:'Available: two operating cycles of 30% lower prices.'};
}
export function startCampaign(s,id){
 const x=rivalFind(s,id),q=campaignQuote(s,id);
 if(!['roll','end'].includes(s.phase)||x?.p!==s.players[s.active]||!q.ok)return {ok:false,message:q.ok?'Only the active owner may start a campaign before rolling or after landing.':q.message};
 const r=rivalMutable(s,id);r.campaignUntil=x.e.cycles+2;r.cooldownUntil=r.campaignUntil+2;
 rivalEvent(s,'campaign',x.c,x.c.name+' started a loss-leader price campaign.');
 return {ok:true,message:'Price campaign started. Lower prices may cause operating losses.'};
}
export function stopCampaign(s,id){
 const x=rivalFind(s,id);
 if(!x||!['roll','end'].includes(s.phase)||x.p!==s.players[s.active]||!campaignActive(s,x.c))return {ok:false,message:'No active campaign owned by this player.'};
 const r=rivalMutable(s,id);r.campaignUntil=x.e.cycles;r.cooldownUntil=x.e.cycles+2;rivalEvent(s,'campaign-stop',x.c,x.c.name+' ended its price campaign.');
 return {ok:true,message:'Normal pricing resumed.'};
}
/** Close without deleting assets, creating money, or transferring cards. Only called after a committed cycle. */
function archiveRival(s,p,c,r,result){
 const e=getEconomy(c),f=companyFinance(s,c.id),gov=getGovernance(s),stock=getExchange(s),strat=getStrategy(s),ip=getInnovation(s),id=c.id;
 // Preserve the previously implicit 100-share record before the company leaves active lookup.
 const corporate=corporateRecord(s,id);
 if(gov&&corporate&&!Object.hasOwn(gov.records,id))gov.records[id]=corporate;
 c.bust={turn:s.turn,round:gameRound(s),owner:p.idx,reason:'Competitive insolvency',rival:result.rivalry.rival,pressure:result.rivalry.pressure,payables:e.payables,loan:f.loan?.remaining||0,investorOwed:f.investor?.owed||0,formerParent:corporate?.parent||null,formerChildren:Object.entries(gov?.records||{}).filter(([,g])=>g.parent===id).map(([key,g])=>({id:key,kind:g.kind}))};
 // Remove future obligations/transactions, not historical payments or assets. Equity has no realizable value.
 if(strat){
  for(const o of strat.offers)if(o.status==='pending'&&[o.company,o.parent,o.ownCompany,o.otherCompany].includes(id)){o.status='invalid';o.resolvedTurn=s.turn}
  for(const a of strat.partnerships)if(a.companies.includes(id)&&a.endRound>gameRound(s)){a.originalEndRound=a.endRound;a.endRound=gameRound(s);a.terminated='company-bust'}
 }
 if(gov){for(const m of gov.motions)if(['pending','approved'].includes(m.status)&&(m.company===id||m.target===id)){m.status='expired';m.resolvedTurn=s.turn}
  for(const [key,g] of Object.entries(gov.records))if(key===id||g.parent===id){g.parent=null;g.kind=null}
 }
 if(stock){for(const o of stock.orders)if(o.company===id&&o.status==='open'){o.status='invalid';o.resolvedTurn=s.turn}
  for(const t of stock.tenders)if(t.company===id&&t.status==='open'){t.status='invalid';t.resolvedTurn=s.turn}
  if(stock.listings[id])stock.listings[id].closedTurn=s.turn;
 }
 if(ip){for(const l of ip.licenses)if([l.licensor,l.licensee].includes(id)&&['pending','scheduled','active'].includes(l.status))l.status='terminated'}
 p.companies=p.companies.filter(x=>x!==c);(p.bustCompanies??=[]).push(c);
 const market=getMarket(s);if(market)market.competition=market.competition.filter(x=>x.id!==id);
 if(ip?.enabled)ip.shares=innovationMarketSnapshot(s);
 rivalEvent(s,'bust',c,c.name+' went bust after two insolvent competitive cycles.',{owner:p.idx,rival:c.bust.rival});
 return c.bust;
}
export function assessRivalryCycle(s,results){
 if(!rivalryEnabled(s))return [];
 const p=s.players[s.active],messages=[];
 for(const receipt of results){
  const c=p.companies.find(x=>x.id===receipt.companyId),e=getEconomy(c);
  if(!e||e.lastCycleTurn!==s.turn)continue;
  const result=e.ledger.find(r=>r.id===receipt.id&&r.type==='cycle'&&r.turn===s.turn);if(!result)continue;
  const prev=rivalryRecord(s,c.id);if(prev.lastTurn===s.turn)continue;
  const pressure=result.rivalry?.pressure||0,lossLeader=result.rivalry?.activeCampaign===true;
  // Ordinary recession or poor initial concept alone does not trigger this rule.
  const competitive=pressure>0||lossLeader,finance=companyFinance(s,c.id),unpaid=e.payables+(finance.loan?.arrears||0)+(finance.investor?.owed||0);
  const insolvent=competitive&&result.profit<0&&e.cash===0&&unpaid>0;
  const r=rivalMutable(s,c.id);r.lastTurn=s.turn;r.lastPressure=pressure;r.distress=insolvent?r.distress+1:0;
  if(r.distress>=2){archiveRival(s,p,c,r,result);messages.push(c.name+' went bust! Records preserved; continue with remaining Flunkies.')}
  else if(r.distress===1){rivalEvent(s,'warning',c,c.name+' is insolvent. One more consecutive competitive loss may close it.');messages.push(c.name+' · BUST WARNING: rescue cash or restore profitability before next cycle.')}
 }
 return messages;
}
export const HOME_BASES=['Idea desk','Garage operation','Small office','Office building','Corporate campus','Global headquarters'];
export function homeBase(p){
 let level=0,company=null;for(const c of p.companies){const stage=getEconomy(c)?.stage||0;if(stage>level){level=stage;company=c.name}}
 return {level,name:HOME_BASES[level],company};
}
export function aiRivalryEnd(s){
 if(!rivalryEnabled(s))return;
 const p=s.players[s.active];
 for(const c of p.companies){
  const e=getEconomy(c),impact=rivalImpact(s,c),r=rivalryRecord(s,c.id);if(!e)continue;
  let forecast=cycleProjection(c,s);
  // Never continue a discount while reserves are too low or distress is active.
  if(impact.activeCampaign&&(e.cash<Math.max(250,forecast.expenses*2)||r.distress)){stopCampaign(s,c.id);forecast=cycleProjection(c,s)}
  if(r.distress&&e.cash===0&&getStrategy(s)?.enabled&&walletBalance(s,p.idx)>=100&&forecast.profit>=-60)transferCapital(s,c.id,'deposit',Math.min(150,walletBalance(s,p.idx)));
  // Only risk a two-cycle campaign from healthy reserves against a direct rival.
  if(!campaignActive(s,c)&&campaignQuote(s,c.id).ok&&!r.distress&&e.cash>=Math.max(600,forecast.expenses*4)&&forecast.profit>=45&&s.turn%7===0)startCampaign(s,c.id);
 }
}
