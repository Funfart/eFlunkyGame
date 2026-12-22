/**
 * Theeflunky Business Viability scoring, ruleset 1.
 * These are fictional, deterministic game-balancing heuristics, not real
 * predictions of business success, legal advice, or investment guidance.
 * Card art, IDs, counts, and draw mechanics are intentionally unchanged.
 */
import { CARDS, REQUIRED } from './data.mjs';

export const VIABILITY_VERSION = 1;
export const VIABLE_THRESHOLD = 70;
export const FACTOR_MAX = Object.freeze({industry:30, customer:25, entity:15, leadership:20, staff:10});

// Each offering declares its market-facing traits, related industries, and
// primary then supporting skills. All 50 original product cards are covered.
const profile = (traits, related, primary, supporting) => ({
  traits:traits.split('|'), related:related.split('|').filter(Boolean),
  primary:primary.split('|'), supporting:supporting.split('|').filter(Boolean)
});
export const PRODUCT_PROFILES = Object.freeze({
  'Cyber Solutions':profile('digital|secure|professional|scalable','Telecom|Finance','security|technical','operations|sales'),
  'Cloud Computing':profile('digital|convenient|scalable|professional','Telecom|E-Commerce','technical|infrastructure','operations|sales'),
  'Blockchain':profile('digital|innovative|secure|professional|scalable','Finance|Telecom','technical|finance','security|operations'),
  'Internet of Things (IoT)':profile('digital|innovative|convenient|infrastructure|scalable','Telecom|Automotive|Energy','technical|infrastructure','operations|product'),
  'Artificial Intelligence & Machine Learning':profile('digital|innovative|convenient|scalable|professional','Healthcare|Finance|Telecom|Automotive','technical|analytics','product|operations'),
  'Investment Banking':profile('professional|premium|status|capital|secure','Real Estate','finance|strategy','sales|legal'),
  'Commercial Banking':profile('professional|secure|convenient|capital','Real Estate|Technology','finance|operations','security|sales'),
  'Asset Management':profile('professional|premium|secure|capital','Real Estate|Technology','finance|analytics','strategy|sales'),
  'Insurance':profile('secure|family|professional|cost-aware','Healthcare|Automotive|Real Estate','finance|risk','sales|operations'),
  'Financial Technology (FinTech)':profile('digital|innovative|convenient|cost-aware|scalable','Technology|E-Commerce','finance|technical','security|analytics'),
  'Healthcare Education & Training':profile('health|mission|professional|DIY|accessible','Technology|Entertainment','health|education','operations|marketing'),
  'Medical Devices & Wearable Health Tech':profile('health|digital|innovative|professional|scalable','Technology|Consumer Goods','health|technical','product|operations'),
  'Healthcare Technology & Software':profile('health|digital|convenient|secure|scalable|professional','Technology|Telecom','health|technical','security|operations'),
  'Personalized Medicine & Genomics':profile('health|personalized|innovative|professional|premium','Technology','health|analytics','technical|operations'),
  'Telemedicine & Remote Healthcare':profile('health|digital|convenient|accessible|family|professional','Technology|Telecom','health|technical','operations|security'),
  'Innovative Packaging & Designs':profile('innovative|creative|simple|premium|retail','E-Commerce|Entertainment','product|design','marketing|operations'),
  'Personalization & Customization':profile('personalized|creative|premium|DIY|retail','E-Commerce|Technology','product|marketing','design|technical'),
  'E-Commerce & Direct-to-Consumer Services':profile('digital|convenient|cost-aware|retail|scalable','E-Commerce|Technology','commerce|marketing','operations|technical'),
  'Health & Wellness Products':profile('health|family|simple|retail|loyalty','Healthcare|E-Commerce','product|health','marketing|sales'),
  'Sustainability & Eco-Friendly Products':profile('eco|mission|social|retail|innovative','Energy|E-Commerce','product|sustainability','marketing|operations'),
  'Electric Charging Infrastructure':profile('eco|innovative|convenient|capital|infrastructure','Automotive|Real Estate','engineering|energy','operations|finance'),
  'Smart Grids & Energy Management':profile('eco|digital|innovative|infrastructure|capital','Technology|Telecom','energy|technical','engineering|operations'),
  'Energy Efficiency Technologies':profile('eco|cost-aware|innovative|infrastructure|professional','Technology|Real Estate','energy|engineering','analytics|operations'),
  'Energy Storage':profile('eco|innovative|infrastructure|capital|secure','Automotive|Technology','energy|engineering','technical|finance'),
  'Renewable Energy':profile('eco|mission|social|infrastructure|capital','Real Estate|Automotive','energy|sustainability','engineering|finance'),
  'Advanced Driver Assistance Systems (ADAS)':profile('digital|innovative|secure|family|premium','Technology|Telecom','engineering|technical','security|product'),
  'Shared Mobility Services':profile('convenient|cost-aware|accessible|eco|community|digital','Technology|Real Estate','operations|transport','technical|marketing'),
  'Vehicle Connectivity & Infotainment':profile('digital|innovative|experience|premium','Technology|Telecom|Entertainment','technical|engineering','product|design'),
  'Autonomous Vehicles':profile('digital|innovative|convenient|capital|premium','Technology|Telecom','engineering|technical','security|operations'),
  'Electric Vehicles':profile('eco|innovative|status|capital|premium','Energy|Technology','engineering|energy','product|operations'),
  'Omnichannel Retailing':profile('convenient|digital|retail|loyalty|cost-aware','Consumer Goods|Technology','commerce|operations','marketing|sales'),
  'Subscription Services':profile('convenient|simple|loyalty|digital|scalable','Technology|Entertainment|Consumer Goods','commerce|marketing','operations|product'),
  'Mobile Commerce':profile('digital|convenient|cost-aware|retail|scalable','Technology|Telecom','commerce|technical','marketing|security'),
  'Cross-Border E-Commerce':profile('digital|convenient|retail|cost-aware|scalable','Consumer Goods|Finance|Technology','commerce|logistics','marketing|finance'),
  'Niche Marketing':profile('personalized|creative|trend|retail|professional','Entertainment|Consumer Goods','marketing|analytics','sales|design'),
  'Augmented & Virtual Reality':profile('digital|innovative|experience|premium|creative','Technology|Telecom','technical|creative','design|marketing'),
  'Virtual Events & Experiences':profile('digital|convenient|experience|creative|social','Technology|Telecom','creative|marketing','technical|operations'),
  'Influencer Marketing':profile('trend|status|creative|digital|social','E-Commerce|Consumer Goods','marketing|creative','analytics|sales'),
  'Content Creation & Production':profile('creative|experience|trend|digital|DIY','Technology|E-Commerce','creative|design','marketing|technical'),
  'Streaming Services':profile('digital|convenient|experience|family|scalable','Telecom|Technology','technical|creative','marketing|operations'),
  'Real Estate Technology (PropTech)':profile('digital|innovative|convenient|capital|professional','Technology|Finance','property|technical','finance|sales'),
  'Sustainable Development & Infrastructure':profile('eco|social|mission|capital|infrastructure','Energy|Technology','property|sustainability','engineering|operations'),
  'Mixed-Use Development':profile('community|convenient|experience|capital|family','Consumer Goods|Finance','property|operations','finance|design'),
  'Affordable Housing Solutions':profile('cost-aware|accessible|family|social|mission|community|capital','Finance|Technology','property|finance','sustainability|operations'),
  'Co-Living & Co-Working Spaces':profile('community|experience|cost-aware|convenient|professional','Technology|Consumer Goods','property|operations','sales|marketing'),
  'Next-Gen Wireless Infrastructure':profile('digital|innovative|infrastructure|capital|professional','Technology|Real Estate','infrastructure|technical','engineering|operations'),
  'IoT Connectivity':profile('digital|innovative|infrastructure|convenient|scalable','Technology|Automotive|Energy','technical|infrastructure','security|operations'),
  'Edge Computing Infrastructure':profile('digital|innovative|infrastructure|professional|scalable','Technology|Energy','technical|infrastructure','security|operations'),
  'VPNs & Cybersecurity':profile('digital|secure|professional|cost-aware|scalable','Technology|Finance','security|technical','infrastructure|operations'),
  'Unified Communications & Collaboration':profile('digital|convenient|professional|simple|scalable','Technology|E-Commerce','technical|infrastructure','sales|operations')
});

