import { Auth } from '@auth/core';
import Google from '@auth/core/providers/google';
import GitHub from '@auth/core/providers/github';
import { D1Adapter } from '@auth/d1-adapter';
import { validEntry, validId } from './validation.mjs';

const MAX_BODY = 26000;
const MAX_ENTRIES = 150;
const JSON_HEADERS = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
const json = (value, status = 200) => Response.json(value, { status, headers: JSON_HEADERS });
const fail = (error, status) => json({ error }, status);

function githubProfile({ tokens, provider }) {
  const headers = { Authorization: 'Bearer ' + tokens.access_token, 'User-Agent': 'FrontOfficeIQ' };
  return Promise.all([
    fetch(provider.userinfo.url, { headers }),
    fetch('https://api.github.com/user/emails', { headers }),
  ]).then(async ([account, emails]) => {
    if (!account.ok || !emails.ok) throw new Error('GitHub identity verification failed');
    const [profile, addresses] = await Promise.all([account.json(), emails.json()]);
    const verified = addresses.find(item => item.primary && item.verified);
    return { ...profile, email: verified?.email ?? null, email_verified: Boolean(verified) };
  });
}

function providers(env) {
  const enabled = [];
  if (env.AUTH_GOOGLE_ID && env.AUTH_GOOGLE_SECRET) enabled.push(Google({
    clientId: env.AUTH_GOOGLE_ID,
    clientSecret: env.AUTH_GOOGLE_SECRET,
    checks: ['pkce', 'state', 'nonce'],
    authorization: { params: { scope: 'openid email profile' } },
    account: () => ({}),
    profile(p) { return { id: p.sub, name: p.name ?? null, email: p.email, image: null }; },
  }));
  if (env.AUTH_GITHUB_ID && env.AUTH_GITHUB_SECRET) enabled.push(GitHub({
    clientId: env.AUTH_GITHUB_ID,
    clientSecret: env.AUTH_GITHUB_SECRET,
    checks: ['pkce', 'state'],
    userinfo: { url: 'https://api.github.com/user', request: githubProfile },
    account: () => ({}),
    profile(p) { return { id: String(p.id), name: p.name ?? p.login ?? null, email: p.email, image: null }; },
  }));
  return enabled;
}

function configured(env) {
  return Boolean(env.DB && env.AUTH_SECRET?.length >= 32 && (
    (env.AUTH_GOOGLE_ID && env.AUTH_GOOGLE_SECRET) || (env.AUTH_GITHUB_ID && env.AUTH_GITHUB_SECRET)
  ));
}

function config(env) {
  return {
    adapter: D1Adapter(env.DB),
    basePath: '/api/auth',
    trustHost: true,
    secret: env.AUTH_SECRET,
    session: { strategy: 'database', maxAge: 30 * 86400, updateAge: 86400 },
    pages: { error: '/?auth=error#solution' },
    providers: providers(env),
    callbacks: {
      signIn({ account, profile }) {
        return ['github', 'google'].includes(account?.provider) && profile?.email_verified === true && Boolean(profile.email);
      },
      session({ session, user }) {
        return { user: { id: user.id, name: user.name, email: user.email }, expires: session.expires };
      },
    },
    logger: {
      error(error) { console.error('Authentication error:', error.type ?? error.name); },
      warn(code) { console.warn('Authentication warning:', code); },
    },
  };
}

async function sessionFor(request, env, url) {
  const authUrl = new URL('/api/auth/session', url);
  const auth = await Auth(new Request(authUrl, { headers: { cookie: request.headers.get('cookie') ?? '' } }), config(env));
  if (!auth.ok) throw new Error('Session verification failed');
  return { auth, session: await auth.json() };
}

function protectedResponse(response, auth) {
  const result = new Response(response.body, response);
  result.headers.set('Cache-Control', 'private, no-store');
  for (const cookie of auth?.headers.getSetCookie() ?? []) result.headers.append('Set-Cookie', cookie);
  return result;
}

