/** Persistent local market simulation, one shared snapshot per round. */
import {DECKS,CARDS} from './data.mjs';
export const MARKET_INDUSTRIES=[...new Set(DECKS.plan.map(c=>c.title))];
export const MARKET_CUSTOMERS=[...new Set(DECKS.customer.map(c=>c.title))];
export const MARKET_CYCLES=[
 {name:'Stable',revenue:100,cost:100},
 {name:'Recovery',revenue:105,cost:97},
 {name:'Expansion',revenue:112,cost:104},
 {name:'Peak',revenue:115,cost:110},
 {name:'Slowdown',revenue:94,cost:105},
 {name:'Recession',revenue:86,cost:103}
];
const MARKET_EVENTS=[
 {name:'New distribution channel',type:'Opportunity',scope:'industry',revenue:15,cost:0,description:'A new sales channel expands reach.'},
 {name:'Innovation breakthrough',type:'Opportunity',scope:'industry',revenue:12,cost:-5,description:'New technology improves productivity and appeal.'},
 {name:'Customer spending surge',type:'Opportunity',scope:'customer',revenue:18,cost:0,description:'This customer segment increases spending.'},
 {name:'Supply disruption',type:'Risk',scope:'industry',revenue:-8,cost:15,description:'Supply interruptions reduce availability and raise costs.'},
 {name:'Demand shift',type:'Risk',scope:'customer',revenue:-15,cost:0,description:'This customer segment cuts back on spending.'},
 {name:'Input cost inflation',type:'Risk',scope:'all',revenue:0,cost:12,description:'Higher input prices increase overhead across the market.'},
 {name:'Productivity wave',type:'Opportunity',scope:'all',revenue:6,cost:-8,description:'Better operating tools lower overhead and improve sales.'},
 {name:'Competitive price war',type:'Risk',scope:'industry',revenue:-12,cost:3,description:'Price pressure reduces sales value.'}
];
const bounded=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const indexMap=keys=>Object.fromEntries(keys.map(k=>[k,100]));
export const gameRound=s=>Math.floor((s.turn-1)/s.players.length)+1;
function marketCompanies(s){
 return s.players.flatMap(p=>p.companies.map(c=>({owner:p.idx,id:c.id,industry:CARDS[c.cards.plan]?.title,customer:CARDS[c.cards.customer]?.title})));
}
function seedValue(n){return (Number(n)>>>0)||0x9e3779b9}
function marketRandom(m){
 // Saved xorshift state gives reproducible subsequent rounds after reload.
 let n=seedValue(m.seed);n^=n<<13;n^=n>>>17;n^=n<<5;m.seed=n>>>0;return m.seed/4294967296;
}
function neutralMarket(s,enabled,seed){
 return {version:1,enabled:!!enabled,seed:seedValue(seed),round:gameRound(s),cycle:0,age:0,
  industries:indexMap(MARKET_INDUSTRIES),customers:indexMap(MARKET_CUSTOMERS),event:null,competition:marketCompanies(s),history:[]};
}
export function initializeMarket(s,enabled=true,seed=0x9e3779b9){
 if(!Object.hasOwn(s,'market'))s.market=neutralMarket(s,enabled,seed);
 return getMarket(s);
}
export function getMarket(s){
 const m=s?.market;
 if(!m||m.version!==1||typeof m.enabled!=='boolean'||!Number.isInteger(m.round)||m.round<1||!Number.isInteger(m.age)||m.age<0||!MARKET_CYCLES[m.cycle]||!Number.isInteger(m.seed)||
  !MARKET_INDUSTRIES.every(k=>Number.isInteger(m.industries?.[k])&&m.industries[k]>=75&&m.industries[k]<=125)||
  !MARKET_CUSTOMERS.every(k=>Number.isInteger(m.customers?.[k])&&m.customers[k]>=75&&m.customers[k]<=125)||
  !Array.isArray(m.competition)||!m.competition.every(c=>c&&Number.isInteger(c.owner)&&typeof c.id==='string'&&MARKET_INDUSTRIES.includes(c.industry)&&MARKET_CUSTOMERS.includes(c.customer))||!Array.isArray(m.history)||!m.history.every(r=>r&&Number.isInteger(r.round)&&typeof r.cycle==='string'&&r.event&&typeof r.event.name==='string'))return null;
 if(m.event&&(!['all','industry','customer'].includes(m.event.scope)||!Number.isInteger(m.event.revenue)||Math.abs(m.event.revenue)>20||!Number.isInteger(m.event.cost)||Math.abs(m.event.cost)>20||typeof m.event.name!=='string'))return null;
 return m;
}
export function advanceMarket(s){
 const m=getMarket(s),round=gameRound(s);
 if(!m?.enabled||round<=m.round)return null;
 // No offline/backdated simulation: one new snapshot on actual round boundary.
 m.round=round;m.age++;m.cycle=Math.floor((m.age+1)/2)%MARKET_CYCLES.length;
 for(const k of MARKET_INDUSTRIES)m.industries[k]=bounded(Math.round(100+(m.industries[k]-100)*.7+(marketRandom(m)*22-11)),75,125);
 for(const k of MARKET_CUSTOMERS)m.customers[k]=bounded(Math.round(100+(m.customers[k]-100)*.7+(marketRandom(m)*26-13)),75,125);
 const event=MARKET_EVENTS[Math.floor(marketRandom(m)*MARKET_EVENTS.length)];
 const targets=event.scope==='industry'?MARKET_INDUSTRIES:event.scope==='customer'?MARKET_CUSTOMERS:[null];
 const target=targets[Math.floor(marketRandom(m)*targets.length)];
 m.event={...event,target};
 m.competition=marketCompanies(s);
 m.history.push({round,cycle:MARKET_CYCLES[m.cycle].name,event:{...m.event}});
 if(m.history.length>24)m.history=m.history.slice(-24);
 return m;
}
export function marketImpact(s,c){
 const m=getMarket(s),industry=CARDS[c.cards.plan]?.title,customer=CARDS[c.cards.customer]?.title;
 const neutral={enabled:false,round:m?.round??null,cycle:'Stable',industry,customer,industryIndex:100,customerIndex:100,macroRevenue:100,macroCost:100,industryRivals:0,customerRivals:0,competitionPenalty:0,event:null,eventRevenue:0,eventCost:0,revenueFactor:100,costFactor:100};
 if(!m?.enabled)return neutral;
 const own=s.players.find(p=>p.companies.includes(c)||p.companies.some(x=>x.id===c.id));
 const openingOwner=m.competition.find(x=>x.id===c.id)?.owner??own?.idx;
 const others=m.competition.filter(x=>x.owner!==openingOwner&&x.id!==c.id);
 const industryRivals=others.filter(x=>x.industry===industry).length,customerRivals=others.filter(x=>x.customer===customer).length;
 const penalty=Math.min(24,industryRivals*4+customerRivals*3),macro=MARKET_CYCLES[m.cycle];
 const event=m.event&&(m.event.scope==='all'||(m.event.scope==='industry'&&m.event.target===industry)||(m.event.scope==='customer'&&m.event.target===customer))?m.event:null;
 const ind=m.industries[industry]??100,dem=m.customers[customer]??100;
 const revenueFactor=bounded(Math.round(ind*dem*macro.revenue*(100-penalty)*(100+(event?.revenue||0))/1e8),50,165);
 const costFactor=bounded(Math.round(macro.cost*(100+(event?.cost||0))/100),80,135);
 return {...neutral,enabled:true,round:m.round,cycle:macro.name,industryIndex:ind,customerIndex:dem,macroRevenue:macro.revenue,macroCost:macro.cost,industryRivals,customerRivals,competitionPenalty:penalty,event:event?.name??null,eventRevenue:event?.revenue||0,eventCost:event?.cost||0,revenueFactor,costFactor};
}