const customerProfile=(primary,supporting)=>({primary:primary.split('|'),supporting:supporting.split('|')});
export const CUSTOMER_PROFILES=Object.freeze({
  'Minimalists':customerProfile('simple|cost-aware','convenient|eco'),
  'Luxury Lovers':customerProfile('premium|personalized','status|experience'),
  'Health Enthusiasts':customerProfile('health|eco','innovative|family'),
  'Convenience Seekers':customerProfile('convenient|simple','digital|accessible'),
  'Loyalists':customerProfile('loyalty|secure','family|premium'),
  'Eco-Conscious':customerProfile('eco|sustainability','social|mission|innovative'),
  'Bargain Hunters':customerProfile('cost-aware|accessible','simple|convenient'),
  'Trend Setters':customerProfile('trend|innovative','creative|digital|status'),
  'DIYers':customerProfile('DIY|personalized','creative|simple|digital'),
  'Socially Conscious Consumers':customerProfile('social|mission','eco|accessible|community'),
  'Status Seekers':customerProfile('status|premium','trend|innovative'),
  'Tech Enthusiasts':customerProfile('digital|innovative','secure|convenient'),
  'Family-Focused Consumers':customerProfile('family|secure','health|convenient|accessible'),
  'Experience Seekers':customerProfile('experience|creative','social|premium|community'),
  'Indecisive Consumers':customerProfile('simple|personalized','secure|convenient|cost-aware')
});

