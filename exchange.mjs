/** Fictional, local stock exchange; all prices and payments use Flunky Credits only. */
import {governanceEnabled,corporateRecord,govFind,corporateLinked,corporateSharePrice,governanceMotion,boardActive} from './governance.mjs';
import {getStrategy,walletBalance,companyFinance,companyValuation,activePartnerships} from './strategy.mjs';
import {recordStrategyCash} from './economy.mjs';
import {gameRound} from './market.mjs';
const stockOK=(message,extra={})=>({ok:true,message,...extra});
const stockFail=message=>({ok:false,message});
const stockInt=n=>Number.isSafeInteger(n)&&n>=0;
const stockClamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const STOCK_MAX_PRICE=1000000;
export function getExchange(s){
 const x=s?.exchange;return x?.version===1&&typeof x.enabled==='boolean'&&x.listings&&Array.isArray(x.orders)&&Array.isArray(x.tenders)&&Array.isArray(x.history)&&stockInt(x.orderSeq)&&stockInt(x.tenderSeq)&&stockInt(x.seq)&&stockInt(x.seed)&&stockInt(x.lastRound)&&x.stats&&['sharesTraded','volume','buybackShares','buybackPaid','takeovers','defenses','reports','ordersPlaced'].every(k=>stockInt(x.stats[k]))?x:null;
}
export const exchangeEnabled=s=>governanceEnabled(s)&&getExchange(s)?.enabled===true;
export function initializeExchange(s,enabled=true){
 if(!Object.hasOwn(s,'exchange'))s.exchange={version:1,enabled:!!enabled&&governanceEnabled(s)===true,listings:{},orders:[],tenders:[],history:[],orderSeq:0,tenderSeq:0,seq:0,seed:194792731,lastRound:gameRound(s),stats:{sharesTraded:0,volume:0,buybackShares:0,buybackPaid:0,takeovers:0,defenses:0,reports:0,ordersPlaced:0}};
 if(exchangeEnabled(s))for(const p of s.players)for(const c of p.companies)registerListing(s,c.id);
 return getExchange(s);
}
function stockLog(s,type,id,message,fields={}){
 const x=getExchange(s);x.history.push({id:++x.seq,turn:s.turn,round:gameRound(s),type,company:id,message,...fields});if(x.history.length>240)x.history=x.history.slice(-240);
}
export function stockListing(s,id){
 if(!exchangeEnabled(s))return null;
 const l=getExchange(s).listings[id],r=corporateRecord(s,id);
 return r?.listed&&l&&stockInt(l.price)&&l.price>=1&&l.price<=STOCK_MAX_PRICE&&stockInt(l.previous)&&stockInt(l.makerCash)&&stockInt(l.makerStart)&&stockInt(l.makerIn)&&stockInt(l.makerOut)&&l.makerCash===l.makerStart+l.makerIn-l.makerOut&&stockInt(l.lastRound)&&stockInt(l.lastTenderTurn)&&Array.isArray(l.prices)&&Array.isArray(l.reports)?l:null;
}
export function registerListing(s,id){
 const x=getExchange(s),r=corporateRecord(s,id);
 if(!exchangeEnabled(s)||!r?.listed)return null;
 if(Object.hasOwn(x.listings,id))return stockListing(s,id);
 const price=stockClamp(r.listPrice||corporateSharePrice(s,id)||1,1,STOCK_MAX_PRICE),round=gameRound(s);
 return x.listings[id]={price,previous:price,issuePrice:price,makerCash:100*price,makerStart:100*price,makerIn:0,makerOut:0,lastRound:round,lastTenderTurn:0,lastTrade:null,prices:[{round,price}],reports:[]};
}
export function stockQuote(s,id){
 const l=stockListing(s,id);if(!l)return null;
 const spread=Math.max(1,Math.ceil(l.price*.05));
 return {price:l.price,bid:Math.max(1,l.price-spread),ask:Math.min(STOCK_MAX_PRICE,l.price+spread),change:l.price-l.previous,makerCash:l.makerCash};
}
function stockGuard(s,id){
 if(!exchangeEnabled(s)||!['roll','end'].includes(s.phase))return stockFail('Exchange is unavailable during this phase.');
 const c=govFind(s,id),r=corporateRecord(s,id),l=stockListing(s,id),p=s.players[s.active];
 return c?.e&&r?.listed&&l?stockOK('',{c,r,l,p,x:getExchange(s),v:getStrategy(s)}):stockFail('Choose a listed company.');
}
export function stockSellable(s,id,idx){const c=govFind(s,id),r=corporateRecord(s,id);return c&&r?Math.max(0,(r.shares[idx]||0)-(c.p.idx===idx?51:0)):0}
export function stockBuyable(s,id,idx){const c=govFind(s,id),r=corporateRecord(s,id);return c&&r?(c.p.idx===idx?100-(r.shares[idx]||0)-(r.treasuryShares||0):49-(r.shares[idx]||0)):0}
export function placeStockOrder(s,id,side,quantity,limit){
 const g=stockGuard(s,id);if(!g.ok)return g;
 if(!['buy','sell'].includes(side)||!stockInt(quantity)||quantity<1||quantity>20||!stockInt(limit)||limit<1||limit>STOCK_MAX_PRICE)return stockFail('Enter 1–20 shares and a whole positive limit price.');
 if(g.x.orders.filter(o=>o.player===g.p.idx&&o.status==='open').length>=5)return stockFail('Maximum five open orders per player.');
 if(side==='buy'&&(walletBalance(s,g.p.idx)<quantity*limit||stockBuyable(s,id,g.p.idx)<quantity))return stockFail('Insufficient wallet or permissible share capacity.');
 if(side==='sell'&&stockSellable(s,id,g.p.idx)<quantity)return stockFail('Not enough available shares; the controller must retain 51.');
 const o={id:++g.x.orderSeq,company:id,player:g.p.idx,side,quantity,remaining:quantity,limit,createdTurn:s.turn,expiresTurn:s.turn+3*s.players.length,status:'open',filled:0,value:0};
 g.x.orders.push(o);g.x.stats.ordersPlaced++;stockLog(s,'order',id,'Placed '+side+' order',{player:g.p.idx,order:o.id,quantity,price:limit});settleStockOrders(s,id);
 return stockOK(o.status==='filled'?'Order filled.':o.filled?'Partially filled; remainder open.':o.status==='open'?'Limit order open.':'Order '+o.status+'.',{order:o});
}
export function cancelStockOrder(s,orderId){
 const x=getExchange(s),o=x?.orders.find(o=>o.id===orderId);
 if(!exchangeEnabled(s)||!['roll','end'].includes(s.phase)||!o||o.status!=='open'||o.player!==s.players[s.active].idx)return stockFail('Only the active order owner can cancel an open order.');
 o.status='cancelled';o.resolvedTurn=s.turn;stockLog(s,'cancel',o.company,'Cancelled order',{order:o.id,player:o.player});return stockOK('Order cancelled.');
}
function stockOrderQty(s,o,price){
 return Math.min(o.remaining,o.side==='buy'?Math.min(stockBuyable(s,o.company,o.player),Math.floor(walletBalance(s,o.player)/price)):stockSellable(s,o.company,o.player));
}
function stockFillOrder(o,quantity,price,s){
 if(!o)return;o.remaining-=quantity;o.filled+=quantity;o.value+=quantity*price;
 if(!o.remaining){o.status='filled';o.resolvedTurn=s.turn}
}
function stockFill(s,id,buy,sell,quantity,price){
 const x=getExchange(s),v=getStrategy(s),l=stockListing(s,id),r=corporateRecord(s,id),cash=quantity*price;
 // All affordability/ownership checks occur before this mutation; no order may fill twice.
 if(buy){v.wallets[buy.player]-=cash;r.shares[buy.player]=(r.shares[buy.player]||0)+quantity}else{r.publicShares+=quantity;l.makerCash-=cash;l.makerOut+=cash;v.totals.externalFunding+=cash}
 if(sell){v.wallets[sell.player]+=cash;r.shares[sell.player]-=quantity}else{r.publicShares-=quantity;l.makerCash+=cash;l.makerIn+=cash;v.totals.externalPaid+=cash}
 stockFillOrder(buy,quantity,price,s);stockFillOrder(sell,quantity,price,s);
 l.lastTrade={turn:s.turn,price,quantity};x.stats.sharesTraded+=quantity;x.stats.volume+=cash;
 stockLog(s,'fill',id,'Settled '+quantity+' share'+(quantity===1?'':'s'),{quantity,price,amount:cash,buyer:buy?.player??'public',seller:sell?.player??'public',buyOrder:buy?.id??null,sellOrder:sell?.id??null});
}
function expireStockOrders(s){
 const x=getExchange(s);
 for(const o of x.orders)if(o.status==='open'&&s.turn>=o.expiresTurn){o.status='expired';o.resolvedTurn=s.turn;stockLog(s,'expiry',o.company,'Order expired',{order:o.id,player:o.player})}
 if(x.orders.length>300)x.orders=x.orders.filter(o=>o.status==='open'||o.id>x.orderSeq-200);
}
export function settleStockOrders(s,id){
 if(!exchangeEnabled(s)||!['roll','end'].includes(s.phase))return;
 const x=getExchange(s),q=stockQuote(s,id),r=corporateRecord(s,id),l=stockListing(s,id);if(!q||!r||!l)return;
 expireStockOrders(s);
 const orders=x.orders.filter(o=>o.company===id&&o.status==='open');
 const buys=orders.filter(o=>o.side==='buy').sort((a,b)=>b.limit-a.limit||a.id-b.id),sells=orders.filter(o=>o.side==='sell').sort((a,b)=>a.limit-b.limit||a.id-b.id);
 // Price-time priority between players, then remaining orders can trade with the finite public pool.
 for(const b of buys)for(const a of sells){
  if(b.status!=='open'||a.status!=='open'||a.player===b.player||b.limit<a.limit)continue;
  const price=a.id<b.id?a.limit:b.limit,quantity=Math.min(stockOrderQty(s,b,price),stockOrderQty(s,a,price));if(quantity>0)stockFill(s,id,b,a,quantity,price);
 }
 for(const b of buys)if(b.status==='open'&&b.limit>=q.ask){const n=Math.min(stockOrderQty(s,b,q.ask),r.publicShares);if(n>0)stockFill(s,id,b,null,n,q.ask)}
 for(const a of sells)if(a.status==='open'&&a.limit<=q.bid){const n=Math.min(stockOrderQty(s,a,q.bid),Math.floor(l.makerCash/q.bid));if(n>0)stockFill(s,id,null,a,n,q.bid)}
 // Unreserved orders that lost all underlying share capacity or funds cannot later surprise the player.
 for(const o of orders)if(o.status==='open'&&(o.side==='sell'?stockSellable(s,id,o.player)===0:stockBuyable(s,id,o.player)===0||walletBalance(s,o.player)<1)){o.status='invalid';o.resolvedTurn=s.turn;stockLog(s,'invalid',id,'Order no longer funded or permitted',{order:o.id,player:o.player})}
}
export function recordStockEarnings(s,results){
 if(!exchangeEnabled(s))return;
 const x=getExchange(s);
 for(const r of results){const l=stockListing(s,r.companyId);if(!l||l.reports.some(a=>a.turn===s.turn))continue;
  const c=govFind(s,r.companyId),fin=companyFinance(s,r.companyId),outstanding=100-(corporateRecord(s,r.companyId).treasuryShares||0);
  const report={turn:s.turn,round:gameRound(s),revenue:r.revenue,overhead:r.overhead,payroll:r.payroll,profit:r.profit,cash:c.e.cash,payables:c.e.payables,loan:fin.loan?.remaining||0,investorOwed:fin.investor?.owed||0,eps:Math.round(r.profit/outstanding*100)/100,shares:outstanding,stage:c.e.stage};
  l.reports.push(report);if(l.reports.length>48)l.reports.shift();x.stats.reports++;
 }
}
function stockNoise(x){x.seed=(Math.imul(x.seed,1664525)+1013904223)>>>0;return (x.seed%9)-4}
function updateStockPrice(s,id,round){
 const l=stockListing(s,id),x=getExchange(s);if(!l||l.lastRound>=round)return;
 const r=corporateRecord(s,id),value=companyValuation(s,id),base=Math.max(1,Math.ceil((value??l.price*100)/(100-(r.treasuryShares||0))));
 const latest=l.reports.at(-1),previous=l.reports.at(-2);
 const valuation=stockClamp((base-l.price)/Math.max(l.price,1)*35,-12,12),profit=latest?stockClamp(latest.profit/Math.max(latest.revenue,1)*8,-8,8):0,
 growth=latest&&previous?stockClamp((latest.revenue-previous.revenue)/Math.max(previous.revenue,1)*10,-5,5):0;
 const delta=stockClamp(valuation+profit+growth+stockNoise(x),-20,20);
 l.previous=l.price;l.price=stockClamp(Math.round(l.price*(1+delta/100)),1,STOCK_MAX_PRICE);
 // Keep low-priced securities responsive without using a real-time clock.
 if(l.price===l.previous&&Math.abs(delta)>=8&&l.price>=5)l.price=stockClamp(l.price+Math.sign(delta),1,STOCK_MAX_PRICE);
 l.lastRound=round;l.prices.push({round,price:l.price});if(l.prices.length>60)l.prices.shift();
}
// Buybacks move public shares into a non-voting, non-dividend treasury block.
export function stockBuybackQuote(s,id,target){
 const c=govFind(s,id),r=corporateRecord(s,id),q=stockQuote(s,id);
 const match=typeof target==='string'&&target.match(/^([1-9][0-9]*)@([1-9][0-9]*)$/),qty=match?Number(match[1]):0,cap=match?Number(match[2]):0;
 if(!exchangeEnabled(s)||!c?.e||!r?.listed||!q||!stockInt(qty)||qty<1||qty>10||!stockInt(cap)||cap>STOCK_MAX_PRICE)return stockFail('Enter 1–10 public shares and a maximum price per share.');
 if(qty>r.publicShares||(r.treasuryShares||0)+qty>20)return stockFail('Insufficient public float, or maximum 20 treasury shares reached.');
 if(q.ask>cap)return stockFail('Current ask exceeds the approved price cap.');
 const cost=qty*q.ask,fin=companyFinance(s,id);
 if(c.e.payables||fin.loan?.arrears||fin.investor?.owed||c.e.cash-cost<150)return stockFail('Buyback requires no overdue obligations and at least FC 150 remaining company cash.');
 return stockOK('Buyback available.',{quantity:qty,price:q.ask,cost,cap});
}
// Only governance.executeCorporate calls this after ownership, motion and quote checks.
export function applyStockBuyback(s,id,target){
 const guard=stockGuard(s,id);if(!guard.ok)return guard;if(guard.c.p!==guard.p||boardActive(s,id)&&governanceMotion(s,id,'buyback',target)?.status!=='approved')return stockFail('Buyback requires controlling owner and approved board motion.');
 const q=stockBuybackQuote(s,id,target);if(!q.ok)return q;
 const c=govFind(s,id),r=corporateRecord(s,id),l=stockListing(s,id),v=getStrategy(s),x=getExchange(s);
 r.publicShares-=q.quantity;r.treasuryShares=(r.treasuryShares||0)+q.quantity;r.setupSpent=(r.setupSpent||0)+q.cost;
 recordStrategyCash(c.c,s.turn,'share-buyback','Bought back '+q.quantity+' public shares',-q.cost,{quantity:q.quantity,price:q.price});v.totals.externalPaid+=q.cost;l.makerCash+=q.cost;l.makerIn+=q.cost;x.stats.buybackShares+=q.quantity;x.stats.buybackPaid+=q.cost;
 stockLog(s,'buyback',id,'Company repurchased public shares',{quantity:q.quantity,price:q.price,amount:q.cost});return stockOK('Buyback completed.',{quantity:q.quantity,price:q.price,cost:q.cost});
}
export function stockTenderQuote(s,id,idx){
 const c=govFind(s,id),r=corporateRecord(s,id),q=stockQuote(s,id),l=stockListing(s,id),x=getExchange(s);
 if(!exchangeEnabled(s)||!c?.e||!r?.listed||!q||!s.players.some(p=>p.idx===idx)||idx===c.p.idx)return stockFail('Choose another listed company.');
 const holding=r.shares[idx]||0,needed=51-holding,price=Math.ceil(q.price*1.5),cost=needed*price;
 if(holding<20)return stockFail('A bidder needs at least 20 existing shares.');
 if(corporateLinked(s,id)||activePartnerships(s,id,true).length)return stockFail('Target must be independent and have no active or scheduled partnership.');
 if(x.tenders.some(t=>t.company===id&&t.status==='open'))return stockFail('A tender is already open.');
 if(l.lastTenderTurn&&s.turn-l.lastTenderTurn<3*s.players.length)return stockFail('Target has a three-round tender cooldown.');
 if(walletBalance(s,idx)<cost)return stockFail('Insufficient wallet for the premium controlling stake.',{holding,needed,price,cost});
 return stockOK('Premium tender available.',{holding,needed,price,cost,defenseCost:Math.max(25,Math.ceil(cost*.25)),seller:c.p.idx});
}
export function launchStockTender(s,id){
 const g=stockGuard(s,id);if(!g.ok)return g;const q=stockTenderQuote(s,id,g.p.idx);if(!q.ok)return q;
 const t={id:++g.x.tenderSeq,company:id,bidder:g.p.idx,seller:q.seller,holding:q.holding,quantity:q.needed,price:q.price,cost:q.cost,defenseCost:q.defenseCost,createdTurn:s.turn,resolveTurn:s.turn+s.players.length,status:'open'};
 g.x.tenders.push(t);g.l.lastTenderTurn=s.turn;stockLog(s,'tender',id,'Hostile tender launched',{tender:t.id,bidder:t.bidder,seller:t.seller,amount:t.cost});return stockOK('Tender open for one round.',{tender:t});
}
function stockTenderValid(s,t){
 const c=govFind(s,t.company),r=corporateRecord(s,t.company);
 return !!(c?.e&&r?.listed&&c.p.idx===t.seller&&r.shares[t.bidder]===t.holding&&r.shares[t.seller]>=t.quantity&&walletBalance(s,t.bidder)>=t.cost&&!corporateLinked(s,t.company)&&!activePartnerships(s,t.company,true).length);
}
export function respondStockTender(s,tenderId,kind){
 const x=getExchange(s),t=x?.tenders.find(t=>t.id===tenderId),p=s.players[s.active];
 if(!exchangeEnabled(s)||!['roll','end'].includes(s.phase)||!t||t.status!=='open'||s.turn>=t.resolveTurn)return stockFail('Tender is closed.');
 if(kind==='cancel'&&p.idx===t.bidder){t.status='cancelled';t.resolvedTurn=s.turn;stockLog(s,'tender-cancel',t.company,'Tender cancelled',{tender:t.id});return stockOK('Tender cancelled.')}
 if(kind!=='defend'||p.idx!==t.seller||govFind(s,t.company)?.p!==p)return stockFail('Only the defending controller may defend.');
 if(!stockTenderValid(s,t))return stockFail('Tender no longer valid; it will close without settlement.');
 const v=getStrategy(s);if(walletBalance(s,p.idx)<t.defenseCost)return stockFail('Insufficient personal wallet for defense.');
 v.wallets[p.idx]-=t.defenseCost;v.totals.externalPaid+=t.defenseCost;x.stats.defenses++;t.status='defended';t.resolvedTurn=s.turn;
 stockLog(s,'defense',t.company,'Controller defended against tender',{tender:t.id,amount:t.defenseCost});return stockOK('Tender defeated.');
}
function settleStockTenders(s){
 const x=getExchange(s),v=getStrategy(s);
 for(const t of x.tenders)if(t.status==='open'&&s.turn>=t.resolveTurn){
  t.resolvedTurn=s.turn;
  if(!stockTenderValid(s,t)){t.status='invalid';stockLog(s,'tender-invalid',t.company,'Tender conditions changed',{tender:t.id});continue}
  const c=govFind(s,t.company),r=corporateRecord(s,t.company),buyer=s.players.find(p=>p.idx===t.bidder),seller=c.p;
  v.wallets[t.bidder]-=t.cost;v.wallets[t.seller]+=t.cost;r.shares[t.bidder]+=t.quantity;r.shares[t.seller]-=t.quantity;
  seller.companies=seller.companies.filter(y=>y!==c.c);buyer.companies.push(c.c);c.c.transferredRound=gameRound(s);
  recordStrategyCash(c.c,s.turn,'hostile-takeover','Transferred control by premium tender',0,{bidder:t.bidder,seller:t.seller,quantity:t.quantity,price:t.price});t.status='acquired';x.stats.takeovers++;
  stockLog(s,'takeover',t.company,'Hostile takeover completed',{tender:t.id,bidder:t.bidder,seller:t.seller,amount:t.cost,quantity:t.quantity});
 }
 if(x.tenders.length>160)x.tenders=x.tenders.filter(t=>t.status==='open'||t.id>x.tenderSeq-100);
}
export function advanceExchange(s){
 if(!exchangeEnabled(s))return;
 const x=getExchange(s),round=gameRound(s);expireStockOrders(s);settleStockTenders(s);
 if(round>x.lastRound){for(const id of Object.keys(x.listings))updateStockPrice(s,id,round);x.lastRound=round}
 for(const id of Object.keys(x.listings))if(x.orders.some(o=>o.company===id&&o.status==='open'))settleStockOrders(s,id);
}
export function investorPortfolio(s,idx){
 const holdings=[];for(const p of s.players)for(const c of p.companies){const r=corporateRecord(s,c.id),shares=r?.shares[idx]||0;if(!shares)continue;
  const l=stockListing(s,c.id),price=l?.price||corporateSharePrice(s,c.id)||0;
  holdings.push({company:c.id,name:c.name,controller:p.idx,shares,listed:!!r.listed,price,value:shares*price,change:l?(l.price-l.previous)*shares:0});
 }
 for(const p of s.players)for(const c of p.bustCompanies||[]){const r=s.governance?.records[c.id],shares=r?.shares?.[idx]||(r?0:p.idx===idx?100:0);if(shares)holdings.push({company:c.id,name:c.name,controller:p.idx,shares,listed:false,price:0,value:0,change:0,bust:true});}
 const equity=holdings.reduce((n,h)=>n+h.value,0),wallet=walletBalance(s,idx);return {holdings,equity,wallet,netWorth:wallet+equity,change:holdings.reduce((n,h)=>n+h.change,0)};
}
