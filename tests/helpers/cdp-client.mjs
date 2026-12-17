/**
 * 极简 Chrome DevTools Protocol 客户端（UI-02 QA 测试专用，零新增依赖）。
 * 能力：启动 headless Chrome（DevToolsActivePort 自动发现端口）、新建页面目标、
 * 视口模拟、导航、表达式求值、鼠标/键盘事件、页面截图（失败诊断物）。
 * 仅测试代码，不参与构建与打包。
 */
import { spawn } from 'node:child_process';
import { Buffer } from 'node:buffer';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import process from 'node:process';

const CHROME_BIN =
  process.env.QA_CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

/** 轮询等待条件成立（不用固定 sleep）。 */
export async function waitFor(
  probe,
  { timeoutMs = 30_000, intervalMs = 200, label = 'condition' } = {},
) {
  const deadline = Date.now() + timeoutMs;
  let lastError = null;
  for (;;) {
    try {
      const value = await probe();
      if (value) return value;
    } catch (error) {
      lastError = error;
    }
    if (Date.now() >= deadline) {
      throw new Error(
        `waitFor 超时：${label}${lastError ? `；最后一次错误：${lastError.message}` : ''}`,
      );
    }
    await delay(intervalMs);
  }
}

/** 页面级 CDP 会话：send / evaluate。 */
class CdpSession {
  static async connect(webSocketUrl) {
    const socket = new globalThis.WebSocket(webSocketUrl);
    await new Promise((resolve, reject) => {
      socket.addEventListener('open', resolve, { once: true });
      socket.addEventListener('error', () => reject(new Error('CDP WebSocket 连接失败')), {
        once: true,
      });
    });
    return new CdpSession(socket);
  }

  constructor(socket) {
    this.socket = socket;
    this.nextId = 0;
    this.pending = new Map();
    socket.addEventListener('message', (event) => {
      const message = JSON.parse(String(event.data));
      if (typeof message.id !== 'number') return; // 事件推送一律忽略（本套件全部用轮询）
      const entry = this.pending.get(message.id);
      if (!entry) return;
      this.pending.delete(message.id);
      if (message.error) entry.reject(new Error(message.error.message));
      else entry.resolve(message.result);
    });
  }

  send(method, params = {}) {
    const id = ++this.nextId;
    this.socket.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }

  async evaluate(expression) {
    const result = await this.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (result.exceptionDetails) {
      const detail =
        (result.exceptionDetails.exception && result.exceptionDetails.exception.description) ||
        result.exceptionDetails.text ||
        'unknown';
      throw new Error(`表达式执行失败：${detail} @ ${expression}`);
    }
    return result.result ? result.result.value : undefined;
  }

  close() {
    this.socket.close();
  }
}

/** headless Chrome 生命周期 + 页面会话。 */
export class QaBrowser {
  constructor({ chromeProcess, userDataDir, session }) {
    this.chromeProcess = chromeProcess;
    this.userDataDir = userDataDir;
    this.session = session;
  }

  static async launch({ timeoutMs = 30_000 } = {}) {
    if (!existsSync(CHROME_BIN)) {
      throw new Error(`未找到 Chrome 可执行文件：${CHROME_BIN}（可用 QA_CHROME_PATH 覆盖）`);
    }
    const userDataDir = mkdtempSync(join(tmpdir(), 'rsl-qa-chrome-'));
    const chromeProcess = spawn(
      CHROME_BIN,
      [
        '--headless',
        '--remote-debugging-port=0',
        `--user-data-dir=${userDataDir}`,
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-gpu',
        '--disable-extensions',
        '--hide-scrollbars',
        '--mute-audio',
        '--force-device-scale-factor=1',
        'about:blank',
      ],
      { stdio: 'ignore' },
    );
    try {
      const port = await waitFor(
        () => {
          try {
            const first = readFileSync(join(userDataDir, 'DevToolsActivePort'), 'utf8').split(
              '\n',
            )[0];
            const parsed = Number.parseInt(first, 10);
            return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
          } catch {
            return null;
          }
        },
        { timeoutMs, label: 'DevToolsActivePort 文件' },
      );
      await waitFor(
        async () => (await globalThis.fetch(`http://127.0.0.1:${port}/json/version`)).ok,
        { timeoutMs, label: 'DevTools HTTP 端点' },
      );
      const target = await QaBrowser.createPageTarget(port);
      const session = await CdpSession.connect(target.webSocketDebuggerUrl);
      await session.send('Page.enable');
      await session.send('Runtime.enable');
      return new QaBrowser({ chromeProcess, userDataDir, session });
    } catch (error) {
      chromeProcess.kill('SIGKILL');
      rmSync(userDataDir, { recursive: true, force: true });
      throw error;
    }
  }

