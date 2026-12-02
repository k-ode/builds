(() => {
  const firstDay = Date.UTC(2026, 10, 25);
  const startingPuzzle = 6;
  const dateInStockholm = new Intl.DateTimeFormat('en', {
    timeZone: 'Europe/Stockholm', year: 'numeric', month: 'numeric', day: 'numeric',
  });
  const dateLabel = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'long',
  });
  const millisecondsPerDay = 86_400_000;
  function getDay(now) {
    const parts = Object.fromEntries(dateInStockholm.formatToParts(now).map(({ type, value }) => [type, Number(value)]));
    const date = Date.UTC(parts.year, parts.month - 1, parts.day);
    return Math.floor((date - firstDay) / millisecondsPerDay) + 1;
  }

  function checkCode(source, puzzle, ts, standardLibrary) {
    const options = { noEmit: true, noLib: true, strict: true, skipLibCheck: true, target: ts.ScriptTarget.ES5 };
    const sourceFile = 'puzzle.ts';
    const libraryFile = 'lib.d.ts';
    const cleanContext = puzzle.context.replace(/^\/\/.*\n/gm, '').trim();
    if (cleanContext && !source.trimStart().startsWith(cleanContext)) {
      return { errors: ['Keep the starter declarations above the type alias as written.'] };
    }

    const definitions = '\n\nexport {};\n' + (puzzle.setup ?? '') + '\n' +
      'type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;\n' +
      'type Expect<T extends true> = T;\n';
    const testStart = (source + definitions).split('\n').length - 1;
    const content = source + definitions + puzzle.checks.map(({ expression }, index) => `type Test${index} = Expect<${expression}>;`).join('\n');
    const files = new Map([
      [sourceFile, ts.createSourceFile(sourceFile, content, options.target, true)],
      [libraryFile, ts.createSourceFile(libraryFile, standardLibrary, options.target)],
    ]);

    const scanner = ts.createScanner(options.target, false, ts.LanguageVariant.Standard, source);
    const { SyntaxKind: kind } = ts;
    for (let token = scanner.scan(); token !== kind.EndOfFileToken; token = scanner.scan()) {
      if ((token === kind.SingleLineCommentTrivia || token === kind.MultiLineCommentTrivia) &&
          /@ts-(?:nocheck|ignore|expect-error)\b/.test(scanner.getTokenText())) {
        return { errors: ['Remove TypeScript suppression comments to check your answer.'] };
      }
    }

    const host = {
      getSourceFile: file => files.get(file),
      getDefaultLibFileName: () => libraryFile,
      writeFile: () => {},
      getCurrentDirectory: () => '',
      getCanonicalFileName: file => file,
      useCaseSensitiveFileNames: () => true,
      getNewLine: () => '\n',
      fileExists: file => files.has(file),
      readFile: file => files.get(file)?.text,
    };
    const program = ts.createProgram([libraryFile, sourceFile], options, host);
    const errors = [];
    const failures = new Set();
    const syntaxProblems = program.getSyntacticDiagnostics();
    for (const problem of syntaxProblems.length ? syntaxProblems : ts.getPreEmitDiagnostics(program)) {
      const message = ts.flattenDiagnosticMessageText(problem.messageText, '\n');
      if (problem.file?.fileName === sourceFile && problem.start !== undefined) {
        const { line, character } = problem.file.getLineAndCharacterOfPosition(problem.start);
        if (!syntaxProblems.length && line >= testStart && line < testStart + puzzle.checks.length) failures.add(line - testStart);
        else errors.push(`Line ${line + 1}, column ${character + 1} · ${message}`);
      } else {
        errors.push(message);
      }
    }

    if (errors.length) return { errors };
    const results = puzzle.checks.map(({ label }, index) => ({ label, pass: !failures.has(index) }));
    if (puzzle.features.length && !failures.size) {
      const alias = files.get(sourceFile).statements.find(node => ts.isTypeAliasDeclaration(node) && node.name.text === puzzle.target);
      const actual = alias?.type.getText() ?? '';
      for (const feature of puzzle.features) {
        const match = feature.startsWith('[') ? actual.replace(/[\s'"]/g, '').includes(feature.replace(/"/g, '')) :
          feature === '&' ? actual.includes('&') : new RegExp(`\\b${feature}\\b`).test(actual);
        results.push({ label: `Uses ${feature}`, pass: match });
      }
    }
    return { results };
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { getDay, checkCode };
    return;
  }

  const byId = id => document.getElementById(id);
  const code = byId('editor');
  const highlight = byId('highlight');
  const lineNumbers = byId('line-numbers');
  const checkButton = byId('check');
  const resetButton = byId('reset');
  const status = byId('status');
  const checks = byId('checks');
  const solution = byId('solution-details');
  const compiler = globalThis.ts;
  const sessionProgress = new Map();
  let puzzle;
  let puzzleNumber;
  let calendarDay;
  let progress;

  function storageKey(number) {
    return `type-daily:v1:${number}`;
  }

  function readProgress(number) {
    if (sessionProgress.has(number)) return sessionProgress.get(number);
    try {
      return JSON.parse(localStorage.getItem(storageKey(number))) ?? {};
    } catch {
      return {};
    }
  }

  function saveProgress(changes) {
    progress = { ...readProgress(puzzleNumber), edition: puzzle.edition, ...changes };
    try {
      localStorage.setItem(storageKey(puzzleNumber), JSON.stringify(progress));
      sessionProgress.delete(puzzleNumber);
    } catch {
      sessionProgress.set(puzzleNumber, progress);
      document.querySelector('footer').textContent = 'Browser storage is unavailable. Drafts and progress reset when you close this page.';
    }
  }

  function alignHighlight() {
    highlight.scrollTop = code.scrollTop;
    highlight.scrollLeft = code.scrollLeft;
    lineNumbers.scrollTop = code.scrollTop;
  }

  function renderCode() {
    const source = code.value;
    const count = source.split('\n').length;
    lineNumbers.textContent = Array.from({ length: count }, (_, index) => index + 1).join('\n') + '\n';
    highlight.replaceChildren();
    if (!compiler) {
      highlight.textContent = source + '\n';
      alignHighlight();
      return;
    }

    const fragment = document.createDocumentFragment();
    const scanner = compiler.createScanner(compiler.ScriptTarget.Latest, false, compiler.LanguageVariant.Standard, source);
    const { SyntaxKind: kind } = compiler;
    for (let token = scanner.scan(); token !== kind.EndOfFileToken; token = scanner.scan()) {
      const value = scanner.getTokenText();
      let style;
      if (token >= kind.FirstKeyword && token <= kind.LastKeyword) style = 'keyword';
      else if (token === kind.StringLiteral || token === kind.NoSubstitutionTemplateLiteral) style = 'string';
      else if (token === kind.SingleLineCommentTrivia || token === kind.MultiLineCommentTrivia) style = 'comment';
      else if (token === kind.NumericLiteral) style = 'number';
      if (style) {
        const span = document.createElement('span');
        span.className = `syntax-${style}`;
        span.textContent = value;
        fragment.append(span);
      } else {
        fragment.append(value);
      }
    }
    fragment.append('\n');
    highlight.append(fragment);
    alignHighlight();
  }

  function showStatus(message, state = '') {
    status.textContent = message;
    status.dataset.state = state;
  }

  function clearResults() {
    checks.replaceChildren();
    checks.hidden = true;
    solution.open = false;
    solution.hidden = !progress.attempted;
    showStatus('Check your answer to see which types pass.');
  }

  function updateProgressLabel() {
    byId('day').textContent = `Puzzle ${puzzleNumber}${progress.solved ? ' · Solved' : ''}`;
    byId('availability').hidden = !progress.solved;
  }

  function refreshPuzzle() {
    const today = getDay(new Date());
    if (today !== calendarDay) {
      calendarDay = today;
      const date = new Date(firstDay + (today - 1) * millisecondsPerDay);
      byId('date').dateTime = date.toISOString().slice(0, 10);
      byId('date').textContent = dateLabel.format(date);
    }

    let number = puzzleNumber ?? startingPuzzle;
    let saved = readProgress(number);
    // Before solve dates were saved, the puzzle number identified its only active date.
    while (saved.solved && (saved.solvedOn ?? number) < today) {
      number += 1;
      saved = readProgress(number);
    }
    progress = saved;
    if (number === puzzleNumber) {
      updateProgressLabel();
      solution.hidden = !progress.attempted;
      return false;
    }

    puzzleNumber = number;
    // Keep an existing attempt paired with the original prompt and checks.
    const edition = saved.edition ?? (saved.draft != null || saved.attempted || saved.solved ? 'legacy' : 'studio');
    puzzle = globalThis.typeDailyPuzzle(puzzleNumber, edition);
    puzzle.edition = edition;
    byId('title').textContent = puzzle.title;
    byId('topic').textContent = puzzle.topic;
    byId('prompt').textContent = puzzle.prompt;
    byId('hint').textContent = puzzle.hint;
    byId('hint-details').open = false;
    byId('solution').textContent = puzzle.solution;
    byId('examples').replaceChildren(...puzzle.examples.map(example => {
      const li = document.createElement('li');
      const text = document.createElement('code');
      text.textContent = example;
      li.append(text);
      return li;
    }));
    code.value = progress.draft ?? puzzle.starter;
    resetButton.disabled = code.value === puzzle.starter;
    renderCode();
    clearResults();
    updateProgressLabel();
    return true;
  }

  function edited() {
    saveProgress({ draft: code.value });
    resetButton.disabled = code.value === puzzle.starter;
    renderCode();
    if (!checks.hidden || status.dataset.state) clearResults();
  }

  function checkAnswer() {
    if (refreshPuzzle()) return;
    if (!compiler || !globalThis.typeDailyStandardLibrary) {
      showStatus('The TypeScript compiler could not load. Reload the page to try again.', 'fail');
      return;
    }
    let result;
    try {
      result = checkCode(code.value, puzzle, compiler, globalThis.typeDailyStandardLibrary);
    } catch {
      showStatus('The compiler could not finish checking this answer. Try simplifying your code.', 'fail');
      return;
    }
    const entries = result.errors?.map(label => ({ label, pass: false })) ?? result.results;
    checks.replaceChildren(...entries.map(({ label, pass }) => {
      const li = document.createElement('li');
      li.dataset.state = pass ? 'pass' : 'fail';
      li.textContent = `${pass ? '✓' : '×'} ${label}`;
      return li;
    }));
    checks.hidden = false;
    const passed = entries.filter(entry => entry.pass).length;
    const solved = !result.errors && passed === entries.length;
    const changes = solved && !progress.solved ? { solved: true, solvedOn: calendarDay } : {};
    saveProgress({ attempted: true, ...changes });
    updateProgressLabel();
    solution.hidden = false;
    showStatus(solved ? 'Solved! All type checks passed.' : result.errors ? 'Fix the compiler feedback and try again.' :
      `${passed} of ${entries.length} type checks passed.`, solved ? 'pass' : 'fail');
  }

  code.addEventListener('input', edited);
  code.addEventListener('scroll', alignHighlight);
  code.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      checkAnswer();
    }
  });
  resetButton.addEventListener('click', () => {
    code.value = puzzle.starter;
    edited();
    code.focus();
  });
  checkButton.addEventListener('click', checkAnswer);
  document.addEventListener('visibilitychange', refreshPuzzle);
  window.addEventListener('focus', refreshPuzzle);
  window.addEventListener('storage', event => {
    if (event.key === storageKey(puzzleNumber)) refreshPuzzle();
  });
  window.setInterval(refreshPuzzle, 30_000);
  refreshPuzzle();
})();
