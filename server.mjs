import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { commitChanges, executeCommand, getBeijingNow, loadState, saveState } from './scripts/store.mjs';
import { generateReviews,hasEntries } from './scripts/generate-reviews.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');
// Serve only the local distribution file, never the node_modules directory.
fs.copyFileSync(path.join(__dirname,'node_modules/gsap/dist/gsap.min.js'),path.join(PUBLIC_DIR,'gsap.min.js'));
let PORT = Number(process.env.GOLDEN_PATH_PORT || 4180);

const auto=process.env.GP_AUTO_REVIEW!=='0';
const localOnly=true;
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2':'font/woff2',
  '.wav':'audio/wav',
};

function sendJson(res, status, obj) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(obj));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    req.setEncoding('utf8');
    let raw = '';
    req.on('data', chunk => {
      if(raw.length>5*1024*1024)return;
      raw += chunk;
      if (raw.length > 5 * 1024 * 1024) reject(new Error('Please submit it in instalments'));
    });
    req.on('end', () => {
      if (!raw.trim()) return resolve({});
      try { resolve(JSON.parse(raw)); }
      catch (e) { reject(new Error('Invalid JSON')); }
    });
    req.on('error', reject);
  });
}

let generatingReview = false;

async function handleApi(req, res, pathname) {
  if (req.method === 'GET' && pathname === '/api/health') {
    return sendJson(res, 200, { ok: true, app:'golden-path', version:2, auto, localOnly, beijing: getBeijingNow() });
  }

  if (req.method === 'GET' && pathname === '/api/state') {
    const now = getBeijingNow();
    const state = loadState(now);
    const etag='"'+now.ymd+'-'+state.meta.revision+'-'+state.meta.updatedAt+'"';
    res.setHeader('ETag',etag);
    if(req.headers['if-none-match']===etag){res.writeHead(304);res.end();return;}
    return sendJson(res, 200, { today: now.ymd, beijing: now, state,auto,localOnly });
  }

  if (req.method === 'PUT' && pathname === '/api/state') {
    const body = await readJsonBody(req);
    const next = body?.state || body;
    if (!next || typeof next !== 'object' || !next.days || !Array.isArray(next.floors)) {
      return sendJson(res, 400, { ok: false, error: 'Invalid state schema' });
    }
    const state=saveState(next);
    return sendJson(res, 200, { ok: true, updatedAt: state.meta.updatedAt, state });
  }

  if (req.method==='POST' && pathname==='/api/changes') {
    const {changes,token}=await readJsonBody(req);
    const {state,info}=commitChanges(changes,token);
    return sendJson(res,200,{ok:true,today:state.meta.lastRolloverDate,state,...info});
  }

  if (req.method === 'POST' && pathname === '/api/capture') {
    const body = await readJsonBody(req);
    const text = String(body?.text || '').trim();
    if (!text) return sendJson(res, 400, { ok: false, error: 'Missing text' });
    const {state,info}=executeCommand({type:'add',text,mod:body.mod,dur:body.dur,date:body.date,time:body.time});
    return sendJson(res,200,{ok:true,...info,ymd:info.date,state});
  }

  if (req.method === 'POST' && pathname === '/api/reviews/generate') {
    if (generatingReview) {
      return sendJson(res, 409, { ok: false, error: 'Evaluation is being generated. Please wait' });
    }
    const body = await readJsonBody(req);
    if(generatingReview)return sendJson(res,409,{ok:false,error:'Remix is being generated'});
    const targetDate = body?.date || getBeijingNow().ymd;
    generatingReview = true;
    try {
      const result = await generateReviews(targetDate,{local:body.local===true});
      return sendJson(res, 200, { ok: true, ymd: result.ymd, reviews: result.reviews, updatedAt: result.reviews.updatedAt });
    } finally {
      generatingReview = false;
    }
  }

  return sendJson(res, 404, { ok: false, error: 'API route not found' });
}

function serveStatic(res, pathname) {
  const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const full = path.normalize(path.join(PUBLIC_DIR, rel));
  if (!full.startsWith(PUBLIC_DIR+path.sep) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
    return;
  }
  const ext = path.extname(full).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': 'no-store',
  });
  fs.createReadStream(full).pipe(res);
}

const server = http.createServer(async (req, res) => {
  try {
    const allowed=['127.0.0.1:'+PORT,'localhost:'+PORT];
    if(!allowed.includes(req.headers.host)|| (req.headers.origin&&req.headers.origin!=='http://'+req.headers.host))
      return sendJson(res,403,{error:'Please open this from the home desk'});
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'");
    const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
    if (url.pathname.startsWith('/api/')) {
      await handleApi(req, res, url.pathname);
    } else {
      serveStatic(res, url.pathname);
    }
  } catch (err) {
    const status=err.status|| (err.code ? 500 : 400);
    sendJson(res,status,{ok:false,error:err?.message||'Operation failed'});
  }
});

/* Beijing 22:00 auto-review scheduler (checks every 60s) */
if (auto) setInterval(async () => {
  try {
    const now = getBeijingNow();
    if (now.h < 22 || generatingReview) return;
    const state = loadState();
    const day = state.days?.[now.ymd];
    if (day && hasEntries(day) && day.reviews?.status !== 'generated') {
      generatingReview = true;
      try {
        await generateReviews(now.ymd,{automatic:true});
        console.log(`[Golden Path] Auto-generated daily reviews for ${now.ymd} at Beijing ${now.hm}`);
      } finally {
        generatingReview = false;
      }
    }
  } catch (err) {
    console.error('[Golden Path] Auto-review check error:', err?.message || err);
  }
}, 60 * 1000);

server.listen(PORT, '127.0.0.1', () => {
  PORT = server.address().port;
  const now = getBeijingNow();
  loadState();
  console.log(`[Golden Path V2] Listening on http://127.0.0.1:${PORT}/ (Beijing ${now.ymd} ${now.hm})`);
});
