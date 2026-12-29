# AI Quiz Upload & Deployment Framework

This folder contains the complete, self-contained automation framework for any AI agent to upload, link, and deploy prepared quiz `.html` files directly to GitHub Pages (`https://github.com/Birlack/lscm-quiz`).

---

## 🚀 Quick Reference for AI Agents (Save Tokens)

When given a prepared `.html` quiz file, **do not** read codebase files (`src/`, `tests/`, `sw.js`). Use the upload & deploy command directly:

### 1. Upload & Automatically Deploy to GitHub Pages

```bash
node "upload framework ai/add-quiz.mjs" "<path-to-quiz.html>" --subject "<Subject>" --deploy
```
Or with npm:
```bash
npm run add-quiz -- "<path-to-quiz.html>" --subject "<Subject>" --deploy
```

### CLI Arguments & Options

| Flag | Description | Default |
|------|-------------|---------|
| `<path>` | Path to prepared quiz HTML file | **Required** |
| `--subject`, `-s` | Subject category (e.g. `Science`, `Mid-Exam`) | Auto-detected from HTML if present |
| `--title`, `-t` | Display title for index listing | Auto-detected from `<title>` or `QUIZ_CONFIG` |
| `--id`, `-i` | Unique identifier slug for filename & URL | Auto-detected or derived from title slug |
| `--deploy`, `-d` | **Commits changes and pushes to GitHub Pages** | `false` |
| `--branch`, `-b` | Target git branch for deployment | `main` |
| `--remote`, `-r` | Git remote | `origin` |

---

## ⚡ What the Framework Automates

1. **Metadata Auto-Detection**:
   - Parses `window.QUIZ_CONFIG.id`, `subject`, and `title`.
   - Falls back to HTML `<title>` tag and generates safe URL slugs.

2. **File Organization**:
   - Copies the quiz HTML into `quizzes/<subject-slug>/<quiz-id>.html`.
   - Creates subject directories automatically.

3. **Hub Index Updating (`index.html`)**:
   - Finds or creates `<section class="subject-section" data-subject="<Subject>">`.
   - Adds/updates the link idempotently without duplicates.

4. **Back to Hub Navigation (Required)**:
   - Every deployed quiz HTML **must** include a visible Back to Hub link/button (`href="../../index.html"`) in its header matching its theme (see `AGENTS.md`).
   - Verify the link exists before committing or pushing.

5. **Instant Deployment (`--deploy`)**:
   - Stages `quizzes/` and `index.html`.
   - Commits with a clean semantic commit message (`feat(quiz): add quiz <id> - <title>`).
   - Pushes to `origin main`, triggering live deployment to GitHub Pages.

---

## 🧪 Verification

Run local test suite before pushing if manual changes were made:
```bash
npm test
```
