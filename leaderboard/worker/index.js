const GAME_ORIGIN = 'https://neo4uo.github.io';
const DAY = 86400000;
const headers = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'Access-Control-Allow-Origin': GAME_ORIGIN,
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Vary': 'Origin',
  'X-Content-Type-Options': 'nosniff'
};
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers });
async function topScores(env) {
  const result = await env.DB.prepare(`
    WITH ranked AS (
      SELECT nickname, score, wave, submitted_at,
        ROW_NUMBER() OVER (
          PARTITION BY nickname_key
          ORDER BY score DESC, wave DESC, submitted_at ASC, token ASC
        ) AS rank
      FROM runs WHERE submitted_at IS NOT NULL
    )
    SELECT nickname, score, wave FROM ranked WHERE rank = 1
    ORDER BY score DESC, wave DESC, submitted_at ASC, nickname ASC LIMIT 3
  `).all();
  return result.results;
}
async function readBody(request) {
  if (!request.headers.get('content-type')?.startsWith('application/json')) return null;
  const raw = await request.text();
  if (raw.length > 1024) return null;
  try { return JSON.parse(raw); } catch { return null; }
}
export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    const origin = request.headers.get('origin');
    if (request.method === 'OPTIONS' && ['/api/runs', '/api/scores', '/api/leaderboard'].includes(pathname)) {
      return new Response(null, {status: origin === GAME_ORIGIN ? 204 : 403, headers});
    }
    if (request.method === 'GET' && pathname === '/') {
      return new Response('Pest Patrol 0.02 leaderboard API. Play at https://neo4uo.github.io/pest-patrol/.', {
        headers: {'Content-Type':'text/plain; charset=utf-8','X-Content-Type-Options':'nosniff'}
      });
    }
    try {
      if (request.method === 'GET' && pathname === '/api/leaderboard') {
        return json({ scores: await topScores(env) });
      }
      if (request.method !== 'POST' || !['/api/runs','/api/scores'].includes(pathname)) return json({error:'Not found'},404);
      if (origin !== GAME_ORIGIN) return json({error:'Open Pest Patrol to submit scores.'},403);
      const now = Date.now();
      if (pathname === '/api/runs') {
        const token = crypto.randomUUID();
        await env.DB.prepare('DELETE FROM runs WHERE submitted_at IS NULL AND created_at < ?').bind(now-DAY).run();
        const result = await env.DB.prepare(`
          INSERT INTO runs(token,created_at)
          SELECT ?,? WHERE (SELECT COUNT(*) FROM runs WHERE created_at >= ?) < 120
        `).bind(token,now,now-60000).run();
        if (result.meta.changes !== 1) return json({error:'Too many games starting. Try again shortly.'},429);
        return json({token},201);
      }
      const token = request.headers.get('authorization')?.match(/^Bearer ([a-f0-9-]{36})$/i)?.[1];
      if (!token) return json({error:'Invalid or missing game session.'},401);
      const body = await readBody(request);
      const nickname = typeof body?.nickname === 'string' ? body.nickname.trim().replace(/ +/g,' ') : '';
      const score = body?.score, wave = body?.wave, elapsed = body?.elapsed;
      if (!/^[\p{L}\p{N}][\p{L}\p{N} _-]{0,15}$/u.test(nickname) ||
          !Number.isInteger(score) || score < 0 || score % 10 !== 0 ||
          !Number.isInteger(wave) || wave < 1 ||
          !Number.isFinite(elapsed) || elapsed < 0 || elapsed > DAY/1000 ||
          wave !== 1+Math.floor(elapsed/20) ||
          score > (Math.ceil(elapsed/.24)+2)*30) return json({error:'Invalid nickname or score.'},400);
      const run = await env.DB.prepare('SELECT created_at,submitted_at,nickname,score,wave FROM runs WHERE token = ?').bind(token).first();
      if (!run || now-run.created_at > DAY || elapsed*1000 > now-run.created_at+10000) {
        return json({error:'Game session expired or invalid.'},401);
      }
      if (run.submitted_at !== null) {
        if (run.nickname===nickname && run.score===score && run.wave===wave) return json({scores:await topScores(env)});
        return json({error:'This game already has a submitted score.'},409);
      }
      const update = await env.DB.prepare(`
        UPDATE runs SET nickname=?,nickname_key=?,score=?,wave=?,submitted_at=?
        WHERE token=? AND submitted_at IS NULL
      `).bind(nickname,nickname.toLocaleLowerCase('en-US'),score,wave,now,token).run();
      if (update.meta.changes !== 1) return json({error:'This game already has a submitted score.'},409);
      return json({scores:await topScores(env)},201);
    } catch (error) {
      console.error('Leaderboard operation failed', error?.message);
      return json({error:'Leaderboard temporarily unavailable.'},503);
    }
  }
};
