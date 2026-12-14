const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const APK_PATH = path.resolve(
  __dirname,
  '..',
  '..',
  'android',
  'app',
  'build',
  'outputs',
  'apk',
  'debug',
  'app-debug.apk',
);

const APP_PACKAGE = 'com.polydrugai.app';
const APP_ACTIVITY = 'com.polydrugai.app.MainActivity';

function resolveAdbExe() {
  const candidates = [];
  if (process.env.ANDROID_HOME) {
    candidates.push(path.join(process.env.ANDROID_HOME, 'platform-tools', process.platform === 'win32' ? 'adb.exe' : 'adb'));
  }
  if (process.env.ANDROID_SDK_ROOT) {
    candidates.push(path.join(process.env.ANDROID_SDK_ROOT, 'platform-tools', process.platform === 'win32' ? 'adb.exe' : 'adb'));
  }
  if (process.platform === 'win32' && process.env.LOCALAPPDATA) {
    candidates.push(path.join(process.env.LOCALAPPDATA, 'Android', 'Sdk', 'platform-tools', 'adb.exe'));
  }
  for (const cand of candidates) {
    if (fs.existsSync(cand)) return cand;
  }
  return 'adb';
}

function getApkDetails() {
  if (!fs.existsSync(APK_PATH)) {
    return { exists: false, path: APK_PATH, sizeBytes: 0, modifiedUtc: 'N/A' };
  }
  const st = fs.statSync(APK_PATH);
  return {
    exists: st.size > 0,
    path: APK_PATH,
    sizeBytes: st.size,
    sizeMb: (st.size / (1024 * 1024)).toFixed(2),
    modifiedUtc: st.mtime.toISOString(),
  };
}

function detectConnectedDevice(adbExe) {
  try {
    const out = execFileSync(adbExe, ['devices'], { encoding: 'utf-8', timeout: 10000 });
    const online = out
      .split(/\r?\n/)
      .slice(1)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('*') && /\bdevice$/.test(l));
    if (online.length === 0) {
      return {
        ready: false,
        adbAvailable: true,
        udid: null,
        detail: 'adb devices: 0 connected',
        deviceInfo: {},
      };
    }
    const targetUdid = process.env.ANDROID_UDID || online[0].split(/\s+/)[0];
    const prop = (name) => {
      try {
        return execFileSync(adbExe, ['-s', targetUdid, 'shell', 'getprop', name], {
          encoding: 'utf-8',
          timeout: 5000,
        }).trim();
      } catch {
        return 'unknown';
      }
    };
    const model = prop('ro.product.model');
    const release = prop('ro.build.version.release');
    const sdk = prop('ro.build.version.sdk');
    return {
      ready: true,
      adbAvailable: true,
      udid: targetUdid,
      detail: `Connected ${targetUdid} (${model}, Android ${release} / API ${sdk})`,
      deviceInfo: { udid: targetUdid, model, androidVersion: release, apiLevel: sdk },
    };
  } catch (err) {
    return {
      ready: false,
      adbAvailable: false,
      udid: null,
      detail: `adb unavailable (${err.message})`,
      deviceInfo: {},
    };
  }
}

function buildCapabilities({ udid = null, platformVersion = '14' } = {}) {
  const caps = {
    platformName: 'Android',
    'appium:automationName': 'UiAutomator2',
    'appium:deviceName': process.env.ANDROID_DEVICE_NAME || udid || 'Android Emulator',
    'appium:platformVersion': process.env.ANDROID_PLATFORM_VERSION || platformVersion || '14',
    'appium:appPackage': APP_PACKAGE,
    'appium:appActivity': APP_ACTIVITY,
    'appium:app': APK_PATH,
    'appium:noReset': false,
    'appium:fullReset': false,
    'appium:newCommandTimeout': 240,
    'appium:autoGrantPermissions': true,
    'appium:adbExecTimeout': 60000,
    'appium:uiautomator2ServerInstallTimeout': 90000,
    'appium:uiautomator2ServerLaunchTimeout': 90000,
    'appium:disableIdLocatorAutocompletion': true,
    'appium:disableWindowAnimation': true,
  };
  if (udid) {
    caps['appium:udid'] = udid;
  }
  return caps;
}

const defaultCapabilities = buildCapabilities();

const appiumServerConfig = {
  hostname: process.env.APPIUM_HOST || '127.0.0.1',
  port: parseInt(process.env.APPIUM_PORT || '4723', 10),
  path: '/',
  logLevel: process.env.WDIO_LOG_LEVEL || 'error',
  connectionRetryCount: 0,
  connectionRetryTimeout: 120000,
};

module.exports = {
  APK_PATH,
  APP_PACKAGE,
  APP_ACTIVITY,
  resolveAdbExe,
  getApkDetails,
  detectConnectedDevice,
  buildCapabilities,
  defaultCapabilities,
  appiumServerConfig,
};
