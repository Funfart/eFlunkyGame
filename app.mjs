import {initializeNetworking,networkingEnabled,contactCards,getNetworking} from './networking.mjs';
import {initializeRivalry,rivalryEnabled,getRivalry,rivalryRecord,rivalImpact,campaignActive,campaignQuote,startCampaign,stopCampaign,homeBase,HOME_BASES} from './rivalry.mjs';
import {initializeSupply,supplyEnabled,supplyRecord,activateSupply,configureSupply,facilityQuote,upgradeFacility,SUPPLIERS,SUPPLY_CHANNELS,SUPPLY_FREIGHT,SUPPLY_FACILITIES} from './supply.mjs';
import {initializeInnovation,innovationEnabled,getInnovation,innovationRecord,innovationQuote,executeInnovation,innovationImpact,patentRegistry,proposeLicense,respondLicense} from './innovation.mjs';
import {initializeExchange,exchangeEnabled,getExchange,stockListing,stockQuote,placeStockOrder,cancelStockOrder,stockSellable,investorPortfolio,stockTenderQuote,launchStockTender,respondStockTender,stockBuybackQuote} from './exchange.mjs';
import {advanceGovernance,initializeGovernance,getGovernance,governanceEnabled,corporateRecord,corporateChildren,corporateSharePrice,controlValuation,corporateImpact,corporateQuote,boardActive,governanceMotion,proposeMotion,castCorporateVote,executeCorporate,appointLeader,changeLeader,govFind,GOV_ROLES} from './governance.mjs';
import {CATEGORIES as CAT, REQUIRED, PLAYERS, NODES, DECKS, CARDS} from './data.mjs';
import {newGame,current,roll,choosePawn,validPaths,validSteps,moveTo,chooseHub,selectCard,ready,createCompany,nextTurn,note} from './engine.mjs';
import {evaluateViability, companyViability, bestOwnedPortfolio, getDraftStaff, staffAssessment, goalCount, VIABLE_THRESHOLD} from './viability.mjs';
import {initializeGameEconomies,getEconomy,COMPANY_STAGES,INVESTMENTS,HIRE_COST,canManageCompany,playerEconomySummary,cycleProjection,companyOperatingProfit,companyCapacity,companyEmployees,companyActiveEmployees,employeeProjection,investmentQuote,expansionQuote,hiringQuote,hireEmployee,changeEmployeeStatus,investInCompany,expandCompany} from './economy.mjs';
import {initializeMovement,CLOCKWISE_EDGES} from './movement.mjs';
import {initializeMarket,getMarket,MARKET_CYCLES,MARKET_INDUSTRIES,MARKET_CUSTOMERS,marketImpact} from './market.mjs';
import {initializeControllers,isComputer,aiStep} from './ai.mjs';
import {initializeStrategy,getStrategy,walletBalance,companyFinance,companyValuation,activePartnerships,partnershipQuote,proposeOffer,respondOffer,counterTerms,counterOffer,dividendLimit,transferCapital,loanQuote,investorQuote,takeFinancing,repayFinancing,LOAN_AMOUNTS,INVESTOR_AMOUNTS} from './strategy.mjs';
const $=q=>document.querySelector(q);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KEY='theeflunky-prototype-v1';let s;
try{const saved=JSON.parse(localStorage.getItem(KEY));if(saved?.version===1&&saved.players?.length&&saved.players.every(p=>p.pawns.every(id=>NODES[id])&&p.cards.every(id=>CARDS[id]))&&saved.decks&&saved.players[saved.active])s=saved}catch{}
if(!s){s=newGame(2,1,[],Math.random,'classic',{networking:true,rivalry:true});note(s,'The playtest has begun. Roll the dice to build your first company.')}
initializeGameEconomies(s);initializeMovement(s);initializeMarket(s);initializeControllers(s);initializeStrategy(s);initializeGovernance(s);initializeExchange(s);initializeInnovation(s);initializeSupply(s);initializeNetworking(s);initializeRivalry(s);advanceGovernance(s);
let mode='destination',toastTimer,opsTab='overview',opsCompanyId=null,aiTimer=null,marketTab='industry',strategyTab='offers',dealCompanyId=null;
const dialog=$('#modal'),modal=$('#modalContent'),portfolioDialog=$('#portfolioDialog');
let boardTheme='modern',previousVisual=null,rewardTimer=null;
function save(){try{localStorage.setItem(KEY,JSON.stringify(s));$('#saveStatus').textContent='Saved on this device'}catch{$('#saveStatus').textContent='Device save unavailable'}}
function toast(msg){const notice=dialog.open&&$('#modalNotice');if(notice){notice.textContent=msg;if(!reducedMotion())notice.animate?.([{opacity:0,transform:'translateY(-5px)'},{opacity:1,transform:'translateY(0)'}],{duration:230,easing:'ease-out'})}const el=$('#toast');el.textContent=msg;el.classList.add('toast-visible');if(!reducedMotion())el.animate?.([{transform:'translate(-50%,8px)',opacity:.4},{transform:'translate(-50%,0)',opacity:1}],{duration:180,easing:'ease-out'});clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('toast-visible'),2500)}
function cardProgress(p){return REQUIRED.filter(k=>p.cards.some(id=>CARDS[id].cat===k)).length}
const mark=k=>'<span class="deck-mark" style="--dc:'+CAT[k].color+'">'+CAT[k].symbol+'</span>';
function homeArt(level){
 const windows=n=>Array.from({length:n},()=>'<i></i>').join('');
 return '<span class="base-art base-'+level+'" aria-hidden="true"><span class="base-building"><span class="base-roof"></span><span class="base-windows">'+windows([0,0,4,9,12,16][level]||0)+'</span><span class="base-door"></span></span></span>';
}
function renderBases(){
 const spots=[[16.5,29.4],[83.5,29.4],[83.5,84.2],[16.5,84.2]];
 $('#baseMarkers').innerHTML=s.players.map(p=>{const b=homeBase(p),[x,y]=spots[p.idx];return '<div class="map-base" style="left:'+x+'%;top:'+y+'%;--pc:'+PLAYERS[p.idx].color+'" aria-hidden="true">'+homeArt(b.level)+'</div>'}).join('');
 for(let i=0;i<4;i++){const district=$('#district-'+i);if(s.players.some(p=>p.idx===i))district.classList.add('has-base');else district.classList.remove('has-base')}
 $('#homeBases').innerHTML=s.players.map(p=>{const b=homeBase(p);return '<button class="home-base-tile" id="base-'+p.idx+'" data-base="'+p.idx+'" style="--pc:'+PLAYERS[p.idx].color+'" title="'+esc(p.name+' · '+b.name)+'">'+homeArt(b.level)+'<span><b>'+esc(p.name)+'</b><small>'+esc(b.name)+'</small></span></button>'}).join('');
}
function renderPlayers(){
 $('#roundLabel').textContent='ROUND '+(Math.floor((s.turn-1)/s.players.length)+1);
 $('#gameGoal').textContent='Goal: '+s.target+' '+(s.goalMode==='viable'?'viable ':'')+(s.target===1?'company':'companies')+(s.goalMode==='viable'?' (70+)':'');
 $('#players').innerHTML=s.players.map((p,i)=>'<div class="player-row '+(i===s.active?'active':'')+'" style="--pc:'+PLAYERS[p.idx].color+'"><div class="player-avatar">'+esc(p.name.slice(0,1).toUpperCase())+'</div><div class="player-info"><strong>'+esc(p.name)+(s.winner===p.idx?' ★':'')+'</strong><small>'+ (isComputer(p)?'CPU · ':'Human · ')+(i===s.active?'Active player':cardProgress(p)+'/5 categories')+'</small><small>'+contactCards(s,p.idx).length+' contacts'+((p.bustCompanies||[]).length?' · '+p.bustCompanies.length+' closed':'')+'</small><div class="mini-progress">'+REQUIRED.map(k=>'<i class="'+(p.cards.some(id=>CARDS[id].cat===k)?'filled':'')+'"></i>').join('')+'</div></div><div class="player-company"><b>'+p.companies.length+'</b><small>'+ (p.companies.length===1?'Company':'Companies')+'</small>'+'<small class="viable-count">'+goalCount(s,p)+(s.goalMode==='viable'?' viable active':' active founded')+'</small>'+'</div></div>').join('');
 const economyTotal=playerEconomySummary(current(s));
 $('#economySummary').innerHTML='<div><small>Company cash</small><strong>'+formatFC(economyTotal.cash)+'</strong></div><div><small>Unpaid expenses</small><strong>'+formatFC(economyTotal.payables)+'</strong></div>';
 const strategy=getStrategy(s),incoming=strategy?.offers.filter(o=>o.to===current(s).idx&&o.status==='pending'&&o.expiresTurn>s.turn).length||0;
 $('#dealSummary').innerHTML=strategy?.enabled?'<strong>'+formatFC(walletBalance(s,current(s).idx))+'</strong><small>Deal wallet · '+incoming+' incoming</small>':'<small>Strategy disabled</small>';
 const m=getMarket(s);
 $('#marketSummary').innerHTML=m?.enabled?'<div><span>MARKET · ROUND '+m.round+'</span><strong>'+esc(MARKET_CYCLES[m.cycle].name)+'</strong></div><small>'+esc(m.event?m.event.name+' · '+(m.event.target||'All businesses'):'Market opening · neutral demand')+'</small>':'<div><span>MARKET</span><strong>Static economy</strong></div><small>View market settings</small>';
 $('#decks').innerHTML=[...REQUIRED,'work'].map(k=>'<button class="deck-row" data-library="'+k+'">'+mark(k)+'<span class="deck-name">'+CAT[k].name+'</span><b class="deck-count">'+s.decks[k].length+'</b></button>').join('');
}
const coord=(n)=>'left:'+(n.x/1780*100)+'%;top:'+(n.y/2048*100)+'%;';
function showRoute(path){
 const layer=$('#routes');layer.replaceChildren();
 if(!path||path.length<2)return;
 const r=$('#board').getBoundingClientRect();
 for(let i=1;i<path.length;i++){
  const a=NODES[path[i-1]],b=NODES[path[i]],x=a.x/1780*r.width,y=a.y/2048*r.height,dx=(b.x-a.x)/1780*r.width,dy=(b.y-a.y)/2048*r.height;
  const line=document.createElement('div');line.className='route-line';line.style.cssText='left:'+x+'px;top:'+y+'px;width:'+Math.hypot(dx,dy)+'px;transform:rotate('+Math.atan2(dy,dx)+'rad)';layer.append(line);
 }
}
function renderTracks(){
 const layer=$('#tracks'),r=$('#board').getBoundingClientRect();layer.replaceChildren();
 if(!r.width||!r.height)return;
 const seen=new Set();
 for(const n of Object.values(NODES))for(const id of n.edges){
  const key=[n.id,id].sort().join(':');if(seen.has(key))continue;seen.add(key);
  const b=NODES[id],dx=(b.x-n.x)/1780*r.width,dy=(b.y-n.y)/2048*r.height;
  const forward=CLOCKWISE_EDGES[n.id].includes(id),back=CLOCKWISE_EDGES[id].includes(n.id),line=document.createElement('div');
  line.className='track-line';line.dataset.arrow=forward&&back?'↔':forward?'›':'‹';
  line.style.cssText='left:'+n.x/1780*r.width+'px;top:'+n.y/2048*r.height+'px;width:'+Math.hypot(dx,dy)+'px;transform:rotate('+Math.atan2(dy,dx)+'rad)';
  layer.append(line);
 }
}
function renderBoard(){
 const p=current(s);const paths=validPaths(s),steps=mode==='step'?validSteps(s):[];
 const valid=new Set(mode==='step'?steps:paths.keys()),currentNode=p.pawns[s.selected];
 $('#nodes').innerHTML=Object.values(NODES).map(n=>{
  const cat=CAT[n.type],canMove=valid.has(n.id)&&!isComputer(p),special=['start','home','return'].includes(n.type),label=n.type==='hub'?(boardTheme==='modern'?'WILD':'ANY'):n.type==='start'?'START':n.type==='home'?'HOME':n.type==='return'?'RESET':cat.label;
  const base=n.type==='start'||n.type==='home'?PLAYERS[Math.round(Number(n.id.slice(1))/8)%4].color:cat.color;
  const icon=n.type==='start'?'⚑':n.type==='home'?'•':n.type==='return'?'↩':cat.symbol||'•';
  return '<button class="board-node '+n.type+(canMove?' reachable':'')+(n.id===currentNode?' current':'')+'" data-node="'+n.id+'" style="'+coord(n)+'--dc:'+base+';--pc:'+PLAYERS[p.idx].color+'" '+(canMove?'':'disabled')+' aria-label="'+esc(cat.name+(canMove?', valid landing space':''))+'" title="'+esc(cat.name+(canMove?' — move here':''))+'">'+'<span class="node-icon">'+icon+'</span>'+(label?'<span class="'+(special?'start-label':'')+'">'+label+'</span>':'')+'</button>';
 }).join('');
 const occupants={};s.players.forEach((player,i)=>player.pawns.forEach((id,j)=>(occupants[id]??=[]).push({i,j,player})));
 $('#pawns').innerHTML=Object.entries(occupants).map(([id,list])=>'<div class="pawn-group '+(list.length===1?'single':'')+'" style="'+coord(NODES[id])+'">'+list.map(({i,j,player})=>{
  const active=i===s.active,can=active&&!isComputer(player)&&['roll','move'].includes(s.phase)&&s.path.length<=1;
  return '<button '+(can?'':'disabled')+' class="pawn '+(active&&j===s.selected?'selected':'')+'" style="--pc:'+PLAYERS[player.idx].color+'" data-token="'+player.idx+'-'+j+'" data-pawn="'+j+'" title="'+esc(player.name+' — Flunky '+(j+1))+'" aria-label="'+esc(player.name+' Flunky '+(j+1))+'">'+(j+1)+'</button>';
 }).join('')+'</div>').join('');
 $('#nodes').querySelectorAll('.reachable').forEach(el=>{
  const id=el.dataset.node;
  const preview=()=>showRoute(mode==='step'?[currentNode,id]:paths.get(id));
  el.onmouseenter=preview;el.onfocus=preview;
  el.onmouseleave=()=>showRoute(s.path);el.onblur=()=>showRoute(s.path);
 });
 renderTracks();showRoute(s.path);
 let hint=s.phase==='move'?(mode==='step'?'Follow clockwise arrows; choose a branch at junctions.':'Choose a clockwise reachable destination.'):s.phase==='hub'?'Opportunity! Choose a deck.':s.phase==='end'?'Landing resolved. Review your portfolio.':'Select a Flunky and roll the dice.';
 $('#boardHint').textContent=hint;
}
const dots={1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};
const die=n=>n?'<div class="dice" aria-label="Die: '+n+'">'+Array.from({length:9},(_,i)=>'<i class="die-dot '+(dots[n].includes(i)?'on':'')+'"></i>').join('')+'</div>':'<div class="dice unknown" aria-label="Not rolled">?</div>';
function renderTurn(){
 const p=current(s),pc=PLAYERS[p.idx].color,dice=s.dice||[null,null];
 const phaseText={roll:'Select any of your three Flunkies, then roll both dice.',move:s.remaining+' space'+(s.remaining===1?'':'s')+' remaining. Follow clockwise; switch routes at junctions.',hub:'Pick a deck to draw your opportunity card.',end:ready(p)?'Your portfolio is ready. Review its viability or establish your company.':'Review your new cards, then end your turn.'};
 const total=s.dice?s.dice[0]+s.dice[1]:'—';
 let action='';
 if(s.phase==='roll')action='<button class="primary" id="roll">Roll 2 dice</button>';
 if(s.phase==='move')action='<div class="mode-toggle"><button data-mode="destination" class="'+(mode==='destination'?'on':'')+'">Choose destination</button><button data-mode="step" class="'+(mode==='step'?'on':'')+'">Step by step</button></div><p class="mode-hint">'+(mode==='destination'?'Clockwise destinations are exactly '+s.remaining+' moves away. Hover or focus for the route.':'Move one space at a time through the highlighted circles. Choose a branch at intersections. No backtracking.')+'</p>';
 if(s.phase==='hub')action='<div class="hub-grid">'+[...REQUIRED,'work'].map(k=>'<button data-hub="'+k+'" '+(!s.decks[k].length?'disabled':'')+'>'+mark(k)+CAT[k].short+'</button>').join('')+'</div>'+(!Object.values(s.decks).some(a=>a.length)?'<button class="secondary" id="skipHub">No cards left — continue</button>':'');
 if(s.phase==='end')action=(s.lastDraw?'<div class="draw-notice">Card collected<b>'+esc(CARDS[s.lastDraw].title)+'</b><button class="text-btn" data-card="'+s.lastDraw+'">Inspect card</button></div>':'')+'<button class="primary" id="endTurn">'+(ready(p)?'End turn without launching':'End turn')+'</button>';
 if(isComputer(p))action='<div class="cpu-status"><strong>Computer player · '+(s.aiPaused?'Paused':'Playing automatically')+'</strong><p>'+esc(phaseText[s.phase])+'</p><div class="cpu-actions"><button class="primary" id="aiToggle">'+(s.aiPaused?'Resume AI':'Pause AI')+'</button><button class="secondary" id="aiSingle" '+(!s.aiPaused?'disabled':'')+'>Next AI action</button></div></div>';
 if(s.phase==='move'&&s.legacyMove)action+='<p class="mode-hint">Finishing your saved pre-v0.4 move; clockwise rules start next turn.</p>';
 if(['roll','end'].includes(s.phase)&&p.companies.some(c=>rivalryRecord(s,c.id).distress))action+='<div class="rival-warning"><b>Business at risk</b><small>Rescue an insolvent company before its next cycle.</small><button class="secondary" id="rivalryBtn">Review competition</button></div>';
 if(s.phase==='end'&&p.companies.length)action+='<p class="mode-hint">Ending your turn runs an operating cycle for your companies.</p>';
 $('#turnPanel').innerHTML='<div class="turn-top"><span class="meta">TURN '+s.turn+'</span><span class="meta">'+(s.players.length===1?'SOLO PLAYTEST':s.players.length+' PLAYERS')+'</span></div><div style="--pc:'+pc+'"><div class="active-name">'+esc(p.name)+'’s turn</div><p class="turn-status">'+phaseText[s.phase]+'</p><div class="dice-box">'+die(dice[0])+die(dice[1])+'<div class="roll-total"><b>'+total+'</b><small>TOTAL</small></div></div><div class="flunkies-label"><b>Your Flunkies</b><span>'+(s.phase==='move'?s.remaining+' left':'Select one')+'</span></div><div class="flunkies">'+p.pawns.map((id,j)=>'<button class="flunky-btn '+(s.selected===j?'selected':'')+'" data-pawn="'+j+'" '+(isComputer(p)||!['roll','move'].includes(s.phase)||s.path.length>1?'disabled':'')+'><span class="flunky-icon">'+(j+1)+'</span>Flunky '+(j+1)+'</button>').join('')+'</div>'+action+'</div>';
 $('#activity').innerHTML=s.log.length?s.log.slice(0,5).map(logHTML).join(''):'<p class="empty-log">Your game activity will appear here.</p>';
}
const logHTML=l=>'<div class="log-entry"><small>T'+l.turn+'</small><span>'+esc(l.text)+'</span></div>';
function renderPortfolio(){
 const p=current(s),color=PLAYERS[p.idx].color,progress=cardProgress(p),assessment=evaluateViability(p.selection,getDraftStaff(p));
 $('#hudCount').textContent=progress+'/5';$('#quickCount').textContent=progress+'/5';
 $('#portfolioLabel').style.setProperty('--pc',color);
 $('#portfolioLabel').textContent=p.name+'’s portfolio';
 $('#portfolioProgress').innerHTML='<div style="--pc:'+color+'"><div class="progress-label"><strong>'+progress+' / 5</strong> categories collected</div><div class="progress-track">'+REQUIRED.map(k=>'<i class="'+(p.cards.some(id=>CARDS[id].cat===k)?'filled':'')+'"></i>').join('')+'</div></div>';
 $('#slots').innerHTML=REQUIRED.map((k,i)=>{
  const card=CARDS[p.selection[k]],options=p.cards.filter(id=>CARDS[id].cat===k);
  return card?'<div class="slot filled" style="--dc:'+CAT[k].color+'"><div class="slot-top">'+mark(k)+CAT[k].short+'</div><div class="slot-title">'+esc(card.title)+'</div>'+(options.length>1?'<select class="slot-select" data-select="'+k+'" aria-label="Choose '+CAT[k].name+' card">'+options.map(id=>'<option value="'+id+'" '+(id===card.id?'selected':'')+'>'+esc(CARDS[id].title)+'</option>').join('')+'</select>':'<button class="card-view" data-card="'+card.id+'">Inspect card</button>')+'<span class="plus">'+(i===4?'=':'+')+'</span></div>':'<div class="slot empty">'+mark(k)+'<div class="slot-top">'+CAT[k].short+'</div><small>'+CAT[k].desc+'</small><span class="plus">'+(i===4?'=':'+')+'</span></div>';
 }).join('')+'<div class="slot company-slot '+(ready(p)?'available':'')+'"><div class="slot-viability '+assessment.tone+'"><span>VIABILITY</span><strong>'+(assessment.score===null?'—':assessment.score)+'<small>/100</small></strong></div><h3>'+esc(assessment.score===null?'Starter company':assessment.tier)+'</h3><small>'+(ready(p)?(assessment.viable?'Viability threshold met':'Complete · below '+VIABLE_THRESHOLD):(5-progress)+' part'+(5-progress===1?'':'s')+' remaining')+'</small><button class="primary" id="launch" '+(ready(p)&&s.phase==='end'&&!isComputer(p)?'':'disabled')+'>Establish company</button></div>';
}
function cancelAI(){if(aiTimer!==null){clearTimeout(aiTimer);aiTimer=null}}
function scheduleAI(){
 cancelAI();
 if(!isComputer(current(s))||s.aiPaused||dialog.open||portfolioDialog.open||document.hidden)return;
 aiTimer=setTimeout(()=>{aiTimer=null;if(!dialog.open&&!portfolioDialog.open&&!document.hidden&&!s.aiPaused&&isComputer(current(s)))performAI()},650);
}
function performAI(){
 if(!isComputer(current(s))||dialog.open||portfolioDialog.open)return;
 const oldWinner=s.winner,r=aiStep(s);
 if(!r.ok){s.aiPaused=true;toast(r.reason||'Computer play paused.')}
 else if(oldWinner===null&&s.winner!==null){s.aiPaused=true;toast('Game goal reached! Resume AI to continue.')}
 render();
}
function visualSnapshot(){return {game:s,turn:s.turn,activeIdx:current(s).idx,selected:s.selected,pawns:s.players.map(p=>({idx:p.idx,nodes:[...p.pawns]})),dice:s.dice?.join(',')||'',draw:s.lastDraw,companies:s.players.reduce((n,p)=>n+p.companies.length,0),winner:s.winner,path:[...s.path],contacts:getNetworking(s)?.exchanges.length||0,rivalSeq:getRivalry(s)?.sequence||0,bases:s.players.map(p=>({idx:p.idx,...homeBase(p)}))}}
function reducedMotion(){return window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches===true}
function rewardEffect(title,subtitle,card=null){
 const el=$('#rewardFX');el.classList.remove('active');clearTimeout(rewardTimer);
 el.innerHTML='<div class="reward-card" style="--reward:'+(card?CAT[card.cat].color:'#efa43a')+'"><div class="reward-icon">'+(card?CAT[card.cat].symbol:'★')+'</div><small>'+esc(subtitle)+'</small><strong>'+esc(title)+'</strong>'+(card?'<div class="reward-art">'+art(card)+'</div>':'')+'</div>';
 void el.offsetWidth;el.classList.add('active');rewardTimer=setTimeout(()=>el.classList.remove('active'),2150);
}
function renderMotion(old,now){
 if(!old||old.game!==now.game)return;
 if(!reducedMotion()){
  if(now.dice&&now.dice!==old.dice)for(const dieElement of document.querySelectorAll('.dice'))dieElement.animate?.([{transform:'rotate(-16deg) scale(.8)'},{transform:'rotate(13deg) scale(1.07)'},{transform:'rotate(0) scale(1)'}],{duration:370,easing:'ease-out'});
  const board=$('#board').getBoundingClientRect();
  for(const p of now.pawns){
   const oldP=old.pawns.find(x=>x.idx===p.idx);if(!oldP)continue;
   for(let j=0;j<p.nodes.length;j++){
    const from=oldP.nodes[j],to=p.nodes[j],returned=p.idx===now.activeIdx&&j===now.selected&&now.path.at(-1)==='center'&&old.path.join(',')!==now.path.join(',');if(from===to&&!returned)continue;
    let path=now.path.slice(Math.max(0,now.path.lastIndexOf(from)));if(path[0]!==from)path=[from,to];if(path.at(-1)!==to)path.push(to);
    const last=NODES[to],frames=path.map(id=>({transform:'translate('+((NODES[id].x-last.x)/1780*board.width)+'px,'+((NODES[id].y-last.y)/2048*board.height)+'px)'}));
    document.querySelector('[data-token="'+p.idx+'-'+j+'"]')?.animate?.(frames,{duration:Math.min(590,Math.max(170,(path.length-1)*70)),easing:'linear'});
   }
  }
 }
 const event=getRivalry(s)?.events.filter(e=>e.id>old.rivalSeq&&e.type==='bust').at(-1);
 const growth=now.bases.find(b=>b.level>(old.bases.find(x=>x.idx===b.idx)?.level||0)&&b.level>1);
 if(growth&&!reducedMotion())$('#base-'+growth.idx)?.animate?.([{transform:'scale(.9)'},{transform:'scale(1.07)'},{transform:'scale(1)'}],{duration:550,easing:'ease-out'});
 if(event&&now.rivalSeq>old.rivalSeq&&event.type==='bust')rewardEffect(event.name+' closed','BUSINESS BUST');
 else if(now.winner!==null&&old.winner===null)rewardEffect('Company goal reached!','MILESTONE');
 else if(now.companies>old.companies)rewardEffect('Company established!','MILESTONE');
 else if(growth)rewardEffect(growth.name,'HOME BASE UPGRADED');
 else if(now.contacts>old.contacts){if(now.draw){rewardEffect(CARDS[now.draw].title,'CARD COLLECTED + CONTACT',CARDS[now.draw]);}else rewardEffect('New business contact','NETWORKING')}
 else if(now.draw&&(now.draw!==old.draw||now.turn!==old.turn))rewardEffect(CARDS[now.draw].title,'CARD COLLECTED',CARDS[now.draw]);
}
function render(){const now=visualSnapshot();renderPlayers();renderBoard();renderBases();renderTurn();renderPortfolio();renderMotion(previousVisual,now);previousVisual=now;save();scheduleAI()}
function showPortfolio(){cancelAI();if(dialog.open)dialog.close();if(!portfolioDialog.open)portfolioDialog.showModal()}
function closePortfolio(){if(portfolioDialog.open)portfolioDialog.close();scheduleAI()}
function openModal(title,content){cancelAI();if(portfolioDialog.open)portfolioDialog.close();modal.innerHTML='<div class="dialog-head"><h2>'+esc(title)+'</h2><button class="close" data-close aria-label="Close">×</button></div><div id="modalNotice" class="modal-notice" role="status" aria-live="polite"></div><div class="dialog-body">'+content+'</div>';if(!dialog.open)dialog.showModal();dialog.scrollTop=0}
function closeModal(){dialog.close();scheduleAI()}
function art(c){
 const a=c.art;
 const xp=a.x/(1780-a.w)*100,yp=a.y/(2048-a.h)*100;
 return '<div class="art-crop" role="img" aria-label="'+esc(c.title+' original card artwork')+'" style="--ratio:'+a.w+'/'+a.h+';--art:url(assets/'+a.file+'.webp);--bg-size:'+(1780/a.w*100)+'% '+(2048/a.h*100)+'%;--bg-pos:'+xp+'% '+yp+'%"></div>';
}
function inspectCard(id){
 const c=CARDS[id];if(!c)return;
 openModal(c.title,'<div class="card-art-big">'+art(c)+'</div><p><strong>'+CAT[c.cat].name+'</strong>'+(c.industry?' · '+esc(c.industry):'')+'</p><p>'+CAT[c.cat].desc+'. This card uses the supplied physical prototype artwork.</p><button class="secondary" data-close>Back to game</button>');
}
function viewLibrary(cat='product'){
 const c=DECKS[cat],unique=[...new Map(c.map(x=>[x.title,x])).values()];
 openModal('Card library','<div class="category-tabs">'+[...REQUIRED,'work'].map(k=>'<button data-library="'+k+'" class="'+(cat===k?'active':'')+'">'+CAT[k].short+'</button>').join('')+'</div><p>'+c.length+' cards in this physical deck · '+s.decks[cat].length+' remaining in the game. Duplicate printed cards are included in the draw piles.</p><div class="card-gallery">'+unique.map(x=>'<button class="gallery-card" data-card="'+x.id+'">'+art(x)+'<b>'+esc(x.title)+'</b>'+(x.industry?'<small>'+esc(x.industry)+'</small>':'')+'</button>').join('')+'</div>');
}
function summary(company){return '<div class="summary-grid">'+REQUIRED.map(k=>'<div class="summary-item"><small>'+CAT[k].name+'</small><strong>'+esc(CARDS[company.cards[k]].title)+'</strong></div>').join('')+'</div>'}
function idea(c){const x=k=>CARDS[c.cards[k]].title;return 'Company structure: '+x('entity')+'. A '+x('plan')+' business concept offering '+x('product')+' to '+x('customer')+', with '+x('team')+' in leadership.'}
// Viability is always derived from the selected owned cards and the draft
// work contracts. Previewing or optimizing has no effect on movement/decks.
function viabilityReport(result,{compact=false}={}){
 const heading=result.score===null?'Portfolio incomplete':result.tier;
 const state=result.score===null?'Collect all five categories for a final score.':result.viable?'Meets the '+VIABLE_THRESHOLD+'-point simulation threshold.':'Below the '+VIABLE_THRESHOLD+'-point simulation threshold. Founding is still allowed.';
 const bars=result.factors.map(f=>'<div class="viability-factor"><div class="factor-head"><strong>'+esc(f.label)+'</strong><b>'+(f.score===null?'—':f.score)+' / '+f.max+'</b></div><div class="factor-track" role="progressbar" aria-label="'+esc(f.label)+'" aria-valuemin="0" aria-valuemax="'+f.max+'" '+(f.score===null?'aria-valuetext="Pending"':'aria-valuenow="'+f.score+'"')+'><i style="width:'+(f.score===null?0:100*f.score/f.max)+'%"></i></div><p>'+esc(f.reason)+'</p></div>').join('');
 const staff=result.staff.length?'<div class="staff-result"><strong>Assigned work contracts</strong>'+result.staff.map(r=>'<div><span>'+esc(r.title)+' · '+esc(r.reason)+'</span><b>'+(r.counted?'+'+r.points:r.points?'Not counted':'+0')+'</b></div>').join('')+'</div>':'';
 return '<div class="viability-report '+result.tone+' '+(compact?'compact':'')+'"><div class="viability-overview"><div><span class="report-kicker">BUSINESS VIABILITY</span><h3>'+esc(heading)+'</h3><p>'+esc(state)+'</p></div><div class="report-score"><b>'+(result.score===null?'—':result.score)+'</b><span>/100</span></div></div><div class="viability-factors">'+bars+'</div>'+staff+'<p class="score-disclaimer">Fictional playtest scoring, not a prediction of real business success.</p></div>';
}
function closedCompanyDetails(c){
 const e=getEconomy(c),supply=s.supply?.records[c.id],g=s.governance?.records[c.id];
 if(!e)return '';
 return '<details class="record-details"><summary>Archived assets, ownership &amp; ledger</summary><div class="ops-grid">'+opsMoney('Frozen company cash',e.cash)+opsMoney('Lifetime revenue',e.totals.revenue)+opsMoney('Operating profit',companyOperatingProfit(e))+'</div><p>Final stage '+e.stage+' · '+e.cycles+' settled cycles · '+(supply?supply.inputs+' raw / '+supply.inventory+' finished units retained':'No supply inventory')+'</p>'+(g?'<p>Historical shares: '+Object.entries(g.shares).filter(([k,v])=>v>0).map(([idx,n])=>esc(strategyName(Number(idx)))+' '+n).join(', ')+' · Public '+g.publicShares+' · Treasury '+(g.treasuryShares||0)+'</p>':'')+'<h4>Final ledger entries</h4>'+e.ledger.slice(-8).reverse().map(r=>'<div class="log-entry"><small>T'+r.turn+'</small><span>'+esc(r.label)+' · '+formatFC(r.delta)+'</span></div>').join('')+'</details>';
}
function companyRecord(c,expanded=false){
 const evaluated=companyViability(c),matched=CARDS[c.cards.product].industry===CARDS[c.cards.plan].industry;
 return '<div class="company-record">'+(c.bust?'<div class="rival-warning"><b>Closed · '+esc(c.bust.reason)+'</b><small>Turn '+c.bust.turn+' · Unpaid operating bills '+formatFC(c.bust.payables)+' · Loan balance '+formatFC(c.bust.loan)+' · Investor arrears '+formatFC(c.bust.investorOwed)+'</small></div>':'')+'<div class="company-record-head"><h3>'+esc(c.name)+'</h3><span class="record-score '+evaluated.tone+'">'+evaluated.score+'/100 · '+esc(evaluated.tier)+'</span></div><p>'+esc(idea(c))+'</p>'+summary(c)+'<p class="record-result">'+(matched?'Industry match: product and business plan align.':'Cross-industry idea: explain how the offer supports the plan.')+'</p><p><strong>Founding staff:</strong> '+(c.staff.length?esc(c.staff.map(id=>CARDS[id].title).join(', ')):'None assigned')+'</p><details class="record-details" '+(expanded?'open':'')+'><summary>Viability breakdown'+(!c.viability?' (retroactive assessment)':'')+'</summary>'+viabilityReport(evaluated,{compact:true})+'</details>'+(c.bust?closedCompanyDetails(c):'<button class="secondary" data-operations-company="'+esc(c.id)+'">Manage company operations</button>')+'</div>';
}
function draftStaffOptions(p,context){
 const assigned=getDraftStaff(p);
 const available=p.cards.filter(id=>CARDS[id].cat==='work');
 const details=staffAssessment(p.selection.product,available);
 const roleById=Object.fromEntries(details.roles.map(r=>[r.id,r]));
 return available.length?'<div class="staff-options viability-staff">'+available.map(id=>'<label><input type="checkbox" name="staff" data-draft-staff="'+context+'" value="'+id+'" '+(assigned.includes(id)?'checked':'')+'><span>'+esc(CARDS[id].title)+(roleById[id]?' <small>'+esc(roleById[id].reason)+'</small>':'')+'</span></label>').join('')+'</div>':'<p class="muted-text">No staffing cards collected yet. Staffing is optional.</p>';
}
function updateStaffDraft(){
 const p=current(s);
 p.draftStaff=[...modal.querySelectorAll('input[data-draft-staff]:checked')].map(x=>x.value).filter(id=>p.cards.includes(id)&&CARDS[id]?.cat==='work');
 renderPortfolio();save();
}
function labSelectors(p){
 return '<div class="lab-selectors">'+REQUIRED.map(k=>{
  const options=p.cards.filter(id=>CARDS[id].cat===k);
  return '<label><span>'+mark(k)+esc(CAT[k].name)+'</span><select data-lab-select="'+k+'" aria-label="Compare '+esc(CAT[k].name)+'" '+(!options.length?'disabled':'')+'>'+(options.length?options.map(id=>'<option value="'+id+'" '+(id===p.selection[k]?'selected':'')+'>'+esc(CARDS[id].title)+'</option>').join(''):'<option>Not collected yet</option>')+'</select></label>';
 }).join('')+'</div>';
}
function labOptimization(p){
 const best=bestOwnedPortfolio(p,getDraftStaff(p));
 if(!best)return '<p class="muted-text">Collect all five categories to compare complete owned combinations.</p>';
 if(best.delta<=0)return '<div class="optimization"><strong>Best owned combination</strong><p>Your current portfolio already has the highest score available with these staffing choices.</p></div>';
 return '<div class="optimization"><div class="optimization-head"><div><strong>Better owned combination: '+best.evaluation.score+'/100</strong><p>Potential improvement: +'+best.delta+' points</p></div><button class="primary" id="optimizePortfolio">Use combination</button></div><ul>'+best.changes.map(x=>'<li>'+esc(CAT[x.cat].short)+': '+esc(CARDS[x.from].title)+' → <strong>'+esc(CARDS[x.to].title)+'</strong></li>').join('')+'</ul><p class="muted-text">Only portfolio selections change. No cards are spent.</p></div>';
}
function refreshLab({staff=false}={}){
 const p=current(s);
 if(staff)$('#labStaff').innerHTML=draftStaffOptions(p,'lab');
 $('#labReport').innerHTML=viabilityReport(evaluateViability(p.selection,getDraftStaff(p)));
 $('#labOptimization').innerHTML=labOptimization(p);
}
function viabilityLab(){
 const p=current(s);
 openModal('Business viability lab','<p class="lab-intro">Compare your collected cards and optional staff before founding a company. Changing selections never spends cards.</p><h3>Portfolio comparison</h3><div id="labSelectors">'+labSelectors(p)+'</div><h3>Optional staffing preview</h3><p class="muted-text">Up to two distinct matching roles contribute bonus points. You choose which contracts to assign at launch.</p><div id="labStaff">'+draftStaffOptions(p,'lab')+'</div><div id="labReport"></div><div id="labOptimization"></div><div class="dialog-actions"><button class="secondary" data-close>Back to board</button><button class="primary" id="labLaunch" '+(ready(p)&&s.phase==='end'&&!isComputer(p)?'':'disabled')+'>Establish company</button></div>');
 refreshLab();
}
function formatFC(n){return (n<0?'−':'')+'FC '+Math.abs(n).toLocaleString('en-US')}
const opsMoney=(label,n)=>'<div class="ops-metric"><small>'+esc(label)+'</small><strong class="'+(n<0?'ops-loss':'')+'">'+formatFC(n)+'</strong></div>';
function operationDisabled(allowed){return allowed?'':' disabled'}
function operationsDashboard(companyId=opsCompanyId,tab=opsTab){
 const p=current(s),c=p.companies.find(x=>x.id===companyId)||p.companies[0];
 opsTab=['overview','staff','growth','ledger'].includes(tab)?tab:'overview';
 if(!c){opsCompanyId=null;openModal('Company operations','<div class="ops-empty"><h3>No companies founded yet</h3><p>Collect one card from each portfolio category and establish a company. Each new company receives FC 500 to begin operating.</p><button class="primary" data-close>Back to board</button></div>');return}
 opsCompanyId=c.id;
 const e=getEconomy(c),management=canManageCompany(s,c.id)&&!isComputer(p);
 const selector='<label class="ops-selector"><span>Company</span><select data-operations-select aria-label="Choose company">'+p.companies.map(x=>'<option value="'+esc(x.id)+'" '+(x.id===c.id?'selected':'')+'>'+esc(x.name)+'</option>').join('')+'</select></label>';
 if(!e){openModal('Company operations',selector+'<p>This saved operations record is unavailable. It has been preserved without replacement.</p><button class="secondary" data-close>Back to board</button>');return}
 const a=cycleProjection(c,s);
 const tabs='<div class="category-tabs ops-tabs">'+[['overview','Overview'],['staff','Employees'],['growth','Reinvest & grow'],['ledger','Ledger']].map(([key,title])=>'<button data-ops-tab="'+key+'" class="'+(opsTab===key?'active':'')+'">'+title+'</button>').join('')+'</div>';
 const action=(name,label,enabled,extra='')=>'<button class="secondary ops-action" data-ops-action="'+name+'" data-company="'+esc(c.id)+'" '+extra+operationDisabled(enabled)+'>'+label+'</button>';
 let content='';
 if(opsTab==='overview'){
  content='<h3>Next operating cycle</h3><div class="ops-grid">'+opsMoney('Revenue',a.revenue)+opsMoney('Operating expenses',a.overhead)+opsMoney('Payroll',a.payroll)+opsMoney('Operating profit',a.profit)+opsMoney('Projected closing cash',a.closingCash)+opsMoney('Projected unpaid expenses',a.closingPayables)+'</div><p class="muted-text">Revenue includes business fit, growth, upgrades and active employees. Outstanding expenses carry forward; cash cannot become negative.</p>'+marketImpactHTML(a.market,a)+strategyForecastHTML(a,c)+corporateForecastHTML(a,c)+innovationForecastHTML(a,c)+supplyForecastHTML(a,c)+'<h3>Company performance</h3><div class="ops-grid">'+opsMoney('Lifetime revenue',e.totals.revenue)+opsMoney('Lifetime operating profit',companyOperatingProfit(e))+opsMoney('Lifetime reinvestment',e.totals.reinvestment)+'</div><div class="ops-statline"><span><b>'+e.cycles+'</b> cycles completed</span><span><b>'+e.profitableCycles+'</b> profitable cycles</span><span><b>'+companyActiveEmployees(e).length+'</b> active employees</span></div>';
 }else if(opsTab==='staff'){
  const available=p.cards.filter(id=>CARDS[id]?.cat==='work'),eligible=available.filter(id=>hiringQuote(s,c.id,id).ok);
  content='<h3>Employees · '+companyEmployees(e).length+' / '+companyCapacity(e)+' slots</h3><p class="muted-text">Active employees add base revenue (adjusted by the market) and receive fixed wages each operating cycle. Paused contracts occupy a staff slot but incur no wages. Released contracts cannot be reused.</p><div class="ops-employee-list">'+(e.employees.length?e.employees.map(r=>{const q=employeeProjection(c,r.cardId);return '<div class="ops-employee"><div><strong>'+esc(q.title)+'</strong><small>'+esc(q.fit)+' · '+esc(r.status)+' · '+(r.status==='active'?formatFC(q.revenue)+' base revenue / '+formatFC(q.wage)+' wage':'No current wage or revenue')+'</small></div><div class="ops-row-actions">'+(r.status==='released'?'':action(r.status==='active'?'pause':'resume',r.status==='active'?'Pause':'Resume',management,'data-employee="'+esc(r.cardId)+'" ')+action('release-confirm','Release',management,'data-employee="'+esc(r.cardId)+'" '))+'</div></div>'}).join(''):'<p class="muted-text">No contracts assigned.</p>')+'</div><h3>Recruit from collected work contracts</h3><div class="ops-hire"><select id="opsHireCard" aria-label="Work contract to hire" '+(!eligible.length?'disabled':'')+'>'+(eligible.length?eligible.map(id=>{const q=employeeProjection(c,id);return '<option value="'+esc(id)+'">'+esc(q.title)+' · '+formatFC(q.wage)+'/cycle · '+(q.net>=0?'+':'')+formatFC(q.net)+' base net</option>'}).join(''):'<option>No eligible work contracts</option>')+'</select>'+action('hire','Hire · '+formatFC(HIRE_COST),management&&eligible.length>0)+'</div>'+(!available.length?'<p class="muted-text">Land on a work contract space or draw from the work deck at a hub.</p>':!eligible.length?'<p class="muted-text">'+esc(hiringQuote(s,c.id,available[0]).message)+'</p>':'<p class="muted-text">Hiring consumes one physical work card from your collection and charges a one-time fee.</p>');
 }else if(opsTab==='growth'){
  const g=expansionQuote(c,s);
  content='<h3>Growth stage '+e.stage+' / '+COMPANY_STAGES.length+'</h3><div class="ops-stage-list">'+COMPANY_STAGES.map((name,i)=>'<span class="'+(i+1===e.stage?'current-stage':i+1<e.stage?'passed-stage':'')+'">'+(i+1)+'. '+esc(name)+'</span>').join('')+'</div><div class="ops-upgrade"><div><strong>'+(g.nextStage?'Expand to '+esc(g.nextStage):'Maximum growth reached')+'</strong><p>Expansion increases base revenue, fixed overhead and staffing capacity by three slots. Requires profitable cycles and available cash.</p><small>'+esc(g.reason||'Ready to expand.')+'</small></div>'+action('expand',g.nextStage?'Expand · '+formatFC(g.cost):'Max stage',management&&g.allowed)+'</div><h3>Reinvest in the business</h3><div class="ops-upgrades">'+Object.keys(INVESTMENTS).map(kind=>{const q=investmentQuote(c,kind,s);return '<div class="ops-upgrade"><div><strong>'+esc(q.title)+' · '+q.level+'/'+q.limit+'</strong><p>'+esc(q.description)+'</p><small>'+esc(q.reason||'Available')+'</small></div>'+action('invest',q.level===q.limit?'Max level':'Invest · '+formatFC(q.cost),management&&q.allowed,'data-kind="'+kind+'" ')+'</div>'}).join('')+'</div>';
 }else{
  content='<h3>Financial ledger</h3><p class="muted-text">Most recent 120 entries. Lifetime totals remain available after older ledger entries rotate out.</p><div class="ops-ledger">'+[...e.ledger].reverse().map(r=>'<div class="ops-ledger-row"><div><strong>'+esc(r.label)+'</strong><small>Turn '+r.turn+(r.type==='cycle'?' · Revenue '+formatFC(r.revenue)+' · Overhead '+formatFC(r.overhead)+' · Payroll '+formatFC(r.payroll)+' · Paid '+formatFC(r.paid)+(r.finance&&(r.finance.loanPaid||r.finance.investorPaid)?' · Finance paid '+formatFC(r.finance.loanPaid+r.finance.investorPaid):'')+(r.partnerRevenue?' · Partner revenue '+formatFC(r.partnerRevenue):'')+(r.market?.enabled?' · Market R'+r.market.round+' ('+r.market.revenueFactor+'% sales / '+r.market.costFactor+'% overhead)':''):'')+'</small><small>Closing cash '+formatFC(r.cash)+' · Unpaid '+formatFC(r.payables)+'</small></div><b class="'+(r.delta<0?'ops-loss':r.delta>0?'ops-gain':'')+'">'+(r.delta>0?'+':'')+formatFC(r.delta)+'</b></div>').join('')+'</div>';
 }
 openModal('Company operations',selector+'<div class="ops-hero"><div><small>'+esc(COMPANY_STAGES[e.stage-1])+' · Founding viability '+companyViability(c).score+'/100</small><h3>'+esc(c.name)+'</h3></div><div><small>Available cash</small><strong>'+formatFC(e.cash)+'</strong></div></div><div class="ops-statline"><span>Unpaid expenses <b>'+formatFC(e.payables)+'</b></span><span>One cycle on your End turn</span></div>'+(!management?'<div class="goal-warning">Management is read-only during movement or a computer-controlled turn.</div>':'')+tabs+'<div class="ops-content">'+(opsTab==='overview'&&a.rivalry?.enabled&& (a.rivalry.pressure||a.rivalry.activeCampaign)?'<div class="rival-warning"><b>Competitive pressure '+a.rivalry.pressure+'%</b><small>'+esc(a.rivalry.rival||'Own pricing campaign')+(a.rivalry.activeCampaign?' · 30% lower prices':'')+'</small><button class="secondary" id="rivalryBtn">Review competition</button></div>':'')+content+'</div><div class="dialog-actions"><button class="secondary" data-strategy-finance="'+esc(c.id)+'">Financing &amp; ownership</button><button class="secondary" data-close>Back to board</button></div>');
}
function handleOperationsAction(d){
 let result;
 if(d.opsAction==='release-confirm'){
  if(!canManageCompany(s,d.company))return;
  openModal('Release employee?','<p>Release '+esc(CARDS[d.employee]?.title)+' permanently? The card will not return to your collection, and no refund is issued.</p><div class="dialog-actions"><button class="secondary" data-ops-tab="staff">Cancel</button><button class="primary" data-ops-action="release" data-company="'+esc(d.company)+'" data-employee="'+esc(d.employee)+'">Release contract</button></div>');return;
 }
 if(d.opsAction==='hire')result=hireEmployee(s,d.company,$('#opsHireCard')?.value);
 if(d.opsAction==='invest')result=investInCompany(s,d.company,d.kind);
 if(d.opsAction==='expand')result=expandCompany(s,d.company);
 if(['pause','resume','release'].includes(d.opsAction))result=changeEmployeeStatus(s,d.company,d.employee,{pause:'paused',resume:'active',release:'released'}[d.opsAction]);
 if(result){if(result.ok)render();operationsDashboard(d.company,opsTab);toast(result.message)}
}
function marketImpactHTML(m,a){
 if(!m.enabled)return '<p class="muted-text">Static market: no sales or overhead modifiers.</p>';
 return '<div class="market-impact"><h3>Market impact · round '+m.round+'</h3><div class="ops-grid">'+opsMoney('Baseline revenue',a.unadjustedRevenue)+'<div class="ops-metric"><small>Sales multiplier</small><strong>'+m.revenueFactor+'%</strong></div><div class="ops-metric"><small>Overhead multiplier</small><strong>'+m.costFactor+'%</strong></div></div><p>'+esc(m.industry)+' '+m.industryIndex+'% · '+esc(m.customer)+' '+m.customerIndex+'% · '+esc(m.cycle)+' · Rival pressure −'+m.competitionPenalty+'% ('+m.industryRivals+' industry, '+m.customerRivals+' customer rivals). '+(m.event?'Event: '+esc(m.event)+'.':'No applicable event.')+'</p></div>';
}
function marketDashboard(tab=marketTab){
 marketTab=['industry','customer','history'].includes(tab)?tab:'industry';
 const m=getMarket(s);
 if(!m?.enabled){openModal('Market intelligence','<p>The market simulation is '+(m?'off for this match':'unavailable for this save')+'. Start a new match with Dynamic market to enable changing demand, trends and events.</p><button class="secondary" data-close>Back to board</button>');return}
 const cycle=MARKET_CYCLES[m.cycle],event=m.event;
 const rows=(keys,map)=>keys.map(k=>'<div class="market-row"><span>'+esc(k)+'</span><div class="market-meter"><i style="width:'+map[k]/125*100+'%;background:'+(map[k]>=100?'#3b8760':'#b86c3e')+'"></i></div><b class="'+(map[k]<100?'ops-loss':'ops-gain')+'">'+map[k]+'%</b></div>').join('');
 const tabs='<div class="category-tabs market-tabs">'+[['industry','Industries'],['customer','Customers'],['history','Events']].map(([k,t])=>'<button data-market-tab="'+k+'" class="'+(marketTab===k?'active':'')+'">'+t+'</button>').join('')+'</div>';
 const content=marketTab==='industry'?rows(MARKET_INDUSTRIES,m.industries):marketTab==='customer'?rows(MARKET_CUSTOMERS,m.customers):m.history.length?[...m.history].reverse().map(r=>'<div class="market-event-history"><strong>Round '+r.round+' · '+esc(r.cycle)+'</strong><p>'+esc(r.event.name)+' — '+esc(r.event.target||'All businesses')+'</p></div>').join(''):'<p>No events yet. The first round opens at neutral demand.</p>';
 const rivals=m.competition.length;
 openModal('Market intelligence','<div class="ops-hero"><div><small>ECONOMIC CYCLE · ROUND '+m.round+'</small><h3>'+esc(cycle.name)+'</h3></div><div><small>Macro sales / overhead</small><strong>'+cycle.revenue+'% / '+cycle.cost+'%</strong></div></div><p class="muted-text">All companies share these conditions for the round. 100% is neutral.</p>'+(event?'<div class="market-event '+(event.type==='Risk'?'market-risk':'market-opportunity')+'"><small>'+esc(event.type.toUpperCase())+' · '+esc(event.target||'All businesses')+'</small><h3>'+esc(event.name)+'</h3><p>'+esc(event.description)+' Sales '+(event.revenue>=0?'+':'')+event.revenue+'% · overhead '+(event.cost>=0?'+':'')+event.cost+'%.</p></div>':'<div class="market-event"><strong>Market opening</strong><p>Next event begins after the first complete round.</p></div>')+'<p class="muted-text">'+rivals+' companies in round-opening market snapshot. Rival pressure reduces sales by 4 percentage points per matching industry and 3 per matching customer, capped at 24%. See your individual forecast in Operations.</p>'+tabs+'<div class="market-list">'+content+'</div><div class="dialog-actions"><button class="secondary" data-close>Back to board</button></div>');
}