const traitLabel=t=>({'cost-aware':'affordability','DIY':'hands-on customization','eco':'environmental focus','social':'social impact','mission':'mission-driven purpose','secure':'security','digital':'digital delivery','innovative':'innovation','convenient':'convenience','simple':'simplicity','accessible':'accessibility','loyalty':'retention','premium':'premium features','trend':'trends','status':'status appeal','personalized':'personalization','health':'health focus','family':'family focus','experience':'experiences','creative':'creativity','community':'community','professional':'professional service','scalable':'scale','capital':'capital-intensive activity','infrastructure':'infrastructure','retail':'retail'}[t]||t);
const intersect=(a,b)=>a.filter(x=>b.includes(x));
const readable=a=>a.map(traitLabel).join(', ');
const cardFor=(id,cat)=>CARDS[id]?.cat===cat?CARDS[id]:null;
const factor=(key,label,score,reason)=>({key,label,score,max:FACTOR_MAX[key],reason});

function industryFactor(product,plan,pf){
  if(!product||!plan)return factor('industry','Industry alignment',null,'Choose a product and a business plan.');
  if(product.industry===plan.industry)return factor('industry','Industry alignment',30,'Direct industry match: '+product.industry+'.');
  if(pf.related.includes(plan.industry))return factor('industry','Industry alignment',21,'Adjacent industry: '+product.title+' could support a '+plan.industry+' concept.');
  return factor('industry','Industry alignment',7,'Cross-industry concept: the primary industry is '+product.industry+'. Collect a matching or related plan to improve fit.');
}
function marketFactor(product,customer,pf){
  if(!product||!customer)return factor('customer','Customer fit',null,'Choose a product and a target customer.');
  const cp=CUSTOMER_PROFILES[customer.title];
  const primary=intersect(cp.primary,pf.traits),support=intersect(cp.supporting,pf.traits);
  const score=primary.length>=2?25:primary.length&&support.length?23:primary.length?21:support.length>=2?16:support.length?12:5;
  return factor('customer','Customer fit',score,primary.length?'Matches '+customer.title+' through '+readable(primary)+(support.length?'; supported by '+readable(support):'')+'.':support.length?'Some appeal through '+readable(support)+', but not a core audience match.':'No direct audience preference matches this offering in the prototype.');
}

