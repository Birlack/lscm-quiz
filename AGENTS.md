# Project Rules — Offline Quiz Hub

## Always include a Back to Hub button before deploying any quiz

Before committing, pushing, or deploying any quiz HTML file under `quizzes/`:

1. **Require a visible Back to Hub link/button** in the quiz header pointing to the hub root via a relative path (`href="../../index.html"` for files two levels deep like `quizzes/mid-exam/<slug>.html` or `quizzes/<subject>/<slug>.html`).
2. **Match the quiz's own styling and themes** (reuse its native button class such as `.btn` when available, with `text-decoration: none` and `flex-shrink: 0`, and ensure it stays readable in both light and dark modes).
3. **Never use root-relative (`/index.html`) or absolute URLs** so GitHub Pages subdirectory hosting and offline caching keep working.
4. **Verify before deploying**: confirm the quiz HTML contains a working relative link to `index.html` and that the corresponding card link in `index.html` resolves to the quiz file on disk.
5. **Update hub metadata**: when adding a quiz to `index.html`, increment the matching exam counter (`#mid-count` or `#final-count`) and replace or add its `.quiz-card`.