function strategyForecastHTML(a,c){
 if(!getStrategy(s)?.enabled)return '';
 const f=companyFinance(s,c.id),q=a.finance;
 return '<div class="market-impact"><h3>Strategy impact</h3><p>Partnership revenue '+formatFC(a.partnerRevenue||0)+' ('+(a.partnerBonus||0)+'%) · scheduled loan payment '+formatFC(q.loanPaid)+' · investor distribution '+formatFC(q.investorPaid)+'</p><p>Loan balance '+formatFC(f?.loan?.remaining||0)+' · projected unpaid financing '+formatFC(q.loanArrears+q.investorOwed)+'</p></div>';
}
function corporateForecastHTML(a,c){
 if(!governanceEnabled(s))return '';
 const q=a.corporate;
 return '<div class="market-impact"><h3>Corporate impact</h3><p>Base leadership and group sales +'+formatFC(q.leadershipRevenue+q.expansionRevenue)+' · overhead '+formatFC(q.leadershipOverhead+q.expansionOverhead)+' · leadership payroll '+formatFC(q.leadershipPayroll)+'</p><button class="secondary" data-corp-open="'+esc(c.id)+'">Corporate governance</button></div>';
}
function strategyName(idx){return s.players.find(p=>p.idx===idx)?.name||'Unknown player'}
function strategyCompanyName(id){return s.players.flatMap(p=>[...p.companies,...(p.bustCompanies||[])]).find(c=>c.id===id)?.name||'Unavailable company'}
function describeOffer(o){
 if(o.type==='trade'){
  const side=(ids,cash)=>[...ids.map(id=>CARDS[id]?.title||id),...(cash?[formatFC(cash)]:[])].join(', ')||'None';
  return esc(strategyName(o.from))+' offers '+esc(side(o.giveCards,o.giveCash))+' in exchange for '+esc(side(o.wantCards,o.wantCash))+'.';
 }
 if(o.type==='shares')return esc(strategyName(o.buyer))+' buys '+o.shares+' shares of '+esc(strategyCompanyName(o.company))+' from '+esc(strategyName(o.seller))+' for '+formatFC(o.price)+'.';
 if(o.type==='merger')return esc(strategyCompanyName(o.parent))+' purchases control of '+esc(strategyCompanyName(o.company))+' for '+formatFC(o.price)+'. Existing operating records and minority shares remain intact.';
 if(o.type==='partnership')return esc(strategyCompanyName(o.ownCompany))+' ↔ '+esc(strategyCompanyName(o.otherCompany))+' · four-round revenue alliance starting next round.';
 return esc(strategyName(o.buyer))+' buys '+esc(strategyCompanyName(o.company))+' from '+esc(strategyName(o.seller))+' for '+formatFC(o.price)+'. Company treasury, assets and obligations transfer intact; existing minority shareholders remain.';
}
function strategyCanAct(){return getStrategy(s)?.enabled&&!isComputer(current(s))&&['roll','end'].includes(s.phase)}
function strategyDashboard(tab=strategyTab){
 strategyTab=['offers','finance','companies','history'].includes(tab)?tab:'offers';
 const v=getStrategy(s),p=current(s),can=strategyCanAct();
 if(!v?.enabled){openModal('Business strategy','<p>Negotiation and financing are disabled or unavailable in this save. Start a new game with Business strategy enabled.</p><button class="secondary" data-close>Back to board</button>');return}
 const wallet='<div class="ops-hero"><div><small>DEAL WALLET · '+esc(p.name)+'</small><h3>'+formatFC(walletBalance(s,p.idx))+'</h3></div><div><small>Companies owned</small><strong>'+p.companies.length+'</strong></div></div>';
 const tabs='<div class="category-tabs strategy-tabs">'+[['offers','Offers'],['companies','Companies'],['finance','Financing'],['history','History']].map(([key,label])=>'<button data-strategy-tab="'+key+'" class="'+(strategyTab===key?'active':'')+'">'+label+'</button>').join('')+'</div>';
 const disabled=can?'':' disabled';
 let content='';
 if(strategyTab==='offers'){
  const offers=v.offers.filter(o=>(o.from===p.idx||o.to===p.idx)&&o.status==='pending'&&o.expiresTurn>s.turn);
  content='<div class="strategy-head"><h3>Negotiation inbox</h3><button class="primary" data-strategy-action="new-offer" '+(s.players.length<2||!can?'disabled':'')+'>New offer</button></div><p class="muted-text">Offers expire after two rounds. Cards and money are not reserved; ownership and affordability are rechecked at acceptance. Review incoming offers on your own turn.</p>'+(s.players.length<2?'<p>Multiplayer is required for trades, partnerships and acquisitions. Solo financing is available.</p>':'')+(offers.length?offers.map(o=>{
    const incoming=o.to===p.idx,btn=(act,label)=>'<button class="secondary" data-offer-action="'+act+'" data-offer-id="'+o.id+'"'+disabled+'>'+label+'</button>';
    return '<div class="deal-card"><div class="strategy-head"><strong>'+esc(o.type[0].toUpperCase()+o.type.slice(1))+' #'+o.id+'</strong><span class="deal-chip">'+(incoming?'Incoming':'Outgoing')+'</span></div><p>'+describeOffer(o)+'</p><small>Expires at turn '+o.expiresTurn+'</small><div class="deal-actions">'+(incoming?btn('accept','Accept')+btn('counter','Counter')+btn('decline','Decline'):btn('cancel','Cancel'))+'</div></div>';
   }).join(''):'<div class="ops-empty"><p>No pending offers.</p></div>');
 }else if(strategyTab==='companies'){
  content='<h3>Company marketplace</h3><p class="muted-text">Estimated value includes cash, growth, operating profit and liabilities. Prices are negotiable; acquisitions do not award founding victory credit.</p>'+s.players.flatMap(owner=>owner.companies.map(c=>{
   const e=getEconomy(c),f=companyFinance(s,c.id),value=companyValuation(s,c.id);if(!e)return '';
   const partners=activePartnerships(s,c.id,true);
   return '<div class="deal-card"><div class="strategy-head"><strong>'+esc(c.name)+'</strong><b>'+formatFC(value||0)+'</b></div><p>'+esc(owner.name)+' owns · Founded by '+esc(strategyName(c.founderIdx??owner.idx))+' · Stage '+e.stage+' · Viability '+companyViability(c).score+'/100</p><small>Company cash '+formatFC(e.cash)+' · Operating payables '+formatFC(e.payables)+' · Loan '+formatFC(f?.loan?.remaining||0)+' · Investor buyback '+formatFC((f?.investor?.buyback||0)+(f?.investor?.owed||0))+'</small>'+partners.map(a=>'<p class="deal-partner">'+(gameRoundForUI()<a.startRound?'Scheduled':'Active')+' alliance +'+a.bonus+'% revenue · R'+a.startRound+'–'+(a.endRound-1)+'</p>').join('')+'<div class="deal-actions">'+(owner===p?'<button class="secondary" data-strategy-finance="'+esc(c.id)+'">Manage financing</button>':'<button class="secondary" data-strategy-action="buy" data-company="'+esc(c.id)+'" data-owner="'+owner.idx+'"'+(can?'':' disabled')+'>Make purchase offer</button>')+'</div></div>';
  })).join('');
  if(!s.players.some(x=>x.companies.length))content+='<p>No companies established yet.</p>';
 }else if(strategyTab==='finance'){
  const c=p.companies.find(x=>x.id===dealCompanyId)||p.companies[0];dealCompanyId=c?.id||null;
  if(!c)content='<div class="ops-empty"><h3>No company yet</h3><p>Establish a company to unlock capital contributions, dividends, loans and angel investment.</p></div>';
  else{
   const e=getEconomy(c),f=companyFinance(s,c.id);
   const selector='<label class="ops-selector"><span>Your company</span><select data-finance-select aria-label="Choose company">'+p.companies.map(x=>'<option value="'+esc(x.id)+'" '+(x===c?'selected':'')+'>'+esc(x.name)+'</option>').join('')+'</select></label>';
   if(!e||!f)content=selector+'<p>Company finances unavailable.</p>';
   else{
    const quote=cycleProjection(c,s),limit=dividendLimit(s,c.id),loan=f.loan,investor=f.investor;
    const btn=(a,label,enabled=true,amount='')=>'<button class="secondary" data-strategy-action="'+a+'" data-company="'+esc(c.id)+'" '+(amount!==''?'data-amount="'+amount+'" ':'')+(can&&enabled?'':'disabled')+'>'+label+'</button>';
    content=selector+'<div class="ops-grid">'+opsMoney('Company cash',e.cash)+opsMoney('Operating payables',e.payables)+opsMoney('Dividend available',limit)+opsMoney('Loan balance',loan?.remaining||0)+opsMoney('Loan overdue',loan?.arrears||0)+opsMoney('Investor unpaid',investor?.owed||0)+'</div><h3>Owner capital</h3><p class="muted-text">Contribute wallet funds or distribute earned surplus after reserves, operating expenses and debt obligations. Dividends are gross company distributions split among shareholders when Corporate governance is enabled.</p><div class="deal-amount"><label>Whole FC amount<input id="capitalAmount" type="number" min="1" step="1" value="100"></label><div class="deal-actions">'+btn('deposit','Contribute capital',walletBalance(s,p.idx)>0)+btn('dividend','Withdraw dividend',limit>0)+'</div></div><h3>Business loan</h3>';
    if(loan?.remaining)content+='<div class="deal-card"><strong>'+formatFC(loan.remaining)+' remaining · '+formatFC(loan.installment)+' scheduled per cycle</strong><p>Next payment '+formatFC(quote.finance.loanPaid)+' · overdue '+formatFC(loan.arrears)+'</p><div class="deal-amount"><label>Early repayment<input id="repaymentAmount" type="number" min="1" step="1" value="'+Math.min(e.cash,loan.remaining)+'"></label>'+btn('repay','Repay loan',e.cash>0&&!e.payables)+'</div></div>';
    else content+='<p class="muted-text">Six scheduled installments; fixed 15% total financing charge. Unpaid amounts carry forward without compounding.</p><div class="deal-options">'+LOAN_AMOUNTS.map(a=>{const q=loanQuote(s,c.id,a);return '<div class="deal-card"><strong>'+formatFC(a)+'</strong><small>'+(q.ok?formatFC(q.total)+' total · '+formatFC(q.installment)+'/cycle':esc(q.message))+'</small>'+btn('loan','Take loan',q.ok,a)+'</div>'}).join('')+'</div>';
    content+='<h3>Minority angel investor</h3>';
    if(investor)content+='<div class="deal-card"><strong>'+formatFC(investor.amount)+' invested · 20% positive operating profit share</strong><p>Paid distributions '+formatFC(investor.paid)+' · unpaid '+formatFC(investor.owed)+' · projected distribution '+formatFC(quote.finance.investorPaid)+'</p>'+btn('buyback','Buy out · '+formatFC(investor.buyback+investor.owed),!e.payables&&!loan?.arrears&&e.cash>=investor.buyback+investor.owed,investor.buyback+investor.owed)+'</div>';
    else content+='<p class="muted-text">One external minority investor. Requires viability 70+; receives 20% of positive operating profit until bought out at 150% of invested capital plus unpaid distributions. No control rights or victory credit.</p><div class="deal-options">'+INVESTOR_AMOUNTS.map(a=>{const q=investorQuote(s,c.id,a);return '<div class="deal-card"><strong>'+formatFC(a)+'</strong><small>'+(q.ok?'Buyout '+formatFC(q.buyback):esc(q.message))+'</small>'+btn('investor','Raise investment',q.ok,a)+'</div>'}).join('')+'</div>';
   }
  }
 }else{
  const offers=v.offers.filter(o=>o.from===p.idx||o.to===p.idx).slice(-30).reverse();
  content='<h3>Agreement history</h3>'+(offers.length?offers.map(o=>'<div class="deal-card"><div class="strategy-head"><strong>'+esc(o.type)+' #'+o.id+'</strong><span class="deal-chip">'+esc(o.status)+'</span></div><p>'+describeOffer(o)+'</p><small>Turn '+o.createdTurn+(o.resolvedTurn?' · resolved '+o.resolvedTurn:'')+'</small></div>').join(''):'<p>No agreements yet.</p>')+'<h3>Transaction ledger</h3><p class="muted-text">Recent 200 match-wide receipts; fictional external funding '+formatFC(v.totals.externalFunding)+' · external payments '+formatFC(v.totals.externalPaid)+'.</p>'+[...v.ledger].reverse().slice(0,50).map(r=>'<div class="market-event-history"><strong>Turn '+r.turn+' · '+esc(r.description)+'</strong><p>'+(r.company?esc(strategyCompanyName(r.company))+' · ':'')+(r.owner!==undefined?esc(strategyName(r.owner))+' · ':'')+(r.amount!==undefined?formatFC(r.amount):'')+(r.offer!==undefined?' Offer #'+r.offer:'')+'</p></div>').join('');
 }
 openModal('Business strategy',wallet+(!can?'<div class="goal-warning">Read-only during movement, hub selection, or a computer-controlled turn.</div>':'')+tabs+'<div class="ops-content">'+content+'</div><div class="dialog-actions"><button class="secondary" data-close>Back to board</button></div>');
}
function gameRoundForUI(){return Math.floor((s.turn-1)/s.players.length)+1}
function dealComposer(prefill={},counterId=null){
 if(!strategyCanAct())return;
 const p=current(s),others=s.players.filter(x=>x!==p);if(!others.length){toast('Add another player to negotiate.');return}
 const modeFor=()=>prefill.type==='shares'?(prefill.buyer===p.idx?'shares-buy':'shares-sell'):prefill.type==='merger'?(prefill.buyer===p.idx?'merger-buy':'merger-sell'):prefill.type==='acquisition'?(prefill.buyer===p.idx?'buy':'sell'):prefill.type||'trade';
 const initialType=modeFor();let other=others.find(x=>x.idx===prefill.to)||others[0];
 openModal(counterId?'Counteroffer #'+counterId:'Create negotiation offer','<form id="dealForm"><div class="new-grid"><label>Deal type<select id="dealType" '+(counterId?'disabled':'')+'><option value="trade">Trade cards / cash</option><option value="partnership">Business partnership</option><option value="buy">Buy company</option><option value="sell">Sell company</option>'+(governanceEnabled(s)?'<option value="shares-buy">Buy shares</option><option value="shares-sell">Sell shares</option><option value="merger-buy">Propose merger (buyer)</option><option value="merger-sell">Propose merger (seller)</option>':'')+'</select></label><label>Other player<select id="dealTo" '+(counterId?'disabled':'')+'>'+others.map(x=>'<option value="'+x.idx+'">'+esc(x.name)+' · '+formatFC(walletBalance(s,x.idx))+'</option>').join('')+'</select></label></div><div id="dealFields"></div><div class="dialog-actions"><button type="button" class="secondary" data-strategy-tab="offers">Cancel</button><button type="submit" class="primary">'+(counterId?'Send counteroffer':'Send offer')+'</button></div></form>');
 $('#dealType').value=initialType;$('#dealTo').value=String(other.idx);
 function companyOptions(list,selected){return list.length?list.map(c=>'<option value="'+esc(c.id)+'" '+(c.id===selected?'selected':'')+'>'+esc(c.name)+' · est. '+formatFC(companyValuation(s,c.id)||0)+'</option>').join(''):'<option value="">No companies</option>'}
 function cardOptions(owner,group,selected){return owner.cards.length?'<div class="deal-card-list">'+owner.cards.map(id=>'<label><input type="checkbox" name="'+group+'" value="'+esc(id)+'" '+(selected?.includes(id)?'checked':'')+'> <span>'+esc(CARDS[id].title)+'<small>'+esc(CAT[CARDS[id].cat].short)+'</small></span></label>').join('')+'</div>':'<p class="muted-text">No unassigned cards.</p>'}
 function fields(usePrefill=false){
  const f=usePrefill?prefill:{},type=$('#dealType').value;
  other=others.find(x=>x.idx===Number($('#dealTo').value))||others[0];
  if(type==='trade')$('#dealFields').innerHTML='<p>Choose up to three unassigned cards on each side. Optional whole FC cash can move in one direction.</p><div class="new-grid"><div><h3>You offer</h3>'+cardOptions(p,'give',f.giveCards)+'<label>FC you pay<input id="giveCash" type="number" min="0" step="1" value="'+(f.giveCash||0)+'"></label></div><div><h3>You request</h3>'+cardOptions(other,'want',f.wantCards)+'<label>FC they pay<input id="wantCash" type="number" min="0" step="1" value="'+(f.wantCash||0)+'"></label></div></div>';
  else if(type==='partnership')$('#dealFields').innerHTML='<p>Both companies gain +8% revenue, or +12% if industry or target customer aligns, for four full rounds starting next round. Each company can have only one partnership.</p><label>Your company<select id="ownDealCompany">'+companyOptions(p.companies,f.ownCompany)+'</select></label><label>Other company<select id="otherDealCompany">'+companyOptions(other.companies,f.otherCompany)+'</select></label>';
  else if(type.startsWith('shares-')||type.startsWith('merger-')){
   const buying=type.endsWith('buy'),seller=buying?other:p,buyer=buying?p:other,isShare=type.startsWith('shares-');
   const list=isShare?s.players.flatMap(x=>x.companies).filter(c=>(corporateRecord(s,c.id)?.shares[seller.idx]||0)>(seller.companies.includes(c)?51:0)):seller.companies;
   $('#dealFields').innerHTML='<p>'+esc(buyer.name)+' pays from deal wallet ('+formatFC(walletBalance(s,buyer.idx))+'). '+(isShare?'Existing shares transfer only. Controller must retain 51 shares.':'Parent must be stage 2; target independent. If the purchasing company has a board, approve a merger motion first.')+'</p><label>Target company<select id="acquisitionCompany">'+companyOptions(list,f.company)+'</select></label>'+(isShare?'<label>Shares<input id="dealShares" type="number" min="1" max="49" step="1" value="'+(f.shares||5)+'"></label>':'<label>Parent company<select id="mergerParent">'+companyOptions(buyer.companies,f.parent)+'</select></label>')+'<label>Total price (FC)<input id="dealPrice" type="number" min="1" step="1" required value="'+(f.price||100)+'"></label>';
  }
  else{
   const seller=type==='buy'?other:p,buyer=type==='buy'?p:other;
   $('#dealFields').innerHTML='<p>Purchase price comes from '+esc(buyer.name)+'’s deal wallet ('+formatFC(walletBalance(s,buyer.idx))+'). The controlling stake transfers, with company cash, staff, debts and investor obligations intact. Minority and public shares retain their owners; founder credit remains unchanged.</p><label>Company<select id="acquisitionCompany">'+companyOptions(seller.companies,f.company)+'</select></label><label>Purchase price (FC)<input id="dealPrice" type="number" min="1" step="1" required value="'+(f.price||controlValuation(s,seller.companies[0]?.id)||100)+'"></label>';
  }
 }
 fields(true);$('#dealType').onchange=()=>fields();$('#dealTo').onchange=()=>fields();
 $('#dealForm').onsubmit=e=>{
  e.preventDefault();if(!strategyCanAct())return;
  const type=$('#dealType').value,to=Number($('#dealTo').value);let terms;
  if(type==='trade')terms={type:'trade',to,giveCards:[...e.currentTarget.querySelectorAll('input[name=give]:checked')].map(x=>x.value),wantCards:[...e.currentTarget.querySelectorAll('input[name=want]:checked')].map(x=>x.value),giveCash:Number($('#giveCash').value),wantCash:Number($('#wantCash').value)};
  else if(type==='partnership')terms={type,to,ownCompany:$('#ownDealCompany').value,otherCompany:$('#otherDealCompany').value};
  else if(type.startsWith('shares-')||type.startsWith('merger-')){const buying=type.endsWith('buy'),isShare=type.startsWith('shares-');terms={type:isShare?'shares':'merger',to,buyer:buying?p.idx:to,seller:buying?to:p.idx,company:$('#acquisitionCompany').value,price:Number($('#dealPrice').value),...(isShare?{shares:Number($('#dealShares').value)}:{parent:$('#mergerParent').value})}}
  else terms={type:'acquisition',to,buyer:type==='buy'?p.idx:to,seller:type==='buy'?to:p.idx,company:$('#acquisitionCompany').value,price:Number($('#dealPrice').value)};
  const r=counterId?counterOffer(s,counterId,terms):proposeOffer(s,terms);
  if(r.ok){note(s,p.name+' sent a '+terms.type+' offer to '+strategyName(to)+'.');render();strategyDashboard('offers')}
  toast(r.message);
 };
}
function handleOfferAction(d){
 if(!strategyCanAct())return;
 const id=Number(d.offerId),o=getStrategy(s)?.offers.find(x=>x.id===id);
 if(d.offerAction==='counter'){if(o&&o.to===current(s).idx&&o.status==='pending')dealComposer(counterTerms(o),id);return}
 const r=respondOffer(s,id,d.offerAction);if(r.ok)note(s,current(s).name+' '+d.offerAction+'ed offer #'+id+'.');render();strategyDashboard('offers');toast(r.message);
}
function handleStrategyAction(d){
 if(!strategyCanAct())return;
 const a=d.strategyAction;
 if(a==='new-offer'){dealComposer();return}
 if(a==='buy'){dealComposer({type:'acquisition',to:Number(d.owner),buyer:current(s).idx,seller:Number(d.owner),company:d.company,price:controlValuation(s,d.company)});return}
 const id=d.company;let r;
 if(a==='loan'||a==='investor')r=takeFinancing(s,id,a,Number(d.amount));
 if(a==='deposit'||a==='dividend')r=transferCapital(s,id,a,Number($('#capitalAmount')?.value));
 if(a==='repay')r=repayFinancing(s,id,'loan',Number($('#repaymentAmount')?.value));
 if(a==='buyback')r=repayFinancing(s,id,'buyback',Number(d.amount));
 if(r){if(r.ok)note(s,current(s).name+' · '+r.message);render();dealCompanyId=id;strategyDashboard('finance');toast(r.message)}
}
let corporateId=null,corporateTab='overview';
function corporateCanAct(){return governanceEnabled(s)&&!isComputer(current(s))&&['roll','end'].includes(s.phase)}
function corporateDashboard(tab=corporateTab,id=corporateId){
 corporateTab=['overview','leadership','expansion','board','history'].includes(tab)?tab:'overview';
 const g=getGovernance(s),p=current(s);
 if(!governanceEnabled(s)){openModal('Corporate governance','<p>Corporate governance is disabled or unavailable. Enable Strategy and Corporate governance in New game.</p><button class="secondary" data-close>Back to board</button>');return}
 const all=s.players.flatMap(owner=>owner.companies.map(c=>({owner,c})));
 if(!all.length){openModal('Corporate governance','<p>Establish your first company to appoint leadership, issue shares and expand your business.</p><button class="secondary" data-close>Back to board</button>');return}
 const found=all.find(x=>x.c.id===id)||all.find(x=>x.owner===p)||all[0],c=found.c,owner=found.owner,r=corporateRecord(s,c.id),e=getEconomy(c);corporateId=c.id;
 if(!r||!e){openModal('Corporate governance','<p>This saved corporate or operations record is unavailable. It is preserved without replacement.</p><button class="secondary" data-close>Close</button>');return}
 const can=corporateCanAct(),own=can&&owner===p,tabs='<div class="category-tabs strategy-tabs">'+[['overview','Ownership'],['leadership','Leadership'],['expansion','Expansion'],['board','Board votes'],['history','History']].map(([key,label])=>'<button data-corp-tab="'+key+'" class="'+(corporateTab===key?'active':'')+'">'+label+'</button>').join('')+'</div>';
 const button=(action,label,enabled=own,extra='')=>'<button class="secondary" data-corp-action="'+action+'" '+extra+' '+(enabled?'':'disabled')+'>'+label+'</button>';
 const selector='<label>Company<select data-corp-select id="corporateSelect">'+all.map(({owner,c:x})=>'<option value="'+esc(x.id)+'" '+(x.id===c.id?'selected':'')+'>'+esc(x.name)+' · '+esc(owner.name)+'</option>').join('')+'</select></label>';
 const impact=corporateImpact(s,c.id),children=corporateChildren(s,c.id);
 const group=[c,...children.map(ch=>govFind(s,ch.id)?.c)].filter(Boolean),groupCash=group.reduce((n,x)=>n+(getEconomy(x)?.cash||0),0),groupProfit=group.reduce((n,x)=>n+(cycleProjection(x,s)?.profit||0),0);
 let content='';
 if(corporateTab==='overview'){
  const holdings=[...s.players.filter(x=>r.shares[x.idx]>0).map(x=>({name:x.name,shares:r.shares[x.idx],color:PLAYERS[x.idx].dark})),...(r.publicShares?[{name:'Public investors',shares:r.publicShares,color:'#868b96'}]:[]),...((r.treasuryShares||0)?[{name:'Company treasury',shares:r.treasuryShares,color:'#b3c5cb'}]:[])];
  content='<div class="ops-grid">'+opsMoney('Company cash',e.cash)+opsMoney('Indicative company value',companyValuation(s,c.id)||0)+opsMoney('Indicative share price',corporateSharePrice(s,c.id)||0)+'</div><h3>Share register · 100 issued shares</h3><div class="share-bar">'+holdings.map(h=>'<span style="width:'+h.shares+'%;background:'+h.color+'" title="'+esc(h.name)+' '+h.shares+'%"></span>').join('')+'</div><div class="share-list">'+holdings.map(h=>'<div><span><i style="background:'+h.color+'"></i>'+esc(h.name)+'</span><b>'+h.shares+'%</b></div>').join('')+'</div><p class="muted-text">Controller retains at least 51 shares. Minority and public shareholders receive pro-rata earned dividends; treasury shares are excluded from distributions. Percentages shown are of 100 issued shares. The v0.5 outside investor agreement remains separate.</p><div class="deal-actions">'+button('share-buy','Buy shares',can&&s.players.some(x=>x!==p&&(r.shares[x.idx]||0)>(x===owner?51:0)))+button('share-sell','Sell shares',can&&s.players.length>1&&(r.shares[p.idx]||0)>(owner===p?51:0))+'</div><div class="deal-card"><strong>'+(r.listed?'Listed company':'Private company')+'</strong><p>'+(r.listed?'IPO issue price '+formatFC(r.listPrice)+' · '+r.publicShares+' publicly held shares.':'IPO lists 20 controlling shares for outside capital. Use the Exchange after listing (when enabled).')+'</p>'+corporateActionHTML(s,c,'ipo','',own,button)+'</div><div class="deal-actions">'+(owner===p?'<button class="secondary" data-strategy-finance="'+esc(c.id)+'">Manage dividends &amp; financing</button>':'')+(exchangeEnabled(s)&&r.listed?'<button class="secondary" data-stock-open="'+esc(c.id)+'">View stock listing</button>':'')+'<button class="secondary" data-strategy-tab="offers">Negotiation inbox</button></div>';
 }else if(corporateTab==='leadership'){
  const eligible=[c.cards.team,...p.cards.filter(k=>CARDS[k]?.cat==='team')].filter(k=>!r.appointments.some(a=>a.cardId===k));
  content='<h3>Executive team</h3><p>Founding leadership: <b>'+esc(CARDS[c.cards.team]?.title)+'</b>. Activate that role or appoint additional collected leadership cards for FC 25 each. Co-founders are team roles; ownership is negotiated separately.</p><div class="corp-metrics"><span>Leadership sales +'+impact.leadershipRevenue+' FC/cycle</span><span>Overhead '+impact.leadershipOverhead+' FC/cycle</span><span>Payroll +'+impact.leadershipPayroll+' FC/cycle</span></div>'+
  (r.appointments.length?r.appointments.map(a=>'<div class="deal-card"><div class="strategy-head"><b>'+esc(a.role)+'</b><span class="deal-chip">'+(a.active?'Active':'Paused')+'</span></div><p>'+ (a.founding?'Founding card':'Assigned leadership card')+' · base revenue +'+GOV_ROLES[a.role][0]+' · overhead '+GOV_ROLES[a.role][1]+' · payroll +'+GOV_ROLES[a.role][2]+'</p>'+button('leader-status',a.active?'Pause role':'Resume role',own,'data-leader="'+esc(a.cardId)+'" data-active="'+(!a.active)+'"')+'</div>').join(''):'<p>No formal roles appointed.</p>')+(owner===p?'<div class="deal-card"><h3>Appoint a leader</h3><label>Card<select id="leaderCard">'+eligible.map(k=>'<option value="'+esc(k)+'">'+esc(CARDS[k].title)+(k===c.cards.team?' · founding':'')+'</option>').join('')+'</select></label>'+button('appoint','Appoint · FC 25',own&&eligible.length>0)+'</div>':'');
 }else if(corporateTab==='expansion'){
  const options=all.filter(x=>x.c!==c&&x.owner===owner),mergers=all.filter(x=>x.owner!==owner);
  content='<h3>Corporate group</h3><p class="muted-text">Existing operating companies retain their financial records, assets and founding credit when linked. Group links are one level deep; separate before an individual sale.</p>'+(r.parent?'<div class="deal-card"><b>'+esc(r.kind==='merger'?'Merged operating unit':'Subsidiary')+'</b><p>Parent: '+esc(strategyCompanyName(r.parent))+'</p><button class="secondary" data-corp-open="'+esc(r.parent)+'">View parent</button></div>':'<div class="deal-card"><strong>Direct group companies ('+children.length+'/3)</strong><div class="ops-grid">'+opsMoney('Combined cash',groupCash)+opsMoney('Group projected profit',groupProfit)+'</div><small>Combined figures include each controlled operating entity; cash stays in its own treasury.</small>'+(children.length?children.map(ch=>'<div class="corp-child"><span><b>'+esc(strategyCompanyName(ch.id))+'</b><small>'+esc(ch.kind)+'</small></span>'+corporateActionHTML(s,c,'detach',ch.id,own,button)+'</div>').join(''):'<p>No group companies.</p>')+'<div class="corp-metrics">Group and franchise base revenue +'+impact.expansionRevenue+' FC · overhead +'+impact.expansionOverhead+' FC</div></div>')+
  '<div class="deal-card"><h3>Franchise network</h3><p>'+r.franchises+'/2 sites · FC 180 per site · each adds FC 18 base sales and FC 7 overhead per cycle.</p>'+corporateActionHTML(s,c,'franchise','',own,button)+'</div>'+
  '<div class="deal-card"><h3>Form a subsidiary</h3><p>Link an independent company you already control. Parent must be at least stage 2.</p><label>Target<select id="subsidiaryTarget">'+options.map(x=>'<option value="'+esc(x.c.id)+'">'+esc(x.c.name)+'</option>').join('')+'</select></label>'+button('subsidiary','Review subsidiary action',own&&options.length>0)+'</div>'+
  '<div class="deal-card"><h3>Merge with another company</h3><p>Purchase the target’s controlling shares with your deal wallet, and retain the target as a merged operating unit. Seller approval is required.</p><label>Target<select id="mergerTarget">'+mergers.map(x=>'<option value="'+esc(x.c.id)+'">'+esc(x.c.name)+' · '+esc(x.owner.name)+'</option>').join('')+'</select></label>'+button('merger','Review merger action',own&&mergers.length>0)+'</div>';
 }else if(corporateTab==='board'){
  const motions=g.motions.filter(m=>m.company===c.id).slice().reverse();
  content='<h3>Board of directors</h3><p>'+(boardActive(s,c.id)?'Active board. Corporate expansion actions require a recorded majority vote.':'Appoint a Board of Directors leadership card to activate formal motions.')+'</p><p class="muted-text">The controlling shareholder proposes a specific action and votes yes. Other player shareholders may vote once on their own turns. When a full round has elapsed, more than 50 of 100 shares must approve. Public shares abstain. A single player shareholder can approve immediately.</p>'+
  (motions.length?motions.map(m=>'<div class="deal-card"><div class="strategy-head"><strong>'+esc(m.action)+(m.target?' · '+esc(m.action==='buyback'?m.target.replace('@',' shares @ FC '):strategyCompanyName(m.target)):'')+'</strong><span class="deal-chip">'+esc(m.status)+'</span></div><p>Votes: '+Object.entries(m.votes).map(([k,v])=>esc(strategyName(Number(k)))+' '+(v?'yes':'no')+' ('+m.shares[k]+')').join(', ')+' · closes turn '+m.closeTurn+'</p><div class="deal-actions">'+button('vote','Vote yes',can&&m.status==='pending'&&!!m.shares[p.idx]&&!Object.hasOwn(m.votes,p.idx),'data-motion="'+m.id+'" data-approve="true"')+button('vote','Vote no',can&&m.status==='pending'&&!!m.shares[p.idx]&&!Object.hasOwn(m.votes,p.idx),'data-motion="'+m.id+'" data-approve="false"')+(m.status==='approved'?button('motion-execute','Execute approved action',own,'data-motion="'+m.id+'"'):'')+'</div></div>').join(''):'<p>No board motions. Propose an IPO from Ownership or an action from Expansion.</p>');
 }else{
  content='<h3>Corporate activity</h3>'+(g.history.filter(h=>h.company===c.id).slice().reverse().map(h=>'<div class="deal-card"><strong>'+esc(h.message)+'</strong><small>Turn '+h.turn+' · '+esc(h.type)+(h.amount?' · '+formatFC(h.amount):'')+'</small></div>').join('')||'<p>No corporate transactions yet.</p>');
 }
 openModal('Corporate governance',selector+'<div class="ops-hero corp-hero"><div><small>'+esc(owner.name)+' controls '+r.shares[owner.idx]+'% · '+(r.listed?'Public listing':'Private company')+'</small><h3>'+esc(c.name)+'</h3></div><div><small>Stage</small><strong>'+esc(COMPANY_STAGES[e.stage-1])+'</strong></div></div>'+(!can?'<div class="goal-warning">Read-only during movement or a computer-controlled turn.</div>':'')+tabs+'<div class="ops-content">'+content+'</div><div class="dialog-actions"><button class="secondary" data-close>Back to board</button></div>');
}
function corporateActionHTML(state,c,action,target,own,button){
 const q=corporateQuote(state,c.id,action,target),m=governanceMotion(state,c.id,action,target),requires=boardActive(state,c.id)&&m?.status!=='approved';
 return '<p class="muted-text">'+esc(q.ok?(requires?(m?'Awaiting board approval.':'Requires board approval.'):'Available.'):q.message)+'</p>'+button('corp-execute',requires?'Propose board motion':action==='ipo'?'Launch IPO · '+formatFC(q.proceeds||0):action==='franchise'?'Open franchise':action==='detach'?'Separate company':'Execute',own&&q.ok&&m?.status!=='pending','data-action="'+action+'" data-target="'+esc(target)+'"');
}
function startCorporateAction(action,target=''){
 const id=corporateId,c=govFind(s,id)?.c,q=corporateQuote(s,id,action,target);if(!q.ok){toast(q.message);return}
 if(boardActive(s,id)&&governanceMotion(s,id,action,target)?.status!=='approved'){
  const r=proposeMotion(s,id,action,target);if(r.ok)note(s,current(s).name+' proposed '+action+' motion.');render();corporateDashboard('board');toast(r.message);return
 }
 if(action==='merger'){
  const y=govFind(s,target),r=corporateRecord(s,target);
  dealComposer({type:'merger',to:y.p.idx,buyer:current(s).idx,seller:y.p.idx,parent:id,company:target,price:Math.ceil(companyValuation(s,target)*r.shares[y.p.idx]/100)});return
 }
 const result=executeCorporate(s,id,action,target);if(result.ok)note(s,current(s).name+' · '+result.message);render();corporateDashboard();toast(result.message);
}
function handleCorporateAction(d){
 if(!corporateCanAct())return;
 const c=govFind(s,corporateId),r=corporateRecord(s,corporateId);if(!c||!r)return;
 let result;
 if(d.corpAction==='appoint')result=appointLeader(s,corporateId,$('#leaderCard')?.value);
 else if(d.corpAction==='leader-status')result=changeLeader(s,corporateId,d.leader,d.active==='true');
 else if(d.corpAction==='corp-execute'){startCorporateAction(d.action,d.target);return}
 else if(d.corpAction==='subsidiary'){startCorporateAction('subsidiary',$('#subsidiaryTarget')?.value);return}
 else if(d.corpAction==='merger'){startCorporateAction('merger',$('#mergerTarget')?.value);return}
 else if(d.corpAction==='motion-execute'){const m=getGovernance(s).motions.find(m=>m.id===Number(d.motion)&&m.company===corporateId);if(m)startCorporateAction(m.action,m.target);return}
 else if(d.corpAction==='vote')result=castCorporateVote(s,Number(d.motion),d.approve==='true');
 else if(['share-buy','share-sell'].includes(d.corpAction)){
  const p=current(s),selling=d.corpAction==='share-sell',other=selling?s.players.find(x=>x!==p):s.players.find(x=>x!==p&&(r.shares[x.idx]||0)>(x===c.p?51:0));
  if(other)dealComposer({type:'shares',to:other.idx,buyer:selling?other.idx:p.idx,seller:selling?p.idx:other.idx,company:corporateId,shares:5,price:(corporateSharePrice(s,corporateId)||1)*5});return
 }
 if(result){if(result.ok)note(s,current(s).name+' · '+result.message);render();corporateDashboard();toast(result.message)}
}

