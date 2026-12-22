/** Non-consumable contact cards; separate from the physical deck and trading system. */
export function initializeNetworking(s,enabled=true){
 if(!Object.hasOwn(s,'networking'))s.networking={version:1,enabled:!!enabled,exchanges:[]};
 return getNetworking(s);
}
export function getNetworking(s){const n=s?.networking;return n?.version===1&&typeof n.enabled==='boolean'&&Array.isArray(n.exchanges)?n:null}
export function networkingEnabled(s){return getNetworking(s)?.enabled===true}
const netPair=(a,b)=>[a,b].sort((x,y)=>x-y).join(':');
export function contactCards(s,idx){
 return (getNetworking(s)?.exchanges||[]).filter(x=>x.players.includes(idx)).map(x=>({...x.cards.find(c=>c.owner!==idx),turn:x.turn,node:x.node}));
}
export function newContactPlayers(s,node){
 const p=s.players[s.active],n=getNetworking(s);
 if(!n?.enabled)return [];
 return s.players.filter(other=>other!==p&&other.pawns.includes(node)&&!n.exchanges.some(x=>x.id===netPair(p.idx,other.idx)));
}
export function recordEncounter(s,node){
 const n=getNetworking(s),p=s.players[s.active];if(!n?.enabled||s.phase!=='move'||s.remaining!==0||p.pawns[s.selected]!==node||s.path.at(-1)!==node)return [];
 const result=[];
 for(const other of newContactPlayers(s,node)){
  const players=[p,other].sort((a,b)=>a.idx-b.idx);
  const exchange={id:netPair(p.idx,other.idx),turn:s.turn,node,players:players.map(x=>x.idx),cards:players.map(x=>({id:'contact-'+x.idx,owner:x.idx,name:x.name,company:x.companies[0]?.name||null}))};
  n.exchanges.push(exchange);result.push(other.name);
 }
 return result;
}
