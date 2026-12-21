export const CATEGORIES = {
 product:{name:'Product / service',short:'Product',label:'P/S',symbol:'◆',color:'#246b9b',desc:'What your company offers'},
 entity:{name:'Business entity',short:'Entity',label:'ENT',symbol:'Ⓑ',color:'#80552b',desc:'How your company is organized'},
 plan:{name:'Business plan',short:'Plan',label:'PLAN',symbol:'▥',color:'#a04e13',desc:'The industry you operate in'},
 team:{name:'Leadership',short:'Leadership',label:'TEAM',symbol:'✦',color:'#78539c',desc:'Executive or co-founder'},
 customer:{name:'Target customer',short:'Customer',label:'CUST',symbol:'﹩',color:'#397a4c',desc:'Who your company serves'},
 work:{name:'Work contract',short:'Staff',label:'WORK',symbol:'⚙',color:'#966047',desc:'Optional specialist on your team'},
 hub:{name:'Opportunity hub',short:'Wild',label:'ANY',symbol:'✚',color:'#687a83',desc:'Choose any deck'},
 start:{name:'Start',short:'Start',label:'',symbol:'',color:'#888',desc:'Home base'},
 home:{name:'Home lane',short:'Home',label:'',symbol:'',color:'#888',desc:'No card on landing'},
 return:{name:'Return to start',short:'Return',label:'',symbol:'',color:'#888',desc:'Return this Flunky to its own start'}
};
export const REQUIRED=['product','entity','plan','team','customer'];
export const PLAYERS=[
 {name:'Blue',color:'#35a2e5',dark:'#0b5e94',home:'o0'},
 {name:'Orange',color:'#fc931d',dark:'#a54e08',home:'o8'},
 {name:'Green',color:'#7bc943',dark:'#397d13',home:'o16'},
 {name:'Yellow',color:'#f0d926',dark:'#846900',home:'o24'}
];
// Coordinates refer to the original 1780 × 2048 physical board art.
const outside=[
[97,367],[290,369],[481,370],[664,370],[888,361],[1110,361],[1310,361],[1492,357],[1684,360],
[1675,566],[1675,760],[1675,943],[1684,1158],[1675,1377],[1675,1554],[1675,1748],[1684,1948],
[1493,1946],[1309,1949],[1100,1947],[889,1949],[669,1946],[482,1948],[289,1946],[97,1947],
[95,1746],[97,1553],[96,1376],[93,1159],[95,946],[97,759],[95,569]];
const nodes=outside.map(([x,y],i)=>({id:'o'+i,x,y,type:i%8===0?'start':i%8===1||i%8===7?'home':i%8===4?'hub':({2:'entity',3:'plan',5:'product',6:'customer'}[i%8]),edges:[]}));
const add=(id,x,y,type)=>nodes.push({id,x,y,type,edges:[]});
add('nw',480,752,'hub');add('n1',704,758,'team');add('n',876,769,'hub');add('n2',1058,761,'work');add('ne',1306,761,'hub');
add('e1',1286,998,'customer');add('e',1286,1173,'hub');add('e2',1286,1380,'product');add('se',1286,1583,'hub');
add('s1',1057,1593,'plan');add('s',876,1592,'hub');add('s2',701,1593,'team');add('sw',472,1576,'hub');
add('w1',468,1383,'work');add('w',466,1174,'hub');add('w2',466,983,'entity');
add('d0',680,557,'product');add('d1',1086,550,'entity');add('d2',1492,956,'team');add('d3',1491,1375,'work');
add('d4',1085,1769,'customer');add('d5',675,1766,'product');add('d6',275,1366,'plan');add('d7',277,958,'customer');
add('center',874,1180,'return');
export const NODES=Object.fromEntries(nodes.map(n=>[n.id,n]));
function link(a,b){NODES[a].edges.push(b);NODES[b].edges.push(a)}
function chain(...ids){for(let i=1;i<ids.length;i++)link(ids[i-1],ids[i])}
chain(...outside.map((_,i)=>'o'+i),'o0');
chain('nw','n1','n','n2','ne','e1','e','e2','se','s1','s','s2','sw','w1','w','w2','nw');
chain('nw','d0','o4','d1','ne','d2','o12','d3','se','d4','o20','d5','sw','d6','o28','d7','nw');
for(const [a,b,c] of [['o1','o31','nw'],['o7','o9','ne'],['o15','o17','se'],['o23','o25','sw']]){chain(a,c,b);link(a,b)}
for(const n of ['n','e','s','w'])link(n,'center');