let exchangeTab='market',exchangeId=null;
function stockCanAct(){return exchangeEnabled(s)&&!isComputer(current(s))&&['roll','end'].includes(s.phase)}
function stockSpark(l){
 if(!l||!l.prices.length)return '';
 const data=l.prices.slice(-30),values=data.map(x=>x.price),low=Math.min(...values),high=Math.max(...values),points=data.map((x,i)=>[8+(data.length===1?0:i/(data.length-1)*304),66-(x.price-low)/Math.max(1,high-low)*58].join(',')).join(' ');
 return '<div class="stock-chart" role="img" aria-label="Share price history, '+low+' to '+high+' FC"><svg viewBox="0 0 320 76" preserveAspectRatio="none"><path d="M8 66H312 M8 37H312 M8 8H312" stroke="#dbe4e7" stroke-dasharray="3 4" fill="none"/><polyline points="'+points+'" fill="none" stroke="#287c8e" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg><div><span>R'+data[0].round+' · '+formatFC(data[0].price)+'</span><span>R'+data.at(-1).round+' · '+formatFC(data.at(-1).price)+'</span></div></div>';
}
function stockDashboard(tab=exchangeTab,id=exchangeId){
 exchangeTab=['market','portfolio','orders','earnings','tenders','buybacks'].includes(tab)?tab:'market';
 const x=getExchange(s),p=current(s),can=stockCanAct();
 if(!exchangeEnabled(s)){openModal('Stock exchange','<p>Enable Strategy, Corporate governance and Stock exchange in New game to use the v0.7 market.</p><button class="secondary" data-close>Back to board</button>');return}
 const all=Object.keys(x.listings).filter(id=>stockListing(s,id)),selected=all.includes(id)?id:all[0],company=govFind(s,selected),l=stockListing(s,selected),r=corporateRecord(s,selected),q=stockQuote(s,selected);exchangeId=selected;
 const tabs='<div class="category-tabs strategy-tabs stock-tabs">'+[['market','Market'],['portfolio','Portfolio'],['orders','Orders'],['earnings','Earnings'],['tenders','Takeovers'],['buybacks','Buybacks']].map(([key,label])=>'<button data-stock-tab="'+key+'" class="'+(exchangeTab===key?'active':'')+'">'+label+'</button>').join('')+'</div>';
 const btn=(action,label,enabled=can,extra='')=>'<button class="secondary" data-stock-action="'+action+'" '+extra+' '+(enabled?'':'disabled')+'>'+label+'</button>';
 const selector=selected?'<label>Listed company<select id="stockSelect" data-stock-select>'+all.map(k=>'<option value="'+esc(k)+'" '+(k===selected?'selected':'')+'>'+esc(strategyCompanyName(k))+' · '+formatFC(stockQuote(s,k).price)+'</option>').join('')+'</select></label>':'';
 const summary='<div class="ops-hero stock-hero"><div><small>'+esc(p.name)+' · INVESTMENT WALLET</small><h3>Stock exchange</h3></div><div><small>Available funds</small><strong>'+formatFC(walletBalance(s,p.idx))+'</strong></div></div>';
 let content='';
 if(exchangeTab==='portfolio'){
  const a=investorPortfolio(s,p.idx);
  content='<div class="ops-grid">'+opsMoney('Wallet',a.wallet)+opsMoney('Share value',a.equity)+opsMoney('Estimated net worth',a.netWorth)+'</div><p class="muted-text">Listed holdings use market reference prices; private holdings use indicative valuations. Company treasury is included in equity estimates, not counted again as wallet cash.</p><h3>Your investments</h3>'+(a.holdings.length?a.holdings.map(h=>'<div class="deal-card"><div class="strategy-head"><b>'+esc(h.name)+'</b><b>'+formatFC(h.value)+'</b></div><p>'+h.shares+' shares · '+formatFC(h.price)+' / share · '+(h.bust?'Closed · equity lost':h.listed?'Listed':'Private')+' · '+(h.controller===p.idx?'Controller':'Minority shareholder')+'</p>'+(h.bust?'<small>Historical holding — trading closed.</small>':h.listed?'<p>Last-round holding change <strong class="'+(h.change<0?'ops-loss':'ops-gain')+'">'+(h.change>0?'+':'')+formatFC(h.change)+'</strong></p><button class="secondary" data-stock-open="'+esc(h.company)+'">View listing</button>':'<button class="secondary" data-corp-open="'+esc(h.company)+'">View company</button>')+'</div>').join(''):'<p>No company shares yet. Establish a company, negotiate private equity, or buy listed shares.</p>');
 }else if(exchangeTab==='orders'){
  const orders=x.orders.filter(o=>o.player===p.idx).slice().reverse(),fills=x.history.filter(h=>h.type==='fill'&&(h.buyer===p.idx||h.seller===p.idx)).slice(-15).reverse();
  content='<h3>Your orders</h3><p class="muted-text">Limit orders last three rounds. Funds and shares are checked at entry and settlement, not escrowed. Partial fills remain open until completion, cancellation or expiry.</p>'+(orders.length?orders.map(o=>'<div class="deal-card"><div class="strategy-head"><b>'+esc(o.side.toUpperCase())+' #'+o.id+' · '+esc(strategyCompanyName(o.company))+'</b><span class="deal-chip">'+esc(o.status)+'</span></div><p>Filled '+o.filled+' / '+o.quantity+' · limit '+formatFC(o.limit)+' · turnover '+formatFC(o.value)+' · expires turn '+o.expiresTurn+'</p>'+(o.status==='open'?btn('cancel','Cancel remaining',can,'data-order="'+o.id+'"'):'')+'</div>').join(''):'<p>No orders placed.</p>')+'<h3>Recent executions</h3>'+(fills.map(h=>'<div class="deal-card"><b>'+esc(strategyCompanyName(h.company))+' · '+(h.buyer===p.idx?'BUY':'SELL')+'</b><p>'+h.quantity+' × '+formatFC(h.price)+' · '+formatFC(h.amount)+' · round '+h.round+'</p></div>').join('')||'<p>No executed exchange trades.</p>');
 }else if(exchangeTab==='tenders'){
  const tenders=x.tenders.slice().reverse(),tq=selected?stockTenderQuote(s,selected,p.idx):null;
  content=selector+(selected?'<div class="deal-card"><h3>Premium tender</h3><p>Acquire control of an independent listed rival after holding at least 20 shares. A one-round tender requests enough of the controller’s shares to reach 51, at 150% of the reference price. The controller may pay a personal-wallet defense fee during the window. No additional founding credit.</p><p class="muted-text">'+esc(tq.message)+'</p>'+(tq.cost!==undefined?'<div class="ops-grid">'+opsMoney('Price per share',tq.price)+opsMoney('Tender total',tq.cost)+opsMoney('Defense fee',tq.defenseCost)+'</div><p>Shares required: '+tq.needed+'</p>':'')+btn('tender','Launch premium tender',can&&tq.ok)+'</div>':'<p>No public listings yet.</p>')+'<h3>Tender history</h3>'+(tenders.map(t=>'<div class="deal-card"><div class="strategy-head"><b>'+esc(strategyCompanyName(t.company))+' · #'+t.id+'</b><span class="deal-chip">'+esc(t.status)+'</span></div><p>'+esc(strategyName(t.bidder))+' bids for '+t.quantity+' shares from '+esc(strategyName(t.seller))+' · '+formatFC(t.cost)+'</p><small>Resolution turn '+t.resolveTurn+' · Defense '+formatFC(t.defenseCost)+'</small><div class="deal-actions">'+(t.status==='open'&&p.idx===t.seller?btn('defend','Defend · '+formatFC(t.defenseCost),can,'data-tender="'+t.id+'"'):'')+(t.status==='open'&&p.idx===t.bidder?btn('cancel-tender','Cancel tender',can,'data-tender="'+t.id+'"'):'')+'</div></div>').join('')||'<p>No tender bids.</p>');
 }else if(!selected){
  content='<div class="deal-card"><h3>No listed companies</h3><p>Establish a viable company, grow to stage 3, appoint a board and approve an IPO under Corporate. Listed shares will appear here.</p><button class="secondary" data-stock-corporate="true">Corporate governance</button></div>';
 }else if(exchangeTab==='earnings'){
  content=selector+'<h3>Settled operating reports</h3><p class="muted-text">Reports are published when the company completes its actual operating cycle. Profit excludes financing payments, as in Operations.</p>'+(l.reports.length?l.reports.slice().reverse().slice(0,16).map(a=>'<div class="deal-card"><div class="strategy-head"><b>Round '+a.round+' · Stage '+a.stage+'</b><span class="deal-chip">'+(a.profit>=0?'Profit':'Loss')+'</span></div><div class="ops-grid">'+opsMoney('Revenue',a.revenue)+opsMoney('Operating profit',a.profit)+opsMoney('Cash',a.cash)+opsMoney('Expenses',a.overhead+a.payroll)+opsMoney('Payables + loan',a.payables+a.loan)+opsMoney('EPS',a.eps)+'</div><small>Turn '+a.turn+' · '+a.shares+' outstanding shares · unpaid investor distributions '+formatFC(a.investorOwed)+'</small></div>').join(''):'<p>No post-listing operating reports yet.</p>');
 }else if(exchangeTab==='buybacks'){
  const own=company.p===p,approved=s.governance.motions.filter(m=>m.company===selected&&m.action==='buyback'&&['pending','approved'].includes(m.status));
  content=selector+'<div class="ops-grid">'+opsMoney('Company treasury',company.e.cash)+ '<div class="ops-metric"><small>Treasury shares</small><strong>'+(r.treasuryShares||0)+'/20</strong></div><div class="ops-metric"><small>Outstanding</small><strong>'+(100-(r.treasuryShares||0))+'</strong></div></div><div class="deal-card"><h3>Repurchase public shares</h3><p>Board-approved buybacks exchange company cash for public shares held in treasury. Treasury shares receive no dividends and carry no vote. The company must retain FC 150 cash and have no overdue obligations.</p><div class="new-grid"><label>Quantity (1–10)<input id="buybackQty" type="number" min="1" max="10" value="1"></label><label>Maximum price per share (FC)<input id="buybackCap" type="number" min="1" value="'+q.ask+'"></label></div>'+btn('buyback-motion','Propose buyback motion',can&&own&&r.publicShares>0)+'</div><h3>Buyback authorizations</h3>'+(approved.map(m=>'<div class="deal-card"><div class="strategy-head"><b>'+esc(m.target.replace('@',' shares @ FC '))+'</b><span class="deal-chip">'+esc(m.status)+'</span></div><p>Motion '+m.id+' · '+esc(stockBuybackQuote(s,selected,m.target).message)+'</p>'+btn('execute-buyback','Execute buyback',can&&own&&m.status==='approved'&&stockBuybackQuote(s,selected,m.target).ok,'data-motion="'+m.id+'"')+'</div>').join('')||'<p>No open buyback motions.</p>')+'<button class="secondary" data-corp-open="'+esc(selected)+'">Corporate board votes</button>';
 }else{
  const priceClass=q.change<0?'ops-loss':'ops-gain',book=x.orders.filter(o=>o.company===selected&&o.status==='open');
  content=selector+'<div class="stock-quote"><div><small>REFERENCE PRICE</small><strong>'+formatFC(q.price)+'</strong><span class="'+priceClass+'">'+(q.change>0?'+':'')+formatFC(q.change)+' last round</span></div><div><small>Public bid / ask</small><b>'+formatFC(q.bid)+' / '+formatFC(q.ask)+'</b><small>'+r.publicShares+' public shares · '+(r.treasuryShares||0)+' treasury shares</small></div></div>'+stockSpark(l)+'<div class="ops-grid">'+opsMoney('Market capitalization',q.price*(100-(r.treasuryShares||0)))+'<div class="ops-metric"><small>Your shares</small><strong>'+(r.shares[p.idx]||0)+'</strong></div><div class="ops-metric"><small>Open orders</small><strong>'+book.length+'</strong></div></div><div class="deal-card"><h3>Place a limit order</h3><div class="new-grid"><label>Side<select id="stockSide"><option value="buy">Buy</option><option value="sell">Sell</option></select></label><label>Quantity (1–20)<input type="number" id="stockQty" min="1" max="20" value="1"></label></div><label>Limit per share (FC)<input type="number" id="stockLimit" min="1" max="1000000" value="'+q.ask+'"></label><p class="muted-text">Buy limit = maximum price; sell limit = minimum price. Unfilled portions remain open for three rounds. Your current sale capacity is '+stockSellable(s,selected,p.idx)+' shares.</p>'+btn('place','Place limit order',can)+'</div><h3>Open order book</h3>'+(book.length?'<div class="stock-book">'+['buy','sell'].map(side=>'<div><b>'+side.toUpperCase()+'</b>'+book.filter(o=>o.side===side).sort((a,b)=>side==='buy'?b.limit-a.limit||a.id-b.id:a.limit-b.limit||a.id-b.id).slice(0,8).map(o=>'<div class="stock-book-row"><span>'+o.remaining+' shares</span><b>'+formatFC(o.limit)+'</b></div>').join('')+'</div>').join('')+'</div>':'<p>No open player limit orders. The finite public pool supplies liquidity at its bid and ask.</p>')+'<div class="deal-card"><h3>Latest stock activity</h3>'+(l.lastTrade?'<p>Last execution '+l.lastTrade.quantity+' × '+formatFC(l.lastTrade.price)+' · turn '+l.lastTrade.turn+'</p>':'<p>No market trades yet.</p>')+(l.reports.length?'<p>Latest earnings '+formatFC(l.reports.at(-1).profit)+' · revenue '+formatFC(l.reports.at(-1).revenue)+'</p>':'')+'</div>';
 }
 openModal('Stock exchange',summary+(!can?'<div class="goal-warning">Read-only during movement or a computer-controlled turn.</div>':'')+tabs+'<div class="ops-content">'+content+'</div><div class="dialog-actions"><button class="secondary" data-close>Back to board</button></div>');
 if($('#stockSide'))$('#stockSide').onchange=()=>{$('#stockLimit').value=$('#stockSide').value==='buy'?String(q.ask):String(q.bid)};
}
function handleStockAction(d){
 if(!stockCanAct())return;
 let result;const id=exchangeId;
 if(d.stockAction==='place')result=placeStockOrder(s,id,$('#stockSide')?.value,Number($('#stockQty')?.value),Number($('#stockLimit')?.value));
 else if(d.stockAction==='cancel')result=cancelStockOrder(s,Number(d.order));
 else if(d.stockAction==='tender')result=launchStockTender(s,id);
 else if(d.stockAction==='defend'||d.stockAction==='cancel-tender')result=respondStockTender(s,Number(d.tender),d.stockAction==='defend'?'defend':'cancel');
 else if(d.stockAction==='buyback-motion'){const target=String(Number($('#buybackQty')?.value))+'@'+String(Number($('#buybackCap')?.value));result=proposeMotion(s,id,'buyback',target)}
 else if(d.stockAction==='execute-buyback'){const m=s.governance.motions.find(m=>m.id===Number(d.motion)&&m.company===id&&m.action==='buyback');if(m)result=executeCorporate(s,id,'buyback',m.target)}
 if(result){if(result.ok)note(s,current(s).name+' · '+result.message);render();stockDashboard();toast(result.message)}
}

