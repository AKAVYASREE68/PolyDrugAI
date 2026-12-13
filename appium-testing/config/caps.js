const path = require('path');

const APK_PATH = path.resolve(__dirname, '..', '..', 'android', 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');

const defaultCapabilities = {
  platformName: 'Android',
  'appium:automationName': 'UiAutomator2',
  'appium:deviceName': process.env.ANDROID_DEVICE_NAME || 'Android Device',
  'appium:platformVersion': process.env.ANDROID_PLATFORM_VERSION || '14',
  'appium:appPackage': 'com.polydrugai.app',
  'appium:appActivity': 'com.polydrugai.app.MainActivity',
  'appium:app': APK_PATH,
  'appium:noReset': false,
  'appium:newCommandTimeout': 240,
  'appium:autoGrantPermissions': true,
};

const appiumServerConfig = {
  hostname: process.env.APPIUM_HOST || '127.0.0.1',
  port: parseInt(process.env.APPIUM_PORT || '4723', 10),
  path: '/',
};

const composeScreens = {
  AUTH: 'auth',
  DASHBOARD: 'dashboard',
  PREDICT: 'predict',
  RESULTS: 'results',
  HISTORY: 'history',
};

module.exports = {
  APK_PATH,
  defaultCapabilities,
  appiumServerConfig,
  composeScreens,
};