const cardData={};
function sheet(cat,file,rows,xs,ys,w=234,h=265,industries=[]){
 rows.forEach((row,r)=>row.forEach((title,c)=>{
  const id=file+'-'+r+'-'+c;
  (cardData[cat]??=[]).push({id,cat,title,industry:industries[r]||null,art:{file,x:xs[c],y:ys[r],w,h}});
 }));
}
const entity=['Nonprofit','S-Corp','C-Corp','LLC','Partnership','Holding Company','Benefit Corp','Professional Corp','LLP','Limited Partner','Sole Proprietor','Cooperative','Trust Company','Franchise','Joint Venture'];
const rowify=(a,n)=>Array.from({length:Math.ceil(a.length/n)},(_,i)=>a.slice(i*n,i*n+n));
sheet('entity','entity',rowify([...entity,...entity],5),[227,503,765,1028,1296],[166,460,740,1027,1321,1601]);
const plans=['Energy','Consumer Goods','Healthcare','Finance','Technology','E-Commerce','Entertainment','Automotive','Telecom','Real Estate'];
sheet('plan','plan',rowify([...plans,...plans,...plans],5),[244,519,780,1043,1315],[152,453,749,1048,1338,1639]);
for(const c of cardData.plan)c.industry=c.title;
const customers=['Minimalists','Luxury Lovers','Health Enthusiasts','Convenience Seekers','Loyalists','Eco-Conscious','Bargain Hunters','Trend Setters','DIYers','Socially Conscious Consumers','Status Seekers','Tech Enthusiasts','Family-Focused Consumers','Experience Seekers','Indecisive Consumers'];
sheet('customer','customer',rowify([...customers,...customers],5),[249,509,786,1051,1302],[208,492,771,1066,1341,1621]);
sheet('team','team',[
['CEO','CHRO','CLO','CSO','Board of Directors'],['CTO','CMO','COO','CFO','Board of Directors'],['CEO','CHRO','CLO','CSO','Board of Directors'],['CTO','CMO','COO','CFO','Co-Founder'],['Co-Founder','Co-Founder','Co-Founder','Co-Founder','Co-Founder']
],[258,528,790,1064,1327],[202,498,794,1089,1376]);
sheet('product','product1',[
['Cyber Solutions','Cloud Computing','Blockchain','Internet of Things (IoT)','Artificial Intelligence & Machine Learning'],
['Investment Banking','Commercial Banking','Asset Management','Insurance','Financial Technology (FinTech)'],
['Healthcare Education & Training','Medical Devices & Wearable Health Tech','Healthcare Technology & Software','Personalized Medicine & Genomics','Telemedicine & Remote Healthcare'],
['Innovative Packaging & Designs','Personalization & Customization','E-Commerce & Direct-to-Consumer Services','Health & Wellness Products','Sustainability & Eco-Friendly Products'],
['Electric Charging Infrastructure','Smart Grids & Energy Management','Energy Efficiency Technologies','Energy Storage','Renewable Energy']
],[263,516,769,1021,1278],[344,629,912,1194,1477],234,265,['Technology','Finance','Healthcare','Consumer Goods','Energy']);
sheet('product','product2',[
['Advanced Driver Assistance Systems (ADAS)','Shared Mobility Services','Vehicle Connectivity & Infotainment','Autonomous Vehicles','Electric Vehicles'],
['Omnichannel Retailing','Subscription Services','Mobile Commerce','Cross-Border E-Commerce','Niche Marketing'],
['Augmented & Virtual Reality','Virtual Events & Experiences','Influencer Marketing','Content Creation & Production','Streaming Services'],
['Real Estate Technology (PropTech)','Sustainable Development & Infrastructure','Mixed-Use Development','Affordable Housing Solutions','Co-Living & Co-Working Spaces'],
['Next-Gen Wireless Infrastructure','IoT Connectivity','Edge Computing Infrastructure','VPNs & Cybersecurity','Unified Communications & Collaboration']
],[225,477,728,984,1240],[350,629,908,1191,1469],234,265,['Automotive','E-Commerce','Entertainment','Real Estate','Telecom']);
sheet('work','work1',[
['Automotive Engineer','Automotive Tech','E-Commerce Manager','Digital Marketer','Customer Service Representative','Project Manager'],
['Systems Analyst','Cybersecurity Analyst','Network Engineer','Data Scientist / Analyst','Software Engineer / Developer','Project Manager'],
['Risk Manager','Financial Advisor','Accountant','Investment Banker','Financial Analyst','Project Manager'],
['Healthcare Administrator','Pharmacist','Laboratory Technician','Registered Health Tech','Physician / Surgeon','Project Manager'],
['Retail Salesperson','Marketing Manager','Supply Chain Manager','Product Manager','Brand Manager','Project Manager']
],[101,375,637,892,1170,1439],[325,614,909,1200,1480]);
sheet('work','work2',[
['Retail Salesperson','Marketing Manager','Supply Chain Manager','Product Manager','Brand Manager','Project Manager'],
['Producer','Celebrity / Influencer','Journalist / Reporter','Graphic Designer','Social Media Manager','Project Manager'],
['Petroleum Engineer','Renewable Energy Engineer','Power Plant Operator','Energy Analyst','Environmental Scientist','Project Manager'],
['Telecommunications Technician','Systems Analyst','Customer Support Specialist','Real Estate Agent / Broker','Property Manager','Project Manager'],
['Logistics Coordinator','Web Developer','Loan Officer','Appraiser','Developer','Project Manager']
],[104,375,628,897,1173,1444],[338,628,913,1201,1474]);
export const DECKS=cardData;
export const CARDS=Object.fromEntries(Object.values(DECKS).flat().map(c=>[c.id,c]));