let innovationTab='lab',innovationId=null;
function innovationCanAct(){return innovationEnabled(s)&&!isComputer(current(s))&&['roll','end'].includes(s.phase)}
function innovationForecastHTML(a,c){
 if(!a.innovation?.enabled)return '';
 const v=a.innovation;
 return '<div class="market-impact innovation-impact"><h3>Innovation &amp; competitive position</h3><div class="ops-grid">'+opsMoney('Base sales bonus',v.revenue)+opsMoney('Added overhead',v.overhead)+'<div class="ops-metric"><small>Market share modifier</small><strong>'+(v.shareBonus>=0?'+':'')+v.shareBonus+'%</strong></div></div><p>Product generation '+v.quality+'/3 · brand recognition '+v.brand*20+'/100 · '+v.patents+' active patents · '+v.licenses+' paid licenses. Royalties settle separately at the start of a round.</p><button class="secondary" data-innovation-open="'+esc(c.id)+'">Open innovation lab</button></div>';
}
function innovationDashboard(tab=innovationTab,id=innovationId){
 innovationTab=['lab','patents','licensing','competition'].includes(tab)?tab:'lab';
 const i=getInnovation(s),p=current(s),can=innovationCanAct();
 if(!innovationEnabled(s)){openModal('Innovation & IP','<p>Enable Business innovation in New game to explore R&amp;D, patents, licenses and market share.</p><button class="secondary" data-close>Back to board</button>');return}
 const all=s.players.flatMap(owner=>owner.companies.map(c=>({owner,c,e:getEconomy(c)}))).filter(x=>x.e&&innovationRecord(s,x.c.id));
 const selected=all.find(x=>x.c.id===id)||all.find(x=>x.owner===p)||all[0];
 innovationId=selected?.c.id||null;
 const tabs='<div class="category-tabs strategy-tabs innovation-tabs">'+[['lab','R&D lab'],['patents','Patent registry'],['licensing','Licensing'],['competition','Competition']].map(([key,label])=>'<button data-innovation-tab="'+key+'" class="'+(innovationTab===key?'active':'')+'">'+label+'</button>').join('')+'</div>';
 const btn=(action,label,allowed,attrs='')=>'<button class="secondary" data-innovation-action="'+action+'" '+attrs+operationDisabled(allowed)+'>'+esc(label)+'</button>';
 const options=(rows,chosen)=>rows.map(x=>'<option value="'+esc(x.c.id)+'" '+(x.c.id===chosen?'selected':'')+'>'+esc(x.c.name)+' · '+esc(x.owner.name)+'</option>').join('');
 const metric=(label,value)=>'<div class="ops-metric"><small>'+esc(label)+'</small><strong>'+esc(value)+'</strong></div>';
 const header='<div class="ops-hero innovation-hero"><div><small>RESEARCH · PRODUCT · BRAND</small><h3>Innovation &amp; IP</h3></div><div><small>Round '+gameRoundForUI()+'</small><strong>'+i.stats.patents+' patents</strong></div></div>';
 const selector=all.length?'<label class="ops-selector"><span>Company</span><select data-innovation-select>'+options(all,innovationId)+'</select></label>':'';
 let content='';
 if(innovationTab==='lab'){
  if(!selected)content='<div class="deal-card"><h3>Establish your first company</h3><p>Collect the five required cards to unlock R&amp;D, product development and brand campaigns.</p></div>';
  else{
   const {c,e,owner}=selected,r=innovationRecord(s,c.id),v=innovationImpact(s,c),own=owner===p;
   const project=r.project,progress=project?Math.max(0,Math.min(100,(gameRoundForUI()-project.startRound)*50)):0;
   const actionCard=(action,title,desc)=>{
    const q=innovationQuote(s,c.id,action);
    return '<div class="deal-card innovation-card"><div><h3>'+esc(title)+'</h3><p>'+esc(desc)+'</p><small>'+esc(q.message)+'</small></div>'+btn(action,q.cost===undefined?title:title+' · '+formatFC(q.cost),can&&own&&q.ok)+'</div>';
   };
   content=selector+'<div class="ops-grid">'+opsMoney('Company cash',e.cash)+metric('Research credits',r.research+'/4')+metric('Product generation',r.quality+'/3')+metric('Brand recognition',r.brand*20+'/100')+metric('Active patents',v.patents)+metric('Market share (opening)',(v.share/100).toFixed(2)+'%')+'</div><div class="deal-card"><div class="strategy-head"><h3>Research department</h3><span class="deal-chip">'+(project?'In development':'Available')+'</span></div>'+(project?'<p>Completes in round '+project.completeRound+' · +2 research credits</p><div class="innovation-progress" role="progressbar" aria-valuenow="'+progress+'" aria-valuemin="0" aria-valuemax="100"><span style="width:'+progress+'%"></span></div>':'<p>Launch a two-round research project to earn research credits.</p>')+'<small>'+r.completed+' completed projects · '+formatFC(r.spent)+' total innovation investment</small></div><div class="ops-grid">'+opsMoney('Royalties received',r.royaltiesIn)+opsMoney('Royalties paid',r.royaltiesOut)+opsMoney('Net royalties',r.royaltiesIn-r.royaltiesOut)+'</div>'+actionCard('research','Start R&D','Two rounds · +2 research credits, maximum 4.')+actionCard('upgrade','Upgrade product','Spend one research credit. Each generation adds FC 26 base sales and FC 4 overhead per cycle.')+actionCard('patent','Register patent','Spend one research credit to protect this product generation for 12 rounds. Each active patent adds FC 6 base sales.')+actionCard('brand','Build brand','Each campaign adds 20 recognition, FC 12 base sales and FC 2 overhead per cycle. Maximum five campaigns.')+innovationForecastHTML(cycleProjection(c,s),c);
  }
 }else if(innovationTab==='patents'){
  const patents=patentRegistry(s);
  content='<p class="muted-text">Patents are fictional, company-owned assets. A product generation may be patented once. Protection lasts 12 rounds, and each active patent permits two nonexclusive licenses. Expired patents remain in the registry.</p>'+ (patents.length?patents.slice().reverse().map(a=>'<div class="deal-card"><div class="strategy-head"><b>Patent #'+a.id+' · '+esc(a.name)+'</b><span class="deal-chip">'+(a.active?'Active':'Expired')+'</span></div><p>'+esc(strategyCompanyName(a.company))+' · '+esc(strategyName(a.owner))+'</p><small>Registered round '+a.filedRound+' · Expires round '+a.expiresRound+'</small><div class="deal-actions"><button class="secondary" data-innovation-tab="licensing">Licensing desk</button></div></div>').join(''):'<p>No patents registered yet. Research, develop a product generation and register it in the lab.</p>');
 }else if(innovationTab==='licensing'){
  const patents=patentRegistry(s).filter(a=>a.active&&a.expiresRound>=gameRoundForUI()+2),contracts=i.licenses.filter(l=>l.buyer===p.idx||l.seller===p.idx||all.some(x=>x.owner===p&&[l.licensor,l.licensee].includes(x.c.id)));
  const contractRows=contracts.slice().reverse().map(l=>'<div class="deal-card"><div class="strategy-head"><b>License #'+l.id+' · Patent #'+l.patent+'</b><span class="deal-chip">'+esc(l.status)+'</span></div><p>'+esc(strategyCompanyName(l.licensor))+' → '+esc(strategyCompanyName(l.licensee))+' · '+formatFC(l.rate)+' / round</p><small>'+(l.startRound?'Rounds '+l.startRound+'–'+(l.endRound-1)+' · paid '+formatFC(l.paid):'Request from '+esc(strategyName(l.requester))+' · expires round '+l.expiresRound)+'</small><div class="deal-actions">'+(l.status==='pending'&&p.idx===l.recipient?btn('accept','Accept',can,'data-license="'+l.id+'"')+btn('reject','Reject',can,'data-license="'+l.id+'"'):'')+(l.status==='pending'&&p.idx===l.requester?btn('cancel','Cancel',can,'data-license="'+l.id+'"'):'')+'</div></div>').join('');
  content='<p class="muted-text">Select a patent and a licensee company. Either participating controller may propose a deal; the other must accept. Up to four rounds of paid access, shortened by patent expiry. A paid license adds FC 24 base sales and FC 2 overhead. Unaffordable royalties end the contract, with no debt or unpaid license access.</p>'+
   (patents.length&&all.length>1?'<div class="deal-card"><h3>Propose a technology license</h3><label>Patent<select id="innovationPatent">'+patents.map(a=>'<option value="'+a.id+'">#'+a.id+' · '+esc(a.name)+' · '+esc(strategyCompanyName(a.company))+'</option>').join('')+'</select></label><label>Licensee (pays royalties)<select id="innovationLicensee">'+options(all,innovationId)+'</select></label><label>Royalty per round (FC 5–40)<input id="innovationRate" type="number" min="5" max="40" step="1" value="12"></label>'+btn('propose','Send license proposal',can)+'</div>':'<p>Licensing requires at least two companies and an active patent.</p>')+'<div class="ops-grid">'+opsMoney('Game-wide royalties paid',i.stats.royalties)+metric('Accepted licenses',i.stats.accepted)+metric('Royalty payments',i.stats.payments)+'</div><h3>Proposals &amp; contracts</h3>'+(contractRows||'<p>No license requests or contracts for this player yet.</p>');
 }else{
  const groups=[...new Set(Object.values(i.shares).map(r=>r.industry))].sort();
  content='<p class="muted-text">Simulated share of each industry among founded companies only. Round-opening weights reflect product generations, brand, active patents and paid licenses. Equal weight is neutral; competitive sales adjustment is capped at ±12%. New companies appear at the next round boundary.</p>'+(groups.length?groups.map(industry=>{
   const rows=Object.entries(i.shares).filter(([key,r])=>r.industry===industry).sort((a,b)=>b[1].basisPoints-a[1].basisPoints);
   return '<div class="deal-card"><h3>'+esc(industry)+'</h3>'+rows.map(([key,r])=>'<div class="innovation-share"><div><b>'+esc(strategyCompanyName(key))+'</b><span>'+(r.basisPoints/100).toFixed(2)+'% · '+(r.bonus>=0?'+':'')+r.bonus+'% sales</span></div><div class="innovation-progress"><span style="width:'+r.basisPoints/100+'%"></span></div><small>Competitive weight '+r.weight+'</small></div>').join('')+'</div>';
  }).join(''):'<p>No round-opening industry snapshot yet. Establish companies and complete a full round.</p>')+'<h3>Innovation activity</h3>'+(i.history.slice(-12).reverse().map(h=>'<div class="deal-card"><b>'+esc(strategyCompanyName(h.company))+' · Round '+h.round+'</b><p>'+esc(h.message)+'</p></div>').join('')||'<p>No innovation activity recorded.</p>');
 }
 openModal('Business innovation & intellectual property',header+(!can?'<div class="goal-warning">Read-only during movement or a computer-controlled turn.</div>':'')+tabs+'<div class="ops-content">'+content+'</div><div class="dialog-actions"><button class="secondary" data-close>Back to board</button></div>');
}
function handleInnovationAction(d){
 if(!innovationCanAct())return;
 let result;
 if(['research','upgrade','patent','brand'].includes(d.innovationAction))result=executeInnovation(s,innovationId,d.innovationAction);
 if(d.innovationAction==='propose')result=proposeLicense(s,Number($('#innovationPatent').value),$('#innovationLicensee').value,Number($('#innovationRate').value));
 if(['accept','reject','cancel'].includes(d.innovationAction))result=respondLicense(s,Number(d.license),d.innovationAction);
 if(result){if(result.ok){note(s,current(s).name+' · '+result.message);render()}innovationDashboard();toast(result.message)}
}

