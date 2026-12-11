# Vertaaltaak voor "Lees meer" (scheduled Claude Code task)

This file is the instruction for the scheduled Claude Code task that translates articles in advance.
The task's own prompt only says "follow docs/vertaaltaak.md", so the procedure can change here.

Background: `.github/workflows/vertalingen.yml` fetches the full text of new articles every hour into
`todo/<id>.json` on the branch `claude/vertalingen`. This task writes the Dutch translation to
`nl/<id>.json` on the same branch. The site serves those first and only falls back to Cloudflare
Workers AI (50 a day) for articles without one. See `scripts/fulltext.py`.

## Steps

1. Get the data branch next to the code (the session starts on `main`):
   ```
   git fetch origin main claude/vertalingen
   git worktree add -f /tmp/vt origin/claude/vertalingen
   python3 scripts/fulltext.py pending --store /tmp/vt --limit 25
   ```
   If it reports 0 waiting, stop: there is nothing to do.

2. Translate every listed article into Dutch. Use subagents (the Agent tool) with model `haiku`
   (Claude Haiku 5.5), about 5 articles per subagent, and run them in parallel. Give each subagent
   the file paths and these rules:
   - Read `/tmp/vt/todo/<id>.json`. Translate each string of `paragraphs` faithfully and completely
     into Dutch, as a Dutch newspaper would write it. One translated string per original string, in
     the same order. Do not summarise, add notes, or leave anything out.
   - Names of people, places, units and weapon systems as the Dutch press writes them
     (Kyiv → Kyiv, Kharkiv → Charkiv, Zaporizhzhia → Zaporizja, Odesa → Odesa).
   - Write `/tmp/vt/nl/<id>.json` with exactly these fields (valid JSON, UTF-8):
     ```json
     {"id": "<id>", "lang": "nl", "from": "<from of the todo file>", "model": "claude-haiku-5-5",
      "truncated": <truncated of the todo file>, "link": "<link of the todo file>",
      "at": "<current UTC time, YYYY-MM-DDTHH:MM:SSZ>", "paragraphs": ["...", "..."]}
     ```
   - Write the file with a short Python script (json.dump with ensure_ascii=False) so quotes in
     the text are escaped correctly.

3. Check: `python3 scripts/fulltext.py check --store /tmp/vt`. Fix or delete every file it reports.

4. Save and push only the new translations:
   ```
   cd /tmp/vt
   git add nl
   git commit -qm "Vertalingen $(date -u +%FT%TZ)"
   git push origin HEAD:refs/heads/claude/vertalingen || { git pull -q --rebase origin claude/vertalingen && git push origin HEAD:refs/heads/claude/vertalingen; }
   ```

Do not change anything else: no other files, no other branches, no pull request, no changes on main.
End with one line: how many articles were translated and how many are still waiting.