async function body(request) {
  if (!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json')) return null;
  const length = Number(request.headers.get('Content-Length'));
  if (length > MAX_BODY || !request.body) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let text = '';
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY) {
        await reader.cancel();
        return null;
      }
      text += decoder.decode(value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

function decode(row) {
  return { id: row.id, kind: row.kind, revision: row.revision, payload: JSON.parse(row.payload), updatedAt: row.updated_at };
}

async function list(db, owner) {
  const { results } = await db.prepare(
    'SELECT id, kind, revision, payload, updated_at FROM workspace_entries WHERE owner = ? ORDER BY updated_at DESC, id'
  ).bind(owner).all();
  return results.map(decode);
}

async function save(db, owner, id, data) {
  if (!validEntry(id, data)) return fail('Check the entry fields and try again.', 400);
  const payload = JSON.stringify(data.payload);
  if (payload.length > 24000) return fail('This entry is too large.', 400);
  const time = new Date().toISOString();
  const next = data.revision + 1;
  const result = data.revision === 0
    ? await db.prepare(
      'INSERT INTO workspace_entries (owner, id, kind, revision, payload, updated_at) ' +
      'SELECT ?, ?, ?, 1, ?, ? WHERE (SELECT COUNT(*) FROM workspace_entries WHERE owner = ?) < ? ' +
      'ON CONFLICT(owner, id) DO NOTHING'
    ).bind(owner, id, data.kind, payload, time, owner, MAX_ENTRIES).run()
    : await db.prepare(
      'UPDATE workspace_entries SET payload = ?, revision = ?, updated_at = ? WHERE owner = ? AND id = ? AND revision = ? AND kind = ?'
    ).bind(payload, next, time, owner, id, data.revision, data.kind).run();
  if (!result.meta.changes) {
    if (data.revision === 0) {
      const count = await db.prepare('SELECT COUNT(*) AS n FROM workspace_entries WHERE owner = ?').bind(owner).first('n');
      if (count >= MAX_ENTRIES) return fail('This workspace has reached its saved entry limit.', 409);
    }
    return fail('This entry changed or was removed. Reload or save a copy.', 409);
  }
  return json(decode({ id, kind: data.kind, revision: next, payload, updated_at: time }), data.revision === 0 ? 201 : 200);
}

async function remove(db, owner, id, revision) {
  if (!Number.isSafeInteger(revision) || revision < 1) return fail('A saved revision is required.', 400);
  const result = await db.prepare('DELETE FROM workspace_entries WHERE owner = ? AND id = ? AND revision = ?')
    .bind(owner, id, revision).run();
  return result.meta.changes ? json({ deleted: true }) : fail('This entry changed or was removed. Reload to see the latest version.', 409);
}

async function workspaceApi(request, url, env, user) {
  const { pathname } = url;
  const db = env.DB;
  const method = request.method;
  if (method !== 'GET' && request.headers.get('Origin') !== url.origin) return fail('This request must come from FrontOfficeIQ.', 403);
  if (pathname === '/api/me' && method === 'GET') return json(user);
  if (pathname === '/api/entries' && method === 'GET') return json(await list(db, user.id));
  if (pathname === '/api/account/export' && method === 'GET') {
    const response = json({ profile: user, entries: await list(db, user.id) });
    response.headers.set('Content-Disposition', 'attachment; filename="frontofficeiq-workspace.json"');
    return response;
  }
  if (pathname === '/api/account' && method === 'DELETE') {
    if ((await body(request))?.confirmation !== 'DELETE') return fail('Account deletion requires confirmation.', 400);
    await db.prepare('DELETE FROM users WHERE id = ?').bind(user.id).run();
    return json({ deleted: true });
  }
  const id = pathname.startsWith('/api/entries/') ? pathname.slice('/api/entries/'.length) : null;
  if (validId(id)) {
    if (method === 'PUT') return save(db, user.id, id, await body(request));
    if (method === 'DELETE') return remove(db, user.id, id, (await body(request))?.revision);
  }
  return fail('This route does not exist.', 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const isWorkspace = ['/workspace', '/workspace/', '/workspace/index.html'].includes(path);
    const isData = path.startsWith('/baseball/');
    const isApi = path.startsWith('/api/');
    if (path === '/') return env.ASSETS.fetch(new URL('/index.html', url));
    if (!(isWorkspace || isData || isApi)) return env.ASSETS.fetch(request);
    if (env.PUBLIC_ORIGIN && url.origin !== env.PUBLIC_ORIGIN) return fail('Use the configured FrontOfficeIQ address.', 403);
    if (path === '/api/config' && request.method === 'GET') return json({ authentication: configured(env) });
    if (!configured(env)) return isWorkspace ? Response.redirect(new URL('/?auth=setup#solution', url), 303) : fail('Account access is awaiting deployment setup.', 503);

    try {
      if (path.startsWith('/api/auth/')) return protectedResponse(await Auth(request, config(env)));
      const { auth, session } = await sessionFor(request, env, url);
      if (!session?.user?.id) {
        const response = isWorkspace ? Response.redirect(new URL('/#solution', url), 303) : fail('Sign in to open the workspace.', 401);
        return protectedResponse(response, auth);
      }
      if (isWorkspace) return protectedResponse(await env.ASSETS.fetch(new URL('/workspace/index.html', url)), auth);
      if (isData) return protectedResponse(await env.ASSETS.fetch(request), auth);
      return protectedResponse(await workspaceApi(request, url, env, session.user), auth);
    } catch (error) {
      console.error('Workspace request failed:', error.name);
      return fail('FrontOfficeIQ could not finish the request. Try again shortly.', 503);
    }
  },
  async scheduled(_event, env) {
    await env.DB.prepare('DELETE FROM sessions WHERE expires < ?').bind(new Date().toISOString()).run();
  },
};