// Structure is a simplified gameplay model; not a real-world legal checklist.
const ENTITY_PROFILES=Object.freeze({
  'Nonprofit':{tags:['mission','social','accessible','health'],high:15,low:7},
  'S-Corp':{tags:['professional','retail','scalable'],high:14,low:11},
  'C-Corp':{tags:['capital','scalable','infrastructure'],high:15,low:12},
  'LLC':{tags:[],high:14,low:14},
  'Partnership':{tags:['professional','creative','community'],high:14,low:10},
  'Holding Company':{tags:['capital','infrastructure'],high:13,low:7},
  'Benefit Corp':{tags:['mission','eco','social','community'],high:15,low:10},
  'Professional Corp':{tags:['professional','health'],high:15,low:6},
  'LLP':{tags:['professional','creative'],high:14,low:9},
  'Limited Partner':{tags:['capital','infrastructure'],high:14,low:8},
  'Sole Proprietor':{tags:['creative','DIY','personalized','retail'],high:13,low:9,capitalPenalty:true},
  'Cooperative':{tags:['community','mission','social','eco'],high:15,low:9},
  'Trust Company':{tags:['capital','secure','professional'],industries:['Finance','Real Estate'],high:14,low:5},
  'Franchise':{tags:['retail','loyalty','convenient'],high:14,low:8},
  'Joint Venture':{tags:['capital','infrastructure','scalable'],high:14,low:10}
});
function entityFactor(product,entityCard,pf){
  if(!product||!entityCard)return factor('entity','Entity fit',null,'Choose a product and a business entity.');
  const rule=ENTITY_PROFILES[entityCard.title],matched=intersect(rule.tags,pf.traits);
  if(!rule.tags.length)return factor('entity','Entity fit',rule.high,'Flexible structure in the prototype; works across offering types.');
  if(rule.capitalPenalty&&pf.traits.includes('capital'))return factor('entity','Entity fit',5,'The concept is capital-intensive in the game model; a solo structure has lower fit.');
  const fit=matched.length>0&&(!rule.industries||rule.industries.includes(product.industry));
  return factor('entity','Entity fit',fit?rule.high:rule.low,fit?'Structure complements '+readable(matched)+'.':'Structure is usable, but the offering is less aligned with its game profile.');
}

const LEADERSHIP_SKILLS=Object.freeze({
  'CEO':['strategy','operations','sales'], 'CHRO':['education','operations'], 'CLO':['legal','risk','security'],
  'CSO':['strategy','sustainability','analytics'], 'Board of Directors':['strategy','finance','risk'],
  'CTO':['technical','engineering','security','infrastructure','analytics'],
  'CMO':['marketing','creative','commerce','design','sales'], 'COO':['operations','logistics','transport','property','infrastructure'],
  'CFO':['finance','risk','analytics'], 'Co-Founder':['strategy','product']
});
function leadershipFactor(product,team,pf){
  if(!product||!team)return factor('leadership','Leadership fit',null,'Choose a product and a leadership card.');
  const skills=LEADERSHIP_SKILLS[team.title],primary=intersect(pf.primary,skills),support=intersect(pf.supporting,skills);
  const broad=['CEO','Co-Founder','Board of Directors'].includes(team.title);
  const score=primary.length?20:support.length?16:broad?14:8;
  return factor('leadership','Leadership fit',score,primary.length?team.title+' covers core '+primary.join(' / ')+' capability.':support.length?team.title+' supports '+support.join(' / ')+' needs.':broad?team.title+' provides general leadership; a specialist may improve the concept.':'A functioning leadership card, but core needs are '+pf.primary.join(' / ')+'.');
}

