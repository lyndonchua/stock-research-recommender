const FMP = 'https://financialmodelingprep.com/stable';
const demoNames={AAPL:'Apple Inc.',MSFT:'Microsoft Corporation',NVDA:'NVIDIA Corporation',GOOGL:'Alphabet Inc.',AMZN:'Amazon.com Inc.',META:'Meta Platforms',AMD:'Advanced Micro Devices',AVGO:'Broadcom Inc.',VOO:'Vanguard S&P 500 ETF',QQQ:'Invesco QQQ Trust',SPY:'SPDR S&P 500 ETF'};
function clamp(x,min=0,max=100){return Math.max(min,Math.min(max,x));}
function n(x,d=null){const v=Number(x);return Number.isFinite(v)?v:d;}
function recommendation(score){return score>=72?'BUY':score>=55?'WATCH':'AVOID';}
function riskLabel(beta,vol){const risk=(n(beta,1)*25+n(vol,20));return risk>70?'High':risk>43?'Medium':'Low';}
function demo(symbol,i){const seed=[...symbol].reduce((a,c)=>a+c.charCodeAt(0),0);const price=50+(seed%520);const changePct=((seed%900)-350)/100;const pe=10+(seed%55);const roe=5+(seed%35);const beta=.65+(seed%190)/100;const debtEquity=(seed%180)/100;const dividendYield=(seed%45)/10;const volatility=12+(seed%45);const history=Array.from({length:60},(_,x)=>({date:'',close:price*(.82+x/260+Math.sin((x+seed)/7)/18)}));const valuation=clamp(100-(pe-12)*2.1+dividendYield*2);const quality=clamp(roe*2.15-debtEquity*12);const momentum=clamp(48+changePct*5+((history.at(-1).close/history[0].close)-1)*90);const sentiment=clamp(55+(seed%35));const risk=clamp(100-(beta*20+volatility*.8));const factors={valuation,quality,momentum,sentiment,risk};const score=Math.round(valuation*.22+quality*.24+momentum*.22+sentiment*.16+risk*.16);return {symbol,name:demoNames[symbol]||`${symbol} Holdings`,price,changePct,pe,roe,beta,debtEquity,dividendYield,volatility,marketCap:(seed*123456789),history,factors,score,recommendation:recommendation(score),riskLabel:riskLabel(beta,volatility),news:[{title:`${symbol} latest earnings, guidance and market reaction`,source:'Demo news',date:new Date().toISOString().slice(0,10),url:'https://finance.yahoo.com/quote/'+encodeURIComponent(symbol)},{title:`Analysts discuss valuation and sector outlook for ${symbol}`,source:'Demo news',date:new Date().toISOString().slice(0,10),url:'https://www.google.com/search?q='+encodeURIComponent(symbol+' stock news')}],thesis: thesis(score,factors,symbol)};}
function thesis(score,f,symbol){const strengths=Object.entries(f).sort((a,b)=>b[1]-a[1]).slice(0,2).map(x=>x[0]).join(' and ');const weak=Object.entries(f).sort((a,b)=>a[1]-b[1])[0][0];return `${symbol} is ranked mainly on ${strengths}. The weakest signal is ${weak}, so check whether recent price gains, valuation, debt levels or news risk are justified before buying.`;}
async function getJson(url){const r=await fetch(url); if(!r.ok) throw new Error('API '+r.status); return r.json();}
async function live(symbol,key,riskStyle){const [quoteA,profileA,ratiosA,metricsA,chartA,newsA]=await Promise.allSettled([
 getJson(`${FMP}/quote?symbol=${encodeURIComponent(symbol)}&apikey=${key}`),
 getJson(`${FMP}/profile?symbol=${encodeURIComponent(symbol)}&apikey=${key}`),
 getJson(`${FMP}/ratios-ttm?symbol=${encodeURIComponent(symbol)}&apikey=${key}`),
 getJson(`${FMP}/key-metrics-ttm?symbol=${encodeURIComponent(symbol)}&apikey=${key}`),
 getJson(`${FMP}/historical-price-eod/light?symbol=${encodeURIComponent(symbol)}&apikey=${key}`),
 getJson(`${FMP}/news/stock?symbols=${encodeURIComponent(symbol)}&limit=5&apikey=${key}`)
]);
const q=(quoteA.value||[])[0]||{}, p=(profileA.value||[])[0]||{}, ratios=(ratiosA.value||[])[0]||{}, metrics=(metricsA.value||[])[0]||{};
const price=n(q.price,p.price)||0, changePct=n(q.changesPercentage,0), pe=n(ratios.peRatioTTM,q.pe), roe=n(ratios.returnOnEquityTTM)*100, beta=n(p.beta,1), debtEquity=n(ratios.debtEquityRatioTTM,metrics.debtToEquityTTM,0), dividendYield=n(ratios.dividendYielTTM,p.lastDiv? p.lastDiv/price*100:0,0), marketCap=n(p.mktCap,q.marketCap,0);
const histRaw=Array.isArray(chartA.value)?chartA.value:[]; const history=histRaw.slice(-90).map(x=>({date:x.date,close:n(x.price,x.close)})).filter(x=>x.close);
const prices=history.map(x=>x.close); const avg=prices.reduce((a,b)=>a+b,0)/(prices.length||1); const variance=prices.reduce((a,b)=>a+Math.pow(b-avg,2),0)/(prices.length||1); const volatility=Math.sqrt(variance)/avg*100||20;
const valuation=clamp(100-(Math.max(0,pe||25)-12)*2.2+(dividendYield||0)*1.6); const quality=clamp((roe||10)*2.0-(debtEquity||0)*10); const momentum=clamp(50+changePct*4+(prices.length>1?((prices.at(-1)/prices[0])-1)*80:0)); const sentiment=clamp(55+((newsA.value||[]).length*4)); let risk=clamp(100-((beta||1)*22+volatility*1.1));
if(riskStyle==='defensive') risk*=1.18; if(riskStyle==='growth') risk*=.88; const factors={valuation,quality,momentum,sentiment,risk}; let weights={valuation:.22,quality:.24,momentum:.22,sentiment:.16,risk:.16}; if(riskStyle==='growth') weights={valuation:.13,quality:.22,momentum:.32,sentiment:.18,risk:.15}; if(riskStyle==='value') weights={valuation:.34,quality:.25,momentum:.14,sentiment:.11,risk:.16}; if(riskStyle==='defensive') weights={valuation:.20,quality:.24,momentum:.13,sentiment:.10,risk:.33};
const score=Math.round(Object.entries(weights).reduce((a,[k,w])=>a+factors[k]*w,0));
return {symbol,name:p.companyName||q.name||symbol,price,changePct,pe,roe,beta,debtEquity,dividendYield,volatility,marketCap,history,factors,score,recommendation:recommendation(score),riskLabel:riskLabel(beta,volatility),news:(newsA.value||[]).slice(0,5).map(x=>({title:x.title,source:x.site||x.publisher,date:(x.publishedDate||'').slice(0,10),url:x.url})),thesis:thesis(score,factors,symbol)};
}
export default async function handler(req,res){
 if(req.method!=='POST') return res.status(405).json({error:'Method not allowed'});
 const {symbols=[],risk='balanced'}=req.body||{}; const clean=symbols.slice(0,12).map(s=>String(s).trim().toUpperCase()).filter(Boolean); const key=process.env.FMP_API_KEY;
 try{let results;if(key){results=await Promise.all(clean.map(s=>live(s,key,risk).catch(()=>demo(s,0))));}else{results=clean.map(demo);} results.sort((a,b)=>b.score-a.score); res.status(200).json({mode:key?'live':'demo',results});}
 catch(e){res.status(500).json({error:e.message});}
}