let supplyId=null,supplyTab='plan';
function supplyCanAct(){return supplyEnabled(s)&&!isComputer(current(s))&&['roll','end'].includes(s.phase)}
function supplyFlow(plan){
 return '<div class="supply-flow"><div><small>Supplier inputs</small><strong>'+plan.purchased+'</strong><b>Procured</b></div><div><small>Production</small><strong>'+plan.produced+'</strong><b>Made / delivered-ready</b></div><div><small>Warehouse</small><strong>'+plan.inventory+'</strong><b>Finished remaining</b></div><div><small>Distribution</small><strong>'+plan.sold+' / '+plan.demand+'</strong><b>Demand served</b></div></div>';
}
function supplyForecastHTML(a,c){
 if(a.supply?.invalid)return '<p class="goal-warning">Supply record unavailable; operating settlement is blocked.</p>';
 if(!a.supply?.active)return supplyEnabled(s)?'<button class="secondary" data-supply-open="'+esc(c.id)+'">Set up supply chain</button>':'';
 const q=a.supply;return '<div class="supply-summary"><h3>Supply chain forecast</h3>'+ (q.wholesalePrice!==undefined?'<p class="muted-text">Campaign prices: '+formatFC(q.wholesalePrice)+' wholesale / '+formatFC(q.retailPrice)+' retail per unit.</p>':'')+supplyFlow(q)+'<div class="ops-grid">'+opsMoney('Projected sales',q.revenue)+opsMoney('Supply operating costs',q.procurement+q.manufacturing+q.freightCost+q.storage)+'</div><button class="secondary" data-supply-open="'+esc(c.id)+'">Manage supply chain</button></div>';
}
function supplyDashboard(tab=supplyTab,id=supplyId){
 supplyTab=['plan','facilities','history'].includes(tab)?tab:'plan';
 if(!supplyEnabled(s)){openModal('Supply chain','<p>Supply chain is disabled. Enable it in New game to test v0.9 manufacturing and distribution.</p><button class="secondary" data-close>Back to board</button>');return}
 const p=current(s),rows=s.players.flatMap(owner=>owner.companies.map(c=>({owner,c,e:getEconomy(c),r:supplyRecord(s,c.id)}))).filter(x=>x.e&&x.r);
 const chosen=rows.find(x=>x.c.id===id)||rows.find(x=>x.owner===p)||rows[0];
 supplyId=chosen?.c.id||null;
 if(!chosen){openModal('Supply chain','<div class="deal-card"><h3>Establish a company first</h3><p>Collect one card from each portfolio category, create a company, then choose a supplier and distribution plan.</p><button class="secondary" data-portfolio-open>View portfolio</button></div>');return}
 const {c,e,r,owner}=chosen,can=supplyCanAct()&&owner===p,a=cycleProjection(c,s),q=a.supply;
 const selector='<label class="ops-selector"><span>Company</span><select data-supply-select>'+rows.map(x=>'<option value="'+esc(x.c.id)+'" '+(x.c.id===c.id?'selected':'')+'>'+esc(x.c.name)+' · '+esc(x.owner.name)+'</option>').join('')+'</select></label>';
 const hero='<div class="ops-hero supply-hero"><div><small>'+esc(CARDS[c.cards.product].title)+'</small><h3>'+esc(c.name)+'</h3></div><div><small>Company cash</small><strong>'+formatFC(e.cash)+'</strong></div></div>';
 const btn=(action,label,allowed,attrs='')=>'<button class="secondary" data-supply-action="'+action+'" '+attrs+operationDisabled(allowed)+'>'+esc(label)+'</button>';
 const tabs='<div class="category-tabs strategy-tabs">'+[['plan','Supply plan'],['facilities','Facilities'],['history','Cycle history']].map(([key,label])=>'<button data-supply-tab="'+key+'" class="'+(supplyTab===key?'active':'')+'">'+label+'</button>').join('')+'</div>';
 if(!r.active){openModal('Supply chain',selector+hero+'<div class="deal-card"><h3>Activate supply operations</h3><p>Optional per company. Activation is free and permanent for this game. Goods and service businesses use delivery units; sales will depend on production, available inventory, demand and distribution instead of automatic revenue. No stock is granted on activation.</p>'+btn('activate','Activate supply chain',can)+'</div><button class="secondary" data-close>Back to board</button>');return}
 const metric=(label,value)=>'<div class="ops-metric"><small>'+esc(label)+'</small><strong>'+esc(value)+'</strong></div>';
 const select=(name,id,opts,selected)=>'<label>'+name+'<select id="'+id+'">'+Object.entries(opts).map(([key,x])=>'<option value="'+key+'" '+(key===selected?'selected':'')+'>'+esc(typeof x==='string'?x:x.name)+'</option>').join('')+'</select></label>';
 const stats='<div class="ops-grid">'+metric('Raw inputs',r.inputs+' / '+q.capacity.warehouse)+metric('Finished units',r.inventory+' / '+q.capacity.warehouse)+metric('Production capacity',q.capacity.production)+metric('Delivery capacity',q.capacity.shipping)+opsMoney('Projected sales',a.revenue)+opsMoney('Projected operating profit',a.profit)+'</div>';
 let content='';
 if(supplyTab==='plan'){
  content=stats+'<div class="deal-card"><h3>Operating plan</h3><div class="supply-form">'+select('Supplier','supplySupplier',SUPPLIERS,r.supplier)+select('Sales channel','supplyChannel',SUPPLY_CHANNELS,r.channel)+select('Transport','supplyFreight',SUPPLY_FREIGHT,r.freight)+select('Inventory policy','supplyPolicy',{lean:'Lean · meet demand',buffer:'Buffer · +3 finished units',stockpile:'Stockpile · extra finished & inputs'},r.policy)+'</div><p class="muted-text">Local suppliers cost more but resist disruptions. Global suppliers offer cheaper inputs but lose more availability during disruptions. Wholesale sells at FC 29 with lower delivery costs; retail earns FC 40 per unit with lower demand and costlier delivery.</p>'+btn('configure','Apply supply plan',can)+'</div><div class="deal-card"><h3>Next operating cycle</h3>'+supplyFlow(q)+'<p>'+esc(SUPPLIERS[q.supplier].name)+' · '+q.availability+' inputs available at '+formatFC(q.inputCost)+' each'+(q.disrupted?' · Supply disruption active':'')+'.</p><div class="ops-grid">'+opsMoney('Procurement',q.procurement)+opsMoney('Manufacturing',q.manufacturing)+opsMoney('Logistics',q.freightCost)+opsMoney('Storage',q.storage)+metric('Wholesale sales',q.wholesale+' units')+metric('Retail sales',q.retail+' units')+metric('Unfulfilled demand',q.unfulfilled+' units')+metric('Raw inputs remaining',q.inputs)+'</div><p class="muted-text">Forecast only. All procurement, production and actual deliveries settle once when the owner ends the turn. Unshipped finished units and unused inputs are retained. No sales revenue is awarded for undelivered units.</p></div>';
 }else if(supplyTab==='facilities'){
  content=stats+'<h3>Capacity investments</h3>'+Object.entries(SUPPLY_FACILITIES).map(([key,f])=>{const z=facilityQuote(s,c.id,key);return '<div class="deal-card supply-facility"><div><b>'+esc(f.name)+' · '+r[key]+'/3</b><p>+'+f.bonus+' '+(key==='factory'?'production units':key==='warehouse'?'units per storage pool':'delivery units')+' per level.</p><small>'+esc(z.message)+'</small></div>'+btn('upgrade','Expand · '+formatFC(z.cost||0),can&&z.ok,'data-facility="'+key+'"')+'</div>'}).join('')+'<p class="muted-text">Growth stages and active logistics/product staff also contribute capacity. Facility upgrades are company reinvestment and retain FC 150 cash with no overdue obligations.</p>';
 }else{
  const t=r.totals;
  content='<div class="ops-grid">'+metric('Inputs purchased',t.purchased)+metric('Units produced',t.produced)+metric('Wholesale units',t.wholesale)+metric('Retail units',t.retail)+opsMoney('Supply sales',t.sales)+opsMoney('Supply expenses',t.procurement+t.manufacturing+t.freight+t.storage)+opsMoney('Facility investment',t.invested)+metric('Unfulfilled demand',t.unfulfilled)+'</div><h3>Recent operating cycles</h3>'+(r.history.length?r.history.slice().reverse().slice(0,16).map(h=>'<div class="deal-card"><div class="strategy-head"><b>Turn '+h.turn+' · '+esc(SUPPLY_CHANNELS[h.channel].name)+'</b><b>'+formatFC(h.revenue)+'</b></div>'+supplyFlow(h)+'<p>Input '+formatFC(h.procurement)+' · conversion '+formatFC(h.manufacturing)+' · freight '+formatFC(h.freightCost)+' · storage '+formatFC(h.storage)+'</p></div>').join(''):'<p>No supply cycles completed yet.</p>');
 }
 openModal('Supply chain & distribution',selector+hero+(!can?'<div class="goal-warning">Read-only: only the active human controller manages this company before rolling or after landing.</div>':'')+tabs+'<div class="ops-content">'+content+'</div><div class="dialog-actions"><button class="secondary" data-close>Back to board</button></div>');
}
function handleSupplyAction(d){
 if(!supplyCanAct())return;let result;
 if(d.supplyAction==='activate')result=activateSupply(s,supplyId);
 if(d.supplyAction==='configure')result=configureSupply(s,supplyId,{supplier:$('#supplySupplier').value,channel:$('#supplyChannel').value,freight:$('#supplyFreight').value,policy:$('#supplyPolicy').value});
 if(d.supplyAction==='upgrade')result=upgradeFacility(s,supplyId,d.facility);
 if(result){if(result.ok){note(s,current(s).name+' · '+result.message);render()}supplyDashboard();toast(result.message)}
}
function businessHub(){
 const tiles=(items)=>'<div class="business-hub">'+items.map(([id,icon,title,desc])=>'<button class="business-tile" id="'+id+'"><span class="tool-icon">'+icon+'</span><span><b>'+title+'</b><small>'+desc+'</small></span></button>').join('')+'</div>';
 openModal('Business tools','<h3>Build &amp; operate</h3>'+tiles([['operationsBtn','⚙','Operations','Employees, earnings and growth'],['supplyBtn','▦','Supply chain','Suppliers, production and delivery'],['innovationBtn','✦','Innovation','Research, patents and brand'],['companyRecordsBtn','▤','My companies','Owned cards and company records'],['networkBtn','▣','Business cards','Collected networking contacts']])+'<h3>Compete &amp; invest</h3>'+tiles([['marketBtn','↗','Market','Demand, events and competition'],['rivalryBtn','⚑','Competition','Price campaigns and insolvency'],['strategyBtn','↔','Strategy','Trades, partnerships and financing'],['corporateBtn','♟','Corporate','Shares, leadership and expansion'],['exchangeBtn','▥','Exchange','Stocks, orders and investments']])+'<div class="dialog-actions"><button class="secondary" data-portfolio-open>Back to portfolio</button><button class="secondary" data-close>Back to board</button></div>');
}

