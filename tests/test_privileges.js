// V0.3.2 item 12: review of grants, column privileges, SECURITY DEFINER and RPC execute rights.
// Checks what the database actually grants (catalog queries), not what the migration text says.
const path = require("path"); const ROOT = path.resolve(__dirname, "..");
const { PGlite } = require("@electric-sql/pglite");
const fs = require("fs");
const M = path.join(ROOT, "supabase/migrations") + path.sep;
let pass = 0, fail = 0; const ok = (n, c, d) => { c ? pass++ : fail++; console.log(c ? "PASS" : "FAIL", n, c ? "" : (d || "")); };
(async () => {
  const db = await PGlite.create();
  await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
    create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}'::jsonb, created_at timestamptz default now());
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;`);
  for (const f of ["0001_v03_schema.sql", "0002_seed_v02.sql", "0003_admin_write.sql"]) await db.exec(fs.readFileSync(M + f, "utf8"));
  const priv = async (role, table, p) => (await db.query(`select has_table_privilege($1, $2, $3) x`, [role, "public." + table, p])).rows[0].x;
  const colPriv = async (role, table, col, p) => (await db.query(`select has_column_privilege($1, $2, $3, $4) x`, [role, "public." + table, col, p])).rows[0].x;
  const fn = async (role, sig) => (await db.query(`select has_function_privilege($1, $2, 'EXECUTE') x`, [role, sig])).rows[0].x;

  const content = ["vocabularies", "vocabulary_examples", "vocabulary_patterns", "related_words"];
  for (const t of content) {
    ok(`anon cannot INSERT/UPDATE/DELETE ${t}`, !(await priv("anon", t, "INSERT")) && !(await priv("anon", t, "UPDATE")) && !(await priv("anon", t, "DELETE")));
    ok(`authenticated cannot INSERT/UPDATE/DELETE ${t} (writes via RPC only)`, !(await priv("authenticated", t, "INSERT")) && !(await priv("authenticated", t, "UPDATE")) && !(await priv("authenticated", t, "DELETE")));
    ok(`anon can SELECT ${t} (RLS filters rows)`, await priv("anon", t, "SELECT"));
  }
  ok("authenticated cannot change vocabulary code directly", !(await colPriv("authenticated", "vocabularies", "code", "UPDATE")));
  ok("authenticated cannot change created_by/updated_by directly", !(await colPriv("authenticated", "vocabularies", "created_by", "UPDATE")) && !(await colPriv("authenticated", "vocabularies", "updated_by", "UPDATE")));
  ok("authenticated cannot set profiles.role", !(await colPriv("authenticated", "profiles", "role", "UPDATE")));
  ok("authenticated can update own display_name only", await colPriv("authenticated", "profiles", "display_name", "UPDATE"));
  ok("anon cannot read profiles", !(await priv("anon", "profiles", "SELECT")));

  ok("admin_save_vocabulary: anon has no EXECUTE", !(await fn("anon", "public.admin_save_vocabulary(jsonb,uuid)")));
  ok("admin_save_vocabulary: authenticated has EXECUTE", await fn("authenticated", "public.admin_save_vocabulary(jsonb,uuid)"));
  ok("admin_set_published: anon has no EXECUTE", !(await fn("anon", "public.admin_set_published(uuid,boolean)")));
  ok("admin_soft_delete_vocabulary: anon has no EXECUTE", !(await fn("anon", "public.admin_soft_delete_vocabulary(uuid)")));
  ok("is_admin(): anon has EXECUTE (RLS policies run as anon)", await fn("anon", "public.is_admin()"));
  ok("handle_new_user(): authenticated has no EXECUTE", !(await fn("authenticated", "public.handle_new_user()")));
  ok("enforce_related_limit(): anon has no EXECUTE", !(await fn("anon", "public.enforce_related_limit()")));
  ok("fold_vi(): anon has EXECUTE (pure function, no data)", await fn("anon", "public.fold_vi(text)"));

  const defs = (await db.query(`select proname, prosecdef, proconfig from pg_proc p join pg_namespace n on n.oid=p.pronamespace
     where n.nspname='public' and (proname like 'admin_%' or proname in ('is_admin','handle_new_user'))`)).rows;
  ok("every SECURITY DEFINER function pins search_path", defs.filter(d => d.prosecdef).every(d => (d.proconfig || []).some(c => /search_path/.test(c))),
    JSON.stringify(defs));
  ok("admin_* RPCs are SECURITY DEFINER and re-check is_admin() in the body",
    defs.filter(d => /^admin_/.test(d.proname)).every(d => d.prosecdef));
  const body = (await db.query(`select proname, prosrc from pg_proc where proname like 'admin_%'`)).rows;
  ok("every admin_* body calls is_admin()", body.every(b => /is_admin\(\)/.test(b.prosrc)), body.map(b => b.proname).join(","));
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error("ERROR", e.message); process.exit(1); });
