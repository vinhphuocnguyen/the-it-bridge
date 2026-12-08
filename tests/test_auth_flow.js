// V0.3.4.0 — Auth flow static checks for KI-56..KI-59 (confirmation redirect, resend, unconfirmed message, one redirect source).
// Live GoTrue behaviour (emails, links, SMTP, dashboard Site URL) is NOT tested here. See docs/TEST_RESULTS.md.
const fs = require("fs"); const path = require("path"); const ROOT = path.resolve(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
let pass = 0, fail = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; console.log(c ? "PASS" : "FAIL", n, c ? "" : (d || "")); };
const api = read("public/js/api.js"), app = read("public/js/app.js"), account = read("public/js/account.js");

ok("KI-56: signUp passes emailRedirectTo", /signUp\([\s\S]*?emailRedirectTo:\s*appRedirect\(\)/.test(api));
ok("KI-57: resendConfirmation calls auth.resend with type signup", /auth\.resend\(\{\s*type:\s*"signup"/.test(api));
ok("KI-57: resend is wired into sign-up and sign-in screens", (app.match(/API\.resendConfirmation\(/g) || []).length >= 2);
ok("KI-58: email_not_confirmed maps to EMAIL_NOT_CONFIRMED", /code === "email_not_confirmed"[\s\S]*?EMAIL_NOT_CONFIRMED/.test(api));
ok("KI-58: sign-in screen shows the resend action only for unconfirmed accounts", /unconfirmed && h\(\"button\"[^)]*Gửi lại/.test(app));
ok("KI-59: one redirect source (appRedirect) for sign-up, resend and reset", /function appRedirect\(\)/.test(api) && (app.match(/appRedirect\(\)/g) || []).length >= 1 && /redirectTo:\s*redirectTo \|\| appRedirect\(\)/.test(api));
ok("KI-59: no hash-based redirect remains in account reset", !/#reset/.test(account));
ok("KI-59: app reset screen uses API.appRedirect()", /API\.appRedirect\(\)/.test(app));
ok("no service_role or secret key appears in frontend files", !/service_role|sb_secret|SUPABASE_SERVICE/.test(api + app + account));
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
