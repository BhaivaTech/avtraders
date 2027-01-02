// npm run farmer | admin            opens the app for development
// npm run apk:farmer | apk:admin    makes a signed APK in mobile/apk
import { execFileSync, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const [variant, action] = process.argv.slice(2);
if (!['farmer', 'admin'].includes(variant) || !['start', 'apk'].includes(action)) {
  console.error('Use: node scripts/run.mjs farmer|admin start|apk');
  process.exit(1);
}

const sdk = process.env.ANDROID_HOME || path.join(process.env.LOCALAPPDATA || '', 'Android', 'Sdk');
// The build tools need the Node version kept in this folder, not the computer's own.
const nodeDir = path.dirname(require.resolve('node/package.json')) + path.sep + 'bin';
const node = path.join(nodeDir, process.platform === 'win32' ? 'node.exe' : 'node');
const pathKey = Object.keys(process.env).find((k) => k.toLowerCase() === 'path') || 'PATH';
const env = {
  ...process.env,
  [pathKey]: nodeDir + path.delimiter + process.env[pathKey],
  ANDROID_HOME: sdk,
  EXPO_PUBLIC_APP_VARIANT: variant,
  EXPO_NO_TELEMETRY: '1',
};
const run = (file, args, options = {}) => {
  const r = spawnSync(file, args, { cwd: root, env, stdio: 'inherit', ...options });
  if (r.error) throw r.error;
  if (r.status !== 0) process.exit(r.status || 1);
};
const expo = (...args) => run(node, [require.resolve('expo/bin/cli'), ...args]);

if (action === 'start') {
  expo('start', '--clear');
} else {
  const { version, versionCode } = require('../app-settings.js');
  const key = signingKey();
  expo('prebuild', '--platform', 'android', '--clean', '--no-install');
  // The usual CMake (3.22.1) stops on Windows when a file path is longer than 260 letters. This one does not.
  fs.appendFileSync(path.join(root, 'android', 'app', 'build.gradle'), '\nandroid.externalNativeBuild.cmake.version = "3.31.6"\n');
  const wrapper = path.join(root, 'android', 'gradle', 'wrapper', 'gradle-wrapper.jar');
  const java = process.env.JAVA_HOME ? path.join(process.env.JAVA_HOME, 'bin', 'java') : 'java';
  const signing = {
    'store.file': key.file, 'store.password': key.password, 'key.alias': key.alias, 'key.password': key.password,
  };
  for (const [name, value] of Object.entries(signing)) env[`ORG_GRADLE_PROJECT_android.injected.signing.${name}`] = value;
  run(java, [
    '-Xmx64m', '-classpath', wrapper, 'org.gradle.wrapper.GradleWrapperMain', 'assembleRelease', '--no-daemon',
    `-PreactNativeArchitectures=${process.env.APK_ARCHS || 'armeabi-v7a,arm64-v8a'}`,
    // Kept small so the build fits in a computer with little memory.
    `-Dorg.gradle.jvmargs=-Xmx${process.env.APK_MEMORY || '1536m'} -XX:MaxMetaspaceSize=768m`,
    '-Dorg.gradle.workers.max=2', '-Dorg.gradle.parallel=false', '-Pkotlin.compiler.execution.strategy=in-process',
  ], { cwd: path.join(root, 'android') });
  const out = path.join(root, 'apk', `avtraders-${variant}-${version}-${versionCode}.apk`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.copyFileSync(path.join(root, 'android', 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk'), out);
  console.log(`\nAPK ready: ${out}`);
}

/** One key signs every version. Without it, phones refuse updates of the app. */
function signingKey() {
  const dir = path.join(root, 'secrets');
  const info = path.join(dir, 'signing-key.json');
  if (!fs.existsSync(info)) {
    const key = { file: path.join(dir, 'avtraders.keystore'), alias: 'avtraders', password: randomBytes(18).toString('base64url') };
    if (fs.existsSync(key.file)) throw new Error('secrets/avtraders.keystore exists but signing-key.json is missing. Restore it from your backup.');
    fs.mkdirSync(dir, { recursive: true });
    execFileSync('keytool', [
      '-genkeypair', '-keystore', key.file, '-alias', key.alias, '-keyalg', 'RSA', '-keysize', '4096', '-validity', '10950',
      '-storepass:env', 'AV_KEY_PASS', '-keypass:env', 'AV_KEY_PASS', '-dname', 'CN=AV Traders Agri Clinic, C=IN',
    ], { env: { ...process.env, AV_KEY_PASS: key.password }, stdio: 'inherit' });
    fs.writeFileSync(info, JSON.stringify({ ...key, file: path.basename(key.file) }, null, 2));
    console.log('Made a new signing key in mobile/secrets. Back up that folder: updates are impossible without it.');
  }
  const key = JSON.parse(fs.readFileSync(info, 'utf8'));
  return { ...key, file: path.join(dir, key.file) };
}
