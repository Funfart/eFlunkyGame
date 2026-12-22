/** Corporate AI uses the same board, share, acquisition and investment actions as people. */
import {CARDS} from './data.mjs';
import {getEconomy,cycleProjection} from './economy.mjs';
import {governanceEnabled,corporateRecord,corporateChildren,corporateLinked,boardActive,corporateQuote,governanceMotion,proposeMotion,castCorporateVote,executeCorporate,appointLeader,corporateSharePrice,govFind} from './governance.mjs';
import {getStrategy,walletBalance,companyValuation,proposeOffer} from './strategy.mjs';
import {companyViability} from './viability.mjs';
export function aiCorporateOfferDecision(s,o){
 const p=s.players[s.active],x=govFind(s,o.company),r=corporateRecord(s,o.company);
 if(!x?.e||!r)return 'decline';
 if(o.type==='shares'){
  const fair=(corporateSharePrice(s,o.company)||1)*o.shares;
  return p.idx===o.seller?o.price>=fair?'accept':'decline':o.price<=fair&&walletBalance(s,p.idx)>=o.price+100&&cycleProjection(x.c,s).profit>0?'accept':'decline';
 }
 if(o.type==='merger'){
  const fair=Math.ceil((companyValuation(s,o.company)||0)*r.shares[o.seller]/100);
  return p.idx===o.seller?o.price>=fair&&p.companies.length>1?'accept':'decline':o.price<=fair&&walletBalance(s,p.idx)>=o.price+150&&companyViability(x.c).viable?'accept':'decline';
 }
 return 'decline';
}
export function aiCorporateVotes(s){
 if(!governanceEnabled(s)||s.players[s.active].controller!=='computer')return;
 for(const m of s.governance.motions.filter(m=>m.status==='pending'&&s.turn<m.closeTurn)){
  const p=s.players[s.active];if(!m.shares[p.idx]||Object.hasOwn(m.votes,p.idx))continue;
  const q=corporateQuote(s,m.company,m.action,m.target);castCorporateVote(s,m.id,q.ok);
 }
}
function aiCorporateAuthorize(s,id,action,target=''){
 if(!boardActive(s,id))return true;
 const motion=governanceMotion(s,id,action,target);
 return motion?motion.status==='approved':proposeMotion(s,id,action,target).motion?.status==='approved';
}
export function aiCorporateEnd(s){
 if(!governanceEnabled(s)||s.players[s.active].controller!=='computer')return null;
 const p=s.players[s.active],v=getStrategy(s);aiCorporateVotes(s);
 for(const c of p.companies){
  const e=getEconomy(c),r=corporateRecord(s,c.id);if(!e||!r)continue;
  const forecast=cycleProjection(c,s),reserve=Math.max(200,forecast.expenses*2);
  if(e.cash>=reserve+25&&forecast.profit>0){
   const founding=c.cards.team;
   if(!r.appointments.some(a=>a.cardId===founding))appointLeader(s,c.id,founding);
   // Preserve at least one portfolio leadership card; only spend surplus.
   const allTeam=p.cards.filter(id=>CARDS[id]?.cat==='team');
   const available=allTeam.filter(id=>allTeam.some(other=>other!==id&&CARDS[id].title===CARDS[other].title));
   if(available.length>0){
    const candidate=available.find(id=>CARDS[id].title==='Board of Directors'&&!boardActive(s,c.id))||available.find(id=>!r.appointments.some(a=>a.role===CARDS[id].title&&a.active));
    if(candidate)appointLeader(s,c.id,candidate);
   }
  }
  if(corporateQuote(s,c.id,'ipo').ok&&aiCorporateAuthorize(s,c.id,'ipo'))executeCorporate(s,c.id,'ipo');
  if(e.cash>=reserve+180&&corporateQuote(s,c.id,'franchise').ok&&aiCorporateAuthorize(s,c.id,'franchise'))executeCorporate(s,c.id,'franchise');
  // Do not tie up every operating company: retain at least one independent business for v0.5 acquisitions.
  if(p.companies.length>=3&&corporateChildren(s,c.id).length===0){
   const child=p.companies.find(y=>corporateQuote(s,c.id,'subsidiary',y.id).ok);
   if(child&&aiCorporateAuthorize(s,c.id,'subsidiary',child.id))executeCorporate(s,c.id,'subsidiary',child.id);
  }
 }
 const pending=v.offers.filter(o=>o.from===p.idx&&o.status==='pending'&&o.expiresTurn>s.turn);
 if(pending.length>=2||s.players.length===1)return null;
 // Try at most one corporate proposal per turn, after existing turn management.
 for(const rival of s.players.filter(r=>r!==p))for(const c of rival.companies){
  const r=corporateRecord(s,c.id),price=corporateSharePrice(s,c.id);
  if(!r||!price||!companyViability(c).viable||cycleProjection(c,s).profit<=0)continue;
  const own=r.shares[p.idx]||0,shares=5,total=price*shares;
  if(own<10&&r.shares[rival.idx]>=56&&walletBalance(s,p.idx)>=total+150){
   const q=proposeOffer(s,{type:'shares',to:rival.idx,buyer:p.idx,seller:rival.idx,company:c.id,shares,price:total});if(q.ok)return q;
  }
  if(rival.companies.length>1&&!corporateLinked(s,c.id)){
   const parent=p.companies.find(y=>corporateQuote(s,y.id,'merger',c.id).ok),cost=Math.ceil(companyValuation(s,c.id)*r.shares[rival.idx]/100);
   if(parent&&walletBalance(s,p.idx)>=cost+150&&aiCorporateAuthorize(s,parent.id,'merger',c.id)){
    const q=proposeOffer(s,{type:'merger',to:rival.idx,buyer:p.idx,seller:rival.idx,company:c.id,parent:parent.id,price:cost});if(q.ok)return q;
   }
  }
 }
 return null;
}
