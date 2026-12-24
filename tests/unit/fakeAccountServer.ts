// A stand-in for the account's tables on the server, for the storage tests:
// the account row, the workout rows, the weekly copies and the clearing of
// unused workout rows. It answers the way the real one does where the
// storage layer depends on it: a save needs the current revision, a
// document comes back with its keys in the server's own order, and a table
// that does not exist says so.
type Any = Record<string, any>;
const DAY = 86400000;
// The server gives a document back with its keys in an order of its own.
export const reordered = (v: any): any =>
  Array.isArray(v)
    ? v.map(reordered)
    : v && typeof v === "object"
      ? Object.fromEntries(
          Object.keys(v)
            .sort((a, b) => a.length - b.length || (a < b ? -1 : 1))
            .map((k) => [k, reordered(v[k])]),
        )
      : v;
const missing = (table: string) => ({
  data: null,
  error: {
    code: "PGRST205",
    message: `Could not find the table 'public.${table}' in the schema cache`,
  },
});

export function fakeAccountServer(owner: string, state: Any) {
  const server = {
    revision: (state.rev as number) ?? 0,
    change: crypto.randomUUID() as string,
    state: reordered(state) as Any,
    parts: new Map<string, { payload: Any; saved: number }>(),
    copies: [] as Any[],
    // Switches for a test to flip.
    noParts: false,
    noCopies: false,
    partsDown: false,
    drop: false,
    // What was asked of it.
    uploaded: [] as string[],
    fetched: [] as string[],
    cleared: 0,
    calls: [] as string[],
  };
  const listed = () =>
    new Set<string>(
      (server.state.workouts?.refs || []).map((r: string[]) => r[1]),
    );
  function from(table: string) {
    const q: Any = { op: "select", filters: {}, cols: "*" };
    const run = async (single: boolean): Promise<Any> => {
      server.calls.push(q.op + " " + table);
      if (q.filters.user_id !== undefined && q.filters.user_id !== owner)
        return { data: single ? null : [] };
      if (table === "almanac_workspaces") {
        if (q.op === "update") {
          if (
            q.filters.revision !== server.revision ||
            q.body.revision !== server.revision + 1
          )
            return { data: null };
          server.revision = q.body.revision;
          server.change = q.body.change_id;
          server.state = reordered(q.body.payload);
          if (server.drop) {
            server.drop = false;
            return { data: null, error: new Error("Failed to fetch") };
          }
        }
        return {
          data: {
            blueprint: {},
            payload: server.state,
            revision: server.revision,
            change_id: server.change,
          },
        };
      }
      if (table === "almanac_workout_sessions") {
        if (server.noParts) return missing(table);
        if (server.partsDown)
          return { data: null, error: new Error("Failed to fetch") };
        if (q.op === "upsert") {
          for (const row of q.body) {
            if (row.user_id !== owner || !/^[0-9a-f]{24}$/.test(row.key))
              return { data: null, error: { code: "23514" } };
            // A row is written once; storing it again only marks it as in use.
            const kept = server.parts.get(row.key);
            server.parts.set(row.key, {
              payload: kept ? kept.payload : reordered(row.payload),
              saved: Date.now(),
            });
            server.uploaded.push(row.key);
          }
          return { data: null, error: null };
        }
        const keys: string[] = q.in?.[1] || [];
        server.fetched.push(...keys);
        return {
          data: keys
            .filter((k) => server.parts.has(k))
            .map((k) => ({ key: k, payload: server.parts.get(k)!.payload })),
          error: null,
        };
      }
      if (table === "almanac_workspace_backups") {
        if (server.noCopies) return missing(table);
        if (q.op === "insert") {
          server.copies.push({
            ...q.body,
            payload: reordered(q.body.payload),
            taken_at: new Date().toISOString(),
          });
          return { data: null, error: null };
        }
        if (q.op === "delete") {
          server.copies = server.copies.filter((c) => !q.in[1].includes(c.id));
          return { data: null, error: null };
        }
        if (single) {
          const hit = server.copies.find((c) => c.id === q.filters.id);
          return { data: hit ? { payload: hit.payload } : null, error: null };
        }
        return {
          data: [...server.copies]
            .sort((a, b) => (a.taken_at < b.taken_at ? 1 : -1))
            .map(({ payload: _, user_id: __, ...rest }) => rest),
          error: null,
        };
      }
      return missing(table);
    };
    const b: Any = {
      select(cols: string) {
        q.cols = cols;
        return b;
      },
      eq(k: string, v: unknown) {
        q.filters[k] = v;
        return b;
      },
      in(k: string, v: unknown[]) {
        q.in = [k, v];
        return b;
      },
      order() {
        return b;
      },
      limit() {
        return b;
      },
      update(v: Any) {
        q.op = "update";
        q.body = v;
        return b;
      },
      insert(v: Any) {
        q.op = "insert";
        q.body = v;
        return b;
      },
      upsert(v: Any[]) {
        q.op = "upsert";
        q.body = v;
        return b;
      },
      delete() {
        q.op = "delete";
        return b;
      },
      maybeSingle: () => run(true),
      then: (ok: (v: Any) => unknown, bad?: (e: unknown) => unknown) =>
        run(false).then(ok, bad),
    };
    return b;
  }
  const client = {
    auth: {
      getSession: async () => ({ data: { session: { user: { id: owner } } } }),
    },
    from,
    // Clears workout rows the account document does not name, unless they
    // were stored or marked within the last day.
    async rpc(name: string) {
      server.calls.push("rpc " + name);
      if (name !== "almanac_clear_unlisted_workouts" || server.noParts)
        return { data: null, error: { code: "PGRST202" } };
      const keep = listed();
      let gone = 0;
      for (const [key, row] of server.parts)
        if (!keep.has(key) && row.saved < Date.now() - DAY) {
          server.parts.delete(key);
          gone++;
        }
      server.cleared += gone;
      return { data: gone, error: null };
    },
  };
  return { server, client };
}
