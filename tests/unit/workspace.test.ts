import { test, expect, vi, afterEach } from 'vitest';
// @ts-expect-error This module is shared with the JS-only unified surface.
import { loadWorkspace } from '../../src/unified/cloud.js';

afterEach(()=>vi.unstubAllGlobals());

test('workspace saves require the current account and server revision',async()=>{
  vi.stubGlobal('navigator',{ onLine:true });
  const owner = crypto.randomUUID();
  let onlineUser = owner;
  let revision = 0;
  let change: string = crypto.randomUUID();
  let state = { rev: 0, rows: [] as string[] };
  const client = {
    auth: { getSession:async()=>({data:{session:{user:{id:onlineUser}}}}) },
    from(name:string){
      expect(name).toBe('almanac_workspaces');
      let patch: {revision:number,change_id:string,payload:typeof state}|undefined;
      const filters:Record<string,unknown>={};
      return {
        select(){return this},
        eq(k:string,v:unknown){filters[k]=v;return this},
        update(v:NonNullable<typeof patch>){patch=v;return this},
        async maybeSingle(){
          if(filters.user_id!==owner || (patch && filters.revision!==revision))return {data:null};
          if(patch){ revision=patch.revision; change=patch.change_id; state=patch.payload; }
          return {data:{blueprint:{},payload:state,revision,change_id:change}};
        },
      };
    }
  };
  const sync=await loadWorkspace(client,owner);
  await sync.edit({rev:1,rows:['first']});
  await sync.sync();
  expect(state.rows).toEqual(['first']);
  expect(revision).toBe(1);
  await sync.edit({rev:2,rows:['local']});
  onlineUser=crypto.randomUUID();
  await sync.sync();
  expect(state.rows).toEqual(['first']);
  onlineUser=owner;
  revision++;change=crypto.randomUUID();
  await sync.sync();
  expect(sync.conflict).toBe(true);
  expect(state.rows).toEqual(['first']);
  expect((await loadWorkspace(client,owner)).first.rows).toEqual(['local']);
  expect(await loadWorkspace(client,crypto.randomUUID())).toBeNull();
});

// A fake account row: `drop` makes the next save reach the server and then lose its reply.
function fakeAccount(owner: string) {
  const server = { revision: 0, change: crypto.randomUUID() as string, state: { rev: 0, rows: [] as string[] }, drop: false };
  const client = {
    auth: { getSession: async () => ({ data: { session: { user: { id: owner } } } }) },
    from() {
      let patch: { revision: number; change_id: string; payload: typeof server.state } | undefined;
      const filters: Record<string, unknown> = {};
      return {
        select() { return this; },
        eq(k: string, v: unknown) { filters[k] = v; return this; },
        update(v: NonNullable<typeof patch>) { patch = v; return this; },
        async maybeSingle() {
          if (filters.user_id !== owner || (patch && filters.revision !== server.revision)) return { data: null };
          if (patch) {
            server.revision = patch.revision; server.change = patch.change_id; server.state = patch.payload;
            if (server.drop) { server.drop = false; return { data: null, error: new Error('Failed to fetch') }; }
          }
          return { data: { blueprint: {}, payload: server.state, revision: server.revision, change_id: server.change } };
        },
      };
    },
  };
  return { server, client };
}

test('a save whose reply was lost is not a conflict when the next edit follows it', async () => {
  vi.stubGlobal('navigator', { onLine: true });
  const owner = crypto.randomUUID();
  const { server, client } = fakeAccount(owner);
  const sync = await loadWorkspace(client, owner);
  await sync.edit({ rev: 1, rows: ['set 1'] });
  server.drop = true;
  await sync.sync(); // reaches the account, the reply never arrives
  expect(server.state.rows).toEqual(['set 1']);
  await sync.edit({ rev: 2, rows: ['set 1', 'set 2'] });
  await sync.sync();
  await sync.sync();
  expect(sync.conflict).toBe(false);
  expect(server.state.rows).toEqual(['set 1', 'set 2']);
  expect(server.revision).toBe(2);
});

test('a save from another device is still a conflict after a lost reply', async () => {
  vi.stubGlobal('navigator', { onLine: true });
  const owner = crypto.randomUUID();
  const { server, client } = fakeAccount(owner);
  const sync = await loadWorkspace(client, owner);
  await sync.edit({ rev: 1, rows: ['mine'] });
  server.drop = true;
  await sync.sync();
  // Another device saves on top of the lost upload.
  server.revision = 2; server.change = crypto.randomUUID(); server.state = { rev: 2, rows: ['mine', 'theirs'] };
  await sync.edit({ rev: 2, rows: ['mine', 'more'] });
  await sync.sync();
  expect(sync.conflict).toBe(true);
  expect(server.state.rows).toEqual(['mine', 'theirs']);
});
