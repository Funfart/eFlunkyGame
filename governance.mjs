import {registerListing,stockBuybackQuote,applyStockBuyback} from './exchange.mjs';
/** Local corporate governance: 100 fixed ownership units, preserved company records, no real securities. */
import {CARDS} from './data.mjs';
import {getEconomy,recordStrategyCash,cycleProjection} from './economy.mjs';
import {getStrategy,walletBalance,companyFinance,companyValuation,activePartnerships,proposeOffer} from './strategy.mjs';
import {companyViability} from './viability.mjs';
export const GOV_ROLES=Object.freeze({
 CEO:[12,0,6],CHRO:[6,0,4],CLO:[0,-6,4],CSO:[10,0,5],CTO:[14,0,7],CMO:[16,0,8],COO:[0,-12,5],CFO:[0,-10,4],
 'Board of Directors':[0,-4,3],'Co-Founder':[10,0,5]
});
const govOK=(message,extra={})=>({ok:true,message,...extra});
const govFail=message=>({ok:false,message});
const govInt=n=>Number.isSafeInteger(n)&&n>=0;
export function govFind(s,id){for(const p of s?.players||[]){const c=p.companies.find(c=>c.id===id);if(c)return {p,c,e:getEconomy(c)}}return null}
export function getGovernance(s){
 const g=s?.governance;
 return g?.version===1&&typeof g.enabled==='boolean'&&g.records&&Array.isArray(g.history)&&govInt(g.seq)&&govInt(g.motionSeq)&&Array.isArray(g.motions)&&govInt(g.ipoFunding)&&govInt(g.publicDividends)?g:null;
}
export function initializeGovernance(s,enabled=true){
 if(!Object.hasOwn(s,'governance'))s.governance={version:1,enabled:!!enabled&&getStrategy(s)?.enabled===true,records:{},history:[],motions:[],seq:0,motionSeq:0,ipoFunding:0,publicDividends:0};
 return getGovernance(s);
}
export const governanceEnabled=s=>getStrategy(s)?.enabled===true&&getGovernance(s)?.enabled===true;
function govBlank(idx){return {shares:{[idx]:100},publicShares:0,treasuryShares:0,listed:false,listPrice:0,appointments:[],franchises:0,setupSpent:0,parent:null,kind:null}}
export function corporateRecord(s,id){
 const x=govFind(s,id);if(!x)return null;
 const g=getGovernance(s),r=g&&Object.hasOwn(g.records,id)?g.records[id]:govBlank(x.p.idx);
 if(!r||!r.shares||!govInt(r.publicShares)||!govInt(r.treasuryShares??0)||(r.treasuryShares||0)>20||!govInt(r.listPrice)||typeof r.listed!=='boolean'||!govInt(r.franchises)||r.franchises>2||(r.setupSpent!==undefined&&!govInt(r.setupSpent))||!Array.isArray(r.appointments)||!r.appointments.every(a=>Object.hasOwn(GOV_ROLES,a.role)&&CARDS[a.cardId]?.cat==='team'&&CARDS[a.cardId].title===a.role&&typeof a.founding==='boolean'&&typeof a.active==='boolean'&&(!a.founding||a.cardId===x.c.cards.team))||new Set(r.appointments.map(a=>a.cardId)).size!==r.appointments.length||!Object.entries(r.shares).every(([k,n])=>s.players.some(p=>String(p.idx)===k)&&govInt(n))||Object.values(r.shares).reduce((a,b)=>a+b,0)+r.publicShares+(r.treasuryShares||0)!==100||r.shares[x.p.idx]<51)return null;
 return r;
}
function govMutable(s,id){const g=getGovernance(s);if(!Object.hasOwn(g.records,id))g.records[id]=corporateRecord(s,id);return g.records[id]}
function govLog(s,type,id,message,fields={}){
 const g=getGovernance(s);g.history.push({id:++g.seq,turn:s.turn,type,company:id,message,...fields});if(g.history.length>240)g.history=g.history.slice(-240);
}
function govGuard(s,id,owner=true){
 if(!governanceEnabled(s)||!['roll','end'].includes(s.phase))return govFail('Governance is unavailable during this phase.');
 const x=govFind(s,id),r=corporateRecord(s,id),g=getGovernance(s),actor=s.players[s.active];
 if(!x?.e||!r||owner&&actor!==x.p)return govFail('Select a valid company controlled by the active player.');
 return govOK('',{...x,r,g,actor});
}
export function corporateChildren(s,id){return (getGovernance(s)&&Object.entries(getGovernance(s).records)||[]).filter(([child,r])=>r?.parent===id&&govFind(s,child)).map(([child,r])=>({id:child,kind:r.kind}))}
export function corporateLinked(s,id){return !!corporateRecord(s,id)?.parent||corporateChildren(s,id).length>0}
export function boardActive(s,id){return corporateRecord(s,id)?.appointments.some(a=>a.role==='Board of Directors'&&a.active)===true}
export function controlValuation(s,id){const x=govFind(s,id),value=companyValuation(s,id);return value===null?null:Math.ceil(value*(governanceEnabled(s)?corporateRecord(s,id)?.shares[x?.p.idx]||100:100)/(100-(corporateRecord(s,id)?.treasuryShares||0)))}
export function corporateSharePrice(s,id){const value=companyValuation(s,id);return value===null?null:Math.max(1,Math.ceil(value/(100-(corporateRecord(s,id)?.treasuryShares||0))))}
function govSpendable(s,x,cost){const f=companyFinance(s,x.c.id);return !x.e.payables&&!f.loan?.arrears&&!f.investor?.owed&&x.e.cash>=cost}
export function appointLeader(s,id,cardId){
 const x=govGuard(s,id);if(!x.ok)return x;
 const role=CARDS[cardId]?.title,founding=x.c.cards.team===cardId;
 if(CARDS[cardId]?.cat!=='team'||!Object.hasOwn(GOV_ROLES,role)||(!founding&&!x.p.cards.includes(cardId))||x.r.appointments.some(a=>a.cardId===cardId))return govFail('Choose an available collected leadership card or the founding leadership card.');
 const limit=role==='Co-Founder'?2:1;
 if(x.r.appointments.filter(a=>a.role===role&&a.active).length>=limit)return govFail('This leadership role is filled.');
 if(!govSpendable(s,x,25))return govFail('Appointment requires FC 25 and no overdue bills.');
 const r=govMutable(s,id);
 if(!founding){x.p.cards=x.p.cards.filter(k=>k!==cardId);if(x.p.selection.team===cardId){const next=x.p.cards.find(k=>CARDS[k].cat==='team');if(next)x.p.selection.team=next;else delete x.p.selection.team}}
 r.appointments.push({cardId,role,founding,active:true,turn:s.turn});recordStrategyCash(x.c,s.turn,'appointment','Appointed '+role,-25);
 // Corporate setup costs are external spending, never operating expenses.
 r.setupSpent=(r.setupSpent||0)+25;getStrategy(s).totals.externalPaid+=25;
 govLog(s,'appointment',id,'Appointed '+role,{cardId});return govOK(role+' appointed.');
}
export function changeLeader(s,id,cardId,active){
 const x=govGuard(s,id);if(!x.ok)return x;
 const a=x.r.appointments.find(a=>a.cardId===cardId);if(!a||a.active===active||typeof active!=='boolean')return govFail('Leadership appointment unavailable.');
 if(active&&x.r.appointments.filter(b=>b.role===a.role&&b.active).length>=(a.role==='Co-Founder'?2:1))return govFail('Role already filled.');
 if(a.role==='Board of Directors'&&!active&&(x.r.listed||Object.values(x.r.shares).filter(n=>n>0).length>1||x.g.motions.some(m=>m.company===id&&m.status==='pending')))return govFail('Keep the board active while listed, minority shares exist, or a vote is pending.');
 a.active=active;govLog(s,'leadership',id,(active?'Resumed ':'Paused ')+a.role);return govOK('Leadership updated.');
}
export function corporateImpact(s,id){
 const impact={leadershipRevenue:0,leadershipOverhead:0,leadershipPayroll:0,expansionRevenue:0,expansionOverhead:0};
 if(!governanceEnabled(s))return impact;
 const r=corporateRecord(s,id);if(!r)return impact;
 for(const a of r.appointments.filter(a=>a.active)){const [rev,cost,wage]=GOV_ROLES[a.role];impact.leadershipRevenue+=rev;impact.leadershipOverhead+=cost;impact.leadershipPayroll+=wage}
 impact.expansionRevenue=r.franchises*18;impact.expansionOverhead=r.franchises*7;
 for(const child of corporateChildren(s,id)){impact.expansionRevenue+=child.kind==='merger'?15:8;impact.expansionOverhead+=child.kind==='merger'?6:3}
 return impact;
}
// Board motions: recorded share-weighted votes, snapshot ownership; public float abstains.
function govMotionMatch(m,id,action,target){return m.company===id&&m.action===action&&m.target===(target||'')}
function govOwnershipKey(r){if(!r)return '';return JSON.stringify([Object.entries(r.shares).sort(),r.publicShares,...(r.treasuryShares?[r.treasuryShares]:[])])}
export function governanceMotion(s,id,action,target=''){
 const g=getGovernance(s),r=corporateRecord(s,id);
 return g?.motions.find(m=>govMotionMatch(m,id,action,target)&&['pending','approved'].includes(m.status)&&m.ownerKey===govOwnershipKey(r)&&s.turn<=m.expiresTurn)||null;
}
function govBoardReady(s,id,action,target=''){
 if(!boardActive(s,id))return true;
 return governanceMotion(s,id,action,target)?.status==='approved';
}
export function corporateQuote(s,id,action,target=''){
 const x=govFind(s,id),r=corporateRecord(s,id);
 if(!governanceEnabled(s)||!x?.e||!r)return govFail('Corporate record unavailable.');
 if(action==='buyback')return stockBuybackQuote(s,id,target);
 if(action==='ipo'){
  if(r.listed)return govFail('Company is already listed.');
  if(CARDS[x.c.cards.entity]?.title==='Nonprofit')return govFail('Nonprofit entities cannot list shares in this prototype.');
  if(!boardActive(s,id)||x.e.stage<3||x.e.profitableCycles<3||companyViability(x.c).score<70)return govFail('IPO requires an active board, stage 3, three profitable cycles and viability 70+.');
  if(r.shares[x.p.idx]<71||!govSpendable(s,x,0))return govFail('IPO requires 20 available controlling shares and no overdue obligations.');
  const price=corporateSharePrice(s,id);return price?govOK('IPO available.',{price,shares:20,proceeds:20*price}):govFail('Valuation unavailable.');
 }
 if(action==='franchise'){
  if(x.e.stage<2||x.e.profitableCycles<1||r.franchises>=2||!govSpendable(s,x,180))return govFail('Franchise needs stage 2, a profitable cycle, FC 180 and no overdue bills (maximum two).');
  return govOK('Franchise available.',{cost:180});
 }
 if(action==='subsidiary'||action==='merger'){
  const y=govFind(s,target),yr=corporateRecord(s,target);
  if(!y?.e||!yr||target===id||r.parent||corporateLinked(s,target)||corporateChildren(s,id).length>=3||x.e.stage<2)return govFail('Parent stage 2+, up to three direct companies; target must be independent and distinct.');
  if(action==='subsidiary'&&x.p!==y.p)return govFail('A subsidiary must already be under your control.');
  if(action==='merger'&&x.p===y.p)return govFail('Use subsidiary for companies you already control.');
  if(action==='merger'&&activePartnerships(s,target,true).length)return govFail('Target partnership must expire first.');
  return govOK('Group formation available.');
 }
 if(action==='detach'){const y=corporateRecord(s,target);return y?.parent===id?govOK('Group separation available.'):govFail('Not a direct group company.')}
 return govFail('Unknown corporate action.');
}
export function proposeMotion(s,id,action,target=''){
 const x=govGuard(s,id);if(!x.ok)return x;
 if(!boardActive(s,id))return govFail('Appoint a board first.');
 const q=corporateQuote(s,id,action,target);if(!q.ok)return q;
 if(governanceMotion(s,id,action,target))return govFail('A motion already exists for this action.');
 const votes={[x.p.idx]:true},sole=Object.entries(x.r.shares).filter(([k,n])=>n>0).length===1;
 const m={id:++x.g.motionSeq,company:id,action,target:target||'',ownerKey:govOwnershipKey(x.r),shares:{...x.r.shares},votes,openedTurn:s.turn,closeTurn:s.turn+s.players.length,expiresTurn:s.turn+3*s.players.length,status:sole?'approved':'pending'};
 x.g.motions.push(m);govLog(s,'motion',id,'Motion '+action+' '+m.status,{motion:m.id});return govOK('Board motion '+m.status+'.',{motion:m});
}
export function castCorporateVote(s,motionId,approve){
 const g=getGovernance(s),m=g?.motions.find(m=>m.id===motionId);
 if(!m||typeof approve!=='boolean'||m.status!=='pending'||s.turn>=m.closeTurn)return govFail('Motion is not open.');
 const x=govGuard(s,m.company,false);if(!x.ok)return x;
 const idx=x.actor.idx;if(!m.shares[idx]||Object.hasOwn(m.votes,idx)||m.ownerKey!==govOwnershipKey(x.r))return govFail('Only an eligible shareholder may vote once.');
 m.votes[idx]=approve;govLog(s,'vote',m.company,x.actor.name+' voted '+(approve?'yes':'no'),{motion:m.id});return govOK('Vote recorded.');
}
export function advanceGovernance(s){
 const g=getGovernance(s);if(!governanceEnabled(s))return;
 for(const m of g.motions){
  if(!['pending','approved'].includes(m.status))continue;
  const r=corporateRecord(s,m.company);
  if(!r||m.ownerKey!==govOwnershipKey(r)||s.turn>m.expiresTurn){m.status='expired';continue}
  if(m.status==='pending'&&s.turn>=m.closeTurn){const yes=Object.entries(m.votes).reduce((n,[idx,v])=>n+(v?m.shares[idx]:0),0);m.status=yes>50?'approved':'rejected';govLog(s,'vote-result',m.company,'Motion '+m.status,{motion:m.id,yes})}
 }
 if(g.motions.length>200)g.motions=g.motions.filter(m=>['pending','approved'].includes(m.status)||m.id>g.motionSeq-100);
}
function govConsumeMotion(s,id,action,target){const m=governanceMotion(s,id,action,target);if(m)m.status='executed'}
export function executeCorporate(s,id,action,target=''){
 const x=govGuard(s,id);if(!x.ok)return x;
 const q=corporateQuote(s,id,action,target);if(!q.ok)return q;
 if(action==='merger')return govFail('Send a merger offer through negotiations.');
 if(!govBoardReady(s,id,action,target))return govFail('Requires an approved board motion.');
 if(action==='buyback'){const motion=governanceMotion(s,id,action,target),result=applyStockBuyback(s,id,target);if(result.ok){if(motion)motion.status='executed';govLog(s,'buyback',id,'Repurchased '+q.quantity+' treasury shares',{amount:q.cost})}return result}
 const r=govMutable(s,id),v=getStrategy(s);
 govConsumeMotion(s,id,action,target);
 if(action==='ipo'){
  r.shares[x.p.idx]-=20;r.publicShares=20;r.listed=true;r.listPrice=q.price;
  recordStrategyCash(x.c,s.turn,'ipo','Initial public offering (20 shares)',q.proceeds);v.totals.externalFunding+=q.proceeds;x.g.ipoFunding+=q.proceeds;registerListing(s,id);
 }else if(action==='franchise'){
  r.franchises++;r.setupSpent=(r.setupSpent||0)+q.cost;recordStrategyCash(x.c,s.turn,'franchise','Opened franchise '+r.franchises,-q.cost);v.totals.externalPaid+=q.cost;
 }else if(action==='subsidiary'){const child=govMutable(s,target);child.parent=id;child.kind='subsidiary'}
 else if(action==='detach'){const child=govMutable(s,target);child.parent=null;child.kind=null}
 govLog(s,action,id,action==='ipo'?'Listed 20 public shares':action==='franchise'?'Opened franchise site':action==='detach'?'Separated group company':'Linked subsidiary',{target,amount:q.proceeds||q.cost||0});return govOK('Corporate action completed.');
}
// Existing acquisition path transfers the controlling block, never minority or public shares.
export function acquisitionGovernanceGuard(s,id){
 if(!governanceEnabled(s))return govOK('');
 if(!corporateRecord(s,id))return govFail('Corporate record unavailable.');
 return corporateLinked(s,id)?govFail('Separate the corporate group before selling an individual company.'):govOK('');
}
export function transferControlShares(s,id,seller,buyer){
 if(!governanceEnabled(s))return;
 const r=govMutable(s,id),shares=r.shares[seller];delete r.shares[seller];r.shares[buyer]=(r.shares[buyer]||0)+shares;
 govLog(s,'control',id,'Transferred controlling shares',{seller,buyer,shares});
}
// Private share sales are bilateral and move existing shares, not new money or new shares.
export function validateCorporateOffer(s,o){
 if(!governanceEnabled(s))return govFail('Corporate governance disabled.');
 const x=govFind(s,o.company),r=corporateRecord(s,o.company);
 if(!x?.e||!r||!govInt(o.price)||o.price<=0||!s.players.some(p=>p.idx===o.buyer)||!s.players.some(p=>p.idx===o.seller)||o.buyer===o.seller||![o.from,o.to].includes(o.buyer)||![o.from,o.to].includes(o.seller)||walletBalance(s,o.buyer)<o.price)return govFail('Invalid deal or insufficient buyer funds.');
 if(o.type==='shares'){
  if(!govInt(o.shares)||o.shares<1||o.shares>(r.shares[o.seller]||0)-(o.seller===x.p.idx?51:0))return govFail('Share seller lacks available shares; controlling owner retains at least 51.');
  if(o.buyer!==x.p.idx&&(r.shares[o.buyer]||0)+o.shares>=50)return govFail('Minority position cannot control the company.');
  return govOK('');
 }
 if(o.type==='merger'){
  const parent=govFind(s,o.parent);
  if(x.p.idx!==o.seller||parent?.p.idx!==o.buyer)return govFail('Merger ownership has changed.');
  const q=corporateQuote(s,o.parent,'merger',o.company);if(!q.ok)return q;
  if(!govBoardReady(s,o.parent,'merger',o.company))return govFail('Purchasing board must approve merger.');
  return govOK('');
 }
 return govFail('Unknown corporate deal.');
}
export function applyCorporateDeal(s,o){
 const v=getStrategy(s),x=govFind(s,o.company),r=govMutable(s,o.company);
 v.wallets[o.buyer]-=o.price;v.wallets[o.seller]+=o.price;
 if(o.type==='shares'){
  r.shares[o.seller]-=o.shares;r.shares[o.buyer]=(r.shares[o.buyer]||0)+o.shares;
  govLog(s,'shares',o.company,'Transferred '+o.shares+' shares',{seller:o.seller,buyer:o.buyer,price:o.price});
 }else{
  const buyer=s.players.find(p=>p.idx===o.buyer);
  transferControlShares(s,o.company,o.seller,o.buyer);
  x.p.companies=x.p.companies.filter(c=>c!==x.c);buyer.companies.push(x.c);x.c.transferredRound=Math.floor((s.turn-1)/s.players.length)+1;
  r.parent=o.parent;r.kind='merger';govConsumeMotion(s,o.parent,'merger',o.company);
  recordStrategyCash(x.c,s.turn,'merger','Merged into '+govFind(s,o.parent).c.name,0,{offer:o.id,price:o.price});govLog(s,'merger',o.company,'Merger settled; operating records retained',{parent:o.parent,price:o.price});
 }
}
export function distributeCorporateDividend(s,id,amount){
 const x=govFind(s,id),v=getStrategy(s),r=governanceEnabled(s)?corporateRecord(s,id):null;
 if(!r){v.wallets[x.p.idx]+=amount;return}
 let remaining=amount;const outstanding=100-(r.treasuryShares||0);
 for(const [idx,shares] of Object.entries(r.shares))if(Number(idx)!==x.p.idx){const part=Math.floor(amount*shares/outstanding);v.wallets[idx]+=part;remaining-=part}
 const publicPart=Math.floor(amount*r.publicShares/outstanding);remaining-=publicPart;v.totals.externalPaid+=publicPart;getGovernance(s).publicDividends+=publicPart;v.wallets[x.p.idx]+=remaining;
 govLog(s,'dividend',id,'Distributed shareholder dividend',{amount,publicPart});
}
