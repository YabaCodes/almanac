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
