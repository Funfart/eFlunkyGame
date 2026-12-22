/** Directed playtest overlay. Physical board data is deliberately untouched. */
import {NODES} from './data.mjs';
const links=Object.fromEntries(Object.keys(NODES).map(id=>[id,[]]));
function directionalChain(ids){for(let i=1;i<ids.length;i++){const a=ids[i-1],b=ids[i];if(!NODES[a].edges.includes(b))throw Error('Invalid physical edge '+a+' → '+b);if(!links[a].includes(b))links[a].push(b)}}
directionalChain([...Array.from({length:32},(_,i)=>'o'+i),'o0']);
directionalChain(['nw','n1','n','n2','ne','e1','e','e2','se','s1','s','s2','sw','w1','w','w2','nw']);
directionalChain(['nw','d0','o4','d1','ne','d2','o12','d3','se','d4','o20','d5','sw','d6','o28','d7','nw']);
for(const [before,junction,after] of [['o31','nw','o1'],['o7','ne','o9'],['o15','se','o17'],['o23','sw','o25']]){
 directionalChain([before,junction,after]);directionalChain([before,after]);
}
const spokes=['n','e','s','w'];
for(const n of spokes){directionalChain([n,'center']);directionalChain(['center',n])}
export const CLOCKWISE_EDGES=Object.freeze(Object.fromEntries(Object.entries(links).map(([k,v])=>[k,Object.freeze(v)])));
export function clockwiseNeighbors(id,previous=null,legacy=false){
 if(legacy)return NODES[id]?.edges||[];
 if(id==='center'&&spokes.includes(previous))return [spokes[(spokes.indexOf(previous)+1)%4]];
 return CLOCKWISE_EDGES[id]||[];
}
export function initializeMovement(state){
 if(state.movementVersion===1)return;
 // Honor any dice already rolled under an older save; apply new rule next turn.
 state.legacyMove=state.phase==='move';
 state.movementVersion=1;
}
