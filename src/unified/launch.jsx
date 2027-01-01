import { render } from "preact";
import { useState } from "preact/hooks";
import { getClient, authMessage } from "../sync/engine";
import { loadWorkspace } from "./cloud";
import { UpdateToast } from "../ui/common/UpdateToast";

function Login({ client, problem, authenticated }) {
  const [message, set] = useState(problem),
    [busy, pending] = useState(false);
  async function submit(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    pending(true);
    try {
      const { error } = await client.auth.signInWithPassword({
        email: String(form.get("email")).trim(),
        password: String(form.get("password")),
      });
      if (error) set(authMessage(error));
      else location.replace(location.pathname + "?unified=1");
    } catch {
      set("Check your connection and try again.");
    } finally {
      pending(false);
    }
  }
  return (
    <main style="max-width:420px;margin:12vh auto;padding:32px">
      <h1 style="display:flex;align-items:center;gap:14px;font:400 40px system-ui;letter-spacing:0.06em">
        <img
          src="/almanac/icons/elio-180.png"
          alt=""
          width="60"
          height="60"
          style="border-radius:24%"
        />
        ELIO
      </h1>
      <p>
        {authenticated
          ? "Your workspace"
          : "Sign in with your ELIO account to open your plan."}
      </p>
      {message && <p role="alert">{message}</p>}
      {authenticated ? (
        <>
          <button class="btn" onClick={() => location.reload()}>
            Try again
          </button>{" "}
          <button
            class="btn"
            onClick={async () => {
              await client.auth.signOut({ scope: "local" });
              location.reload();
            }}
          >
            Sign out
          </button>
        </>
      ) : (
        <form onSubmit={submit}>
          <label>
            Email
            <input
              name="email"
              autocomplete="username"
              required
              type="email"
              style={field}
            />
          </label>
          <label>
            Password
            <input
              type="password"
              name="password"
              required
              autoComplete="current-password"
              style={field}
            />
          </label>
          <button
            style="display:block;width:100%;font:inherit;font-weight:600;background:#185747;color:#fff;padding:14px;border:0;border-radius:24px"
            disabled={busy}
          >
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
      )}
      <a style="display:block;color:inherit;margin-top:24px" href="?original=1">
        Open original ELIO
      </a>
      <UpdateToast />
    </main>
  );
}
const field =
  "display:block;box-sizing:border-box;border-radius:12px;background:var(--surface);color:inherit;border:1px solid var(--border);font:inherit;font-size:16px;width:100%;padding:12px;margin:6px 0 18px;";
export async function launch(root, explicit) {
  const client = getClient();
  if (!client) return false;
  root.textContent = "Opening ELIO…";
  const session = (await client.auth.getSession()).data.session;
  if (!session) {
    if (!explicit) return false;
    render(<Login client={client} />, root);
    return true;
  }
  const owner = session.user.id;
  try {
    const workspace = await loadWorkspace(client, owner);
    if (!workspace) {
      if (!explicit) return false;
      render(
        <Login
          authenticated
          client={client}
          problem="This account does not have a workspace yet."
        />,
        root,
      );
      return true;
    }
    const { mount } = await import("./main.jsx");
    const end = () => {
      render(null, root);
      root.replaceChildren();
      location.replace(location.pathname + "?unified=1");
    };
    client.auth.onAuthStateChange((event, next) => {
      if (event === "SIGNED_OUT" || (next && next.user.id !== owner))
        setTimeout(end, 0);
    });
    if ((await client.auth.getSession()).data.session?.user.id !== owner) {
      end();
      return true;
    }
    root.replaceChildren();
    // Shown in Preferences and the side rail so it is clear whose account is open.
    workspace.account = session.user.email || "";
    mount(workspace, root);
  } catch {
    root.replaceChildren();
    render(
      <Login
        authenticated
        client={client}
        problem="Couldn’t open your workspace. Check your connection and retry."
      />,
      root,
    );
  }
  return true;
}
