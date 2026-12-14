const fs = require('fs');
const path = require('path');

function uiSelectorTag(tag) {
  return `android=new UiSelector().resourceId("${tag}")`;
}

function uiSelectorTextContains(snippet) {
  const safe = snippet.replace(/"/g, '\\"');
  return `android=new UiSelector().textContains("${safe}")`;
}

async function scrollDownScreen(driver) {
  const win = await driver.getWindowRect().catch(() => ({ width: 1080, height: 2200 }));
  await driver.execute('mobile: scrollGesture', {
    left: Math.round(win.width * 0.15),
    top: Math.round(win.height * 0.25),
    width: Math.round(win.width * 0.7),
    height: Math.round(win.height * 0.5),
    direction: 'down',
    percent: 0.75,
  }).catch(() => {});
}

async function scrollUpScreen(driver) {
  const win = await driver.getWindowRect().catch(() => ({ width: 1080, height: 2200 }));
  await driver.execute('mobile: scrollGesture', {
    left: Math.round(win.width * 0.15),
    top: Math.round(win.height * 0.25),
    width: Math.round(win.width * 0.7),
    height: Math.round(win.height * 0.5),
    direction: 'up',
    percent: 0.75,
  }).catch(() => {});
}

async function findBySelector(driver, selector, timeout = 10000) {
  const deadline = Date.now() + timeout;
  let attempts = 0;
  while (Date.now() < deadline) {
    try {
      const el = await driver.$(selector);
      if (await el.isDisplayed()) return el;
    } catch {
      // Retry with bounded scroll
    }
    if (attempts < 4) {
      await scrollDownScreen(driver);
    } else if (attempts < 7) {
      await scrollUpScreen(driver);
    } else {
      await new Promise((r) => setTimeout(r, 400));
    }
    attempts += 1;
  }
  const finalEl = await driver.$(selector);
  await finalEl.waitForDisplayed({ timeout: 1500 });
  return finalEl;
}

async function findByTag(driver, tag, timeout = 10000) {
  return findBySelector(driver, uiSelectorTag(tag), timeout);
}

async function clickElementSafely(driver, el) {
  const elId = await el.elementId;
  try {
    const rect = await driver.getElementRect(elId);
    const x = Math.round(rect.x + rect.width / 2);
    const y = Math.round(rect.y + rect.height / 2);
    await driver.execute('mobile: clickGesture', { x, y });
  } catch {
    await driver.execute('mobile: clickGesture', { elementId: elId });
  }
}

async function clickTag(driver, tag, timeout = 10000) {
  const el = await findByTag(driver, tag, timeout);
  await clickElementSafely(driver, el);
  return el;
}

async function waitTextContains(driver, snippet, timeout = 12000) {
  return findBySelector(driver, uiSelectorTextContains(snippet), timeout);
}

async function clearAndTypeTag(driver, tag, textValue, timeout = 10000) {
  const el = await findByTag(driver, tag, timeout);
  await clickElementSafely(driver, el);
  try {
    await el.clearValue();
  } catch {
    // Compose OutlinedTextField clears directly on setValue
  }
  await el.setValue(String(textValue));
  try {
    if (await driver.isKeyboardShown()) {
      await driver.hideKeyboard();
    }
  } catch {
    // Keyboard already hidden
  }
  return el;
}

async function saveFailureScreenshot(driver, screenshotDir, testId) {
  if (!driver || typeof driver.takeScreenshot !== 'function') return '';
  try {
    fs.mkdirSync(screenshotDir, { recursive: true });
    const outPath = path.join(screenshotDir, `${testId}_failure.png`);
    const b64 = await driver.takeScreenshot();
    fs.writeFileSync(outPath, Buffer.from(b64, 'base64'));
    return path.relative(path.join(screenshotDir, '..'), outPath).replace(/\\/g, '/');
  } catch {
    return '';
  }
}

module.exports = {
  byTag: findByTag,
  clickTag,
  waitTextContains,
  clearAndTypeTag,
  saveFailureScreenshot,
};
