// A stand-in for the account's server, for the workspace's browser tests.
//
// Every request the app makes to its server is answered here, in the test
// process, from an account that lives only in memory. Nothing a test does
// reaches a real server: requests to any host but the test's own are
// answered here or refused.
//
// This holds only while the app's offline worker is off: a spec that uses
// this must set `test.use({ serviceWorkers: 'block' })`. On WebKit a page
// under that worker sends its requests where a test cannot answer them.
//
// It answers the way the real one does where the app depends on it: a save
// needs the current revision; a workout row is written once and can be
// stored again; a table can be switched off, to test an account whose
// server has not been given it yet.
import type { BrowserContext, Route } from '@playwright/test';
import { OWNER } from './account';

type Any = Record<string, any>;
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
// The server gives a document back with its keys in an order of its own.
const reordered = (v: any): any =>
  Array.isArray(v) ? v.map(reordered) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, reordered(v[k])])) : v;
const inList = (q: string | null) => (q?.startsWith('in.(') ? q.slice(4, -1).split(',').map((s) => s.replace(/"/g, '')) : []);
const eq = (q: string | null) => q?.replace(/^eq\./, '') ?? null;

export interface FakeServer {
  row: { user_id: string; blueprint: Any; payload: Any; revision: number; change_id: string };
  parts: Map<string, Any>;
  years: Map<string, Any>;
  copies: Any[];
  saves: number;
  sizes: number[];
  off: { parts: boolean; copies: boolean; years: boolean };
  refused: string[];
}

export function newServer(blueprint: Any, state: Any): FakeServer {
  return {
    row: { user_id: OWNER, blueprint, payload: reordered(state), revision: state.rev ?? 0, change_id: crypto.randomUUID() },
    parts: new Map(), years: new Map(), copies: [], saves: 0, sizes: [],
    off: { parts: false, copies: false, years: false },
    refused: [],
  };
}

// The account as a device would rebuild it: every named workout put back.
export function wholeAccount(server: FakeServer): Any {
  const refs: string[][] = server.row.payload.workouts?.refs || [];
  return { ...server.row.payload, sessions: [...refs.map(([, name]) => server.parts.get(name)), ...server.row.payload.sessions] };
}

// Sign the context in and answer its server requests from `server`.
export async function attach(context: BrowserContext, server: FakeServer) {
  const exp = Math.floor(Date.now() / 1000) + 86400 * 365 * 5;
  const user = { id: OWNER, aud: 'authenticated', role: 'authenticated', email: 'sam@example.test', app_metadata: {}, user_metadata: {}, created_at: '2026-12-01T00:00:00Z' };
  const session = {
    access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: OWNER, exp, role: 'authenticated', aud: 'authenticated' })}.test`,
    token_type: 'bearer', expires_in: 86400 * 365, expires_at: exp, refresh_token: 'test', user,
  };
  await context.addInitScript((s) => {
    try {
      if (!localStorage.getItem('almanac-auth')) localStorage.setItem('almanac-auth', s);
    } catch { /* storage denied: the app shows its sign-in */ }
  }, JSON.stringify(session));

  // Registered first, so it only sees what the handler below lets through:
  // nothing leaves the machine.
  await context.route((url) => !['localhost', '127.0.0.1'].includes(url.hostname), (route) => {
    server.refused.push(route.request().url());
    return route.abort();
  });
  await context.route((url) => /^\/(rest|auth)\/v1\//.test(url.pathname) && !['localhost', '127.0.0.1'].includes(url.hostname), (route) => answer(route, server, user, session));
}

async function answer(route: Route, server: FakeServer, user: Any, session: Any) {
  const req = route.request(), url = new URL(req.url()), q = url.searchParams;
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' };
  if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
  const json = (status: number, body: unknown) => route.fulfill({ status, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const one = (req.headers()['accept'] || '').includes('vnd.pgrst.object');
  const rows = (list: Any[]) => (!one ? json(200, list) : list.length === 1 ? json(200, list[0]) : json(406, { code: 'PGRST116', details: 'The result contains 0 rows', hint: null, message: 'no rows' }));
  const noTable = (name: string) => json(404, { code: 'PGRST205', details: null, hint: null, message: `Could not find the table 'public.${name}' in the schema cache` });
  const cols = (q.get('select') || '*').split(',');
  const pick = (r: Any) => (cols[0] === '*' ? r : Object.fromEntries(cols.map((c) => [c, r[c]])));
  const path = url.pathname;

  if (path.startsWith('/auth/v1/user')) return json(200, user);
  if (path.startsWith('/auth/v1/token')) return json(200, session);
  if (path.startsWith('/auth/v1/logout')) return json(204, {});

  if (path === '/rest/v1/almanac_workspaces') {
    if (req.method() === 'GET') return rows([pick(server.row)]);
    if (req.method() === 'PATCH') {
      const body = req.postDataJSON();
      if (eq(q.get('revision')) !== String(server.row.revision) || body.revision !== server.row.revision + 1 || body.payload.rev !== body.revision) return rows([]);
      Object.assign(server.row, { ...body, payload: reordered(body.payload) });
      server.saves++;
      server.sizes.push((req.postData() || '').length);
      return rows([pick(server.row)]);
    }
  }
  if (path === '/rest/v1/almanac_workout_sessions') {
    if (server.off.parts) return noTable('almanac_workout_sessions');
    if (req.method() === 'POST') {
      for (const r of [req.postDataJSON()].flat()) {
        if (r.user_id !== OWNER || !/^[0-9a-f]{24}$/.test(r.key) || typeof r.payload?.id !== 'string') return json(400, { code: '23514', message: 'check violation' });
        // Written once: storing it again changes nothing.
        if (!server.parts.has(r.key)) server.parts.set(r.key, reordered(r.payload));
      }
      return json(201, []);
    }
    if (req.method() === 'GET') return json(200, inList(q.get('key')).filter((k) => server.parts.has(k)).map((k) => ({ key: k, payload: server.parts.get(k) })));
  }
  if (path === '/rest/v1/rpc/almanac_clear_unlisted_workouts') {
    if (server.off.parts) return json(404, { code: 'PGRST202', message: 'no such function' });
    return json(200, 0);
  }
  if (path === '/rest/v1/almanac_workspace_backups') {
    if (server.off.copies) return noTable('almanac_workspace_backups');
    if (req.method() === 'POST') {
      const body = req.postDataJSON();
      server.copies.push({ ...body, payload: reordered(body.payload), taken_at: new Date().toISOString() });
      return json(201, []);
    }
    if (req.method() === 'DELETE') {
      const gone = inList(q.get('id'));
      server.copies = server.copies.filter((c) => !gone.includes(c.id));
      return json(204, []);
    }
    if (req.method() === 'GET') {
      const id = eq(q.get('id'));
      const list = [...server.copies].sort((a, b) => (a.taken_at < b.taken_at ? 1 : -1)).filter((c) => !id || c.id === id);
      return rows(list.map(pick));
    }
  }
  if (path === '/rest/v1/almanac_workspace_years') {
    if (server.off.years) return noTable('almanac_workspace_years');
    if (req.method() === 'GET') return json(200, inList(q.get('id')).filter((id) => server.years.has(id)).map((id) => ({ year: server.years.get(id)!.year, payload: server.years.get(id) })));
    if (req.method() === 'POST') {
      const body = req.postDataJSON();
      if (server.years.has(body.id)) return json(409, { code: '23505', message: 'duplicate key' });
      server.years.set(body.id, reordered(body.payload));
      return rows([{ payload: server.years.get(body.id) }]);
    }
  }
  // The original app's own tables: an account with nothing in them.
  return req.method() === 'GET' ? json(200, []) : json(200, []);
}
