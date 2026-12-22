import {innovationRoyaltyNet} from './innovation.mjs';
/** Fictional, local negotiation and financing. All mutations go through checked actions. */
import {governanceEnabled,corporateRecord,acquisitionGovernanceGuard,transferControlShares,validateCorporateOffer,applyCorporateDeal,distributeCorporateDividend} from './governance.mjs';
import {CARDS,REQUIRED} from './data.mjs';
import {gameRound} from './market.mjs';
import {companyViability} from './viability.mjs';
import {getEconomy,cycleProjection,recordStrategyCash,companyOperatingProfit} from './economy.mjs';
export const DEAL_WALLET_START=300;
export const PARTNERSHIP_ROUNDS=4;
export const LOAN_AMOUNTS=[200,400,600];
export const INVESTOR_AMOUNTS=[300,600];
const dealOK=(message,extra={})=>({ok:true,message,...extra});
const dealFail=message=>({ok:false,message});
const moneyOK=n=>Number.isSafeInteger(n)&&n>=0;
const dealPlayer=(s,idx)=>s.players.find(p=>p.idx===idx);
const activeDealPlayer=s=>s.players[s.active];
const dealPhase=s=>['roll','end'].includes(s.phase);
const financeBlank=()=>({loan:null,investor:null,dividends:0,contributed:0,externalPaid:0});
const dealCompany=(s,id)=>{for(const p of s.players){const c=p.companies.find(x=>x.id===id);if(c)return {p,c,e:getEconomy(c)}}return null};
export function getStrategy(s){
 const v=s?.strategy;
 if(!v||v.version!==1||typeof v.enabled!=='boolean'||!moneyOK(v.sequence)||!moneyOK(v.offerSequence)||!moneyOK(v.partnershipSequence)||!v.wallets||!v.finance||!Array.isArray(v.offers)||!Array.isArray(v.partnerships)||!Array.isArray(v.ledger)||!moneyOK(v.totals?.externalFunding)||!moneyOK(v.totals?.externalPaid)||!moneyOK(v.totals?.initialWallets))return null;
 if(!s.players.every(p=>moneyOK(v.wallets[p.idx])))return null;
 return v;
}
export function initializeStrategy(s,enabled=true){
 // Founder attribution makes selling or buying a company independent of original victory credit.
 for(const p of s.players)for(const c of p.companies)if(!Object.hasOwn(c,'founderIdx'))c.founderIdx=p.idx;
 if(!Object.hasOwn(s,'strategy'))s.strategy={version:1,enabled:!!enabled,wallets:Object.fromEntries(s.players.map(p=>[p.idx,enabled?DEAL_WALLET_START:0])),finance:{},offers:[],partnerships:[],ledger:[],sequence:0,offerSequence:0,partnershipSequence:0,totals:{initialWallets:enabled?s.players.length*DEAL_WALLET_START:0,externalFunding:0,externalPaid:0}};
 return getStrategy(s);
}
export function walletBalance(s,idx){return getStrategy(s)?.wallets[idx]??0}
export function companyFinance(s,id){
 const v=getStrategy(s);return v&&Object.hasOwn(v.finance,id)?v.finance[id]:financeBlank();
}
function mutableFinance(v,id){if(!Object.hasOwn(v.finance,id))v.finance[id]=financeBlank();return v.finance[id]}
function dealReceipt(s,type,description,fields={}){
 const v=getStrategy(s),r={id:++v.sequence,turn:s.turn,type,description,...fields};
 v.ledger.push(r);if(v.ledger.length>200)v.ledger=v.ledger.slice(-200);return r;
}
function dealGuard(s){
 const v=getStrategy(s);
 if(!v?.enabled)return dealFail('Strategy is disabled or unavailable.');
 if(!dealPhase(s))return dealFail('Negotiate or manage financing before rolling or after landing.');
 return dealOK('',{v,p:activeDealPlayer(s)});
}
function ownedDealCompany(s,id){
 const g=dealGuard(s);if(!g.ok)return g;
 const c=g.p.companies.find(x=>x.id===id),e=getEconomy(c);
 if(!e)return dealFail('Select a company owned by the active player.');
 return {...g,c,e};
}
function validFinance(f){
 return !!f&&moneyOK(f.dividends)&&moneyOK(f.contributed)&&moneyOK(f.externalPaid)&&
  (f.loan===null||(moneyOK(f.loan.remaining)&&moneyOK(f.loan.arrears)&&f.loan.arrears<=f.loan.remaining&&moneyOK(f.loan.installment)&&f.loan.installment>0&&moneyOK(f.loan.principal)))&&
  (f.investor===null||(moneyOK(f.investor.amount)&&moneyOK(f.investor.owed)&&moneyOK(f.investor.paid)&&f.investor.share===20&&moneyOK(f.investor.buyback)));
}
function financeFor(s,id){const f=companyFinance(s,id);return validFinance(f)?f:null}
export function activePartnerships(s,id,includeScheduled=false){
 const v=getStrategy(s);if(!v?.enabled)return [];
 const r=gameRound(s);
 return v.partnerships.filter(x=>x.companies.includes(id)&&r<x.endRound&&(includeScheduled||r>=x.startRound));
}
export function partnershipQuote(s,a,b){
 const x=dealCompany(s,a),y=dealCompany(s,b);
 if(!x?.e||!y?.e||x.p.idx===y.p.idx||a===b)return dealFail('Choose two companies with different owners.');
 if(activePartnerships(s,a,true).length||activePartnerships(s,b,true).length)return dealFail('Each company can have only one scheduled or active partnership.');
 const match=CARDS[x.c.cards.plan]?.title===CARDS[y.c.cards.plan]?.title||CARDS[x.c.cards.customer]?.title===CARDS[y.c.cards.customer]?.title;
 return dealOK('Partnership available.',{bonus:match?12:8,duration:PARTNERSHIP_ROUNDS});
}
export function partnershipBonus(s,id){return activePartnerships(s,id).reduce((n,x)=>n+x.bonus,0)}
export function companyValuation(s,id){
 const x=dealCompany(s,id);if(!x?.e)return null;
 const f=financeFor(s,id);if(!f)return null;
 const forecast=cycleProjection(x.c,s);
 const debt=x.e.payables+(f.loan?.remaining||0)+(f.investor?.buyback||0)+(f.investor?.owed||0);
 return Math.max(50,Math.round((x.e.cash+x.e.stage*100+Math.max(0,forecast.profit)*4-debt)/10)*10);
}
function tradeCards(p,ids){
 return Array.isArray(ids)&&ids.length<=3&&new Set(ids).size===ids.length&&ids.every(id=>CARDS[id]&&p.cards.includes(id));
}
function offeredBy(s,idx){return getStrategy(s)?.offers.filter(o=>o.from===idx&&o.status==='pending'&&s.turn<o.expiresTurn)||[]}
export function validateOffer(s,o){
 const v=getStrategy(s);if(!v?.enabled)return dealFail('Strategy unavailable.');
 const from=dealPlayer(s,o.from),to=dealPlayer(s,o.to);
 if(!from||!to||from===to)return dealFail('Choose another player.');
 if(o.type==='trade'){
  if(!tradeCards(from,o.giveCards)||!tradeCards(to,o.wantCards)||o.giveCards.some(id=>o.wantCards.includes(id)))return dealFail('Cards are not currently available to trade.');
  if(!moneyOK(o.giveCash)||!moneyOK(o.wantCash)||o.giveCash&&o.wantCash)return dealFail('Cash may move in only one direction, as whole FC.');
  if(!(o.giveCards.length||o.giveCash)||!(o.wantCards.length||o.wantCash))return dealFail('Both sides must contribute something.');
  if(walletBalance(s,from.idx)<o.giveCash||walletBalance(s,to.idx)<o.wantCash)return dealFail('A deal wallet cannot afford the offer.');
 }else if(o.type==='partnership'){
  const a=dealCompany(s,o.ownCompany),b=dealCompany(s,o.otherCompany);
  if(a?.p!==from||b?.p!==to)return dealFail('Company ownership has changed.');
  const q=partnershipQuote(s,o.ownCompany,o.otherCompany);if(!q.ok)return q;
 }else if(o.type==='acquisition'){
  const buyer=dealPlayer(s,o.buyer),seller=dealPlayer(s,o.seller),x=dealCompany(s,o.company);
  if(!buyer||!seller||buyer===seller||![from,to].includes(buyer)||![from,to].includes(seller)||x?.p!==seller||!x.e||!financeFor(s,o.company))return dealFail('The company is no longer owned by the seller or its record is unavailable.');
  const ownership=acquisitionGovernanceGuard(s,o.company);if(!ownership.ok)return ownership;
  if(activePartnerships(s,o.company,true).length)return dealFail('A scheduled or active partnership must expire before acquisition.');
  if(!moneyOK(o.price)||o.price<1||walletBalance(s,buyer.idx)<o.price)return dealFail('The buyer needs sufficient deal-wallet cash.');
 }else if(['shares','merger'].includes(o.type))return validateCorporateOffer(s,o);
 else return dealFail('Unknown offer type.');
 return dealOK('Offer valid.');
}
export function expireOffers(s){
 const v=getStrategy(s);if(!v?.enabled)return;
 for(const o of v.offers)if(o.status==='pending'&&s.turn>=o.expiresTurn){o.status='expired';o.resolvedTurn=s.turn;dealReceipt(s,'expired','Offer expired.',{offer:o.id})}
 // Bound history, retaining all live proposals and monotonic identifiers.
 if(v.offers.length>200){const pending=v.offers.filter(o=>o.status==='pending');v.offers=[...v.offers.filter(o=>o.status!=='pending').slice(-(200-pending.length)),...pending].sort((a,b)=>a.id-b.id)}
 if(v.partnerships.length>100)v.partnerships=v.partnerships.filter(x=>x.endRound>gameRound(s)||x.id>v.partnershipSequence-100);
}
export function proposeOffer(s,terms){
 const g=dealGuard(s);if(!g.ok)return g;
 expireOffers(s);
 if(offeredBy(s,g.p.idx).length>=3)return dealFail('Resolve or cancel outstanding offers (maximum three).');
 const o={type:terms.type,from:g.p.idx,to:terms.to};
 if(o.type==='trade')Object.assign(o,{giveCards:Array.isArray(terms.giveCards)?[...terms.giveCards]:null,wantCards:Array.isArray(terms.wantCards)?[...terms.wantCards]:null,giveCash:terms.giveCash,wantCash:terms.wantCash});
 if(o.type==='partnership')Object.assign(o,{ownCompany:terms.ownCompany,otherCompany:terms.otherCompany});
 if(o.type==='acquisition')Object.assign(o,{buyer:terms.buyer,seller:terms.seller,company:terms.company,price:terms.price});
 if(o.type==='shares'||o.type==='merger')Object.assign(o,{buyer:terms.buyer,seller:terms.seller,company:terms.company,price:terms.price,...(o.type==='shares'?{shares:terms.shares}:{parent:terms.parent})});
 const q=validateOffer(s,o);if(!q.ok)return q;
 const same=offeredBy(s,g.p.idx).some(x=>x.to===o.to&&x.type===o.type&&(o.type==='trade'||o.type==='partnership'&&x.ownCompany===o.ownCompany&&x.otherCompany===o.otherCompany||o.type==='acquisition'&&x.company===o.company||['shares','merger'].includes(o.type)&&x.company===o.company));
 if(same)return dealFail('A similar offer is already pending.');
 Object.assign(o,{id:++g.v.offerSequence,status:'pending',createdTurn:s.turn,expiresTurn:s.turn+2*s.players.length});
 g.v.offers.push(o);dealReceipt(s,'proposed','Proposed '+o.type+' offer.',{offer:o.id,from:o.from,to:o.to});
 return dealOK('Offer sent. The recipient can respond on their next turn.',{offer:o});
}
function repairPortfolio(p){
 p.selection??={};
 for(const k of REQUIRED)if(!p.cards.includes(p.selection[k])||CARDS[p.selection[k]]?.cat!==k){
  const n=p.cards.find(id=>CARDS[id]?.cat===k);if(n)p.selection[k]=n;else delete p.selection[k];
 }
 p.draftStaff=(p.draftStaff||[]).filter(id=>p.cards.includes(id)&&CARDS[id]?.cat==='work');
}
export function respondOffer(s,id,decision){
 const g=dealGuard(s);if(!g.ok)return g;expireOffers(s);
 const o=g.v.offers.find(x=>x.id===id);
 if(!o||o.status!=='pending')return dealFail('Offer is no longer pending.');
 if(decision==='cancel'?o.from!==g.p.idx:o.to!==g.p.idx)return dealFail('Only the appropriate player can respond.');
 if(!['accept','decline','cancel'].includes(decision))return dealFail('Unknown response.');
 if(decision!=='accept'){o.status=decision==='cancel'?'cancelled':'declined';o.resolvedTurn=s.turn;dealReceipt(s,o.status,'Offer '+o.status+'.',{offer:id});return dealOK('Offer '+o.status+'.')}
 // All checks complete before any ownership or money change. Invalid stale offers are terminal.
 const q=validateOffer(s,o);
 if(!q.ok){o.status='invalid';o.resolvedTurn=s.turn;dealReceipt(s,'invalid',q.message,{offer:id});return dealFail(q.message+' Offer closed.')}
 const from=dealPlayer(s,o.from),to=dealPlayer(s,o.to),v=g.v;
 if(o.type==='trade'){
  from.cards=from.cards.filter(id=>!o.giveCards.includes(id)).concat(o.wantCards);
  to.cards=to.cards.filter(id=>!o.wantCards.includes(id)).concat(o.giveCards);
  v.wallets[from.idx]+=o.wantCash-o.giveCash;v.wallets[to.idx]+=o.giveCash-o.wantCash;
  repairPortfolio(from);repairPortfolio(to);
 }else if(o.type==='partnership'){
  const p=partnershipQuote(s,o.ownCompany,o.otherCompany),startRound=gameRound(s)+1;
  v.partnerships.push({id:++v.partnershipSequence,offer:id,companies:[o.ownCompany,o.otherCompany],owners:[o.from,o.to],bonus:p.bonus,startRound,endRound:startRound+PARTNERSHIP_ROUNDS});
 }else if(['shares','merger'].includes(o.type)){applyCorporateDeal(s,o)}else{
  const x=dealCompany(s,o.company),buyer=dealPlayer(s,o.buyer),seller=x.p;
  if(!Object.hasOwn(x.c,'founderIdx'))x.c.founderIdx=seller.idx;
  v.wallets[buyer.idx]-=o.price;v.wallets[seller.idx]+=o.price;
  transferControlShares(s,o.company,seller.idx,buyer.idx);
  seller.companies=seller.companies.filter(c=>c!==x.c);buyer.companies.push(x.c);
  x.c.transferredRound=gameRound(s);
  recordStrategyCash(x.c,s.turn,'acquisition','Ownership transferred to '+buyer.name,0,{offer:id,buyer:buyer.idx,seller:seller.idx,price:o.price});
 }
 o.status='accepted';o.resolvedTurn=s.turn;dealReceipt(s,'accepted',o.type+' agreement settled.',{offer:id,from:o.from,to:o.to,terms:{...o}});
 return dealOK('Agreement completed.',{offer:o});
}
export function counterTerms(o){
 if(o.type==='trade')return {type:'trade',to:o.from,giveCards:[...o.wantCards],wantCards:[...o.giveCards],giveCash:o.wantCash,wantCash:o.giveCash};
 if(o.type==='partnership')return {type:'partnership',to:o.from,ownCompany:o.otherCompany,otherCompany:o.ownCompany};
 return {type:o.type,to:o.from,buyer:o.buyer,seller:o.seller,company:o.company,price:o.price,...(o.type==='shares'?{shares:o.shares}:o.type==='merger'?{parent:o.parent}:{})};
}
export function counterOffer(s,id,terms){
 const g=dealGuard(s);if(!g.ok)return g;
 const o=g.v.offers.find(x=>x.id===id&&x.status==='pending'&&x.to===g.p.idx&&s.turn<x.expiresTurn);
 if(!o||terms.to!==o.from||terms.type!==o.type)return dealFail('Counteroffer must address the original sender and deal type.');
 const r=proposeOffer(s,terms);if(!r.ok)return r;
 o.status='countered';o.resolvedTurn=s.turn;o.counterId=r.offer.id;
 r.offer.counterTo=id;dealReceipt(s,'countered','Counteroffer sent.',{offer:id,counter:r.offer.id});return r;
}
export function dividendLimit(s,id){
 const x=dealCompany(s,id),f=financeFor(s,id);
 if(!getStrategy(s)?.enabled||!x?.e||!f||(governanceEnabled(s)&&!corporateRecord(s,id))||x.e.payables||f.loan?.remaining||f.investor?.owed)return 0;
 const reserve=Math.max(150,cycleProjection(x.c,s).expenses*2);
 const earned=companyOperatingProfit(x.e)+innovationRoyaltyNet(s,id)-x.e.totals.hiring-x.e.totals.reinvestment-f.externalPaid-f.dividends-(governanceEnabled(s)?corporateRecord(s,id)?.setupSpent||0:0);
 return Math.max(0,Math.min(x.e.cash-reserve,earned));
}
export function transferCapital(s,id,kind,amount){
 const g=ownedDealCompany(s,id);if(!g.ok)return g;
 if(!moneyOK(amount)||amount<1||!financeFor(s,id))return dealFail('Enter a valid whole FC amount.');
 const idx=g.p.idx;
 if(kind==='deposit'){
  if(walletBalance(s,idx)<amount)return dealFail('Insufficient deal-wallet cash.');
  const f=mutableFinance(g.v,id);g.v.wallets[idx]-=amount;f.contributed+=amount;recordStrategyCash(g.c,s.turn,'capital','Owner capital contribution',amount);
 }else if(kind==='dividend'){
  if(amount>dividendLimit(s,id))return dealFail('Dividend exceeds earned surplus, reserve or debt restrictions.');
  const f=mutableFinance(g.v,id);distributeCorporateDividend(s,id,amount);f.dividends+=amount;recordStrategyCash(g.c,s.turn,'dividend','Owner dividend',-amount);
 }else return dealFail('Unknown transfer.');
 dealReceipt(s,kind,kind==='deposit'?'Owner contributed capital.':'Owner withdrew earned dividend.',{company:id,owner:idx,amount});
 return dealOK('Capital transfer completed.');
}
export function loanQuote(s,id,amount){
 const x=dealCompany(s,id),f=financeFor(s,id);
 if(!getStrategy(s)?.enabled||!x?.e||!f||!LOAN_AMOUNTS.includes(amount))return dealFail('Loan unavailable.');
 if(f.loan?.remaining)return dealFail('Repay the existing loan first.');
 if(amount>400&&x.e.stage<2)return dealFail('FC 600 requires stage 2 or higher.');
 const total=Math.ceil(amount*115/100),installment=Math.ceil(total/6);
 return dealOK('Fixed-term loan available.',{amount,total,installment});
}
export function investorQuote(s,id,amount){
 const x=dealCompany(s,id),f=financeFor(s,id);
 if(!getStrategy(s)?.enabled||!x?.e||!f||!INVESTOR_AMOUNTS.includes(amount))return dealFail('Investor unavailable.');
 if(f.investor)return dealFail('Buy out the existing investor first.');
 if(companyViability(x.c).score<70)return dealFail('Investor requires founding viability of at least 70.');
 if(amount===600&&x.e.stage<2)return dealFail('FC 600 requires stage 2 or higher.');
 return dealOK('Minority investor available.',{amount,share:20,buyback:amount*1.5});
}
export function takeFinancing(s,id,kind,amount){
 const g=ownedDealCompany(s,id);if(!g.ok)return g;
 const q=kind==='loan'?loanQuote(s,id,amount):kind==='investor'?investorQuote(s,id,amount):dealFail('Unknown financing option.');
 if(!q.ok)return q;
 const f=mutableFinance(g.v,id);
 if(kind==='loan')f.loan={principal:amount,remaining:q.total,installment:q.installment,arrears:0};
 else f.investor={amount,share:q.share,buyback:q.buyback,owed:0,paid:0};
 g.v.totals.externalFunding+=amount;recordStrategyCash(g.c,s.turn,kind,kind==='loan'?'Loan proceeds':'Investor capital',amount);
 dealReceipt(s,kind,kind==='loan'?'Loan funded.':'Minority investment funded.',{company:id,owner:g.p.idx,amount});
 return dealOK('Funding received.');
}
export function repayFinancing(s,id,kind,amount){
 const g=ownedDealCompany(s,id);if(!g.ok)return g;
 const f=financeFor(s,id);if(!f||g.e.payables)return dealFail('Pay operating expenses first.');
 if(kind==='loan'){
  if(!f.loan?.remaining||!moneyOK(amount)||amount<1||amount>f.loan.remaining||amount>g.e.cash)return dealFail('Repayment exceeds debt or available cash.');
  f.loan.remaining-=amount;f.loan.arrears=Math.max(0,f.loan.arrears-amount);
 }else if(kind==='buyback'){
  if(!f.investor)return dealFail('No investor to buy out.');
  const price=f.investor.buyback+f.investor.owed;
  if(amount!==price||g.e.cash<price||f.loan?.arrears)return dealFail('Buyback requires full price and no overdue loan installment.');
  f.investor=null;
 }else return dealFail('Unknown repayment.');
 f.externalPaid+=amount;g.v.totals.externalPaid+=amount;recordStrategyCash(g.c,s.turn,kind,kind==='loan'?'Early loan repayment':'Investor buyback',-amount);
 dealReceipt(s,kind,'Financing obligation paid.',{company:id,owner:g.p.idx,amount});
 return dealOK('Payment completed.');
}
/** Pure projected cash allocation. Operating expenses are always first. */
export function financeProjection(s,c,profit,cash,payables){
 const base={loanDue:0,loanPaid:0,loanRemaining:0,loanArrears:0,investorDue:0,investorPaid:0,investorOwed:0,closingCash:cash};
 if(!getStrategy(s)?.enabled)return base;
 const f=financeFor(s,c.id);if(!f)return base;
 const l=f.loan,i=f.investor;
 const loanDue=l?Math.min(l.remaining,l.arrears+l.installment):0,loanPaid=payables?0:Math.min(cash,loanDue);
 const investorDue=i?i.owed+Math.floor(Math.max(0,profit)*i.share/100):0;
 const investorPaid=payables?0:Math.min(cash-loanPaid,investorDue);
 return {loanDue,loanPaid,loanRemaining:(l?.remaining||0)-loanPaid,loanArrears:loanDue-loanPaid,investorDue,investorPaid,investorOwed:investorDue-investorPaid,closingCash:cash-loanPaid-investorPaid};
}
/** Called only after settlement's turn guard and operating cash allocation. */
export function applyCycleFinance(s,c,fcast){
 const v=getStrategy(s);if(!v?.enabled||!Object.hasOwn(v.finance,c.id))return;
 const f=financeFor(s,c.id);if(!f)return;
 if(f.loan){f.loan.remaining=fcast.loanRemaining;f.loan.arrears=fcast.loanArrears}
 if(f.investor){f.investor.owed=fcast.investorOwed;f.investor.paid+=fcast.investorPaid}
 const paid=fcast.loanPaid+fcast.investorPaid;
 if(paid){f.externalPaid+=paid;v.totals.externalPaid+=paid;dealReceipt(s,'cycle-finance','Scheduled financing payments.',{company:c.id,loanPaid:fcast.loanPaid,investorPaid:fcast.investorPaid,amount:paid})}
}
