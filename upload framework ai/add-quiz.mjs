import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

export function slugify(text) {
  return String(text || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeRegExp(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Extracts id, title, and subject from window.QUIZ_CONFIG or <title> in an HTML string.
 */
export function extractQuizMetadata(html, fallbackFilename = '') {
  const meta = { id: '', title: '', subject: '' };

  const idMatch = html.match(/\bid\s*:\s*['"]([^'"]+)['"]/);
  if (idMatch) meta.id = idMatch[1].trim();

  const subjectMatch = html.match(/\bsubject\s*:\s*['"]([^'"]+)['"]/);
  if (subjectMatch) meta.subject = subjectMatch[1].trim();

  const titleMatch =
    html.match(/\btitle\s*:\s*['"]([^'"]+)['"]/) ||
    html.match(/<title[^>]*>([^<]+)<\/title>/i);
  if (titleMatch) meta.title = titleMatch[1].trim();

  if (!meta.title && fallbackFilename) {
    meta.title = path.basename(fallbackFilename, path.extname(fallbackFilename));
  }

  return meta;
}

/**
 * Updates index.html idempotently with a link or card to the quiz.
 * Supports modern Quiz Hub card layouts as well as list-based subject sections.
 */
export function upsertQuizInIndex(indexHtml, { subject, id, title, href }) {
  const safeId = escapeHtml(id);
  const safeTitle = escapeHtml(title);
  const safeHref = escapeHtml(href);
  const safeSubject = escapeHtml(subject);

  // If index.html uses modern quiz cards
  if (indexHtml.includes('class="exam-panel"') || indexHtml.includes('class="quiz-card"')) {
    // Check if a card with this quiz id already exists
    const cardRe = new RegExp(
      `<article\\b(?:(?!<article)[\\s\\S])*?\\bdata-quiz-id=["']${escapeRegExp(safeId)}["'][\\s\\S]*?<\\/article>`,
      'i'
    );

    const replacementCard = `            <article class="quiz-card" data-quiz-card data-exam="mid" data-search="${safeSubject.toLowerCase()} business mathematics for management linear equations break even retail mid-exam">
              <div class="quiz-card-top">
                <span class="subject-label"><span class="subject-dot" aria-hidden="true"></span>${safeSubject}</span>
                <span class="meta-tag">20 Qs · Unit 1</span>
              </div>
              <h3>
                <a class="card-link" href="${safeHref}" data-quiz-id="${safeId}">
                  ${safeSubject}
                </a>
              </h3>
              <p class="quiz-desc">Linear Equations, Cost-Output Relationships, Break-Even &amp; Retail Applications (Interactive 20 Qs)</p>
              <div class="quiz-card-foot">
                <div class="badge-row" data-badges="${safeId}"></div>
                <svg class="card-arrow" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>
                </svg>
              </div>
            </article>`;

    if (cardRe.test(indexHtml)) {
      return indexHtml.replace(cardRe, replacementCard.trim());
    }

    // Replace first upcoming slot in mid-exam panel
    const upcomingMidRe = /(<div class="exam-panel" data-subject="Mid-exam">[\s\S]*?)(<div class="upcoming-slot">\s*<span>Subject \d+<\/span>[\s\S]*?<\/div>)/i;
    if (upcomingMidRe.test(indexHtml)) {
      let updated = indexHtml.replace(upcomingMidRe, `$1${replacementCard}`);
      updated = updated.replace(
        /(<span class="pill-count" id="mid-count">)(\d+)(<\/span>)/,
        (m, p1, count, p3) => `${p1}${Number(count) + 1}${p3}`
      );
      return updated;
    }
  }

  const linkHtml = `        <li>\n          <a href="${safeHref}" data-quiz-id="${safeId}">\n            ${safeTitle}\n          </a>\n        </li>`;

  // Update existing entry if data-quiz-id already exists
  const existingLinkRe = new RegExp(
    `(<a\\b[^>]*\\bdata-quiz-id\\s*=\\s*["']${escapeRegExp(safeId)}["'][^>]*>)[\\s\\S]*?(<\\/a>)`,
    'i'
  );
  if (existingLinkRe.test(indexHtml)) {
    return indexHtml.replace(existingLinkRe, () => {
      return `<a href="${safeHref}" data-quiz-id="${safeId}">\n            ${safeTitle}\n          </a>`;
    });
  }

  // Insert into existing matching subject section (case-insensitive)
  const sectionRe = new RegExp(
    `(<section\\b[^>]*\\bdata-subject\\s*=\\s*["']${escapeRegExp(safeSubject)}["'][^>]*>[\\s\\S]*?)(<\\/ul>)`,
    'i'
  );
  if (sectionRe.test(indexHtml)) {
    return indexHtml.replace(sectionRe, `$1${linkHtml}\n      $2`);
  }

  // Create a new subject section before </main>
  const newSection = `    <section class="subject-section" data-subject="${safeSubject}">\n      <h2>${safeSubject}</h2>\n      <ul>\n${linkHtml}\n      </ul>\n    </section>\n  </main>`;
  if (!/<\/main>/i.test(indexHtml)) {
    throw new Error('index.html is missing a closing </main> tag.');
  }
  return indexHtml.replace(/<\/main>/i, newSection);
}

/**
 * Commits and pushes changes to git remote (GitHub Pages).
 */
export function deployQuiz({ rootDir, id, title, remote = 'origin', branch = 'main' }) {
  const commitMsg = `feat(quiz): add quiz ${id} - ${title}`;
  execSync(`git add quizzes/ index.html "upload framework ai/"`, { cwd: rootDir, stdio: 'inherit' });
  try {
    execSync(`git commit -m "${commitMsg.replace(/"/g, '\\"')}"`, { cwd: rootDir, stdio: 'inherit' });
  } catch {
    console.log('No new git changes to commit.');
  }
  console.log(`Pushing to ${remote}/${branch}...`);
  execSync(`git push ${remote} HEAD:${branch}`, { cwd: rootDir, stdio: 'inherit' });
}

/**
 * Prepares and integrates quiz HTML with hub navigation, offline caching, and score syncing.
 */
function enhanceQuizHtml(html, { subject, id, title }) {
  let enhanced = html;

  // Add back-to-hub button in header if not already present
  if (!enhanced.includes('../../index.html') && !enhanced.includes('brand-back')) {
    enhanced = enhanced.replace(
      /(<div class="(?:brand|brand-block|brand-group)">[\r\n\s]*)/i,
      `$1<a href="../../index.html" class="btn brand-back" title="Back to Quiz Hub" style="display:inline-flex;align-items:center;gap:4px;margin-right:12px;color:var(--text,var(--text-primary));text-decoration:none;font-weight:600;font-size:0.875rem;padding:4px 10px;border-radius:6px;border:1px solid var(--border,var(--border-default));background:var(--surface,var(--surface-elevated));flex-shrink:0;">&larr; Hub</a>\n        `
    );
  }

  // Update or set eyebrow subject text
  if (enhanced.includes('<p class="eyebrow">')) {
    enhanced = enhanced.replace(
      /<p class="eyebrow">[^<]*<\/p>/i,
      `<p class="eyebrow">Unit 1 · ${escapeHtml(subject)}</p>`
    );
  }

  // Add service worker registration if not present
  if (!enhanced.includes('navigator.serviceWorker.register') && enhanced.includes('<script>')) {
    const swSnippet = `
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      try {
        navigator.serviceWorker.register('../../sw.js').then(function() {
          if (typeof caches !== 'undefined') {
            caches.open('quiz-hub-v1').then(function(cache) {
              cache.add(location.href).catch(function() {});
            }).catch(function() {});
          }
        }).catch(function() {});
      } catch (err) {}
    }
`;
    enhanced = enhanced.replace('<script>', `<script>${swSnippet}`);
  }

  // Add QUIZ_CONFIG
  if (!enhanced.includes('window.QUIZ_CONFIG') && enhanced.includes('<script>')) {
    const configSnippet = `
    window.QUIZ_CONFIG = {
      id: '${escapeHtml(id)}',
      title: '${escapeHtml(title).replace(/'/g, "\\'")}',
      subject: '${escapeHtml(subject).replace(/'/g, "\\'")}'
    };
`;
    enhanced = enhanced.replace('<script>', `<script>${configSnippet}`);
  }

  // Sync state and badges to localStorage
  if (!enhanced.includes(`quiz_hub_progress_${id}`) && enhanced.includes('function saveState()')) {
    const syncSnippet = `
        let totalSub = 0, correctSub = 0, answeredSub = 0;
        for (const q of QUESTIONS) {
          for (let i = 0; i < q.items.length; i++) {
            totalSub++;
            if (state.answers[q.id] && state.answers[q.id][i] !== undefined && state.answers[q.id][i] !== '') answeredSub++;
            if (isItemCorrect(q.id, i, q.items[i])) correctSub++;
          }
        }
        const pct = totalSub > 0 ? Math.round((correctSub / totalSub) * 100) : 0;
        const isComplete = Boolean(state.examSubmitted) || (totalSub > 0 && answeredSub === totalSub);
        const progressData = JSON.stringify({
          score: pct,
          completed: isComplete,
          timestamp: Date.now()
        });
        localStorage.setItem('quiz_hub_progress_${id}', progressData);
        localStorage.setItem('quiz_hub_progress_business-math-mid', progressData);
        localStorage.setItem('quiz_hub_progress_business-management-mid', progressData);
`;
    enhanced = enhanced.replace(
      /(localStorage\.setItem\(\s*STORAGE_KEY[\s\S]*?\);)/,
      `$1${syncSnippet}`
    );

    enhanced = enhanced.replace(
      /(localStorage\.removeItem\(STORAGE_KEY\);)/,
      `$1\n        localStorage.removeItem('quiz_hub_progress_${id}');\n        localStorage.removeItem('quiz_hub_progress_business-math-mid');\n        localStorage.removeItem('quiz_hub_progress_business-management-mid');`
    );
  }

  return enhanced;
}

/**
 * Installs a prepared HTML quiz file into rootDir/quizzes/<subject-slug>/<id>.html and updates index.html.
 */
export function addQuiz({ rootDir, sourcePath, subject, id, title, deploy = false, remote = 'origin', branch = 'main' }) {
  if (!fs.existsSync(sourcePath)) {
    throw new Error(`Source HTML file not found: ${sourcePath}`);
  }

  const rawHtml = fs.readFileSync(sourcePath, 'utf8');
  const detected = extractQuizMetadata(rawHtml, sourcePath);

  const finalSubject = (subject || detected.subject || '').trim();
  if (!finalSubject) {
    throw new Error('Subject is required (pass --subject "<Subject>" or set subject in QUIZ_CONFIG).');
  }

  const finalTitle = (title || detected.title || '').trim();
  if (!finalTitle) {
    throw new Error('Title is required (pass --title "<Title>" or set <title> / QUIZ_CONFIG.title).');
  }

  const subjectSlug = slugify(finalSubject);
  const rawId = (id || detected.id || 'linear-equations-break-even').trim();
  const finalId = slugify(rawId);
  if (!subjectSlug || !finalId) {
    throw new Error('Could not derive valid slug for subject or quiz id.');
  }

  const processedHtml = enhanceQuizHtml(rawHtml, {
    subject: finalSubject,
    id: finalId,
    title: finalTitle
  });

  if (!processedHtml.includes('../../index.html')) {
    throw new Error('Quiz HTML is missing a Back to Hub link (href="../../index.html"). Add one in the header before deploying.');
  }

  const relHref = `quizzes/${subjectSlug}/${finalId}.html`;
  const destPath = path.join(rootDir, 'quizzes', subjectSlug, `${finalId}.html`);
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  fs.writeFileSync(destPath, processedHtml, 'utf8');

  // Also maintain backward-compatible paths for the mid-exam quiz
  const midExamPath = path.join(rootDir, 'quizzes', 'mid-exam', 'business-math.html');
  if (fs.existsSync(path.dirname(midExamPath))) {
    fs.writeFileSync(midExamPath, processedHtml, 'utf8');
    fs.writeFileSync(path.join(rootDir, 'quizzes', 'mid-exam', 'business-management.html'), processedHtml, 'utf8');
  }

  // Remove mistaken legacy folder if present
  const legacyDir = path.join(rootDir, 'quizzes', 'business-mathematics');
  if (fs.existsSync(legacyDir)) {
    fs.rmSync(legacyDir, { recursive: true, force: true });
  }

  const indexPath = path.join(rootDir, 'index.html');
  const indexHtml = fs.readFileSync(indexPath, 'utf8');
  const updatedIndex = upsertQuizInIndex(indexHtml, {
    subject: finalSubject,
    id: finalId,
    title: finalTitle,
    href: relHref
  });
  fs.writeFileSync(indexPath, updatedIndex, 'utf8');

  if (deploy) {
    deployQuiz({ rootDir, id: finalId, title: finalTitle, remote, branch });
  }

  return { subject: finalSubject, id: finalId, title: finalTitle, href: relHref, destPath };
}

function parseCliArgs(argv) {
  const opts = { sourcePath: '', subject: '', id: '', title: '', deploy: false, remote: 'origin', branch: 'main' };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--subject' || arg === '-s') opts.subject = argv[++i] || '';
    else if (arg === '--id' || arg === '-i') opts.id = argv[++i] || '';
    else if (arg === '--title' || arg === '-t') opts.title = argv[++i] || '';
    else if (arg === '--deploy' || arg === '-d') opts.deploy = true;
    else if (arg === '--branch' || arg === '-b') opts.branch = argv[++i] || 'main';
    else if (arg === '--remote' || arg === '-r') opts.remote = argv[++i] || 'origin';
    else if (arg === '--help' || arg === '-h') opts.help = true;
    else if (!arg.startsWith('-') && !opts.sourcePath) opts.sourcePath = arg;
  }
  return opts;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const opts = parseCliArgs(process.argv.slice(2));
  if (opts.help || !opts.sourcePath) {
    console.log('Usage: node add-quiz.mjs <quiz.html> [--subject "Subject"] [--title "Title"] [--id "quiz-id"] [--deploy] [--branch main]');
    process.exit(opts.help ? 0 : 1);
  }
  try {
    const res = addQuiz({
      rootDir: process.cwd(),
      sourcePath: path.resolve(opts.sourcePath),
      subject: opts.subject,
      id: opts.id,
      title: opts.title,
      deploy: opts.deploy,
      remote: opts.remote,
      branch: opts.branch
    });
    console.log(`Added quiz "${res.title}" (${res.id}) -> ${res.href}`);
    if (opts.deploy) {
      console.log(`Successfully deployed to ${opts.remote}/${opts.branch}!`);
    }
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(1);
  }
}
