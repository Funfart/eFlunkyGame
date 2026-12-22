/** Reserve-aware stock-market AI; uses exactly the same orders, motions and tender rules. */
import {exchangeEnabled,getExchange,stockListing,stockQuote,stockBuyable,stockSellable,placeStockOrder,cancelStockOrder,stockTenderQuote,launchStockTender,respondStockTender,stockBuybackQuote} from './exchange.mjs';
import {corporateRecord,corporateSharePrice,governanceMotion,proposeMotion,executeCorporate,govFind} from './governance.mjs';
import {cycleProjection,getEconomy} from './economy.mjs';
import {walletBalance} from './strategy.mjs';
export function aiExchangeDefend(s){
 if(!exchangeEnabled(s)||s.players[s.active].controller!=='computer')return;
 const p=s.players[s.active];
 for(const t of getExchange(s).tenders.filter(t=>t.status==='open'&&t.seller===p.idx)){
  const c=govFind(s,t.company);
  if(c?.p===p&&walletBalance(s,p.idx)>=t.defenseCost+50&&cycleProjection(c.c,s).profit>0)respondStockTender(s,t.id,'defend');
 }
}
export function aiExchangeEnd(s){
 const p=s.players[s.active];if(!exchangeEnabled(s)||p.controller!=='computer')return null;
 const x=getExchange(s);aiExchangeDefend(s);
 for(const c of p.companies){
  const r=corporateRecord(s,c.id),q=stockQuote(s,c.id),e=getEconomy(c);if(!r?.listed||!q||!e)continue;
  // Complete existing approved buyback before proposing a new one.
  const motion=s.governance.motions.find(m=>m.company===c.id&&m.action==='buyback'&&m.status==='approved'&&governanceMotion(s,c.id,'buyback',m.target)===m);
  if(motion&&stockBuybackQuote(s,c.id,motion.target).ok){executeCorporate(s,c.id,'buyback',motion.target);continue}
  if(s.turn%9===0&&r.publicShares>=6&&(r.treasuryShares||0)<16&&e.cash>800&&cycleProjection(c,s).profit>0&&!s.governance.motions.some(m=>m.company===c.id&&m.action==='buyback'&&m.status==='pending')){
   const target='2@'+Math.min(1000000,Math.ceil(q.ask*1.2));if(stockBuybackQuote(s,c.id,target).ok){const m=proposeMotion(s,c.id,'buyback',target);if(m.ok&&m.motion.status==='approved')executeCorporate(s,c.id,'buyback',target)}
  }
 }
 for(const id of Object.keys(x.listings)){
  const r=corporateRecord(s,id),c=govFind(s,id),q=stockQuote(s,id);if(!r||!c?.e||!q||c.p===p)continue;
  const tender=stockTenderQuote(s,id,p.idx);
  if(tender.ok&&walletBalance(s,p.idx)>=tender.cost+150&&cycleProjection(c.c,s).profit>0){const a=launchStockTender(s,id);if(a.ok)return a}
 }
 // Keep v0.5/v0.6 management capital available and avoid duplicate pending orders.
 for(const id of Object.keys(x.listings)){
  const r=corporateRecord(s,id),c=govFind(s,id),q=stockQuote(s,id);
  if(!r||!c?.e||!q||c.p===p||x.orders.some(o=>o.company===id&&o.player===p.idx&&o.status==='open'))continue;
  const holding=r.shares[p.idx]||0,fair=corporateSharePrice(s,id)||q.price,cash=walletBalance(s,p.idx);
  if(holding&&(cash<100||q.bid>fair*1.3)&&stockSellable(s,id,p.idx)>0){const a=placeStockOrder(s,id,'sell',Math.min(5,holding),q.bid);if(a.ok)return a}
  const quantity=Math.min(5,20-holding,stockBuyable(s,id,p.idx),Math.floor(Math.max(0,cash-250)/q.ask));
  if(quantity>0&&cycleProjection(c.c,s).profit>0&&q.ask<=fair*1.4&&(r.publicShares||x.orders.some(o=>o.company===id&&o.side==='sell'&&o.status==='open'))){
   const a=placeStockOrder(s,id,'buy',quantity,q.ask);if(a.ok)return a;
  }
 }
 // A controller can liquidate a small minority block into the finite public pool when cash is low.
 for(const c of p.companies){const q=stockQuote(s,c.id);if(q&&walletBalance(s,p.idx)<150&&stockSellable(s,c.id,p.idx)>=5&&!x.orders.some(o=>o.company===c.id&&o.player===p.idx&&o.status==='open')){const a=placeStockOrder(s,c.id,'sell',5,q.bid);if(a.ok)return a}}
 return null;
}
