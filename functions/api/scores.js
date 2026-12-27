const valid = c => Number.isInteger(c) && c >= 0 && c < 5;

export async function onRequestGet({ request, env }) {
  const c = Number(new URL(request.url).searchParams.get('challenge'));
  if (!valid(c)) return new Response('Bad challenge', { status: 400 });
  const { results } = await env.DB.prepare(
    'SELECT name, score FROM scores WHERE challenge = ? ORDER BY score DESC, updated ASC LIMIT 100'
  ).bind(c).all();
  return Response.json(results);
}

export async function onRequestPost({ request, env }) {
  let b;
  try { b = await request.json(); } catch { return new Response('Bad JSON', { status: 400 }); }
  const { pid, challenge, score } = b || {};
  if (typeof pid !== 'string' || !/^[0-9a-f]{32}$/.test(pid) || !valid(challenge) ||
      !Number.isInteger(score) || score < 0 || score > 1000)
    return new Response('Bad score', { status: 400 });
  const name = String(b.name || '').trim().slice(0, 16) || 'Pilot';
  await env.DB.prepare(
    `INSERT INTO scores (pid, challenge, name, score, updated) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (pid, challenge) DO UPDATE SET name = excluded.name, score = excluded.score, updated = excluded.updated
     WHERE excluded.score > scores.score`
  ).bind(pid, challenge, name, score, Date.now()).run();
  const row = await env.DB.prepare('SELECT score FROM scores WHERE pid = ? AND challenge = ?').bind(pid, challenge).first();
  return Response.json({ best: row.score });
}
