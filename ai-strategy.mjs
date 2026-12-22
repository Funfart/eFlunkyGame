/** Uses only owned/public deal assets; never observes hidden deck order. */
import {aiCorporateOfferDecision} from './ai-governance.mjs';
import {controlValuation} from './governance.mjs';
import {CARDS,REQUIRED} from './data.mjs';
import {companyViability,goalCount} from './viability.mjs';
import {getEconomy,cycleProjection} from './economy.mjs';
import {getStrategy,walletBalance,validateOffer,respondOffer,proposeOffer,counterTerms,counterOffer,partnershipQuote,companyValuation,companyFinance,loanQuote,investorQuote,takeFinancing,dividendLimit,transferCapital,repayFinancing} from './strategy.mjs';
const aiDealCardValue=ids=>{
 let value=0;
 for(const k of REQUIRED){const n=ids.filter(id=>CARDS[id]?.cat===k).length;if(n)value+=60+(n-1)*7}
 value+=ids.filter(id=>CARDS[id]?.cat==='work').length*8;
 return value;
};
export function aiDealResponse(s,o){
 const p=s.players[s.active];if(p.controller!=='computer'||o.to!==p.idx||!validateOffer(s,o).ok)return 'decline';
 if(o.type==='trade'){
  const after=p.cards.filter(id=>!o.wantCards.includes(id)).concat(o.giveCards);
  const gain=aiDealCardValue(after)-aiDealCardValue(p.cards)+(o.giveCash-o.wantCash)/5;
  return gain>=0?'accept':'decline';
 }
 if(o.type==='partnership')return 'accept';
 if(['shares','merger'].includes(o.type))return aiCorporateOfferDecision(s,o);
 if(o.type==='acquisition'){
  const value=controlValuation(s,o.company);
  if(p.idx===o.seller)return p.companies.length>1&&o.price>=value?'accept':'decline';
  const c=s.players.find(x=>x.idx===o.seller)?.companies.find(c=>c.id===o.company);
  return p.companies.length>0&&c&&companyViability(c).viable&&cycleProjection(c,s).profit>0&&o.price<=value&&walletBalance(s,p.idx)-o.price>=50?'accept':'decline';
 }
 return 'decline';
}
export function aiRespondDeals(s){
 const v=getStrategy(s),p=s.players[s.active];if(!v?.enabled||p.controller!=='computer')return [];
 const results=[];
 for(const o of v.offers.filter(x=>x.to===p.idx&&x.status==='pending'&&x.expiresTurn>s.turn).slice(0,6)){
  const decision=aiDealResponse(s,o);
  if(decision==='decline'&&!o.counterTo&&validateOffer(s,o).ok){
   const terms=counterTerms(o);
   if(o.type==='trade'){
    const after=p.cards.filter(id=>!o.wantCards.includes(id)).concat(o.giveCards),cardDelta=aiDealCardValue(after)-aiDealCardValue(p.cards);
    if(cardDelta<0){terms.giveCash=0;terms.wantCash=Math.ceil(-cardDelta*5);const r=counterOffer(s,o.id,terms);if(r.ok){results.push(r);continue}}
   }else if(o.type==='acquisition'&&o.seller===p.idx&&p.companies.length>1){
    const price=controlValuation(s,o.company);
    if(price&&price>o.price){terms.price=price;const r=counterOffer(s,o.id,terms);if(r.ok){results.push(r);continue}}
   }
  }
  results.push(respondOffer(s,o.id,decision));
 }
 return results;
}
function aiTryFunding(s,p,c){
 const e=getEconomy(c);if(!e)return;
 const f=companyFinance(s,c.id),q=cycleProjection(c,s),reserve=Math.max(150,q.expenses*2);
 if(f.loan?.remaining&&e.cash>=reserve+f.loan.remaining&&!e.payables)repayFinancing(s,c.id,'loan',f.loan.remaining);
 else if(f.investor&&e.cash>=reserve+f.investor.buyback+f.investor.owed&&e.profitableCycles>=5&&!e.payables)repayFinancing(s,c.id,'buyback',f.investor.buyback+f.investor.owed);
 else if(e.cash<reserve&&q.profit>0){
  const loan=loanQuote(s,c.id,200),investor=investorQuote(s,c.id,300);
  if(loan.ok&&q.profit>=loan.installment+10)takeFinancing(s,c.id,'loan',200);
  else if(investor.ok&&q.profit>=15&&!f.loan?.remaining)takeFinancing(s,c.id,'investor',300);
  else if(e.payables&&walletBalance(s,p.idx)>150)transferCapital(s,c.id,'deposit',Math.min(100,walletBalance(s,p.idx)-150));
 }
 // Only realized earned surplus may leave company; keep a cushion for AI operations.
 const limit=dividendLimit(s,c.id);
 if(e.profitableCycles>=3&&limit>=100&&walletBalance(s,p.idx)<2500)transferCapital(s,c.id,'dividend',Math.min(100,limit));
}
export function aiStrategyEnd(s){
 const v=getStrategy(s),p=s.players[s.active];if(!v?.enabled||p.controller!=='computer')return null;
 for(const c of p.companies)aiTryFunding(s,p,c);
 const pending=v.offers.filter(o=>o.from===p.idx&&o.status==='pending'&&s.turn<o.expiresTurn);
 if(pending.length>=2)return null;
 const rivals=s.players.filter(x=>x!==p);
 // Prefer portfolio-completing trades to cash deals and long-lived arrangements.
 const missing=REQUIRED.filter(k=>!p.cards.some(id=>CARDS[id]?.cat===k));
 for(const k of missing)for(const rival of rivals){
  if(pending.some(o=>o.to===rival.idx&&o.type==='trade'))continue;
  const spare=rival.cards.filter(id=>CARDS[id]?.cat===k);
  if(spare.length<2)continue;
  const give=p.cards.find(id=>REQUIRED.includes(CARDS[id]?.cat)&&p.cards.filter(x=>CARDS[x]?.cat===CARDS[id].cat).length>1&&!rival.cards.some(x=>CARDS[x]?.cat===CARDS[id].cat));
  if(!give&&walletBalance(s,p.idx)<95)continue;
  const r=proposeOffer(s,{type:'trade',to:rival.idx,giveCards:give?[give]:[],wantCards:[spare[0]],giveCash:give?0:45,wantCash:0});
  if(r.ok)return r;
 }
 for(const c of p.companies)for(const rival of rivals)for(const other of rival.companies){
  if(pending.some(o=>o.type==='partnership'&&o.ownCompany===c.id))continue;
  if(partnershipQuote(s,c.id,other.id).ok){
   const r=proposeOffer(s,{type:'partnership',to:rival.idx,ownCompany:c.id,otherCompany:other.id});if(r.ok)return r;
  }
 }
 if(s.winner!==null||goalCount(s,p)>=1){
  for(const rival of rivals)for(const c of rival.companies){
   if(rival.companies.length<2||!companyViability(c).viable||cycleProjection(c,s).profit<=0)continue;
   const price=controlValuation(s,c.id);
   if(price&&walletBalance(s,p.idx)>=price+100){
    const r=proposeOffer(s,{type:'acquisition',to:rival.idx,buyer:p.idx,seller:rival.idx,company:c.id,price});
    if(r.ok)return r;
   }
  }
 }
 return null;
}
