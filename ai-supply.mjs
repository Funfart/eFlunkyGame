/** CPU operators use the same quote, configuration, capacity, and upgrade commands. */
import {supplyEnabled,supplyRecord,activateSupply,configureSupply,supplyProjection,facilityQuote,upgradeFacility,SUPPLIERS,SUPPLY_FREIGHT,SUPPLY_CHANNELS} from './supply.mjs';
import {getEconomy,cycleProjection} from './economy.mjs';
export function aiSupplyEnd(s){
 const p=s.players[s.active];if(!supplyEnabled(s)||p.controller!=='computer')return;
 for(const c of p.companies){
  const e=getEconomy(c),r=supplyRecord(s,c.id),forecast=cycleProjection(c,s);if(!e||!r||!forecast)continue;
  if(!r.active&&(e.cash<250||forecast.profit<=0))continue;
  let best=null;
  for(const supplier of Object.keys(SUPPLIERS))for(const channel of Object.keys(SUPPLY_CHANNELS))for(const freight of Object.keys(SUPPLY_FREIGHT)){
   const config={supplier,channel,freight,policy:'lean'},proposal=supplyProjection(s,c,forecast.directRevenue,forecast.baseOverhead,forecast.market,{...r,active:true,...config});
   const profit=proposal.revenue-proposal.overhead-forecast.payroll;
   if(!best||profit>best.profit)best={config,proposal,profit};
  }
  if(!best)continue;
  if(!r.active){if(best.profit<Math.max(5,forecast.profit-15)||!activateSupply(s,c.id).ok)continue}
  if(e.cash>Math.max(400,forecast.expenses*3)&&best.profit>20&&s.turn%5===0){
   const config={...best.config,policy:'buffer'},buffer=supplyProjection(s,c,forecast.directRevenue,forecast.baseOverhead,forecast.market,{...r,active:true,...config});
   if(buffer.sold===best.proposal.sold&&buffer.revenue-buffer.overhead-forecast.payroll>=best.profit-20){best={config,proposal:buffer,profit:buffer.revenue-buffer.overhead-forecast.payroll}}
  }
  configureSupply(s,c.id,best.config);
  // Invest only when a demonstrated bottleneck can prevent sales, or supplier interruption requires buffer.
  if(best.proposal.unfulfilled>0&&best.profit>0&&e.cash>Math.max(300,forecast.expenses*2)){
   const q=best.proposal;
   for(const kind of [q.produced>=q.capacity.production?'factory':null,q.sold>=q.capacity.shipping?'logistics':null,q.openingInventory+q.produced>=q.capacity.warehouse?'warehouse':null].filter(Boolean)){
    const quote=facilityQuote(s,c.id,kind);
    if(quote.ok&&e.cash>=quote.cost+Math.max(200,forecast.expenses*2)){upgradeFacility(s,c.id,kind);break}
   }
  }
 }
}
