const MY_PORTFOLIO = ['NVDA','AMZN','GOOGL','TSM','MSFT','ARM','GEV','META','VRT','AVGO','INTC','ASML','PLTR'];
const MY_WATCHLIST = ['TSLA','AAPL','ONDS','MU','AMD','BRK.B','KO','DELL','CCO','VST','IONQ','CRM','XOM','SHOP','ZETA','AMAT','APP','SMCI','LRCX','CAT','NEE','MRVL','ORCL','QCOM','NOK','XE','EQIX','SNOW','CRWD','NOW'];

let researchStocks = [];
let priceData = {};
let isFetching = false;

function getFinnhubKey(){ return localStorage.getItem('finnhub_key') || ''; }
function getGroqKey(){ return localStorage.getItem('groq_key') || ''; }

function saveKeys(){
  const fk = document.getElementById('finnhub-key').value.trim();
  const gk = document.getElementById('groq-key').value.trim();
  if(fk) localStorage.setItem('finnhub_key', fk);
  if(gk) localStorage.setItem('groq_key', gk);
  const note = document.getElementById('key-saved');
  note.style.display = 'block';
  setTimeout(() => note.style.display = 'none', 2000);
}

function switchTab(t){
  document.querySelectorAll('.tab-content').forEach(el => el.style.display = 'none');
  document.querySelectorAll('.tab').forEach(el => el.classList.remove('active'));
  document.getElementById('tab-' + t).style.display = 'block';
  const tabs = ['research','portfolio','watchlist','setup'];
  document.querySelectorAll('.tab')[tabs.indexOf(t)]?.classList.add('active');
  if(t === 'portfolio') initPortfolio();
  if(t === 'watchlist') initWatchlist();
}

function setStatus(text, error){
  document.getElementById('status-text').textContent = text;
  document.getElementById('dot').className = 'dot' + (error ? ' error' : '');
}

async function fetchQuote(symbol){
  const key = getFinnhubKey();
  if(!key) return null;
  try {
    const r = await fetch(`https://finnhub.io/api/v1/quote?symbol=${symbol}&token=${key}`);
    const d = await r.json();
    if(d && d.c > 0) return { price: d.c, change: d.d, pct: d.dp, high: d.h, low: d.l, open: d.o, prev: d.pc };
  } catch(e){}
  return null;
}

async function fetchBatch(symbols, onUpdate){
  if(isFetching) return;
  isFetching = true;
  setStatus('Fetching prices...');
  for(const s of symbols){
    const d = await fetchQuote(s);
    if(d){ priceData[s] = d; if(onUpdate) onUpdate(); }
    await delay(150);
  }
  setStatus('Live ✓');
  isFetching = false;
}

function delay(ms){ return new Promise(r => setTimeout(r, ms)); }

function getSignal(d){
  if(!d) return 'hold';
  if(d.pct > 2.5) return 'buy';
  if(d.pct < -2.5) return 'sell';
  return 'hold';
}

function stockCard(symbol, clickFn){
  const d = priceData[symbol];
  const price = d ? '$' + d.price.toFixed(2) : '—';
  const pct = d ? (d.pct >= 0 ? '+' : '') + d.pct.toFixed(2) + '%' : '—';
  const cls = d ? (d.pct > 0 ? 'up' : d.pct < 0 ? 'down' : 'neutral') : 'neutral';
  const sig = d ? getSignal(d) : 'hold';
  const hl = d ? `H:$${d.high.toFixed(2)} L:$${d.low.toFixed(2)}` : '';
  return `<div class="stock-card" onclick="${clickFn}('${symbol}')">
    <div class="stock-header">
      <div><div class="stock-ticker">${symbol}</div></div>
      <div class="stock-price-col">
        <div class="price-val">${price}</div>
        <div class="price-chg ${cls}">${pct}</div>
      </div>
    </div>
    <div class="stock-footer">
      <span class="badge badge-${sig}">${sig.toUpperCase()}</span>
      <span class="hl-range">${hl}</span>
    </div>
  </div>`;
}

// ─── RESEARCH ───
function addResearchStock(){
  const inp = document.getElementById('research-input');
  const vals = inp.value.trim().toUpperCase().split(/[\s,]+/).filter(Boolean);
  vals.forEach(v => { if(v && !researchStocks.includes(v)) researchStocks.push(v); });
  inp.value = '';
  renderResearchTags();
  startResearch();
}

function loadPortfolioToResearch(){ 
  MY_PORTFOLIO.forEach(s => { if(!researchStocks.includes(s)) researchStocks.push(s); });
  renderResearchTags(); startResearch();
}

function loadWatchlistToResearch(){
  MY_WATCHLIST.forEach(s => { if(!researchStocks.includes(s)) researchStocks.push(s); });
  renderResearchTags(); startResearch();
}

