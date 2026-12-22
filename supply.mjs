/** Company-controlled, deterministic supply operations. Goods and services both use delivery units. */
import {CARDS} from './data.mjs';
import {getEconomy,recordInnovationSpend} from './economy.mjs';
import {companyFinance} from './strategy.mjs';
export const SUPPLIERS=Object.freeze({
 local:{name:'Local suppliers',cost:4,capacity:8,disruption:85},
 regional:{name:'Regional suppliers',cost:3,capacity:13,disruption:65},
 global:{name:'Global suppliers',cost:2,capacity:20,disruption:40}
});
export const SUPPLY_CHANNELS=Object.freeze({wholesale:{name:'Wholesale',price:29,demand:115},retail:{name:'Retail',price:40,demand:85},mixed:{name:'Wholesale + retail',price:0,demand:100}});
export const SUPPLY_FREIGHT=Object.freeze({standard:{name:'Standard freight',capacity:6,wholesale:1,retail:3},express:{name:'Express logistics',capacity:10,wholesale:3,retail:5}});
export const SUPPLY_FACILITIES=Object.freeze({factory:{name:'Production facility',base:130,step:70,bonus:4},warehouse:{name:'Warehouse',base:100,step:50,bonus:8},logistics:{name:'Distribution network',base:120,step:55,bonus:4}});
const supplyOK=(message,extra={})=>({ok:true,message,...extra}),supplyFail=message=>({ok:false,message});
const supplyInt=n=>Number.isSafeInteger(n)&&n>=0;
const supplyHas=(obj,key)=>Object.hasOwn(obj,key);
const supplyTotals=['purchased','produced','wholesale','retail','procurement','manufacturing','freight','storage','sales','invested','cycles','unfulfilled'];
function supplyBlank(){return {active:false,supplier:'regional',channel:'mixed',freight:'standard',policy:'lean',factory:0,warehouse:0,logistics:0,inputs:0,inventory:0,lastTurn:null,totals:Object.fromEntries(supplyTotals.map(k=>[k,0])),history:[]}}
function supplyFind(s,id){for(const p of s?.players||[]){const c=p.companies.find(c=>c.id===id);if(c)return {p,c,e:getEconomy(c)}}return null}
export function initializeSupply(s,enabled=true){if(!Object.hasOwn(s,'supply'))s.supply={version:1,enabled:!!enabled,records:{}};return getSupply(s)}
export function getSupply(s){const x=s?.supply;return x?.version===1&&typeof x.enabled==='boolean'&&x.records&&typeof x.records==='object'&&!Array.isArray(x.records)?x:null}
export const supplyEnabled=s=>getSupply(s)?.enabled===true;
export function supplyRecord(s,id){
 const x=getSupply(s),company=supplyFind(s,id);if(!x||!company)return null;
 const r=supplyHas(x.records,id)?x.records[id]:supplyBlank();
 if(!r||typeof r.active!=='boolean'||!supplyHas(SUPPLIERS,r.supplier)||!supplyHas(SUPPLY_CHANNELS,r.channel)||!supplyHas(SUPPLY_FREIGHT,r.freight)||!['lean','buffer','stockpile'].includes(r.policy)||!['factory','warehouse','logistics'].every(k=>supplyInt(r[k])&&r[k]<=3)||!supplyInt(r.inputs)||!supplyInt(r.inventory)||!Array.isArray(r.history)||!supplyTotals.every(k=>supplyInt(r.totals?.[k]))||!(r.lastTurn===null||supplyInt(r.lastTurn)))return null;
 if(r.totals.priceDiscount!==undefined&&!supplyInt(r.totals.priceDiscount))return null;
 if(r.inputs!==r.totals.purchased-r.totals.produced||r.inventory!==r.totals.produced-r.totals.wholesale-r.totals.retail)return null;
 const cap=supplyCapacity(company.c,r);if(!cap||r.inputs>cap.warehouse||r.inventory>cap.warehouse)return null;
 return r;
}
function supplyMutable(s,id){const x=getSupply(s);if(!supplyHas(x.records,id))x.records[id]=supplyBlank();return x.records[id]}
function supplyGuard(s,id){if(!supplyEnabled(s)||!['roll','end'].includes(s.phase))return supplyFail('Supply management is unavailable during this phase.');
 const x=supplyFind(s,id),r=supplyRecord(s,id);if(!x?.e||!r||x.p!==s.players[s.active])return supplyFail('Select a company controlled by the active player.');return supplyOK('',{...x,r})}
