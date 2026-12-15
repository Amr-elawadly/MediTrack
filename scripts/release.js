const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT_DIR = process.cwd();
const NATIVE_CHANGE_PATTERNS = [
  /^app\.json$/,
  /^plugins\//,
  /^assets\/sounds\//,
  /^assets\/images\/(icon|adaptive-icon|splash-icon|notification-icon)\.png$/,
];

function run(cmd, options = {}) {
  console.log(`\n> ${cmd}`);
  return execSync(cmd, {
    cwd: ROOT_DIR,
    stdio: options.capture ? 'pipe' : 'inherit',
    encoding: 'utf8',
  });
}

function getChangedFiles() {
  const out = run('git status --porcelain', { capture: true });
  return out
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => line.slice(3).trim());
}

function bumpPatchVersion(versionStr) {
  const parts = String(versionStr || '1.0.0').split('.').map((n) => parseInt(n, 10) || 0);
  while (parts.length < 3) parts.push(0);
  parts[2] += 1;
  return `${parts[0]}.${parts[1]}.${parts[2]}`;
}

function main() {
  const args = process.argv.slice(2);
  const mode = args[0];
  const force = args.includes('--force');
  const msgParts = args.slice(1).filter((a) => a !== '--force');
  const message = msgParts.join(' ').trim() || (mode === 'apk' ? 'chore: release new APK' : 'chore: OTA update');

  if (mode !== 'ota' && mode !== 'apk') {
    console.error('Usage: node scripts/release.js <ota|apk> "<message>" [--force]');
    process.exit(1);
  }

  const changed = getChangedFiles();
  const hasNativeChanges = changed.some((f) =>
    NATIVE_CHANGE_PATTERNS.some((re) => re.test(f))
  );

  if (mode === 'ota' && hasNativeChanges && !force) {
    console.error(
      '\n[release] Native changes detected (app.json, plugins/, sounds, or app icons).\n' +
        'An OTA update cannot deliver native changes. Run `npm run ship:apk -- "your message"` instead,\n' +
        'or pass `--force` if you only want to ship JS changes.'
    );
    process.exit(1);
  }

  console.log('[release] Running ESLint check...');
  run('npx expo lint App.js index.js plugins src');

  if (mode === 'apk') {
    const appJsonPath = path.join(ROOT_DIR, 'app.json');
    const pkgJsonPath = path.join(ROOT_DIR, 'package.json');
    const appJson = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));
    const pkgJson = JSON.parse(fs.readFileSync(pkgJsonPath, 'utf8'));

    const nextVersion = bumpPatchVersion(appJson.expo.version);
    const nextCode = (Number(appJson.expo.android?.versionCode) || 1) + 1;

    appJson.expo.version = nextVersion;
    appJson.expo.android = appJson.expo.android || {};
    appJson.expo.android.versionCode = nextCode;
    pkgJson.version = nextVersion;

    fs.writeFileSync(appJsonPath, `${JSON.stringify(appJson, null, 2)}\n`, 'utf8');
    fs.writeFileSync(pkgJsonPath, `${JSON.stringify(pkgJson, null, 2)}\n`, 'utf8');
    console.log(`[release] Bumped version to ${nextVersion} (versionCode ${nextCode})`);

    run('git add -A');
    const statusAfter = getChangedFiles();
    if (statusAfter.length > 0) {
      run(`git commit -m "${message.replace(/"/g, '\\"')}"`);
    }
    run(`git tag -a v${nextVersion} -m "Release v${nextVersion}"`);
    run('git push origin main --follow-tags');
    run('eas build -p android --profile production');

    console.log(
      `\n[release] Next step after downloading the APK from EAS:\n` +
        `Update version.json with latestVersionCode=${nextCode}, latestVersion="${nextVersion}", and apkUrl, then commit & push.`
    );
    return;
  }

  run('git add -A');
  const statusAfter = getChangedFiles();
  if (statusAfter.length > 0) {
    run(`git commit -m "${message.replace(/"/g, '\\"')}"`);
  }
  run('git push origin main');
  run(`eas update --channel production --message "${message.replace(/"/g, '\\"')}"`);
}

main();
