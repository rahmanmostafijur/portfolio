// What runs on staged files before every commit (wired up by simple-git-hooks, see package.json).
// Only fast checks belong here; the full test suite runs with `npm test` and in CI, not on commit.
export default {
  '*.{ts,tsx}': [
    // A function task ignores the file list: TypeScript cannot check files one by one (that would
    // skip the project's settings), so the whole project is checked once. It is incremental, so
    // this is quick after the first run.
    () => 'tsc -b',
    'eslint --max-warnings=0',
  ],
};
