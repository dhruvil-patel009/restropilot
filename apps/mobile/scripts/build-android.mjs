import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const mode = process.argv[2] === 'aab' ? 'aab' : 'apk';
const mobileDir = path.resolve(import.meta.dirname, '..');
const androidDir = path.join(mobileDir, 'android');
const releaseDir = path.join(mobileDir, 'release');

const env = { ...process.env };
// Load root .env.local and mobile .env.local so EXPO_PUBLIC_* vars are bundled into release builds
for (const envFile of [
  path.resolve(mobileDir, '..', '..', '.env.local'),
  path.join(mobileDir, '.env.local'),
]) {
  if (fs.existsSync(envFile)) {
    const lines = fs.readFileSync(envFile, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.replace(/^\uFEFF/, '').trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
      if (key && !(key in env)) {
        env[key] = val;
      }
    }
  }
}
if (!env.JAVA_HOME && fs.existsSync('C:\\Program Files\\Java\\jdk-21.0.12.1')) {
  env.JAVA_HOME = 'C:\\Program Files\\Java\\jdk-21.0.12.1';
}
const defaultSdk = path.join(env.LOCALAPPDATA || '', 'Android', 'Sdk');
if (!env.ANDROID_HOME && fs.existsSync(defaultSdk)) {
  env.ANDROID_HOME = defaultSdk;
  env.ANDROID_SDK_ROOT = defaultSdk;
}

if (!fs.existsSync(androidDir)) {
  console.log('Running expo prebuild --platform android...');
  execSync('pnpm exec expo prebuild --platform android --no-install', {
    cwd: mobileDir,
    env,
    stdio: 'inherit',
  });
}

// Ensure local.properties points to ANDROID_HOME
if (env.ANDROID_HOME) {
  const escapedSdk = env.ANDROID_HOME.replace(/\\/g, '\\\\');
  fs.writeFileSync(path.join(androidDir, 'local.properties'), `sdk.dir=${escapedSdk}\n`);
}

// Ensure hermesCommand uses a relative path so spaces in parent directories (e.g. "New folder") don't break cmd /c
const appBuildGradlePath = path.join(androidDir, 'app', 'build.gradle');
if (fs.existsSync(appBuildGradlePath)) {
  const originalGradle = fs.readFileSync(appBuildGradlePath, 'utf8');
  const legacyHermesSdk58 =
    'hermesCommand = new File(["node", "--print", "require.resolve(\'hermes-compiler/package.json\', { paths: [require.resolve(\'react-native/package.json\')] })"].execute(null, rootDir).text.trim()).getParentFile().getAbsolutePath() + "/hermesc/%OS-BIN%/hermesc"';
  const relativeHermesSdk58 =
    'hermesCommand = new File(projectRoot).toPath().relativize(new File(["node", "--print", "require.resolve(\'hermes-compiler/package.json\', { paths: [require.resolve(\'react-native/package.json\')] })"].execute(null, rootDir).text.trim()).getParentFile().toPath()).toString() + File.separator + "hermesc" + File.separator + "%OS-BIN%" + File.separator + "hermesc"';
  if (originalGradle.includes(legacyHermesSdk58)) {
    fs.writeFileSync(appBuildGradlePath, originalGradle.replace(legacyHermesSdk58, relativeHermesSdk58));
  }
  const currentGradle = fs.readFileSync(appBuildGradlePath, 'utf8');
  let patchedGradle = currentGradle;
  if (!patchedGradle.includes('implementation(project(":expo"))')) {
    patchedGradle = patchedGradle.replace(
      'dependencies {\n',
      'dependencies {\n    implementation(project(":expo"))\n'
    );
  }
  if (!patchedGradle.includes('import expo.modules.ExpoModulesPackage;')) {
    patchedGradle += `\ntasks.matching { it.name == "generateAutolinkingPackageList" }.configureEach {\n  doLast {\n    def pkgList = file("\${buildDir}/generated/autolinking/src/main/java/com/facebook/react/PackageList.java")\n    if (pkgList.exists()) {\n      pkgList.text = pkgList.text.replace("import expo.core.ExpoModulesPackage;", "import expo.modules.ExpoModulesPackage;")\n    }\n  }\n}\n`;
  }
  if (patchedGradle !== currentGradle) {
    fs.writeFileSync(appBuildGradlePath, patchedGradle);
  }
}

// Keep CMake .cxx staging directory short on Windows to avoid 260-char MAX_PATH in ninja
const rootBuildGradlePath = path.join(androidDir, 'build.gradle');
if (fs.existsSync(rootBuildGradlePath)) {
  const rootGradle = fs.readFileSync(rootBuildGradlePath, 'utf8');
  if (!rootGradle.includes('rp-cxx')) {
    fs.writeFileSync(
      rootBuildGradlePath,
      rootGradle +
        `\nsubprojects { sub ->\n  sub.plugins.withId("com.android.library") {\n    sub.android.externalNativeBuild.cmake.buildStagingDirectory = new File("C:/x/" + Math.abs(sub.name.hashCode() % 99999))\n    if (sub.name == "react-native-worklets" || sub.name == "react-native-reanimated") {\n      sub.android.defaultConfig.externalNativeBuild.cmake.arguments "-DCMAKE_OBJECT_PATH_MAX=96"\n    }\n    if (sub.name == "react-native-reanimated") {\n      sub.android.defaultConfig.externalNativeBuild.cmake.arguments "-DREACT_NATIVE_DIR=C:/x/rn"\n    }\n    if (sub.name == "expo-modules-core") {\n      sub.android.defaultConfig.externalNativeBuild.cmake.cppFlags "-include", "C:/x/worklets_target.h"\n    }\n  }\n}\n`
    );
  }
}

const isWin = process.platform === 'win32';
const gradlew = isWin ? 'gradlew.bat' : './gradlew';
const gradleTask = mode === 'aab' ? 'bundleRelease' : 'assembleRelease';

console.log(`Running ${gradlew} ${gradleTask}...`);
execSync(`${gradlew} ${gradleTask} --no-daemon`, {
  cwd: androidDir,
  env,
  stdio: 'inherit',
});

fs.mkdirSync(releaseDir, { recursive: true });

if (mode === 'apk') {
  const apkSrc = path.join(androidDir, 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
  const apkDest = path.join(releaseDir, 'RestroPilot-Android-1.0.0.apk');
  if (!fs.existsSync(apkSrc)) {
    throw new Error(`Expected APK not found at ${apkSrc}`);
  }
  fs.copyFileSync(apkSrc, apkDest);
  console.log(`APK generated: ${apkDest}`);
} else {
  const aabSrc = path.join(androidDir, 'app', 'build', 'outputs', 'bundle', 'release', 'app-release.aab');
  const aabDest = path.join(releaseDir, 'RestroPilot-Android-1.0.0.aab');
  if (!fs.existsSync(aabSrc)) {
    throw new Error(`Expected AAB not found at ${aabSrc}`);
  }
  fs.copyFileSync(aabSrc, aabDest);
  console.log(`AAB generated: ${aabDest}`);
}