function clearResearch(){
  researchStocks = [];
  renderResearchTags();
  document.getElementById('research-grid').innerHTML = '';
  document.getElementById('research-ai').style.display = 'none';
  document.getElementById('empty-research').style.display = 'block';
}

function removeResearchStock(s){
  researchStocks = researchStocks.filter(x => x !== s);
  renderResearchTags();
  renderResearchGrid();
}

function renderResearchTags(){
  document.getElementById('research-tags').innerHTML =
    researchStocks.map(s => `<div class="tag">${s}<button onclick="removeResearchStock('${s}')" aria-label="remove">×</button></div>`).join('');
}

function renderResearchGrid(){
  const empty = document.getElementById('empty-research');
  const grid = document.getElementById('research-grid');
  const aiSec = document.getElementById('research-ai');
  if(!researchStocks.length){ grid.innerHTML=''; empty.style.display='block'; aiSec.style.display='none'; return; }
  empty.style.display = 'none';
  grid.innerHTML = researchStocks.map(s => stockCard(s, 'analyzeOne')).join('');
  aiSec.style.display = 'block';
}

async function startResearch(){
  renderResearchGrid();
  await fetchBatch(researchStocks, renderResearchGrid);
}

async function analyzeOne(symbol){
  if(!getGroqKey()){ alert('Please add your Groq API key in Setup tab.'); return; }
  const d = priceData[symbol];
  const info = d ? `Price: $${d.price.toFixed(2)}, Day change: ${d.pct.toFixed(2)}%, High: $${d.high.toFixed(2)}, Low: $${d.low.toFixed(2)}, Prev close: $${d.prev.toFixed(2)}` : 'No price data available';
  const out = document.getElementById('research-output');
  document.getElementById('research-ai').style.display = 'block';
  out.innerHTML = `<div class="loading"><div class="spinner"></div>Analyzing ${symbol}...</div>`;
  const prompt = `You are Athel, an expert AI stock analyst. Analyze ${symbol}.\n\nMarket data: ${info}\n\nProvide:\n1. Summary (2-3 sentences)\n2. Bull case vs Bear case\n3. Probability: Bullish __% / Neutral __% / Bearish __%\n4. Recommendation: BUY / HOLD / SELL + reason\n5. Key risk\n6. Price target range (30 days)\n\nBe concise, direct, use bullet points.`;
  const result = await callGroq(prompt);
  out.textContent = result || 'Analysis failed. Check your Groq API key in Setup.';
}

async function runResearchAnalysis(){
  if(!getGroqKey()){ alert('Please add your Groq API key in Setup tab.'); return; }
  const out = document.getElementById('research-output');
  out.innerHTML = `<div class="loading"><div class="spinner"></div>Running Jarvis analysis on ${researchStocks.length} stocks...</div>`;
  const summary = researchStocks.map(s => {
    const d = priceData[s];
    return d ? `${s}: $${d.price.toFixed(2)} (${d.pct >= 0 ? '+' : ''}${d.pct.toFixed(2)}% today)` : `${s}: no data`;
  }).join('\n');
  const prompt = `You are Athel, expert AI stock analyst.\n\nCurrent prices:\n${summary}\n\nDeliver a Athel Report:\n1. Market overview (2 sentences)\n2. Top 3 strongest stocks today with reasons\n3. Top 3 weakest or risky stocks with reasons\n4. Overall sentiment: Bullish/Bearish/Neutral with probability %\n5. Best entry opportunity right now from this list\n6. One potential 10x candidate from this list with reasoning\n\nBe direct, concise, use bullet points. No fluff.`;
  const result = await callGroq(prompt);
  out.textContent = result || 'Analysis failed. Check your Groq API key in Setup.';
}

// ─── PORTFOLIO ───
async function initPortfolio(){
  const grid = document.getElementById('portfolio-grid');
  grid.innerHTML = MY_PORTFOLIO.map(s => stockCard(s, 'analyzePortfolioStock')).join('');
  const missing = MY_PORTFOLIO.filter(s => !priceData[s]);
  if(missing.length) await fetchBatch(missing, () => {
    grid.innerHTML = MY_PORTFOLIO.map(s => stockCard(s, 'analyzePortfolioStock')).join('');
  });
}

async function analyzePortfolioStock(symbol){
  if(!getGroqKey()){ alert('Please add Groq key in Setup.'); return; }
  const d = priceData[symbol];
  const info = d ? `$${d.price.toFixed(2)}, ${d.pct >= 0 ? '+' : ''}${d.pct.toFixed(2)}% today` : 'no data';
  const out = document.getElementById('portfolio-output');
  document.getElementById('portfolio-ai').style.display = 'block';
  out.innerHTML = `<div class="loading"><div class="spinner"></div>Analyzing ${symbol}...</div>`;
  const prompt = `Athel AI: Quick analysis of ${symbol} at ${info}.\n1. Why is it moving today?\n2. Hold / Buy more / Sell? + reason\n3. Key risk\n4. 30-day outlook\nBe very concise.`;
  const result = await callGroq(prompt);
  out.textContent = result || 'Failed. Check Groq key.';
}

