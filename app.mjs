import {CATEGORIES as CAT, REQUIRED, PLAYERS, NODES, DECKS, CARDS} from './data.mjs';
import {newGame,current,roll,choosePawn,validPaths,validSteps,moveTo,chooseHub,selectCard,ready,createCompany,nextTurn,note} from './engine.mjs';
import {evaluateViability, companyViability, bestOwnedPortfolio, getDraftStaff, staffAssessment, goalCount, VIABLE_THRESHOLD} from './viability.mjs';
import {initializeGameEconomies,getEconomy,COMPANY_STAGES,INVESTMENTS,HIRE_COST,canManageCompany,playerEconomySummary,cycleProjection,companyOperatingProfit,companyCapacity,companyEmployees,companyActiveEmployees,employeeProjection,investmentQuote,expansionQuote,hiringQuote,hireEmployee,changeEmployeeStatus,investInCompany,expandCompany} from './economy.mjs';
import {initializeMovement} from './movement.mjs';
import {initializeMarket,getMarket,MARKET_CYCLES,MARKET_INDUSTRIES,MARKET_CUSTOMERS,marketImpact} from './market.mjs';
import {initializeControllers,isComputer,aiStep} from './ai.mjs';
const $=q=>document.querySelector(q);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KEY='theeflunky-prototype-v1';let s;
try{const saved=JSON.parse(localStorage.getItem(KEY));if(saved?.version===1&&saved.players?.length&&saved.players.every(p=>p.pawns.every(id=>NODES[id])&&p.cards.every(id=>CARDS[id]))&&saved.decks&&saved.players[saved.active])s=saved}catch{}
if(!s){s=newGame();note(s,'The playtest has begun. Roll the dice to build your first company.')}
initializeGameEconomies(s);initializeMovement(s);initializeMarket(s);initializeControllers(s);
let mode='destination',toastTimer,opsTab='overview',opsCompanyId=null,aiTimer=null,marketTab='industry';
const dialog=$('#modal'),modal=$('#modalContent');
function save(){try{localStorage.setItem(KEY,JSON.stringify(s));$('#saveStatus').textContent='Saved on this device'}catch{$('#saveStatus').textContent='Device save unavailable'}}
function toast(msg){const el=$('#toast');el.textContent=msg;el.classList.add('toast-visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('toast-visible'),2500)}
function cardProgress(p){return REQUIRED.filter(k=>p.cards.some(id=>CARDS[id].cat===k)).length}
const mark=k=>'<span class="deck-mark" style="--dc:'+CAT[k].color+'">'+CAT[k].symbol+'</span>';
function renderPlayers(){
 $('#roundLabel').textContent='ROUND '+(Math.floor((s.turn-1)/s.players.length)+1);
 $('#gameGoal').textContent='Goal: '+s.target+' '+(s.goalMode==='viable'?'viable ':'')+(s.target===1?'company':'companies')+(s.goalMode==='viable'?' (70+)':'');
 $('#players').innerHTML=s.players.map((p,i)=>'<div class="player-row '+(i===s.active?'active':'')+'" style="--pc:'+PLAYERS[p.idx].color+'"><div class="player-avatar">'+esc(p.name.slice(0,1).toUpperCase())+'</div><div class="player-info"><strong>'+esc(p.name)+(s.winner===p.idx?' ★':'')+'</strong><small>'+ (isComputer(p)?'CPU · ':'Human · ')+(i===s.active?'Active player':cardProgress(p)+'/5 categories')+'</small><div class="mini-progress">'+REQUIRED.map(k=>'<i class="'+(p.cards.some(id=>CARDS[id].cat===k)?'filled':'')+'"></i>').join('')+'</div></div><div class="player-company"><b>'+p.companies.length+'</b><small>'+ (p.companies.length===1?'Company':'Companies')+'</small>'+(s.goalMode==='viable'?'<small class="viable-count">'+goalCount(s,p)+' viable</small>':'')+'</div></div>').join('');
 const economyTotal=playerEconomySummary(current(s));
 $('#economySummary').innerHTML='<div><small>Company cash</small><strong>'+formatFC(economyTotal.cash)+'</strong></div><div><small>Unpaid expenses</small><strong>'+formatFC(economyTotal.payables)+'</strong></div>';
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
function renderBoard(){
 const p=current(s);const paths=validPaths(s),steps=mode==='step'?validSteps(s):[];
 const valid=new Set(mode==='step'?steps:paths.keys()),currentNode=p.pawns[s.selected];
 $('#nodes').innerHTML=Object.values(NODES).map(n=>{
  const cat=CAT[n.type],canMove=valid.has(n.id)&&!isComputer(p),label=n.type==='hub'?'ANY':cat.label;
  return '<button class="board-node '+n.type+(canMove?' reachable':'')+(n.id===currentNode?' current':'')+'" data-node="'+n.id+'" style="'+coord(n)+'--dc:'+cat.color+';--pc:'+PLAYERS[p.idx].color+'" '+(canMove?'':'disabled')+' aria-label="'+esc(cat.name+(canMove?', valid landing space':''))+'" title="'+esc(cat.name+(canMove?' — move here':''))+'">'+(label?'<span>'+label+'</span>':'')+'</button>';
 }).join('');
 const occupants={};s.players.forEach((player,i)=>player.pawns.forEach((id,j)=>(occupants[id]??=[]).push({i,j,player})));
 $('#pawns').innerHTML=Object.entries(occupants).map(([id,list])=>'<div class="pawn-group '+(list.length===1?'single':'')+'" style="'+coord(NODES[id])+'">'+list.map(({i,j,player})=>{
  const active=i===s.active,can=active&&!isComputer(player)&&['roll','move'].includes(s.phase)&&s.path.length<=1;
  return '<button '+(can?'':'disabled')+' class="pawn '+(active&&j===s.selected?'selected':'')+'" style="--pc:'+PLAYERS[player.idx].color+'" data-pawn="'+j+'" title="'+esc(player.name+' — Flunky '+(j+1))+'" aria-label="'+esc(player.name+' Flunky '+(j+1))+'">'+(j+1)+'</button>';
 }).join('')+'</div>').join('');
 $('#nodes').querySelectorAll('.reachable').forEach(el=>{
  const id=el.dataset.node;
  const preview=()=>showRoute(mode==='step'?[currentNode,id]:paths.get(id));
  el.onmouseenter=preview;el.onfocus=preview;
  el.onmouseleave=()=>showRoute(s.path);el.onblur=()=>showRoute(s.path);
 });
 showRoute(s.path);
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
 if(s.phase==='end'&&p.companies.length)action+='<p class="mode-hint">Ending your turn runs an operating cycle for your companies.</p>';
 $('#turnPanel').innerHTML='<div class="turn-top"><span class="meta">TURN '+s.turn+'</span><span class="meta">'+(s.players.length===1?'SOLO PLAYTEST':s.players.length+' PLAYERS')+'</span></div><div style="--pc:'+pc+'"><div class="active-name">'+esc(p.name)+'’s turn</div><p class="turn-status">'+phaseText[s.phase]+'</p><div class="dice-box">'+die(dice[0])+die(dice[1])+'<div class="roll-total"><b>'+total+'</b><small>TOTAL</small></div></div><div class="flunkies-label"><b>Your Flunkies</b><span>'+(s.phase==='move'?s.remaining+' left':'Select one')+'</span></div><div class="flunkies">'+p.pawns.map((id,j)=>'<button class="flunky-btn '+(s.selected===j?'selected':'')+'" data-pawn="'+j+'" '+(isComputer(p)||!['roll','move'].includes(s.phase)||s.path.length>1?'disabled':'')+'><span class="flunky-icon">'+(j+1)+'</span>Flunky '+(j+1)+'</button>').join('')+'</div>'+action+'</div>';
 $('#activity').innerHTML=s.log.length?s.log.slice(0,5).map(logHTML).join(''):'<p class="empty-log">Your game activity will appear here.</p>';
}
const logHTML=l=>'<div class="log-entry"><small>T'+l.turn+'</small><span>'+esc(l.text)+'</span></div>';
function renderPortfolio(){
 const p=current(s),color=PLAYERS[p.idx].color,progress=cardProgress(p),assessment=evaluateViability(p.selection,getDraftStaff(p));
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
 if(!isComputer(current(s))||s.aiPaused||dialog.open||document.hidden)return;
 aiTimer=setTimeout(()=>{aiTimer=null;if(!dialog.open&&!document.hidden&&!s.aiPaused&&isComputer(current(s)))performAI()},650);
}
function performAI(){
 if(!isComputer(current(s))||dialog.open)return;
 const oldWinner=s.winner,r=aiStep(s);
 if(!r.ok){s.aiPaused=true;toast(r.reason||'Computer play paused.')}
 else if(oldWinner===null&&s.winner!==null){s.aiPaused=true;toast('Game goal reached! Resume AI to continue.')}
 render();
}
function render(){renderPlayers();renderBoard();renderTurn();renderPortfolio();save();scheduleAI()}
function openModal(title,content){cancelAI();modal.innerHTML='<div class="dialog-head"><h2>'+esc(title)+'</h2><button class="close" data-close aria-label="Close">×</button></div><div class="dialog-body">'+content+'</div>';if(!dialog.open)dialog.showModal();dialog.scrollTop=0}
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
function companyRecord(c,expanded=false){
 const evaluated=companyViability(c),matched=CARDS[c.cards.product].industry===CARDS[c.cards.plan].industry;
 return '<div class="company-record"><div class="company-record-head"><h3>'+esc(c.name)+'</h3><span class="record-score '+evaluated.tone+'">'+evaluated.score+'/100 · '+esc(evaluated.tier)+'</span></div><p>'+esc(idea(c))+'</p>'+summary(c)+'<p class="record-result">'+(matched?'Industry match: product and business plan align.':'Cross-industry idea: explain how the offer supports the plan.')+'</p><p><strong>Founding staff:</strong> '+(c.staff.length?esc(c.staff.map(id=>CARDS[id].title).join(', ')):'None assigned')+'</p><details class="record-details" '+(expanded?'open':'')+'><summary>Viability breakdown'+(!c.viability?' (retroactive assessment)':'')+'</summary>'+viabilityReport(evaluated,{compact:true})+'</details><button class="secondary" data-operations-company="'+esc(c.id)+'">Manage company operations</button></div>';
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
  content='<h3>Next operating cycle</h3><div class="ops-grid">'+opsMoney('Revenue',a.revenue)+opsMoney('Operating expenses',a.overhead)+opsMoney('Payroll',a.payroll)+opsMoney('Operating profit',a.profit)+opsMoney('Projected closing cash',a.closingCash)+opsMoney('Projected unpaid expenses',a.closingPayables)+'</div><p class="muted-text">Revenue includes business fit, growth, upgrades and active employees. Outstanding expenses carry forward; cash cannot become negative.</p>'+marketImpactHTML(a.market,a)+'<h3>Company performance</h3><div class="ops-grid">'+opsMoney('Lifetime revenue',e.totals.revenue)+opsMoney('Lifetime operating profit',companyOperatingProfit(e))+opsMoney('Lifetime reinvestment',e.totals.reinvestment)+'</div><div class="ops-statline"><span><b>'+e.cycles+'</b> cycles completed</span><span><b>'+e.profitableCycles+'</b> profitable cycles</span><span><b>'+companyActiveEmployees(e).length+'</b> active employees</span></div>';
 }else if(opsTab==='staff'){
  const available=p.cards.filter(id=>CARDS[id]?.cat==='work'),eligible=available.filter(id=>hiringQuote(s,c.id,id).ok);
  content='<h3>Employees · '+companyEmployees(e).length+' / '+companyCapacity(e)+' slots</h3><p class="muted-text">Active employees add base revenue (adjusted by the market) and receive fixed wages each operating cycle. Paused contracts occupy a staff slot but incur no wages. Released contracts cannot be reused.</p><div class="ops-employee-list">'+(e.employees.length?e.employees.map(r=>{const q=employeeProjection(c,r.cardId);return '<div class="ops-employee"><div><strong>'+esc(q.title)+'</strong><small>'+esc(q.fit)+' · '+esc(r.status)+' · '+(r.status==='active'?formatFC(q.revenue)+' base revenue / '+formatFC(q.wage)+' wage':'No current wage or revenue')+'</small></div><div class="ops-row-actions">'+(r.status==='released'?'':action(r.status==='active'?'pause':'resume',r.status==='active'?'Pause':'Resume',management,'data-employee="'+esc(r.cardId)+'" ')+action('release-confirm','Release',management,'data-employee="'+esc(r.cardId)+'" '))+'</div></div>'}).join(''):'<p class="muted-text">No contracts assigned.</p>')+'</div><h3>Recruit from collected work contracts</h3><div class="ops-hire"><select id="opsHireCard" aria-label="Work contract to hire" '+(!eligible.length?'disabled':'')+'>'+(eligible.length?eligible.map(id=>{const q=employeeProjection(c,id);return '<option value="'+esc(id)+'">'+esc(q.title)+' · '+formatFC(q.wage)+'/cycle · '+(q.net>=0?'+':'')+formatFC(q.net)+' base net</option>'}).join(''):'<option>No eligible work contracts</option>')+'</select>'+action('hire','Hire · '+formatFC(HIRE_COST),management&&eligible.length>0)+'</div>'+(!available.length?'<p class="muted-text">Land on a work contract space or draw from the work deck at a hub.</p>':!eligible.length?'<p class="muted-text">'+esc(hiringQuote(s,c.id,available[0]).message)+'</p>':'<p class="muted-text">Hiring consumes one physical work card from your collection and charges a one-time fee.</p>');
 }else if(opsTab==='growth'){
  const g=expansionQuote(c);
  content='<h3>Growth stage '+e.stage+' / '+COMPANY_STAGES.length+'</h3><div class="ops-stage-list">'+COMPANY_STAGES.map((name,i)=>'<span class="'+(i+1===e.stage?'current-stage':i+1<e.stage?'passed-stage':'')+'">'+(i+1)+'. '+esc(name)+'</span>').join('')+'</div><div class="ops-upgrade"><div><strong>'+(g.nextStage?'Expand to '+esc(g.nextStage):'Maximum growth reached')+'</strong><p>Expansion increases base revenue, fixed overhead and staffing capacity by three slots. Requires profitable cycles and available cash.</p><small>'+esc(g.reason||'Ready to expand.')+'</small></div>'+action('expand',g.nextStage?'Expand · '+formatFC(g.cost):'Max stage',management&&g.allowed)+'</div><h3>Reinvest in the business</h3><div class="ops-upgrades">'+Object.keys(INVESTMENTS).map(kind=>{const q=investmentQuote(c,kind);return '<div class="ops-upgrade"><div><strong>'+esc(q.title)+' · '+q.level+'/'+q.limit+'</strong><p>'+esc(q.description)+'</p><small>'+esc(q.reason||'Available')+'</small></div>'+action('invest',q.level===q.limit?'Max level':'Invest · '+formatFC(q.cost),management&&q.allowed,'data-kind="'+kind+'" ')+'</div>'}).join('')+'</div>';
 }else{
  content='<h3>Financial ledger</h3><p class="muted-text">Most recent 120 entries. Lifetime totals remain available after older ledger entries rotate out.</p><div class="ops-ledger">'+[...e.ledger].reverse().map(r=>'<div class="ops-ledger-row"><div><strong>'+esc(r.label)+'</strong><small>Turn '+r.turn+(r.type==='cycle'?' · Revenue '+formatFC(r.revenue)+' · Overhead '+formatFC(r.overhead)+' · Payroll '+formatFC(r.payroll)+' · Paid '+formatFC(r.paid)+(r.market?.enabled?' · Market R'+r.market.round+' ('+r.market.revenueFactor+'% sales / '+r.market.costFactor+'% overhead)':''):'')+'</small><small>Closing cash '+formatFC(r.cash)+' · Unpaid '+formatFC(r.payables)+'</small></div><b class="'+(r.delta<0?'ops-loss':r.delta>0?'ops-gain':'')+'">'+(r.delta>0?'+':'')+formatFC(r.delta)+'</b></div>').join('')+'</div>';
 }
 openModal('Company operations',selector+'<div class="ops-hero"><div><small>'+esc(COMPANY_STAGES[e.stage-1])+' · Founding viability '+companyViability(c).score+'/100</small><h3>'+esc(c.name)+'</h3></div><div><small>Available cash</small><strong>'+formatFC(e.cash)+'</strong></div></div><div class="ops-statline"><span>Unpaid expenses <b>'+formatFC(e.payables)+'</b></span><span>One cycle on your End turn</span></div>'+(!management?'<div class="goal-warning">Management is read-only during movement or a computer-controlled turn.</div>':'')+tabs+'<div class="ops-content">'+content+'</div><div class="dialog-actions"><button class="secondary" data-close>Back to board</button></div>');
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
function collection(){
 const p=current(s);
 openModal(p.name+'’s collection','<h3>Founded companies ('+p.companies.length+')</h3>'+(p.companies.length?p.companies.map(c=>companyRecord(c)).join(''):'<p>No companies yet. Assemble your five-part portfolio to establish one.</p>')+'<h3>Unassigned cards ('+p.cards.length+')</h3>'+(p.cards.length?'<div class="card-gallery">'+p.cards.map(id=>'<button class="gallery-card" data-card="'+id+'">'+art(CARDS[id])+'<b>'+esc(CARDS[id].title)+'</b><small>'+CAT[CARDS[id].cat].name+'</small></button>').join('')+'</div>':'<p>Roll and land on a card space to begin collecting.</p>'));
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
 openModal('How to play','<p><strong>Objective:</strong> Establish a starter company by collecting one card in each of the five portfolio categories. The game goal is '+s.target+' '+(s.goalMode==='viable'?'viable':'established')+' compan'+(s.target===1?'y':'ies')+'.</p><ol><li>Select one of your three Flunkies. Roll two six-sided dice and move exactly their combined total.</li><li>Move clockwise along each ring. At an intersection, choose a connected clockwise branch into or out of an inner level. You can choose a full legal destination or move step-by-step; no space may be visited twice. The center can be crossed to the next clockwise spoke; landing there still returns your Flunky to start.</li><li>Only your final landing awards a card. Labeled spaces draw from the matching deck. Grey opportunity hubs let you choose a deck. Start/home spaces grant no card; the central Return to Start space sends your selected Flunky home.</li><li>Collect product/service, business entity, business plan, leadership, and target customer cards. Optional work contracts can be assigned as staff.</li><li>Keep duplicates in your collection. Choose the cards in your portfolio, name your company, then establish it on your turn. Used cards move into the company record. End your turn to pass play to the next player.</li></ol><h3>Prototype rules</h3><p>The original board artwork and paths are retained. Labels on white circles are a provisional deck map, grey hubs are wild opportunities, and there are no collisions or bonus turns for doubles yet. All five-card combinations still qualify for company formation. The first to reach the selected goal is recorded; play can continue.</p><h3>Business viability</h3><p>The deterministic score is out of 100: industry alignment (30), customer fit (25), entity fit (15), leadership fit (20), and optional staffing synergy (10). A 70+ score is viable; 85+ is strong. In Classic mode all founded companies count toward the goal. In Viable companies mode only 70+ companies count. Inspect the score in the Viability Lab, compare owned cards, and assign optional staff at launch. A founded company keeps its score snapshot. This is a fictional playtest assessment, not real-world business advice.</p><h3>Business operations &amp; economy</h3><p>Each founded company begins with 500 fictional Flunky Credits (FC). At the end of each owner turn it earns revenue, pays overhead and active employee wages, and carries unpaid expenses forward. Manage companies before rolling or after landing. Hire collected work contracts, pause or release employees, reinvest in marketing, efficiency and product development, or expand through five growth stages. Spending is limited by company cash and blocked by unpaid expenses. Operations do not alter founding viability or the existing victory rules.</p><h3>Dynamic market &amp; computer opponents</h3><p>Market conditions update once per complete round. Industry trends and customer demand change sales; economic cycles and risk/opportunity events affect revenue and overhead. Rival companies in the same industry or customer segment apply competition pressure based on the round-opening company snapshot. Market effects never change the founding viability score or win rules. New game lets you choose static market, Human or Computer for each seat, and local AI autoplay can be paused or stepped one action at a time.</p><h3>Original portfolio dock</h3><img class="sheet-preview" src="assets/portfolio.webp" alt="Original physical five-card company portfolio dock"><div class="dialog-actions"><button class="primary" data-close>Return to game</button></div>');
}
function setup(){
 const currentNames=s.players.map(p=>p.name);
 openModal('New game','<p>Choose your playtest settings. Starting a new game will replace the current save on this device.</p><form id="setupForm"><div class="new-grid"><label>Players<select id="numPlayers"><option value="1">1 — solo playtest</option><option value="2">2 — local multiplayer</option><option value="3">3 — local multiplayer</option><option value="4">4 — local multiplayer</option></select></label><label>Company goal<select id="target"><option value="1">1 company</option><option value="2">2 companies</option><option value="3">3 companies</option></select></label></div><label><strong>Goal rule</strong><select id="goalMode"><option value="classic">Classic — all founded companies count</option><option value="viable">Competitive — only viable companies (70+)</option></select></label><label><strong>Market rules</strong><select id="marketMode"><option value="dynamic">Dynamic market &amp; events</option><option value="static">Static economy (v0.3)</option></select></label><label><strong>Match controls</strong><select id="matchType"><option value="custom">Custom / choose each seat</option><option value="human">Human vs human</option><option value="mixed">Human vs computer</option><option value="computer">Computer vs computer / spectator</option></select></label><div id="nameFields" class="new-grid"></div><div class="dialog-actions"><button type="button" class="secondary" data-close>Keep current game</button><button class="primary" type="submit">Start new game</button></div></form>');
 $('#numPlayers').value=s.players.length;$('#target').value=s.target;$('#goalMode').value=s.goalMode||'classic';$('#marketMode').value=getMarket(s)?.enabled===false?'static':'dynamic';$('#matchType').value='custom';
 function names(){let n=Number($('#numPlayers').value),inds=n===2?[0,2]:Array.from({length:n},(_,i)=>i);
  const preset=$('#matchType').value;
  $('#nameFields').innerHTML=inds.map((idx,i)=>{const controller=preset==='computer'||preset==='mixed'&&i>0||preset==='custom'&&isComputer(s.players[i])?'computer':'human';return '<div class="seat-controls"><label>'+PLAYERS[idx].name+' player<input maxlength="24" class="new-name" value="'+esc(n===s.players.length?currentNames[i]:PLAYERS[idx].name)+'" placeholder="'+PLAYERS[idx].name+'"></label><label>Controller<select class="new-controller"><option value="human" '+(controller==='human'?'selected':'')+'>Human</option><option value="computer" '+(controller==='computer'?'selected':'')+'>Computer (AI)</option></select></label></div>'}).join('');
 }
 names();$('#numPlayers').onchange=names;$('#matchType').onchange=()=>{if($('#matchType').value==='mixed'&&Number($('#numPlayers').value)<2)$('#numPlayers').value='2';names()};
 $('#setupForm').onsubmit=e=>{e.preventDefault();s=newGame(Number($('#numPlayers').value),Number($('#target').value),[...document.querySelectorAll('.new-name')].map(x=>x.value),Math.random,$('#goalMode').value,{market:$('#marketMode').value!=='static',controllers:[...document.querySelectorAll('.new-controller')].map(x=>x.value)});note(s,'A new playtest has begun.');mode='destination';closeModal();render();toast('New game started.');};
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||b.disabled)return;
 const d=b.dataset;
 if(isComputer(current(s))&&(d.pawn!==undefined||d.node||d.hub||d.opsAction||['roll','endTurn','skipHub','launch','labLaunch','optimizePortfolio'].includes(b.id))){toast('Computer control is active. Pause or step AI from the turn panel.');return}
 if('close' in d){closeModal();return}
 if('continue' in d){s.continued=true;save();closeModal();return}
 if('new' in d){setup();return}
 if(d.operationsCompany){operationsDashboard(d.operationsCompany,'overview');return}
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
  case 'collectionBtn':collection();break;
  case 'logBtn':openModal('Game activity','<div class="modal-log">'+s.log.map(logHTML).join('')+'</div>');break;
  case 'zoomBtn':openModal('Original game board','<div class="board-zoom"><img src="assets/board.webp" alt="The original physical board artwork"></div>');break;
 }
});
document.addEventListener('change',e=>{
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
document.addEventListener('visibilitychange',scheduleAI);
window.addEventListener('resize',()=>showRoute(s.path));
render();
