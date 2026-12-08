const path = require("path"); const ROOT = path.resolve(__dirname, "..");
 
const { PGlite } = require("@electric-sql/pglite");
const fs = require("fs"); const assert = require("assert");
const M = path.join(ROOT, "supabase/migrations") + path.sep;
(async () => {
  const db = await PGlite.create();
  global.window = {}; require(path.join(ROOT, "supabase/source_vocabulary.v02.js")); const SRC = window.ITB_DATA.words;
  window.ITB_CONFIG = {}; require(path.join(ROOT, "public/js/api.js")); const API = window.ITB_API;
  await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
    create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}'::jsonb, created_at timestamptz default now());
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;`);
  await db.exec(fs.readFileSync(M + "0001_v03_schema.sql", "utf8"));
  await db.exec(fs.readFileSync(M + "0002_seed_v02.sql", "utf8"));
  // Build rows exactly as PostgREST embedding returns them
  const vs = (await db.query(`select * from public.vocabularies where is_published order by code`)).rows;
  const rows = [];
  for (const v of vs) {
    const ex = (await db.query(`select sentence_jp, sentence_vi, sort_order from public.vocabulary_examples where vocabulary_id=$1`, [v.id])).rows;
    const pt = (await db.query(`select pattern_jp, meaning_vi, sort_order from public.vocabulary_patterns where vocabulary_id=$1`, [v.id])).rows;
    const rl = (await db.query(`select r.word, r.reading, r.romaji, r.meaning, r.relation_type, r.example_jp, r.example_vi, r.nuance, r.sort_order,
        case when t.id is null then null else json_build_object('code', t.code) end as target
        from public.related_words r left join public.vocabularies t on t.id = r.target_vocabulary_id where r.vocabulary_id=$1`, [v.id])).rows;
    rows.push(Object.assign({}, v, { vocabulary_examples: ex, vocabulary_patterns: pt, related_words: rl.map(x => Object.assign({}, x, { target: x.target })) }));
  }
  const mapped = rows.map(API.mapWord);
  assert.strictEqual(mapped.length, 10, "10 words");
  let checks = 0;
  for (const src of SRC) {
    const m = mapped.find(x => x.id === src.id);
    assert.ok(m, "missing " + src.id);
    assert.strictEqual(m.kanji, src.kanji, src.id + " kanji");
    assert.strictEqual(m.kana, src.kana, src.id + " kana");
    assert.strictEqual(m.romaji, src.romaji, src.id + " romaji");
    assert.strictEqual(m.pos, src.pos, src.id + " pos");
    assert.strictEqual(m.meaning, src.meaning, src.id + " meaning");
    assert.strictEqual(m.category, src.category, src.id + " category");
    assert.strictEqual(m.note, src.note, src.id + " note");
    assert.deepStrictEqual(m.patterns, src.patterns, src.id + " patterns");
    assert.deepStrictEqual(m.example, src.example, src.id + " example");
    for (const grp of ["syn", "ant"]) {
      const a = m.related[grp], b = src.related[grp];
      assert.strictEqual(a.length, b.length, src.id + " " + grp + " count");
      a.forEach((x, i) => {
        const y = b[i];
        assert.strictEqual(x.ja, y.ja, src.id + grp + i + " ja");
        assert.strictEqual(x.kana, y.kana, src.id + grp + i + " kana");
        assert.strictEqual(x.romaji, y.romaji, src.id + grp + i + " romaji");
        assert.strictEqual(x.vi, y.vi, src.id + grp + i + " vi");
        assert.deepStrictEqual(x.example, y.example, src.id + grp + i + " example");
        assert.strictEqual(x.nuance, y.nuance, src.id + grp + i + " nuance");
        assert.strictEqual(x.kind, y.kind, src.id + grp + i + " kind (direct/contextual)");
        assert.strictEqual(x.link, y.link, src.id + grp + i + " link");
        checks++;
      });
    }
    checks++;
  }
  console.log(`PASS round-trip: 10 words, ${checks} related items match V0.2 field-by-field`);
  // Each Map must show ONE published word tagged with the right category
})().catch(e => { console.error("FAIL", e.message); process.exit(1); });