async function runPortfolioReport(){
  if(!getGroqKey()){ alert('Please add Groq key in Setup.'); return; }
  document.getElementById('portfolio-ai').style.display = 'block';
  const out = document.getElementById('portfolio-output');
  out.innerHTML = `<div class="loading"><div class="spinner"></div>Running full Athel Portfolio Report...</div>`;
  const summary = MY_PORTFOLIO.map(s => {
    const d = priceData[s];
    return d ? `${s}: $${d.price.toFixed(2)} (${d.pct >= 0 ? '+' : ''}${d.pct.toFixed(2)}%)` : `${s}: no data`;
  }).join('\n');
  const prompt = `You are Athel AI. Full portfolio report:\n\n${summary}\n\nPortfolio belongs to a Thai retail investor.\n\nDeliver:\n1. Portfolio overview — today's performance\n2. Each stock: one-line verdict (Hold/Buy more/Sell) + brief reason\n3. Biggest risk in portfolio now\n4. Best opportunity to add today\n5. Probability portfolio up or down next 5 days: give % estimate\n6. Institutional activity: any big money moving?\n\nFormat clearly with bullet points. Be direct and concise.`;
  const result = await callGroq(prompt);
  out.textContent = result || 'Failed. Check Groq key in Setup.';
}

// ─── WATCHLIST ───
async function initWatchlist(){
  const grid = document.getElementById('watchlist-grid');
  grid.innerHTML = MY_WATCHLIST.map(s => stockCard(s, 'analyzeWatchlistStock')).join('');
  const missing = MY_WATCHLIST.filter(s => !priceData[s]);
  if(missing.length) await fetchBatch(missing, () => {
    grid.innerHTML = MY_WATCHLIST.map(s => stockCard(s, 'analyzeWatchlistStock')).join('');
  });
}

async function analyzeWatchlistStock(symbol){
  if(!getGroqKey()){ alert('Please add Groq key in Setup.'); return; }
  const d = priceData[symbol];
  const info = d ? `$${d.price.toFixed(2)}, ${d.pct >= 0 ? '+' : ''}${d.pct.toFixed(2)}% today` : 'no data';
  const out = document.getElementById('watchlist-output');
  document.getElementById('watchlist-ai').style.display = 'block';
  out.innerHTML = `<div class="loading"><div class="spinner"></div>Analyzing ${symbol}...</div>`;
  const prompt = `Athel AI: Should I enter ${symbol} now? Price: ${info}\n1. Good entry point now? Yes/No + reason\n2. Bull vs Bear case\n3. Probability up/down next 30 days in %\n4. Suggested entry price range\n5. Stop loss level\nBe concise and direct.`;
  const result = await callGroq(prompt);
  out.textContent = result || 'Failed. Check Groq key.';
}

async function runWatchlistReport(){
  if(!getGroqKey()){ alert('Please add Groq key in Setup.'); return; }
  document.getElementById('watchlist-ai').style.display = 'block';
  const out = document.getElementById('watchlist-output');
  out.innerHTML = `<div class="loading"><div class="spinner"></div>Analyzing watchlist...</div>`;
  const summary = MY_WATCHLIST.map(s => {
    const d = priceData[s];
    return d ? `${s}: $${d.price.toFixed(2)} (${d.pct >= 0 ? '+' : ''}${d.pct.toFixed(2)}%)` : `${s}: —`;
  }).join('\n');
  const prompt = `Athel AI. Watchlist analysis:\n\n${summary}\n\nDeliver:\n1. Top 3 best entry opportunities right now + why\n2. Top 3 to avoid right now + why\n3. Best 10x/100x candidate from this list + reasoning\n4. Future trend picks (Quantum/AI/Memory/Energy) from this list\n5. Overall watchlist sentiment\n\nBe direct, use bullet points.`;
  const result = await callGroq(prompt);
  out.textContent = result || 'Failed. Check Groq key.';
}

// ─── GROQ API ───
async function callGroq(prompt){
  const key = getGroqKey();
  if(!key) return null;
  try {
    const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 900,
        temperature: 0.7
      })
    });
    const d = await r.json();
    return d.choices?.[0]?.message?.content || null;
  } catch(e){ return null; }
}

// ─── INIT ───
window.addEventListener('load', () => {
  const fk = localStorage.getItem('finnhub_key');
  const gk = localStorage.getItem('groq_key');
  if(fk) document.getElementById('finnhub-key').value = fk;
  if(gk) document.getElementById('groq-key').value = gk;
  if(!fk || !gk) setStatus('Add API keys in Setup', true);
});
