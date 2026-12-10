import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';

const run = (args, options = {}) => execFileSync('npm', args, { stdio: 'inherit', ...options });

try {
  run(['uninstall', '--save-dev', 'tempo-devtools', '--no-fund']);
  console.log('Removed unused tempo-devtools dependency.');
} catch (error) {
  console.warn('Could not remove tempo-devtools automatically; continuing with audit fix.', error?.message || error);
}

try {
  run(['audit', 'fix', '--no-fund']);
} catch (error) {
  console.warn('Non-forced npm audit fix left unresolved advisories; preserving the safe updates.', error?.message || error);
}

run(['run', 'build:app']);

let auditJson = '{}';
try {
  auditJson = execFileSync('npm', ['audit', '--json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
} catch (error) {
  auditJson = String(error?.stdout || '{}');
}

await mkdir('dist', { recursive: true });
await writeFile('dist/audit-result.json', auditJson, 'utf8');
await copyFile('package.json', 'dist/audit-package.json');
await copyFile('package-lock.json', 'dist/audit-lock.json');

try {
  const report = JSON.parse(auditJson);
  console.log('DEPENDENCY_AUDIT_RESULT=' + JSON.stringify(report.metadata?.vulnerabilities || {}));
} catch {
  console.warn('Audit report could not be summarized; raw report exported.');
}
console.log('Temporary audit evidence exported to preview-only dist files.');
