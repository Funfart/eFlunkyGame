import {rivalImpact} from './rivalry.mjs';
import {supplyProjection,applySupplyCycle} from './supply.mjs';
import {innovationImpact} from './innovation.mjs';
import {recordStockEarnings} from './exchange.mjs';
/**
 * Local, deterministic fictional business simulation.
 * No real financial transactions, elapsed-time earnings or outside services.
 * Company founding cards / viability and victory conditions are immutable inputs.
 */
import {corporateImpact} from './governance.mjs';
import {CARDS} from './data.mjs';
import {partnershipBonus,financeProjection,applyCycleFinance,companyFinance} from './strategy.mjs';
import {marketImpact} from './market.mjs';
import {companyViability, staffAssessment} from './viability.mjs';
export const ECONOMY_VERSION=1;
export const STARTUP_CAPITAL=500;
export const HIRE_COST=25;
export const COMPANY_STAGES=['Startup','Small business','Established business','Enterprise','Industry leader'];
export const GROWTH_MAX=COMPANY_STAGES.length;
export const INVESTMENTS=Object.freeze({
 marketing:{title:'Marketing',limit:3,base:100,step:50,description:'+22 revenue and +6 overhead per level / cycle.'},
 efficiency:{title:'Operating efficiency',limit:3,base:110,step:45,description:'−12 overhead per level / cycle (minimum overhead 45 FC).'},
 product:{title:'Product development',limit:3,base:140,step:60,description:'+28 revenue and +8 overhead per level / cycle.'}
});
const totalKeys=['revenue','overhead','payroll','expensePayments','hiring','reinvestment'];
const validMoney=n=>Number.isSafeInteger(n)&&n>=0;
const econResult=(ok,message,extra={})=>({ok,message,...extra});
function validEconomy(e){
 return !!e&&e.version===ECONOMY_VERSION&&validMoney(e.cash)&&validMoney(e.payables)&&Number.isInteger(e.stage)&&e.stage>=1&&e.stage<=GROWTH_MAX&&
  Object.keys(INVESTMENTS).every(k=>Number.isInteger(e.upgrades?.[k])&&e.upgrades[k]>=0&&e.upgrades[k]<=INVESTMENTS[k].limit)&&
  Array.isArray(e.employees)&&e.employees.every(r=>CARDS[r.cardId]?.cat==='work'&&['active','paused','released'].includes(r.status))&&
  new Set(e.employees.map(r=>r.cardId)).size===e.employees.length&&Array.isArray(e.ledger)&&validMoney(e.sequence)&&
  validMoney(e.cycles)&&validMoney(e.profitableCycles)&&e.profitableCycles<=e.cycles&&
  (e.lastCycleTurn===null||validMoney(e.lastCycleTurn))&&totalKeys.every(k=>validMoney(e.totals?.[k]))&&['strategyIn','strategyOut'].every(k=>e.totals[k]===undefined||validMoney(e.totals[k]));
}
/** Existing malformed records are never silently replaced or recapitalized. */
export function getEconomy(company){return validEconomy(company?.economy)?company.economy:null}
function addLedger(e,type,turn,label,delta,fields={}){
 const entry={id:++e.sequence,type,turn,label,delta,cash:e.cash,payables:e.payables,...fields};
 e.ledger.push(entry);
 if(e.ledger.length>120)e.ledger=e.ledger.slice(-120);
 return entry;
}
/** Strategy flows are kept out of the operating profit; totals support reconciliation. */
export function recordStrategyCash(company,turn,type,label,delta,fields={}){
 const e=getEconomy(company);if(!e||!Number.isSafeInteger(delta)||e.cash+delta<0)throw Error('Invalid strategy cash mutation');
 e.cash+=delta;
 if(delta>0)e.totals.strategyIn=(e.totals.strategyIn||0)+delta;
 if(delta<0)e.totals.strategyOut=(e.totals.strategyOut||0)-delta;
 return addLedger(e,type,turn,label,delta,fields);
}
export function recordInnovationSpend(company,turn,action,label,cost,type='innovation'){
 const e=getEconomy(company);if(!e||!validMoney(cost)||e.cash<cost)throw Error('Invalid innovation spend');
 e.cash-=cost;e.totals.reinvestment+=cost;
 return addLedger(e,type,turn,label,-cost,{action,cost});
}
export function initializeCompanyEconomy(company,turn=company.turn||0){
 if(Object.prototype.hasOwnProperty.call(company,'economy'))return getEconomy(company);
 const e={version:ECONOMY_VERSION,cash:STARTUP_CAPITAL,payables:0,stage:1,upgrades:{marketing:0,efficiency:0,product:0},
  employees:[...new Set(company.staff||[])].filter(id=>CARDS[id]?.cat==='work').map(cardId=>({cardId,status:'active',hiredTurn:turn,source:'founding'})),
  cycles:0,profitableCycles:0,lastCycleTurn:null,sequence:0,totals:Object.fromEntries(totalKeys.map(k=>[k,0])),ledger:[]};
 company.economy=e;
 addLedger(e,'startup',turn,'Startup capital',STARTUP_CAPITAL);
 return e;
}
export function initializeGameEconomies(state){
 for(const p of state.players||[])for(const c of p.companies||[])initializeCompanyEconomy(c,state.turn||0);
}
export function employeeProjection(company,cardId){
 const r=staffAssessment(company.cards.product,[cardId]).roles[0];
 if(!r)return null;
 const fit=r.points===5?'Core match':r.points===3?'Supporting match':'Unaligned role';
 const revenue=r.points===5?24:r.points===3?16:3;
 const wage=r.points===5?16:r.points===3?12:10;
 return {cardId,title:r.title,fit,revenue,wage,net:revenue-wage};
}
export const companyCapacity=e=>e.stage*3;
export const companyEmployees=e=>e.employees.filter(r=>r.status!=='released');
export const companyActiveEmployees=e=>e.employees.filter(r=>r.status==='active');
export function companyOperatingProfit(e){return e.totals.revenue-e.totals.overhead-e.totals.payroll}
export function cycleProjection(company,state=null){
 const e=getEconomy(company);if(!e)return null;
 // Use the original non-staff factor scores, then apply the live operating roster.
 // Avoid double-counting the historical founder's staff synergy.
 const viability=companyViability(company);
 const coreScore=viability.factors.filter(f=>f.key!=='staff').reduce((a,f)=>a+(Number.isInteger(f.score)?f.score:0),0);
 const workforce=companyActiveEmployees(e).map(r=>employeeProjection(company,r.cardId)).filter(Boolean);
 const employeeRevenue=workforce.reduce((a,r)=>a+r.revenue,0);
 const baseRevenue=Math.floor((35+coreScore*1.4)*(100+(e.stage-1)*40)/100);
 const corporate=corporateImpact(state,company.id),innovation=innovationImpact(state,company);
 const unadjustedRevenue=innovation.revenue+corporate.leadershipRevenue+corporate.expansionRevenue+baseRevenue+e.upgrades.marketing*22+e.upgrades.product*28+employeeRevenue;
 const unadjustedOverhead=Math.max(45,85+innovation.overhead+corporate.leadershipOverhead+corporate.expansionOverhead+(e.stage-1)*30+e.upgrades.marketing*6+e.upgrades.product*8-e.upgrades.efficiency*12);
 const rivalry=rivalImpact(state,company),market=marketImpact(state,company);
 if(rivalry.enabled&&rivalry.priceFactor!==100)market.competitionPriceFactor=rivalry.priceFactor;
 const partnerBonus=partnershipBonus(state,company.id),marketRevenue=Math.round(unadjustedRevenue*market.revenueFactor*(100+innovation.shareBonus)/10000),partnerRevenue=Math.round(marketRevenue*partnerBonus/100);
 const directRevenue=Math.round((marketRevenue+partnerRevenue)*rivalry.demandFactor/100),baseOverhead=Math.max(45,Math.round(unadjustedOverhead*market.costFactor/100));
 const supply=supplyProjection(state,company,directRevenue,baseOverhead,market);
 if(!supply.active)supply.revenue=Math.round(supply.revenue*rivalry.priceFactor/100);
 const revenue=supply.revenue,overhead=supply.overhead;
 const payroll=workforce.reduce((a,r)=>a+r.wage,0)+corporate.leadershipPayroll;
 const expenses=overhead+payroll,profit=revenue-expenses;
 const due=e.payables+expenses,paid=Math.min(e.cash+revenue,due);
 const finance=financeProjection(state,company,profit,e.cash+revenue-paid,due-paid);
 return {...(rivalry.enabled?{rivalry}:{}),coreScore,baseRevenue,employeeRevenue,unadjustedRevenue,unadjustedOverhead,corporate,innovation,supply,directRevenue,baseOverhead,market,partnerBonus,partnerRevenue,finance,revenue,overhead,payroll,expenses,profit,paid,
  openingCash:e.cash,openingPayables:e.payables,closingCash:finance.closingCash,closingPayables:due-paid};
}
function ownedEconomy(state,companyId){
 const p=state.players?.[state.active],c=p?.companies?.find(x=>x.id===companyId);
 return c?{p,c,e:getEconomy(c)}:null;
}
/** Only active owner's roll/end phases permit discretionary management. */
export function canManageCompany(state,companyId){
 const o=ownedEconomy(state,companyId);
 return !!o?.e&&['roll','end'].includes(state.phase);
}
function guardManagement(state,companyId){
 const o=ownedEconomy(state,companyId);
 if(!o)return econResult(false,'Company is not owned by the active player.');
 if(!o.e)return econResult(false,'Operations record is unavailable.');
 if(!['roll','end'].includes(state.phase))return econResult(false,'Manage companies before rolling or after resolving your landing.');
 return econResult(true,'',o);
}
export function settleCompanyCycle(state,companyId){
 if(state.phase!=='end')return econResult(false,'Cycles run only when the owner ends their turn.');
 const o=ownedEconomy(state,companyId);
 if(!o)return econResult(false,'Company is not owned by the active player.');
 const {c,e}=o;if(!e)return econResult(false,'Operations record is unavailable.');
 if(e.lastCycleTurn!==null&&(e.lastCycleTurn>=state.turn||(c.transferredRound===Math.floor((state.turn-1)/state.players.length)+1&&Math.floor((e.lastCycleTurn-1)/state.players.length)+1===c.transferredRound)))return econResult(false,'This turn has already been settled.');
 const r=cycleProjection(c,state);if(r.supply.invalid)return econResult(false,'Supply record is unavailable; no cycle was settled.');
 // All values are determined before the mutation. Mark the turn in the same
 // serialized state as the cash/payables changes and append its sole receipt.
 applySupplyCycle(state,c,r.supply);e.cash=r.closingCash;e.payables=r.closingPayables;e.lastCycleTurn=state.turn;e.cycles++;
 if(r.profit>0)e.profitableCycles++;
 e.totals.revenue+=r.revenue;e.totals.overhead+=r.overhead;e.totals.payroll+=r.payroll;e.totals.expensePayments+=r.paid;
 const financingPaid=r.finance.loanPaid+r.finance.investorPaid;if(financingPaid)e.totals.strategyOut=(e.totals.strategyOut||0)+financingPaid;applyCycleFinance(state,c,r.finance);
 const entry=addLedger(e,'cycle',state.turn,'Operating cycle '+e.cycles,e.cash-r.openingCash,{...r,cycle:e.cycles});
 recordStockEarnings(state,[{companyId:c.id,...entry}]);
 return econResult(true,'Cycle settled.',{entry});
}
export function settlePlayerCompanies(state){
 if(state.phase!=='end')return [];
 const p=state.players[state.active],results=[];
 for(const c of p.companies){
  initializeCompanyEconomy(c,state.turn);
  const result=settleCompanyCycle(state,c.id);
  if(result.ok)results.push({companyId:c.id,name:c.name,...result.entry});
 }
 return results;
}
function purchaseGuard(e,cost){
 if(e.payables>0)return 'Settle outstanding operating expenses before new discretionary spending.';
 if(e.cash<cost)return 'Insufficient company cash.';
 return null;
}
function financeSpendingGuard(state,id){const f=companyFinance(state,id);return f?.loan?.arrears||f?.investor?.owed?'Settle overdue financing obligations first.':null}
export function investmentQuote(company,kind,state=null){
 const e=getEconomy(company),option=Object.prototype.hasOwnProperty.call(INVESTMENTS,kind)?INVESTMENTS[kind]:null;
 if(!e||!option)return null;
 const level=e.upgrades[kind],cost=option.base+option.step*level;
 const reason=level>=option.limit?'Maximum level reached.':financeSpendingGuard(state,company.id)||purchaseGuard(e,cost);
 return {kind,level,cost,allowed:!reason,reason,limit:option.limit,title:option.title,description:option.description};
}
export function investInCompany(state,companyId,kind){
 const g=guardManagement(state,companyId);if(!g.ok)return g;
 const q=investmentQuote(g.c,kind,state);
 if(!q)return econResult(false,'Unknown investment.');
 if(!q.allowed)return econResult(false,q.reason);
 const {e}=g;e.cash-=q.cost;e.upgrades[kind]++;e.totals.reinvestment+=q.cost;
 const entry=addLedger(e,'investment',state.turn,q.title+' — level '+e.upgrades[kind],-q.cost,{kind,level:e.upgrades[kind],cost:q.cost});
 return econResult(true,q.title+' upgraded.',{entry});
}
export function expansionQuote(company,state=null){
 const e=getEconomy(company);if(!e)return null;
 const cost=180+(e.stage-1)*120;
 const reason=e.stage>=GROWTH_MAX?'Maximum growth stage reached.':e.profitableCycles<e.stage?'Requires '+e.stage+' profitable operating cycle'+(e.stage===1?'':'s')+'.':financeSpendingGuard(state,company.id)||purchaseGuard(e,cost);
 return {cost,allowed:!reason,reason,stage:e.stage,nextStage:COMPANY_STAGES[e.stage]||null,requiredProfitable:e.stage};
}
export function expandCompany(state,companyId){
 const g=guardManagement(state,companyId);if(!g.ok)return g;
 const q=expansionQuote(g.c,state);if(!q.allowed)return econResult(false,q.reason);
 const {e}=g;e.cash-=q.cost;e.stage++;e.totals.reinvestment+=q.cost;
 const entry=addLedger(e,'expansion',state.turn,'Expanded to '+COMPANY_STAGES[e.stage-1],-q.cost,{stage:e.stage,cost:q.cost});
 return econResult(true,'Company expanded to '+COMPANY_STAGES[e.stage-1]+'.',{entry});
}
export function hiringQuote(state,companyId,cardId){
 const g=guardManagement(state,companyId);if(!g.ok)return g;
 const {p,c,e}=g;
 if(CARDS[cardId]?.cat!=='work'||!p.cards.includes(cardId))return econResult(false,'You do not own this available work contract.');
 // A historical founding, assigned or released card is never sold or reused.
 if(p.companies.some(other=>(other.staff||[]).includes(cardId)||getEconomy(other)?.employees.some(r=>r.cardId===cardId)))return econResult(false,'This contract is already assigned or retired.');
 if(companyEmployees(e).length>=companyCapacity(e))return econResult(false,'Staff capacity reached. Expand the company or release a contract.');
 const reason=financeSpendingGuard(state,c.id)||purchaseGuard(e,HIRE_COST);
 if(reason)return econResult(false,reason);
 return econResult(true,'Available to hire.',{cost:HIRE_COST,projection:employeeProjection(c,cardId)});
}
export function hireEmployee(state,companyId,cardId){
 const q=hiringQuote(state,companyId,cardId);if(!q.ok)return q;
 const {p,e}=ownedEconomy(state,companyId);
 // Consume exactly one owned physical card, not its title or duplicates.
 p.cards=p.cards.filter(id=>id!==cardId);
 if(p.draftStaff)p.draftStaff=p.draftStaff.filter(id=>id!==cardId);
 e.cash-=q.cost;e.totals.hiring+=q.cost;
 e.employees.push({cardId,status:'active',hiredTurn:state.turn,source:'recruitment'});
 const entry=addLedger(e,'hire',state.turn,'Hired '+CARDS[cardId].title,-q.cost,{cardId,cost:q.cost});
 return econResult(true,'Employee hired.',{entry});
}
export function changeEmployeeStatus(state,companyId,cardId,status){
 const g=guardManagement(state,companyId);if(!g.ok)return g;
 const {e}=g;const r=e.employees.find(x=>x.cardId===cardId);
 if(!r||r.status==='released')return econResult(false,'Employee not available.');
 if(!['active','paused','released'].includes(status)||status===r.status)return econResult(false,'Invalid or unchanged employee status.');
 r.status=status;
 const label=status==='active'?'Resumed':status==='paused'?'Paused':'Released';
 if(status==='released')r.releasedTurn=state.turn;
 const entry=addLedger(e,'staff',state.turn,label+' '+CARDS[cardId].title,0,{cardId,status});
 return econResult(true,label+' employee contract.',{entry});
}
export function playerEconomySummary(p){
 const valid=p.companies.map(getEconomy).filter(Boolean);
 return {companies:valid.length,cash:valid.reduce((a,e)=>a+e.cash,0),payables:valid.reduce((a,e)=>a+e.payables,0),
  profit:valid.reduce((a,e)=>a+companyOperatingProfit(e),0)};
}