export function activateSupply(s,id){const g=supplyGuard(s,id);if(!g.ok)return g;if(g.r.active)return supplyFail('Supply chain already active.');supplyMutable(s,id).active=true;return supplyOK('Supply chain activated. Sales now require delivered units.')}
export function configureSupply(s,id,config){
 const g=supplyGuard(s,id);if(!g.ok)return g;if(!g.r.active)return supplyFail('Activate supply chain first.');
 if(!config||!supplyHas(SUPPLIERS,config.supplier)||!supplyHas(SUPPLY_CHANNELS,config.channel)||!supplyHas(SUPPLY_FREIGHT,config.freight)||!['lean','buffer','stockpile'].includes(config.policy))return supplyFail('Select valid supplier, channel, logistics and inventory policy.');
 const r=supplyMutable(s,id);for(const k of ['supplier','channel','freight','policy'])r[k]=config[k];return supplyOK('Supply plan updated.')
}
export function facilityQuote(s,id,kind){
 const x=supplyFind(s,id),r=supplyRecord(s,id),f=supplyHas(SUPPLY_FACILITIES,kind)?SUPPLY_FACILITIES[kind]:null;
 if(!supplyEnabled(s)||!x?.e||!r?.active||!f)return supplyFail('Facility unavailable.');
 const cost=f.base+f.step*r[kind],finance=companyFinance(s,id);
 const reason=r[kind]>=3?'Maximum level reached.':x.e.payables||finance?.loan?.arrears||finance?.investor?.owed?'Settle overdue obligations first.':x.e.cash<cost+150?'Requires facility cost plus FC 150 cash reserve.':'';
 return {ok:!reason,message:reason||'Available.',cost,level:r[kind],limit:3}
}
export function upgradeFacility(s,id,kind){const g=supplyGuard(s,id);if(!g.ok)return g;const q=facilityQuote(s,id,kind);if(!q.ok)return q;const r=supplyMutable(s,id);recordInnovationSpend(g.c,s.turn,'supply-'+kind,SUPPLY_FACILITIES[kind].name+' upgrade',q.cost,'supply-facility');r[kind]++;r.totals.invested+=q.cost;return supplyOK(SUPPLY_FACILITIES[kind].name+' expanded.')}
export function supplyCapacity(c,r){
 const e=getEconomy(c);if(!e)return null;
 const specialist=Math.min(2,e.employees.filter(x=>x.status==='active'&&['Supply Chain Manager','Logistics Coordinator','Automotive Engineer','Product Manager','Project Manager'].includes(CARDS[x.cardId]?.title)).length);
 return {production:6+3*(e.stage-1)+4*r.factory+specialist,warehouse:12+4*(e.stage-1)+8*r.warehouse,shipping:SUPPLY_FREIGHT[r.freight].capacity+2*(e.stage-1)+4*r.logistics,specialist};
}
/** Expense all inputs when purchased and conversion/freight when incurred; no phantom sales or stock value. */
export function supplyProjection(s,c,directRevenue,baseOverhead,market,override=null){
 const neutral={active:false,revenue:directRevenue,overhead:baseOverhead};
 if(!supplyEnabled(s))return neutral;const e=getEconomy(c),record=override||supplyRecord(s,c.id);if(!record&&supplyHas(getSupply(s).records,c.id))return {...neutral,invalid:true,revenue:0};if(!e||!record?.active)return neutral;
 const r=record,cap=supplyCapacity(c,r),supplier=SUPPLIERS[r.supplier],freight=SUPPLY_FREIGHT[r.freight],channel=SUPPLY_CHANNELS[r.channel];
 const disrupted=market?.event==='Supply disruption',availability=Math.floor(supplier.capacity*(disrupted?supplier.disruption:100)/100);
 const inputCost=Math.max(1,Math.round(supplier.cost*(market?.costFactor||100)/100)),conversionCost=2;
 const priceFactor=market?.competitionPriceFactor||100,wholesalePrice=Math.round(SUPPLY_CHANNELS.wholesale.price*priceFactor/100),retailPrice=Math.round(SUPPLY_CHANNELS.retail.price*priceFactor/100);
 const demand=Math.max(0,Math.round(directRevenue/32*channel.demand/100));
 const demandWholesale=r.channel==='wholesale'?demand:r.channel==='mixed'?Math.ceil(demand/2):0,demandRetail=demand-demandWholesale;
 const buffer=r.policy==='lean'?0:r.policy==='buffer'?3:cap.production;
 const target=Math.min(cap.warehouse,demand+buffer);
 const desired=Math.max(0,Math.min(cap.production,cap.warehouse-r.inventory,target-r.inventory));
 const budget=e.cash;
 let best=null;
 // Prefer actual delivered units, then revenue and buffer production. Allocate least expensive route first unless only retail requested.
 for(let produced=desired;produced>=0;produced--){
  const purchased=Math.max(0,produced-r.inputs);
  if(purchased>availability||purchased>cap.warehouse-r.inputs)continue;
  const procurement=purchased*inputCost,manufacturing=produced*conversionCost,available=r.inventory+produced;
  if(procurement+manufacturing>budget)continue;
  let cash=budget-procurement-manufacturing,space=Math.min(available,cap.shipping);
  const wholesale=Math.min(demandWholesale,space,Math.floor(cash/freight.wholesale));space-=wholesale;cash-=wholesale*freight.wholesale;
  const retail=Math.min(demandRetail,space,Math.floor(cash/freight.retail));cash-=retail*freight.retail;
  const sold=wholesale+retail,revenue=wholesale*wholesalePrice+retail*retailPrice;
  const score=sold*100000+revenue*100+produced;
  if(!best||score>best.score)best={score,purchased,produced,wholesale,retail,sold,revenue,procurement,manufacturing,freightCost:wholesale*freight.wholesale+retail*freight.retail};
 }
 const b=best||{purchased:0,produced:0,wholesale:0,retail:0,sold:0,revenue:0,procurement:0,manufacturing:0,freightCost:0};
 // A stockpile policy can also purchase a modest input reserve; never spend cash needed for chosen shipments.
 const rawLeft=r.inputs+b.purchased-b.produced;
 const extra=r.policy==='stockpile'?Math.max(0,Math.min(4-rawLeft,availability-b.purchased,cap.warehouse-rawLeft,Math.floor((budget-b.procurement-b.manufacturing-b.freightCost-100)/inputCost))):0;
 const inputs=rawLeft+extra,inventory=r.inventory+b.produced-b.sold,storage=Math.ceil((inputs+inventory)/4);
 const overhead=baseOverhead+b.procurement+extra*inputCost+b.manufacturing+b.freightCost+storage;
 return {active:true,...(priceFactor!==100?{wholesalePrice,retailPrice}:{}),supplier:r.supplier,channel:r.channel,freight:r.freight,policy:r.policy,capacity:cap,availability,disrupted,inputCost,conversionCost,demand,demandWholesale,demandRetail,openingInputs:r.inputs,openingInventory:r.inventory,purchased:b.purchased+extra,produced:b.produced,wholesale:b.wholesale,retail:b.retail,sold:b.sold,unfulfilled:demand-b.sold,inputs,inventory,procurement:b.procurement+extra*inputCost,manufacturing:b.manufacturing,freightCost:b.freightCost,storage,revenue:b.revenue,overhead,directRevenue,baseOverhead};
}
/** Only the existing exactly-once company operating settlement invokes this. */
export function applySupplyCycle(s,c,plan){
 if(!plan.active)return;const r=supplyRecord(s,c.id);
 if(!r?.active||r.lastTurn===s.turn||r.inputs!==plan.openingInputs||r.inventory!==plan.openingInventory)throw Error('Invalid supply settlement');
 r.inputs=plan.inputs;r.inventory=plan.inventory;r.lastTurn=s.turn;const t=r.totals;
 for(const k of ['purchased','produced','wholesale','retail','procurement','manufacturing','storage','unfulfilled'])t[k]+=plan[k];
 t.freight+=plan.freightCost;t.sales+=plan.revenue;t.cycles++;
 if(plan.wholesalePrice!==undefined)t.priceDiscount=(t.priceDiscount||0)+plan.wholesale*29+plan.retail*40-plan.revenue;
 r.history.push({turn:s.turn,...plan});if(r.history.length>40)r.history=r.history.slice(-40);
}
