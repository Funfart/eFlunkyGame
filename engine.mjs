import {initializeNetworking,recordEncounter} from './networking.mjs';
import {initializeRivalry,assessRivalryCycle,allHistoricalCompanies} from './rivalry.mjs';
import {initializeSupply} from './supply.mjs';
import {initializeInnovation,advanceInnovation} from './innovation.mjs';
import {initializeExchange,advanceExchange} from './exchange.mjs';
import {NODES, PLAYERS, REQUIRED, DECKS, CARDS} from './data.mjs';
import {evaluateViability, goalCount} from './viability.mjs';
import {initializeCompanyEconomy, settlePlayerCompanies} from './economy.mjs';
import {clockwiseNeighbors} from './movement.mjs';
import {initializeStrategy,expireOffers} from './strategy.mjs';
import {initializeGovernance,advanceGovernance} from './governance.mjs';
import {initializeMarket,advanceMarket} from './market.mjs';
export function shuffle(a,random=Math.random){a=[...a];for(let i=a.length-1;i>0;i--){let j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
export function newGame(count=2,target=1,names=[],random=Math.random,goalMode='classic',options={}){
 const indices=count===2?[0,2]:Array.from({length:count},(_,i)=>i);
 const state={version:1,players:indices.map((idx,i)=>({idx,controller:options.controllers?.[i]==='computer'?'computer':'human',name:names[i]?.trim()||PLAYERS[idx].name,pawns:Array(3).fill(PLAYERS[idx].home),cards:[],selection:{},companies:[]})),active:0,turn:1,target,goalMode:goalMode==='viable'?'viable':'classic',dice:null,selected:0,phase:'roll',remaining:0,path:[],decks:Object.fromEntries(Object.entries(DECKS).map(([k,v])=>[k,shuffle(v.map(c=>c.id),random)])),log:[],winner:null,continued:false,lastDraw:null,movementVersion:1,legacyMove:false,aiPaused:false};
 initializeMarket(state,options.market!==false,Math.floor(random()*4294967296));initializeStrategy(state,options.strategy!==false);initializeGovernance(state,options.governance!==false);initializeExchange(state,options.exchange!==false);initializeInnovation(state,options.innovation!==false);initializeSupply(state,options.supply!==false);initializeNetworking(state,options.networking===true);initializeRivalry(state,options.rivalry===true);return state;
}
export const current=s=>s.players[s.active];
export function note(s,text){s.log.unshift({turn:s.turn,text});s.log=s.log.slice(0,80)}
export function pathsFrom(start,length,visited=[],legacy=false){
 const routes=new Map(),seen=new Set(visited);seen.add(start);
 function visit(id,left,path){if(!left){if(!routes.has(id))routes.set(id,path);return}for(const next of clockwiseNeighbors(id,path.length>1?path.at(-2):visited.at(-1),legacy)){if(!seen.has(next)){seen.add(next);visit(next,left-1,[...path,next]);seen.delete(next)}}}
 visit(start,length,[start]);return routes;
}
export function roll(s,random=Math.random){
 if(s.phase!=='roll')return false;
 s.dice=[1+Math.floor(random()*6),1+Math.floor(random()*6)];
 s.remaining=s.dice[0]+s.dice[1];s.phase='move';s.path=[];
 note(s,current(s).name+' rolled '+s.remaining+'.');return true;
}
export function choosePawn(s,index){
 if(!['roll','move'].includes(s.phase)||s.path.length>1||!Number.isInteger(index)||index<0||index>2)return false;
 s.selected=index;s.path=[];return true;
}
export function validPaths(s){return s.phase==='move'?pathsFrom(current(s).pawns[s.selected],s.remaining,s.path.slice(0,-1),s.legacyMove===true):new Map()}
export function validSteps(s){
 if(s.phase!=='move')return [];
 const p=current(s).pawns[s.selected],seen=new Set([...s.path,p]);
 return clockwiseNeighbors(p,s.path.at(-2),s.legacyMove===true).filter(n=>!seen.has(n)&&pathsFrom(n,s.remaining-1,[...seen],s.legacyMove===true).size>0);
}
export function draw(s,category){
 if(!s.decks[category]?.length){note(s,'The '+category+' deck is empty.');return null}
 const id=s.decks[category].pop(),p=current(s);p.cards.push(id);
 if(REQUIRED.includes(category)&&!p.selection[category])p.selection[category]=id;
 s.lastDraw=id;note(s,p.name+' collected '+CARDS[id].title+'.');return CARDS[id];
}
export function finishLanding(s){
 const p=current(s),node=NODES[p.pawns[s.selected]];
 s.remaining=0;s.lastDraw=null;
 for(const name of recordEncounter(s,node.id))note(s,p.name+' exchanged business cards with '+name+'.');
 if(node.type==='return'){
  p.pawns[s.selected]=PLAYERS[p.idx].home;note(s,p.name+' returned Flunky '+(s.selected+1)+' to start.');s.phase='end';
 } else if(node.type==='hub'){s.phase='hub';note(s,p.name+' landed on an opportunity hub.')}
 else if(DECKS[node.type]){draw(s,node.type);s.phase='end'}
 else {note(s,p.name+' landed on a home space.');s.phase='end'}
}
export function moveTo(s,id,step=false){
 if(s.phase!=='move')return false;
 const p=current(s),start=p.pawns[s.selected];let path;
 if(step){if(!validSteps(s).includes(id))return false;path=[start,id]}
 else {path=validPaths(s).get(id);if(!path)return false}
 s.path=[...(s.path.length?s.path:[start]),...path.slice(1)];p.pawns[s.selected]=id;s.remaining-=path.length-1;
 if(s.remaining===0)finishLanding(s);
 return true;
}
export function chooseHub(s,cat){
 if(s.phase!=='hub'||!DECKS[cat])return false;
 draw(s,cat);s.phase='end';return true;
}
export function selectCard(s,cat,id){
 const p=current(s);if(!REQUIRED.includes(cat)||!p.cards.includes(id)||CARDS[id]?.cat!==cat)return false;p.selection[cat]=id;return true;
}
export function ready(p){return REQUIRED.every(cat=>p.cards.includes(p.selection[cat])&&CARDS[p.selection[cat]]?.cat===cat)}
export function createCompany(s,name,staff=[]){
 if(s.phase!=='end'||!ready(current(s)))return null;
 const p=current(s),ids=REQUIRED.map(cat=>p.selection[cat]),selectedStaff=[...new Set(staff)].filter(id=>p.cards.includes(id)&&CARDS[id].cat==='work');
 let suffix=p.companies.length,id='company-'+s.turn+'-'+suffix;while(s.players.some(x=>allHistoricalCompanies(x).some(c=>c.id===id)))id='company-'+s.turn+'-'+(++suffix);
 const company={id,founderIdx:p.idx,name:name.trim()||CARDS[p.selection.product].title+' Studio',cards:Object.fromEntries(REQUIRED.map(cat=>[cat,p.selection[cat]])),staff:selectedStaff,turn:s.turn};
 company.viability=evaluateViability(company.cards,company.staff);
 initializeCompanyEconomy(company,s.turn);
 p.companies.push(company);const used=new Set([...ids,...selectedStaff]);p.cards=p.cards.filter(id=>!used.has(id));
 p.draftStaff=[];
 p.selection={};for(const cat of REQUIRED){const next=p.cards.find(id=>CARDS[id].cat===cat);if(next)p.selection[cat]=next}
 note(s,p.name+' founded '+company.name+'! Viability: '+company.viability.score+'/100.');
 if(s.winner===null&&goalCount(s,p)>=s.target)s.winner=p.idx;
 return company;
}
export function nextTurn(s){
 if(s.phase!=='end')return false;
 const results=settlePlayerCompanies(s);for(const r of results)note(s,r.name+' operated: FC '+r.revenue+' revenue, FC '+r.expenses+' expenses, '+(r.profit>=0?'+':'−')+'FC '+Math.abs(r.profit)+' operating profit.');
 for(const message of assessRivalryCycle(s,results))note(s,message);
 s.active=(s.active+1)%s.players.length;s.turn++;s.phase='roll';s.dice=null;s.remaining=0;s.path=[];s.selected=0;s.lastDraw=null;s.legacyMove=false;expireOffers(s);advanceGovernance(s);const market=advanceMarket(s);if(market)note(s,'Market round '+market.round+': '+market.event.name+' ('+(market.event.target||'All businesses')+').');for(const message of advanceInnovation(s))note(s,message);advanceExchange(s);advanceGovernance(s);return true;
}