const WORK_SKILLS=Object.freeze({
  'Automotive Engineer':['engineering','transport'], 'Automotive Tech':['engineering','transport'],
  'E-Commerce Manager':['commerce','operations'], 'Digital Marketer':['marketing','commerce'],
  'Customer Service Representative':['sales','operations'], 'Project Manager':['operations','strategy'],
  'Systems Analyst':['technical','analytics'], 'Cybersecurity Analyst':['security','technical'],
  'Network Engineer':['infrastructure','technical'], 'Data Scientist / Analyst':['analytics','technical'],
  'Software Engineer / Developer':['technical','engineering'], 'Risk Manager':['risk','finance'],
  'Financial Advisor':['finance','sales'], 'Accountant':['finance','operations'], 'Investment Banker':['finance','strategy'],
  'Financial Analyst':['finance','analytics'], 'Healthcare Administrator':['health','operations'],
  'Pharmacist':['health','professional'], 'Laboratory Technician':['health','analytics'],
  'Registered Health Tech':['health','technical'], 'Physician / Surgeon':['health','professional'],
  'Retail Salesperson':['sales','commerce'], 'Marketing Manager':['marketing','sales'],
  'Supply Chain Manager':['logistics','operations'], 'Product Manager':['product','strategy'],
  'Brand Manager':['marketing','design'], 'Producer':['creative','operations'],
  'Celebrity / Influencer':['marketing','creative'], 'Journalist / Reporter':['creative','education'],
  'Graphic Designer':['design','creative'], 'Social Media Manager':['marketing','creative'],
  'Petroleum Engineer':['engineering','energy'], 'Renewable Energy Engineer':['energy','sustainability'],
  'Power Plant Operator':['energy','operations'], 'Energy Analyst':['energy','analytics'],
  'Environmental Scientist':['sustainability','analytics'], 'Telecommunications Technician':['infrastructure','technical'],
  'Customer Support Specialist':['sales','operations'], 'Real Estate Agent / Broker':['property','sales'],
  'Property Manager':['property','operations'], 'Logistics Coordinator':['logistics','operations'],
  'Web Developer':['technical','commerce'], 'Loan Officer':['finance','sales'],
  'Appraiser':['property','finance'], 'Developer':['property','engineering']
});

export function staffAssessment(productId, staffIds=[]){
  const product=cardFor(productId,'product');
  if(!product)return {score:null,roles:[],reason:'Choose a product to assess optional staffing.'};
  const pf=PRODUCT_PROFILES[product.title];
  const roles=[...new Set(staffIds)].map(id=>cardFor(id,'work')).filter(Boolean).map(card=>{
    const skills=WORK_SKILLS[card.title]||[],primary=intersect(pf.primary,skills),support=intersect(pf.supporting,skills);
    return {id:card.id,title:card.title,points:primary.length?5:support.length?3:0,
      reason:primary.length?'Core '+primary.join(' / '):support.length?'Support '+support.join(' / '):'No direct skill match',counted:false};
  });
  const used=new Set();let count=0,score=0;
  [...roles].sort((a,b)=>b.points-a.points).forEach(r=>{
    if(r.points>0&&count<2&&!used.has(r.title)){r.counted=true;used.add(r.title);count++;score+=r.points;}
  });
  const reason=roles.length?(score?score+' bonus points from the best '+count+' distinct matching role'+(count===1?'':'s')+'.':'Assigned staff have no matching skills for this offering.'):'No optional staff assigned. A company can still be viable without staffing.';
  return {score,roles,reason};
}
function staffFactor(product,pf,staffIds){
  const assessed=staffAssessment(product?.id,staffIds);
  return factor('staff','Staff synergy (optional)',assessed.score,assessed.reason);
}