  static async createPageTarget(port) {
    const url = `http://127.0.0.1:${port}/json/new?${encodeURIComponent('about:blank')}`;
    let response = await globalThis.fetch(url, { method: 'PUT' });
    if (!response.ok) response = await globalThis.fetch(url); // 兼容旧版 Chrome（GET）
    if (!response.ok) throw new Error(`创建页面目标失败：HTTP ${response.status}`);
    return response.json();
  }

  async close() {
    this.session.close();
    if (this.chromeProcess.exitCode === null) {
      this.chromeProcess.kill('SIGTERM');
      await waitFor(() => this.chromeProcess.exitCode !== null, {
        timeoutMs: 5_000,
        label: 'Chrome 退出',
      }).catch(() => this.chromeProcess.kill('SIGKILL'));
    }
    rmSync(this.userDataDir, { recursive: true, force: true });
  }
}

/**
 * 截取当前页面 PNG 落盘（BETE-33 T28 失败诊断物，AC-3）。
 * 返回写入的绝对路径；父目录不存在则自动创建（test-results/ 已 gitignore）。
 */
export async function captureScreenshot(session, filePath) {
  const { data } = await session.send('Page.captureScreenshot', { format: 'png' });
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, Buffer.from(data, 'base64'));
  return filePath;
}

/** spec §4 四视口。 */
export const VIEWPORTS = {
  desktop1440: { width: 1440, height: 900 },
  laptop1024: { width: 1024, height: 768 },
  tablet768: { width: 768, height: 1024 },
  mobile390: { width: 390, height: 844 },
};

/** Shell 骨架就绪（移动端无常驻 nav，故不校验 nav）。 */
const SHELL_READY =
  `document.readyState === 'complete' && document.querySelector('header') !== null` +
  ` && document.querySelector('main#main') !== null`;

/**
 * 在当前文档打标记：导航/重载会换掉整个文档，标记随之消失。
 * 等「标记已消失 && Shell 就绪」才能保证读到的是新文档，而不是旧文档的残留状态
 * （Page.reload 后旧文档短暂存活，直接查 header 会假阳性——曾导致本套件 3 个用例误判）。
 */
async function markCurrentDocument(session) {
  const marker = `qa-${Date.now()}-${Math.floor(Math.random() * 1e9)}`;
  await session.evaluate(`window.__qaMark = ${JSON.stringify(marker)}; true`);
  return marker;
}

function freshShellReady(session, marker) {
  return session.evaluate(`window.__qaMark !== ${JSON.stringify(marker)} && (${SHELL_READY})`);
}

/** 重载当前页并等到新文档的 Shell + 首屏 h1 就绪（用于折叠持久化等场景）。 */
export async function reloadShell(session) {
  const marker = await markCurrentDocument(session);
  await session.send('Page.reload', { ignoreCache: true });
  await waitFor(() => freshShellReady(session, marker), { label: 'reload 后 Shell 就绪' });
  await waitFor(() => session.evaluate(`document.querySelector('h1') !== null`), {
    label: 'reload 后 h1 就绪',
  });
}

/**
 * 设置视口 → 导航到 path → 清 localStorage → 重载（保证折叠等状态确定）
 * → 等新文档 Shell + 首屏 h1 就绪（几何/样式测量基于稳定 DOM）。
 * 每个用例自建干净状态，用例间不共享可变状态（反 flaky）。
 */
export async function openShellPage(session, baseUrl, path, viewport, { clean = true } = {}) {
  await session.send('Emulation.setDeviceMetricsOverride', {
    width: viewport.width,
    height: viewport.height,
    deviceScaleFactor: 1,
    mobile: false,
  });
  const navMarker = await markCurrentDocument(session);
  await session.send('Page.navigate', { url: `${baseUrl}${path}` });
  await waitFor(() => freshShellReady(session, navMarker), { label: `Shell 就绪 ${path}` });
  if (clean) {
    await session.evaluate('localStorage.clear(); true');
    await reloadShell(session);
  } else {
    await waitFor(() => session.evaluate(`document.querySelector('h1') !== null`), {
      label: `h1 就绪 ${path}`,
    });
  }
  return session;
}
