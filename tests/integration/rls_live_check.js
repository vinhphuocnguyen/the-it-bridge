// V0.3.3.3 — Database-level authorization check (live PostgREST).
// Runs ONLY against a local stack: refuses any URL that is not localhost and requires ITB_ALLOW_TEST_WRITES=1.
// Needs: ITB_REST_URL (e.g. http://localhost:3000), ITB_JWT_SECRET (the local PostgREST jwt-secret),
// and test users with ids below, created locally (see docs/TEST_RESULTS.md, V0.3.3.3). Never run against Production.
// Not part of `npm test` by design: it writes test rows.
const { createHmac } = require("crypto");
const BASE = process.env.ITB_REST_URL || "";
const SECRET = process.env.ITB_JWT_SECRET || "";
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE) || !SECRET || process.env.ITB_ALLOW_TEST_WRITES !== "1") {
  console.log("NOT TESTED rls_live_check: set ITB_REST_URL=http://localhost:PORT, ITB_JWT_SECRET, ITB_ALLOW_TEST_WRITES=1");
  process.exit(0);
}
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const token = (sub) => { const h = b64({ alg: "HS256", typ: "JWT" }), p = b64({ role: "authenticated", sub, exp: Math.floor(Date.now() / 1000) + 3600 });
  return h + "." + p + "." + createHmac("sha256", SECRET).update(h + "." + p).digest("base64url"); };