function networkDashboard(idx=current(s).idx){
 const p=s.players.find(x=>x.idx===idx)||current(s),cards=contactCards(s,p.idx);
 const selector='<div class="category-tabs">'+s.players.map(x=>'<button data-net-player="'+x.idx+'" class="'+(x===p?'active':'')+'">'+esc(x.name)+'</button>').join('')+'</div>';
 openModal('Business card collection',selector+'<div class="ops-hero"><div><small>NETWORK · '+esc(p.name)+'</small><h3>'+cards.length+' / '+(s.players.length-1)+' contacts</h3></div><span>▣</span></div><p>Land on an opposing Flunky’s space to exchange personal business cards automatically. Each pair exchanges once per match, even if several Flunkies are present. These cards are separate from company portfolio cards and reserved for future networking features.</p>'+(networkingEnabled(s)?'':'<p>Networking is disabled for this match.</p>')+(cards.length?'<div class="contact-grid">'+cards.map(c=>'<div class="contact-card" style="--pc:'+PLAYERS[c.owner].color+'"><span class="contact-monogram">'+esc(c.name.slice(0,1).toUpperCase())+'</span><div><small>BUSINESS CONTACT</small><h3>'+esc(c.name)+'</h3><p>'+esc(c.company||'Independent founder')+'</p><small>Met on turn '+c.turn+' · '+esc(NODES[c.node]?.type||'Board space')+'</small></div></div>').join('')+'</div>':'<div class="ops-empty">No contacts exchanged yet.</div>')+'<div class="dialog-actions"><button class="secondary" data-portfolio-open>Back to portfolio</button><button class="secondary" data-close>Back to board</button></div>');
}
function baseDashboard(idx=current(s).idx){
 const p=s.players.find(x=>x.idx===idx)||current(s),b=homeBase(p);
 openModal(p.name+' · Home base','<div class="base-hero" style="--pc:'+PLAYERS[p.idx].color+'">'+homeArt(b.level)+'<div><small>ACTIVE BUSINESS LOCATION</small><h3>'+esc(b.name)+'</h3><p>'+esc(b.company||'Establish your first company')+'</p></div></div><p>Upgrade through existing Operations → Reinvest &amp; grow. The home base reflects your highest operating company stage and does not cost extra. If the company closes or changes owner, your base reflects the businesses you still control.</p><div class="base-ladder">'+HOME_BASES.map((name,i)=>'<div class="base-level '+(i===b.level?'current-base':'')+'" style="--pc:'+PLAYERS[p.idx].color+'">'+homeArt(i)+'<span><b>'+esc(name)+'</b><small>'+(i===b.level?'Current home base':i<b.level?'Earlier stage':'Stage '+i+' · locked')+'</small></span></div>').join('')+'</div><div class="dialog-actions">'+(p===current(s)&&p.companies.length?'<button class="primary" id="operationsBtn">Manage operations</button>':'')+'<button class="secondary" data-close>Back to board</button></div>');
}
function rivalryDashboard(){
 const p=current(s),enabled=rivalryEnabled(s),can=enabled&&!isComputer(p)&&['roll','end'].includes(s.phase);
 const rows=s.players.flatMap(owner=>owner.companies.map(c=>{
  const e=getEconomy(c);if(!e)return '';
  const a=cycleProjection(c,s),impact=rivalImpact(s,c),r=rivalryRecord(s,c.id),q=campaignQuote(s,c.id),own=owner===p;
  return '<div class="deal-card competition-card"><div class="strategy-head"><strong>'+esc(c.name)+'</strong><span class="deal-chip">'+esc(owner.name)+'</span></div><p>'+esc(CARDS[c.cards.plan].title)+' · Viability '+companyViability(c).score+'/100</p><div class="ops-grid">'+opsMoney('Projected profit',a.profit)+opsMoney('Cash',e.cash)+opsMoney('Bills due',e.payables)+'</div><p><b>Competitive pressure: '+impact.pressure+'%</b>'+ (impact.rival?' · '+esc(impact.rival):'')+'</p>'+(r.distress?'<div class="rival-warning"><b>Insolvent: '+r.distress+'/2 cycles</b><small>Improve income or contribute capital before next cycle.</small></div>':'')+(campaignActive(s,c)?'<p><b>Loss-leader campaign active</b> · '+(r.campaignUntil-e.cycles)+' own cycles remaining · 30% lower prices</p>':'')+(own?'<div class="dialog-actions"><button class="secondary" data-rival-action="'+(campaignActive(s,c)?'stop':'start')+'" data-company="'+esc(c.id)+'" '+(!can||!campaignActive(s,c)&&!q.ok?'disabled':'')+'>'+(campaignActive(s,c)?'End price campaign':'Start loss-leader campaign')+'</button><button class="secondary" data-operations-company="'+esc(c.id)+'">Operations</button>'+(getStrategy(s)?.enabled?'<button class="secondary" data-strategy-finance="'+esc(c.id)+'">Financing</button>':'')+'</div>'+(!campaignActive(s,c)?'<small>'+esc(q.message)+'</small>':''):'')+'</div>';
 })).join('');
 const closed=s.players.flatMap(owner=>(owner.bustCompanies||[]).map(c=>'<div class="deal-card"><b>'+esc(c.name)+'</b><p>'+esc(owner.name)+' · Closed turn '+c.bust.turn+' · '+esc(c.bust.reason)+'</p><small>Remaining unpaid bills '+formatFC(c.bust.payables)+' · Equity no longer tradeable</small></div>')).join('');
 openModal('Competition & business survival','<p>Opposing businesses in the same industry can reduce your demand when their founding viability is at least 10 points higher. A temporary loss-leader campaign lowers your own selling price 30% and pressures rivals. Two consecutive competitive loss cycles with no cash and overdue bills close a business. You keep your Flunkies and collection; failed companies are archived, not sold or reset.</p>'+(!enabled?'<p>Legacy competition rules are active (bust and campaigns disabled).</p>':'')+(rows||'<p>No operating companies yet.</p>')+'<h3>Closed companies</h3>'+(closed||'<p>None.</p>')+'<div class="dialog-actions"><button class="secondary" data-close>Back to board</button></div>');
}
function collection(){
 const p=current(s);
 openModal(p.name+'’s collection','<h3>Owned companies ('+p.companies.length+')</h3>'+(p.companies.length?p.companies.map(c=>companyRecord(c)).join(''):'<p>No companies yet. Assemble your five-part portfolio to establish one.</p>')+((p.bustCompanies||[]).length?'<h3>Closed companies ('+p.bustCompanies.length+')</h3>'+p.bustCompanies.map(c=>companyRecord(c)).join(''):'')+'<h3>Unassigned cards ('+p.cards.length+')</h3>'+(p.cards.length?'<div class="card-gallery">'+p.cards.map(id=>'<button class="gallery-card" data-card="'+id+'">'+art(CARDS[id])+'<b>'+esc(CARDS[id].title)+'</b><small>'+CAT[CARDS[id].cat].name+'</small></button>').join('')+'</div>':'<p>Roll and land on a card space to begin collecting.</p>'));
}
function launchDialog(){
 const p=current(s);if(!ready(p)||s.phase!=='end')return;
 const selected={cards:p.selection};
 openModal('Establish your company','<div class="launch-intro"><strong>Portfolio complete</strong><p style="margin:4px 0 0">'+esc(idea(selected))+'</p></div>'+summary(selected)+'<form id="companyForm"><label for="companyName"><strong>Company name</strong></label><input id="companyName" maxlength="64" required value="'+esc(CARDS[p.selection.product].title.slice(0,45)+' Co.')+'"><h3>Optional work contracts</h3>'+draftStaffOptions(p,'launch')+'<div id="launchReport">'+viabilityReport(evaluateViability(p.selection,getDraftStaff(p)))+'</div><div id="launchGoalNotice"></div><div class="dialog-actions"><button type="button" class="secondary" data-close>Cancel</button><button type="submit" class="primary">Establish company</button></div></form>');
 function updateLaunchNotice(){
  const r=evaluateViability(p.selection,getDraftStaff(p));
  $('#launchGoalNotice').innerHTML=s.goalMode==='viable'&&!r.viable?'<div class="goal-warning"><strong>Competitive goal:</strong> This company can be founded, but will not count toward the goal below '+VIABLE_THRESHOLD+'/100.</div>':'';
 }
 updateLaunchNotice();
 $('#companyForm').addEventListener('change',e=>{
  if(e.target.dataset.draftStaff==='launch'){
   updateStaffDraft();
   $('#launchReport').innerHTML=viabilityReport(evaluateViability(p.selection,getDraftStaff(p)));
   updateLaunchNotice();
  }
 });
 $('#companyForm').onsubmit=e=>{
  e.preventDefault();const staff=[...e.currentTarget.querySelectorAll('input[name=staff]:checked')].map(x=>x.value),wasWinner=s.winner;
  const c=createCompany(s,$('#companyName').value,staff);if(!c)return;
  render();const won=wasWinner===null&&s.winner!==null;
  openModal(won?'Company founded — goal reached!':'Company established!',(won?'<div class="launch-intro"><strong>'+esc(p.name)+' reached the '+s.target+'-'+(s.goalMode==='viable'?'viable-company':'company')+' game goal.</strong><p style="margin:4px 0 0">You can continue playtesting or start a new game.</p></div>':'')+companyRecord(c,true)+'<div class="dialog-actions"><button class="primary" data-continue>Continue playing</button><button class="secondary" data-new>New game</button></div>');
 };
}
function rules(){
 openModal('How to play','<p><strong>Objective:</strong> Establish a starter company by collecting one card in each of the five portfolio categories. The game goal is '+s.target+' '+(s.goalMode==='viable'?'viable':'established')+' compan'+(s.target===1?'y':'ies')+'.</p><ol><li>Select one of your three Flunkies. Roll two six-sided dice and move exactly their combined total.</li><li>Move clockwise along each ring. At an intersection, choose a connected clockwise branch into or out of an inner level. You can choose a full legal destination or move step-by-step; no space may be visited twice. The center can be crossed to the next clockwise spoke; landing there still returns your Flunky to start.</li><li>Only your final landing awards a card. Labeled spaces draw from the matching deck. Grey opportunity hubs let you choose a deck. Start/home spaces grant no card; the central Return to Start space sends your selected Flunky home.</li><li>Collect product/service, business entity, business plan, leadership, and target customer cards. Optional work contracts can be assigned as staff.</li><li>Keep duplicates in your collection. Choose the cards in your portfolio, name your company, then establish it on your turn. Used cards move into the company record. End your turn to pass play to the next player.</li></ol><h3>Prototype rules</h3><p>The original board artwork and paths are retained. Labels on white circles are a provisional deck map, grey hubs are wild opportunities, and Flunky encounters exchange business cards when enabled, without blocking movement. Doubles do not grant bonus turns. All five-card combinations still qualify for company formation. The first to reach the selected goal is recorded; play can continue.</p><h3>Business viability</h3><p>The deterministic score is out of 100: industry alignment (30), customer fit (25), entity fit (15), leadership fit (20), and optional staffing synergy (10). A 70+ score is viable; 85+ is strong. In Classic mode active founded companies count toward the goal. In Viable companies mode only active companies scoring 70+ count. Closing a business removes it from the current goal count; a previously recorded winner is not revoked. Inspect the score in the Viability Lab, compare owned cards, and assign optional staff at launch. A founded company keeps its score snapshot. This is a fictional playtest assessment, not real-world business advice.</p><h3>Business operations &amp; economy</h3><p>Each founded company begins with 500 fictional Flunky Credits (FC). At the end of each owner turn it earns revenue, pays overhead and active employee wages, and carries unpaid expenses forward. Manage companies before rolling or after landing. Hire collected work contracts, pause or release employees, reinvest in marketing, efficiency and product development, or expand through five growth stages. Spending is limited by company cash and blocked by unpaid expenses. Operations do not alter founding viability or the existing victory rules.</p><h3>Dynamic market &amp; computer opponents</h3><p>Market conditions update once per complete round. Industry trends and customer demand change sales; economic cycles and risk/opportunity events affect revenue and overhead. Rival companies in the same industry or customer segment apply competition pressure based on the round-opening company snapshot. Market effects never change the founding viability score or win rules. New game lets you choose static market, Human or Computer for each seat, and local AI autoplay can be paused or stepped one action at a time.</p><h3>Negotiation &amp; business strategy</h3><p>Open Strategy to exchange unassigned cards or deal-wallet cash, propose four-round partnerships, and agree to company purchases or sales. Each seat starts with FC 300 in a separate deal wallet. Companies may receive owner capital, distribute earned surplus, borrow fixed-cost loans, or accept a minority investor. Company transfers preserve founder victory credit, assets and financing obligations. Offers require bilateral approval and may expire; no assets move before acceptance. All amounts are fictional game credits.</p><h3>Corporate governance &amp; expansion</h3><p>Open Corporate to appoint collected leadership, negotiate minority share transfers, distribute earned dividends, link subsidiaries, open franchises and negotiate mergers. Active boards approve expansion motions; eligible companies may issue 20 shares through a simulated IPO. Controller keeps at least 51 shares; original founding credit remains. All securities and credits are fictional.</p><h3>Stock exchange &amp; investment portfolios</h3><p>Open Exchange after an IPO. Reference prices update each round from operating performance and valuation. Use limit orders, review earnings, negotiate premium takeover tenders and authorize share buybacks through the board. All shares and credits are fictional.</p><h3>Innovation &amp; intellectual property</h3><p>Open Innovation to invest company cash in two-round R&amp;D projects, product generations, brand campaigns and fictional patents. License agreements require both controllers to consent; royalties transfer between real in-game company treasuries at round opening. Industry share snapshots apply a bounded competitive adjustment to sales. These assets stay with the company and never change founding cards or victory rules.</p><h3>Supply chain &amp; distribution</h3><p>Open Business tools → Supply chain to activate company-level sourcing, production or service delivery, inventory and sales. Choose supplier, freight, inventory policy and wholesale/retail channels; all deliveries and costs settle on the existing operating cycle. Upgrades increase capacity. Use the Portfolio button to review cards without leaving the board. Classic art restores the original map.</p><h3>Networking, competition &amp; home bases</h3><p>Final landing on a space with opponents exchanges one collectible business card per opposing player, once per match. Stronger same-industry rivals and optional loss-leader campaigns reduce demand. Two consecutive competitive insolvent loss cycles close a business; its cards, debts and financial history are retained, active contracts stop, and its equity is untradeable. The home base follows the highest operating company stage. The previously declared winner remains recorded.</p><h3>Original portfolio dock</h3><img class="sheet-preview" src="assets/portfolio.webp" alt="Original physical five-card company portfolio dock"><div class="dialog-actions"><button class="primary" data-close>Return to game</button></div>');
}
function setup(){
 const currentNames=s.players.map(p=>p.name);
 openModal('New game','<p>Choose your playtest settings. Starting a new game will replace the current save on this device.</p><form id="setupForm"><div class="new-grid"><label>Players<select id="numPlayers"><option value="1">1 — solo playtest</option><option value="2">2 — local multiplayer</option><option value="3">3 — local multiplayer</option><option value="4">4 — local multiplayer</option></select></label><label>Company goal<select id="target"><option value="1">1 company</option><option value="2">2 companies</option><option value="3">3 companies</option></select></label></div><label><strong>Goal rule</strong><select id="goalMode"><option value="classic">Classic — active founded companies count</option><option value="viable">Competitive — only viable companies (70+) · active companies</option></select></label><label><strong>Market rules</strong><select id="marketMode"><option value="dynamic">Dynamic market &amp; events</option><option value="static">Static economy (v0.3)</option></select></label><label><strong>Business strategy</strong><select id="strategyMode"><option value="on">Negotiation &amp; financing enabled</option><option value="off">Classic v0.4 (strategy off)</option></select></label><label><strong>Corporate governance</strong><select id="governanceMode"><option value="on">Shares, leadership &amp; corporate expansion</option><option value="off">v0.5 rules (governance off)</option></select></label><label><strong>Stock exchange</strong><select id="exchangeMode"><option value="on">Listed share trading and investment portfolios</option><option value="off">v0.6 rules (exchange off)</option></select></label><label><strong>Business innovation</strong><select id="innovationMode"><option value="on">R&amp;D, patents, licensing and market share</option><option value="off">v0.7 rules (innovation off)</option></select></label><label><strong>Supply chain</strong><select id="supplyMode"><option value="on">Suppliers, manufacturing and distribution</option><option value="off">v0.8 rules (supply chain off)</option></select></label><label><strong>Networking</strong><select id="networkMode"><option value="on">Collect business cards on encounters</option><option value="off">No networking encounters</option></select></label><label><strong>Competitive survival</strong><select id="rivalMode"><option value="on">Viability pressure, loss leaders &amp; business failure</option><option value="off">v0.9 economy (no bust)</option></select></label><label><strong>Match controls</strong><select id="matchType"><option value="custom">Custom / choose each seat</option><option value="human">Human vs human</option><option value="mixed">Human vs computer</option><option value="computer">Computer vs computer / spectator</option></select></label><div id="nameFields" class="new-grid"></div><div class="dialog-actions"><button type="button" class="secondary" data-close>Keep current game</button><button class="primary" type="submit">Start new game</button></div></form>');
 $('#numPlayers').value=s.players.length;$('#target').value=s.target;$('#goalMode').value=s.goalMode||'classic';$('#marketMode').value=getMarket(s)?.enabled===false?'static':'dynamic';$('#matchType').value='custom';$('#strategyMode').value=getStrategy(s)?.enabled===false?'off':'on';$('#governanceMode').value=governanceEnabled(s)?'on':'off';$('#exchangeMode').value=exchangeEnabled(s)?'on':'off';$('#innovationMode').value=innovationEnabled(s)?'on':'off';$('#supplyMode').value=supplyEnabled(s)?'on':'off';$('#networkMode').value=networkingEnabled(s)?'on':'off';$('#rivalMode').value=rivalryEnabled(s)?'on':'off';
 function names(){let n=Number($('#numPlayers').value),inds=n===2?[0,2]:Array.from({length:n},(_,i)=>i);
  const preset=$('#matchType').value;
  $('#nameFields').innerHTML=inds.map((idx,i)=>{const controller=preset==='computer'||preset==='mixed'&&i>0||preset==='custom'&&isComputer(s.players[i])?'computer':'human';return '<div class="seat-controls"><label>'+PLAYERS[idx].name+' player<input maxlength="24" class="new-name" value="'+esc(n===s.players.length?currentNames[i]:PLAYERS[idx].name)+'" placeholder="'+PLAYERS[idx].name+'"></label><label>Controller<select class="new-controller"><option value="human" '+(controller==='human'?'selected':'')+'>Human</option><option value="computer" '+(controller==='computer'?'selected':'')+'>Computer (AI)</option></select></label></div>'}).join('');
 }
 names();$('#numPlayers').onchange=names;$('#matchType').onchange=()=>{if($('#matchType').value==='mixed'&&Number($('#numPlayers').value)<2)$('#numPlayers').value='2';names()};
 $('#setupForm').onsubmit=e=>{e.preventDefault();s=newGame(Number($('#numPlayers').value),Number($('#target').value),[...document.querySelectorAll('.new-name')].map(x=>x.value),Math.random,$('#goalMode').value,{market:$('#marketMode').value!=='static',strategy:$('#strategyMode').value!=='off',governance:$('#governanceMode').value!=='off',exchange:$('#exchangeMode').value!=='off',innovation:$('#innovationMode').value!=='off',supply:$('#supplyMode').value!=='off',networking:$('#networkMode').value!=='off',rivalry:$('#rivalMode').value!=='off',controllers:[...document.querySelectorAll('.new-controller')].map(x=>x.value)});note(s,'A new playtest has begun.');mode='destination';closeModal();render();toast('New game started.');};
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||b.disabled)return;
 const d=b.dataset;
 if(isComputer(current(s))&&(d.pawn!==undefined||d.node||d.hub||d.opsAction||d.strategyAction||d.offerAction||d.corpAction||d.stockAction||d.innovationAction||d.supplyAction||d.rivalAction||['roll','endTurn','skipHub','launch','labLaunch','optimizePortfolio'].includes(b.id))){toast('Computer control is active. Pause or step AI from the turn panel.');return}
 if('portfolioClose' in d){closePortfolio();return}
 if('portfolioOpen' in d){showPortfolio();return}
 if('close' in d){closeModal();return}
 if('continue' in d){s.continued=true;save();closeModal();return}
 if('new' in d){setup();return}
 if(d.base!==undefined){baseDashboard(Number(d.base));return}
 if(d.netPlayer!==undefined){networkDashboard(Number(d.netPlayer));return}
 if(d.rivalAction){const r=d.rivalAction==='start'?startCampaign(s,d.company):stopCampaign(s,d.company);if(r.ok){note(s,r.message);render()}rivalryDashboard();toast(r.message);return}
 if(d.supplyTab){supplyDashboard(d.supplyTab);return}
 if(d.supplyOpen){supplyDashboard('plan',d.supplyOpen);return}
 if(d.supplyAction){handleSupplyAction(d);return}
 if(d.operationsCompany){operationsDashboard(d.operationsCompany,'overview');return}
 if(d.innovationTab){innovationDashboard(d.innovationTab);return}
 if(d.innovationOpen){innovationDashboard("lab",d.innovationOpen);return}
 if(d.innovationAction){handleInnovationAction(d);return}
 if(d.stockTab){stockDashboard(d.stockTab);return}
 if(d.stockOpen){stockDashboard('market',d.stockOpen);return}
 if(d.stockCorporate){corporateDashboard('overview');return}
 if(d.stockAction){handleStockAction(d);return}
 if(d.corpTab){corporateDashboard(d.corpTab);return}
 if(d.corpOpen){corporateDashboard('overview',d.corpOpen);return}
 if(d.corpAction){handleCorporateAction(d);return}
 if(d.strategyTab){strategyDashboard(d.strategyTab);return}
 if(d.strategyFinance){dealCompanyId=d.strategyFinance;strategyDashboard('finance');return}
 if(d.strategyAction){handleStrategyAction(d);return}
 if(d.offerAction){handleOfferAction(d);return}
 if(d.marketTab){marketDashboard(d.marketTab);return}
 if(d.opsTab){operationsDashboard(opsCompanyId,d.opsTab);return}
 if(d.opsAction){handleOperationsAction(d);return}
 if(d.library){viewLibrary(d.library);return}
 if(d.card){inspectCard(d.card);return}
 if(d.pawn!==undefined){if(choosePawn(s,Number(d.pawn)))render();return}
 if(d.node){if(moveTo(s,d.node,mode==='step')){render();if(s.lastDraw)toast('Collected: '+CARDS[s.lastDraw].title)}return}
 if(d.hub){if(chooseHub(s,d.hub)){render();if(s.lastDraw)toast('Collected: '+CARDS[s.lastDraw].title)}return}
 if(d.mode){mode=d.mode;render();return}
 switch(b.id){
  case 'roll': if(roll(s)){render();toast('Rolled '+s.dice[0]+' + '+s.dice[1]+' = '+(s.dice[0]+s.dice[1]));}break;
  case 'endTurn':if(nextTurn(s))render();break;
  case 'skipHub':if(s.phase==='hub'&&!Object.values(s.decks).some(a=>a.length)){s.phase='end';render()}break;
  case 'launch':case 'labLaunch':launchDialog();break;
  case 'aiToggle':s.aiPaused=!s.aiPaused;render();break;
  case 'aiSingle':if(s.aiPaused)performAI();break;
  case 'portfolioBtn':case 'quickPortfolioBtn':showPortfolio();break;
  case 'businessBtn':case 'portfolioBusinessBtn':businessHub();break;
  case 'networkBtn':case 'portfolioNetworkBtn':networkDashboard();break;
  case 'rivalryBtn':rivalryDashboard();break;
  case 'supplyBtn':supplyDashboard('plan');break;
  case 'themeBtn':boardTheme=boardTheme==='modern'?'classic':'modern';$('#board').className='board '+(boardTheme==='modern'?'modern-board':'classic-board');$('#themeBtn').textContent=boardTheme==='modern'?'Classic art':'Modern art';renderBoard();break;
  case 'innovationBtn':innovationDashboard('lab');break;
  case 'exchangeBtn':stockDashboard('market');break;
  case 'corporateBtn':corporateDashboard('overview');break;
  case 'strategyBtn':case 'dealSummary':strategyDashboard('offers');break;
  case 'marketBtn':case 'marketSummary':marketDashboard('industry');break;
  case 'operationsBtn':operationsDashboard(undefined,'overview');break;
  case 'viabilityBtn':viabilityLab();break;
  case 'optimizePortfolio':{
   const p=current(s),best=bestOwnedPortfolio(p,getDraftStaff(p));
   if(best&&best.delta>0){for(const k of REQUIRED)selectCard(s,k,best.selection[k]);renderPortfolio();save();$('#labSelectors').innerHTML=labSelectors(p);refreshLab({staff:true});toast('Portfolio improved by '+best.delta+' points.');}
   break;
  }
  case 'rulesBtn':rules();break;
  case 'libraryBtn':viewLibrary();break;
  case 'newBtn':setup();break;
  case 'collectionBtn':case 'companyRecordsBtn':collection();break;
  case 'logBtn':openModal('Game activity','<div class="modal-log">'+s.log.map(logHTML).join('')+'</div>');break;
  case 'zoomBtn':openModal('Original game board','<div class="board-zoom"><img src="assets/board.webp" alt="The original physical board artwork"></div>');break;
 }
});
document.addEventListener('change',e=>{
 if('supplySelect' in e.target.dataset){supplyDashboard(supplyTab,e.target.value);return}
 if('innovationSelect' in e.target.dataset){innovationDashboard(innovationTab,e.target.value);return}
 if('stockSelect' in e.target.dataset){stockDashboard(exchangeTab,e.target.value);return}
 if('corpSelect' in e.target.dataset){corporateDashboard(corporateTab,e.target.value);return}
 if('financeSelect' in e.target.dataset){dealCompanyId=e.target.value;strategyDashboard('finance');return}
 if('operationsSelect' in e.target.dataset){operationsDashboard(e.target.value,opsTab);return}
 if(isComputer(current(s))&&(e.target.dataset.select||e.target.dataset.labSelect||e.target.dataset.draftStaff)){render();return}
 if(e.target.dataset.select){selectCard(s,e.target.dataset.select,e.target.value);render()}
 if(e.target.dataset.labSelect){
  selectCard(s,e.target.dataset.labSelect,e.target.value);renderPortfolio();save();refreshLab({staff:true});
 }
 if(e.target.dataset.draftStaff==='lab'){updateStaffDraft();refreshLab();}
});
dialog.addEventListener('click',e=>{if(e.target===dialog)closeModal()});
dialog.addEventListener('close',scheduleAI);
portfolioDialog.addEventListener('click',e=>{if(e.target===portfolioDialog)closePortfolio()});
portfolioDialog.addEventListener('close',scheduleAI);
document.addEventListener('visibilitychange',scheduleAI);
window.addEventListener('resize',()=>{renderTracks();showRoute(s.path)});
if(window.ResizeObserver){const observer=new window.ResizeObserver(()=>{renderTracks();showRoute(s.path)});observer.observe($('#board'))}
render();