function gradeFor(score){
  if(score===null)return {tier:'Incomplete',tone:'pending',viable:false};
  if(score>=85)return {tier:'Strong venture',tone:'strong',viable:true};
  if(score>=VIABLE_THRESHOLD)return {tier:'Viable venture',tone:'viable',viable:true};
  if(score>=50)return {tier:'Developing venture',tone:'developing',viable:false};
  return {tier:'High-risk concept',tone:'risk',viable:false};
}
export function evaluateViability(selection={}, staffIds=[]){
  const product=cardFor(selection.product,'product');
  const pf=product?PRODUCT_PROFILES[product.title]:null;
  const plan=cardFor(selection.plan,'plan'),customer=cardFor(selection.customer,'customer');
  const entityCard=cardFor(selection.entity,'entity'),team=cardFor(selection.team,'team');
  const factors=[
    industryFactor(product,plan,pf),marketFactor(product,customer,pf),
    entityFactor(product,entityCard,pf),leadershipFactor(product,team,pf),
    staffFactor(product,pf,staffIds)
  ];
  const missing=REQUIRED.filter(cat=>!cardFor(selection[cat],cat));
  const score=missing.length?null:factors.reduce((sum,f)=>sum+f.score,0);
  const status=gradeFor(score);
  return {version:VIABILITY_VERSION,threshold:VIABLE_THRESHOLD,score,...status,missing,factors,staff:staffAssessment(product?.id,staffIds).roles};
}

// Saved records use the original scoring snapshot; old v0.1 records can be
// assessed retrospectively, without rewriting their original record.
export function companyViability(company){
  return company.viability?.version===VIABILITY_VERSION?company.viability:evaluateViability(company.cards,company.staff||[]);
}
export function goalCount(state, player){
  const founded=(state.players||[player]).flatMap(p=>p.companies.filter(c=>(c.founderIdx??p.idx)===player.idx));
  return state.goalMode==='viable'?founded.filter(c=>companyViability(c).viable).length:founded.length;
}

export function getDraftStaff(player){
  return [...new Set(player.draftStaff||[])].filter(id=>player.cards.includes(id)&&CARDS[id]?.cat==='work');
}

// Complete portfolios can be optimized exactly because each non-product
// factor depends only on the offering and its own card. This never spends
// cards, changes turn state, or automatically assigns optional work roles.
export function bestOwnedPortfolio(player, staffIds=getDraftStaff(player)){
  const byCategory=Object.fromEntries(REQUIRED.map(k=>[k,player.cards.filter(id=>CARDS[id]?.cat===k)]));
  if(REQUIRED.some(k=>byCategory[k].length===0))return null;
  const currentSelection=Object.fromEntries(REQUIRED.map(k=>[k,byCategory[k].includes(player.selection[k])?player.selection[k]:byCategory[k][0]]));
  const initial=evaluateViability(currentSelection,staffIds);
  const prefer=(a,b,k)=>b===currentSelection[k]&&a!==currentSelection[k];
  let best={selection:currentSelection,evaluation:initial};
  for(const productId of byCategory.product){
    const product=CARDS[productId],pf=PRODUCT_PROFILES[product.title];
    const chosen={product:productId};
    const scorers={
      plan:id=>industryFactor(product,CARDS[id],pf).score,
      customer:id=>marketFactor(product,CARDS[id],pf).score,
      entity:id=>entityFactor(product,CARDS[id],pf).score,
      team:id=>leadershipFactor(product,CARDS[id],pf).score
    };
    for(const k of ['plan','customer','entity','team']){
      let winner=byCategory[k][0],points=scorers[k](winner);
      for(const id of byCategory[k].slice(1)){
        const value=scorers[k](id);
        if(value>points||(value===points&&prefer(winner,id,k))){winner=id;points=value;}
      }
      chosen[k]=winner;
    }
    const evaluation=evaluateViability(chosen,staffIds);
    if(evaluation.score>best.evaluation.score)best={selection:chosen,evaluation};
  }
  return {...best,delta:best.evaluation.score-initial.score,changes:REQUIRED.filter(k=>best.selection[k]!==currentSelection[k]).map(cat=>({cat,from:currentSelection[cat],to:best.selection[cat]}))};
}