const USERS = { anon: null, admin: "00000000-0000-0000-0000-00000000000a", memberA: "00000000-0000-0000-0000-00000000000b", memberB: "00000000-0000-0000-0000-00000000000c" };
async function call(who, method, path, body, extraHeaders = {}) {
  const h = { "Content-Type": "application/json", Prefer: "return=representation", ...extraHeaders };
  if (USERS[who]) h.Authorization = "Bearer " + token(USERS[who]);
  const r = await fetch(BASE + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch {}
  return { status: r.status, json, text };
}
let pass = 0, fail = 0;
const check = (name, cond, detail = "") => { cond ? pass++ : fail++; console.log(cond ? "PASS" : "FAIL", name, cond ? "" : detail); };
// Strict: only a real permission/RLS error counts as "denied". 404, PGRST202 (missing function) or 5xx do NOT.
const denied = (r) => (r.json && r.json.code === "42501") || r.status === 401 || r.status === 403;
const dbRole = async (id) => { const r = await call("admin", "GET", "/profiles?select=role,nickname&id=eq." + id); return r.json && r.json[0]; };

(async () => {
  // Member completes profile through the real RPC (not a direct update).
  const sp = await call("memberA", "POST", "/rpc/save_profile", { p_nickname: "Alpha", p_avatar_id: "AV001" });
  check("member can complete own profile via save_profile", sp.status === 200, sp.text.slice(0, 200));
  await call("memberB", "POST", "/rpc/save_profile", { p_nickname: "Beta", p_avatar_id: "AV002" });

  // Vocabulary writes
  const anonWrite = await call("anon", "POST", "/vocabularies", { code: "IT-9001", word: "x", reading: "x", meaning: "x" });
  check("anon cannot insert vocabulary", denied(anonWrite), anonWrite.text.slice(0, 160));
  const memWrite = await call("memberA", "POST", "/vocabularies", { code: "IT-9002", word: "x", reading: "x", meaning: "x" });
  check("member cannot insert vocabulary directly", denied(memWrite), memWrite.text.slice(0, 160));
  const memRpc = await call("memberA", "POST", "/rpc/admin_save_vocabulary", { p: { code: "IT-9003", word: "x", reading: "x", meaning: "x" } });
  check("member cannot call admin_save_vocabulary", denied(memRpc), memRpc.text.slice(0, 160));
  const memPub = await call("memberA", "POST", "/rpc/admin_set_published", { p_id: "00000000-0000-0000-0000-000000000000", p_published: true });
  check("member cannot call admin_set_published", denied(memPub), memPub.text.slice(0, 160));
  const anonDel = await call("anon", "PATCH", "/vocabularies?code=eq.IT-0001", { deleted_at: new Date().toISOString() });
  check("anon cannot soft-delete a vocabulary", denied(anonDel), anonDel.text.slice(0, 160));

  // Profile privilege escalation
  const selfRole = await call("memberA", "PATCH", "/profiles?id=eq." + USERS.memberA, { role: "ADMIN" });
  const roleAfter = await dbRole(USERS.memberA);
  check("member cannot set own role to ADMIN (permission error, or no row changed)", denied(selfRole) && roleAfter.role === "USER" || (selfRole.status === 200 && Array.isArray(selfRole.json) && selfRole.json.length === 0 && roleAfter.role === "USER"), selfRole.text.slice(0, 160) + " role=" + roleAfter.role);
  const otherNick = await call("memberA", "PATCH", "/profiles?id=eq." + USERS.memberB, { nickname: "hacked" });
  const nickB = await dbRole(USERS.memberB);
  check("member cannot change another member's profile (DB unchanged)", (denied(otherNick) || (otherNick.status === 200 && Array.isArray(otherNick.json) && otherNick.json.length === 0)) && nickB.nickname === "Beta", otherNick.text.slice(0, 160) + " nick=" + nickB.nickname);
  const ownDisplay = await call("memberA", "PATCH", "/profiles?id=eq." + USERS.memberA, { display_name: "Alpha Display" });
  check("member can update own display_name", ownDisplay.status < 300, ownDisplay.text.slice(0, 160));

  // Progress and favourites isolation
  const pub = await call("anon", "GET", "/vocabularies?select=id,code&is_published=eq.true&deleted_at=is.null&order=code.asc");
  const firstId = pub.json && pub.json[0] && pub.json[0].id;
  const selfProg = await call("memberA", "POST", "/user_learning_progress", { user_id: USERS.memberA, vocabulary_id: firstId, status: "LEARNING" });
  check("member can write own progress for a published word (first write or already present)", selfProg.status < 300 || (selfProg.json && selfProg.json.code === "23505"), selfProg.text.slice(0, 200));
  const forgeProg = await call("memberA", "POST", "/user_learning_progress", { user_id: USERS.memberB, vocabulary_id: firstId, status: "LEARNED" });
  check("member cannot write progress for another user", denied(forgeProg), forgeProg.text.slice(0, 160));
  const readOthers = await call("memberB", "GET", "/user_learning_progress?user_id=eq." + USERS.memberA);
  check("member cannot read another member's progress (empty result, row still exists for owner)", readOthers.status === 200 && Array.isArray(readOthers.json) && readOthers.json.length === 0, readOthers.text.slice(0, 160));
  const anonProg = await call("anon", "GET", "/user_learning_progress");
  check("anon cannot read any progress (permission error or empty)", denied(anonProg) || (anonProg.status === 200 && Array.isArray(anonProg.json) && anonProg.json.length === 0), anonProg.text.slice(0, 160));
  const favForge = await call("memberB", "POST", "/user_favorites", { user_id: USERS.memberA, vocabulary_id: firstId });
  check("member cannot add a favourite for another user", denied(favForge), favForge.text.slice(0, 160));

  // Admin path works
  const draftCode = "IT-" + (90000 + Math.floor(Math.random() * 9000)); // unique per run, so re-runs do not collide
  const adminWrite = await call("admin", "POST", "/rpc/admin_save_vocabulary", { p: { code: draftCode, word: "テスト", reading: "てすと", meaning: "thử" } });
  check("admin can save vocabulary through the admin RPC", adminWrite.status < 300, adminWrite.text.slice(0, 200));
  const adminRead = await call("admin", "GET", "/vocabularies?select=code&code=eq." + draftCode);
  check("admin sees the new unpublished row", Array.isArray(adminRead.json) && adminRead.json.length === 1, adminRead.text.slice(0, 160));
  const memSeesDraft = await call("memberA", "GET", "/vocabularies?select=code&code=eq." + draftCode);
  check("member cannot see unpublished vocabulary", Array.isArray(memSeesDraft.json) && memSeesDraft.json.length === 0, memSeesDraft.text.slice(0, 160));

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
