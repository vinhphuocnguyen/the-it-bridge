# Patch verification — itb_v0.3.4.1_final.patch

Patch: `itb_v0.3.4.1_final.patch` (28 files, text only; screenshots are in the separate package).
Built with: `git diff 5fa46a1 --binary` over an explicit file list (new files marked intent-to-add, then reset; nothing committed).

Verification run:
1. `git worktree add --detach <tmp> 5fa46a1` → HEAD `5fa46a1`.
2. `git apply --check itb_v0.3.4.1_final.patch` → OK.
3. `git apply itb_v0.3.4.1_final.patch` → OK. One whitespace warning: a trailing blank line at end of a new file (cosmetic).
4. Byte comparison of each of the 28 files against the working tree → no differences.

Result: **PASS**. The patch applies cleanly to 5fa46a1 and reproduces the tested tree exactly.
