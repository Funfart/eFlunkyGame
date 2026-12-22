import {newContactPlayers} from './networking.mjs';
import {aiRivalryEnd} from './rivalry.mjs';
import {aiSupplyEnd} from './ai-supply.mjs';
import {aiInnovationEnd,aiInnovationRespond} from './ai-innovation.mjs';
import {aiExchangeDefend,aiExchangeEnd} from './ai-exchange.mjs';
/** Heuristic local computer opponent. No API, hidden card order or special privileges. */
import {CARDS,REQUIRED,NODES} from './data.mjs';
import {current,roll,choosePawn,validPaths,pathsFrom,moveTo,chooseHub,selectCard,ready,createCompany,nextTurn,note} from './engine.mjs';
import {bestOwnedPortfolio,staffAssessment,VIABLE_THRESHOLD} from './viability.mjs';
import {getEconomy,cycleProjection,hiringQuote,hireEmployee,employeeProjection,changeEmployeeStatus,expansionQuote,expandCompany,investmentQuote,investInCompany} from './economy.mjs';
import {aiCorporateVotes,aiCorporateEnd} from './ai-governance.mjs';
import {aiRespondDeals,aiStrategyEnd} from './ai-strategy.mjs';
export function initializeControllers(s){
 for(const p of s.players)p.controller=p.controller==='computer'?'computer':'human';
 s.aiPaused=s.aiPaused===true;
}
export const isComputer=p=>p?.controller==='computer';
function categoryValue(s,k){
 const p=current(s);
 if(!s.decks[k]?.length)return -4;
 const count=p.cards.filter(id=>CARDS[id]?.cat===k).length;
 if(k==='work')return count?3:7;
 if(!count)return 40;
 // Extra cards give more potential combinations, particularly in competitive mode.
 return (s.goalMode==='viable'?14:9)/(1+count*.35);
}
export function aiHubChoice(s){
 return [...REQUIRED,'work'].filter(k=>s.decks[k]?.length).sort((a,b)=>categoryValue(s,b)-categoryValue(s,a))[0]||null;
}
function destinationValue(s,id){
 const type=NODES[id].type;
 if(type==='hub'){const cat=aiHubChoice(s);return cat?categoryValue(s,cat)+3:-3}
 if(type==='return')return -8;
 if(type==='home'||type==='start')return 0;
 return categoryValue(s,type);
}
export function aiMoveChoice(s){
 if(s.phase!=='move')return null;
 const p=current(s),indices=s.path.length>1?[s.selected]:[s.selected,(s.selected+1)%3,(s.selected+2)%3];
 let best=null;
 for(const index of indices){
  const paths=s.path.length>1?validPaths(s):pathsFrom(p.pawns[index],s.remaining,[],s.legacyMove===true);
  for(const [id,path] of paths){
   const score=destinationValue(s,id)+newContactPlayers(s,id).length*2;
   if(!best||score>best.score)best={index,id,path,score};
  }
 }
 return best;
}
function aiManage(s,p){
 for(const c of p.companies){
  const e=getEconomy(c);if(!e)continue;
  const market=cycleProjection(c,s).market;
  const staffNet=id=>{const q=employeeProjection(c,id);return Math.round(q.revenue*market.revenueFactor/100)-q.wage};
  for(const employee of e.employees){
   if(employee.status==='active'&&staffNet(employee.cardId)<0)changeEmployeeStatus(s,c.id,employee.cardId,'paused');
   else if(employee.status==='paused'&&staffNet(employee.cardId)>0)changeEmployeeStatus(s,c.id,employee.cardId,'active');
  }
  const reserve=Math.max(150,cycleProjection(c,s).expenses*2);
  const recruit=p.cards.filter(id=>CARDS[id]?.cat==='work'&&hiringQuote(s,c.id,id).ok&&staffNet(id)>0).sort((a,b)=>staffNet(b)-staffNet(a))[0];
  if(recruit&&e.cash>=reserve+25&&hireEmployee(s,c.id,recruit).ok)note(s,p.name+' hired '+CARDS[recruit].title+' for '+c.name+'.');
  const quote=expansionQuote(c,s),projection=cycleProjection(c,s);
  if(quote.allowed&&projection.profit>0&&e.cash>=reserve+quote.cost){if(expandCompany(s,c.id).ok)note(s,p.name+' expanded '+c.name+'.');continue}
  for(const k of ['efficiency','marketing','product']){
   const q=investmentQuote(c,k,s);
   if(q.allowed&&e.cash>=reserve+q.cost){if(investInCompany(s,c.id,k).ok)note(s,p.name+' invested in '+q.title.toLowerCase()+' for '+c.name+'.');break}
  }
 }
}
/** One phase/action, allowing spectators to pause, inspect and single-step. */
export function aiStep(s,random=Math.random){
 const p=current(s);if(!isComputer(p))return {ok:false,reason:'Human turn'};
 if(s.phase==='roll'){aiInnovationRespond(s);aiExchangeDefend(s);aiCorporateVotes(s);for(const r of aiRespondDeals(s))if(r.ok)note(s,p.name+' · '+r.message);return {ok:roll(s,random),action:'roll'}}
 if(s.phase==='move'){
  const q=aiMoveChoice(s);if(!q)return {ok:false,reason:'No legal clockwise route'};
  if(s.path.length<=1&&!choosePawn(s,q.index))return {ok:false,reason:'Cannot select Flunky'};
  const ok=moveTo(s,q.id);if(ok)note(s,p.name+' chose Flunky '+(q.index+1)+' → '+NODES[q.id].type+'.');
  return {ok,action:'move'};
 }
 if(s.phase==='hub'){
  const cat=aiHubChoice(s);
  if(cat)return {ok:chooseHub(s,cat),action:'hub'};
  if(Object.values(s.decks).every(a=>!a.length)){s.phase='end';return {ok:true,action:'empty hub'}}
  return {ok:false,reason:'No eligible hub deck'};
 }
 if(s.phase==='end'){
  for(const r of aiRespondDeals(s))if(r.ok)note(s,p.name+' · '+r.message);
  if(ready(p)){
   const work=p.cards.filter(id=>CARDS[id]?.cat==='work'),best=bestOwnedPortfolio(p,work);
   if(best){
    for(const k of REQUIRED)selectCard(s,k,best.selection[k]);
    const staff=staffAssessment(best.selection.product,work).roles.filter(r=>r.counted).map(r=>r.id);
    if(s.goalMode!=='viable'||best.evaluation.score>=VIABLE_THRESHOLD||Object.values(s.decks).every(a=>!a.length))
     createCompany(s,CARDS[best.selection.product].title.slice(0,40)+' · '+p.name,staff);
   }
  }
  aiManage(s,p);const corporateOffer=aiCorporateEnd(s);if(corporateOffer?.ok)note(s,p.name+' proposed '+corporateOffer.offer.type+' offer #'+corporateOffer.offer.id+'.');const offer=aiStrategyEnd(s);if(offer?.ok)note(s,p.name+' proposed '+offer.offer.type+' offer #'+offer.offer.id+'.');
  aiInnovationEnd(s);aiSupplyEnd(s);aiRivalryEnd(s);const stock=aiExchangeEnd(s);if(stock?.ok)note(s,p.name+' · '+stock.message);
  return {ok:nextTurn(s),action:'end'};
 }
 return {ok:false,reason:'Unknown game phase'};
}
