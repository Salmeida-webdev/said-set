import { db } from "@/lib/d1-rest";

export type DemoRole = "admin" | "organizer" | "participant";
export type DemoSession = {
  userId: string;
  role: DemoRole;
  actor: string;
  personId: string | null;
};

const COOKIE = "said_set_demo_session";
const profiles: Record<DemoRole, { actor: string; personId: string | null }> = {
  admin: { actor: "Ana Costa", personId: "p-ana" },
  organizer: { actor: "Marina Alves", personId: "p-marina" },
  participant: { actor: "Rafael Lima", personId: "p-rafael" },
};

export const profileForRole = (role: string) => profiles[role as DemoRole] ?? null;

export async function ensureSessionStore() {
  await db.prepare(`CREATE TABLE IF NOT EXISTS demo_sessions (
    session_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    role TEXT NOT NULL,
    actor TEXT NOT NULL,
    person_id TEXT,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`).run();
  await db.prepare("CREATE INDEX IF NOT EXISTS demo_sessions_user_idx ON demo_sessions(user_id)").run();
}

function sessionToken(request: Request) {
  const cookie = request.headers.get("cookie") ?? "";
  const entry = cookie.split(";").map((item) => item.trim()).find((item) => item.startsWith(`${COOKIE}=`));
  return entry ? entry.slice(COOKIE.length + 1) : null;
}

async function digest(token: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function getDemoSession(request: Request): Promise<DemoSession | null> {
  const token = sessionToken(request);
  if (!token) return null;
  await ensureSessionStore();
  const session = await db.prepare(
    "SELECT user_id,role,actor,person_id,expires_at FROM demo_sessions WHERE session_hash=?",
  ).bind(await digest(token)).first<{ user_id: string; role: DemoRole; actor: string; person_id: string | null; expires_at: string }>();
  if (!session || session.expires_at <= new Date().toISOString()) return null;
  return { userId: session.user_id, role: session.role, actor: session.actor, personId: session.person_id };
}

export async function createDemoSession(request: Request, role: DemoRole) {
  await ensureSessionStore();
  const userId = crypto.randomUUID();
  const profile = profiles[role];
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const token = btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
  const now = new Date();
  const expires = new Date(now.getTime() + 12 * 60 * 60 * 1000);
  await db.prepare("DELETE FROM demo_sessions WHERE expires_at<=?").bind(now.toISOString()).run();
  await db.prepare("INSERT INTO demo_sessions (session_hash,user_id,role,actor,person_id,expires_at,created_at) VALUES (?,?,?,?,?,?,?)")
    .bind(await digest(token), userId, role, profile.actor, profile.personId, expires.toISOString(), now.toISOString()).run();
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return {
    session: { userId, role, actor: profile.actor, personId: profile.personId },
    cookie: `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=43200${secure}`,
  };
}

export async function destroyDemoSession(request: Request) {
  const token = sessionToken(request);
  if (token) {
    await ensureSessionStore();
    await db.prepare("DELETE FROM demo_sessions WHERE session_hash=?").bind(await digest(token)).run();
  }
}

export function expiredSessionCookie(request: Request) {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}
