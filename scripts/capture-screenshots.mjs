/**
 * README 在线 Demo 截图采集（BETE-34 T32，零新增依赖）。
 * 复用测试用 CDP harness（tests/helpers/cdp-client.mjs）：dev server + headless Chrome，
 * 五个页面各截一张桌面视口（1440×900）PNG 落盘 docs/screenshots/。
 *
 * 运行（仓库根目录）：node scripts/capture-screenshots.mjs
 * 浏览器：本机 Chrome（QA_CHROME_PATH 可覆盖，与测试套件同一约定）。
 * 独立端口 5290，避开浏览器测试套件占用的 5273–5279。
 */
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
// .mjs 无 eslint host globals（仓库惯例）：显式导入 process / console
import process from 'node:process';
import console from 'node:console';
import {
  QaBrowser,
  VIEWPORTS,
  captureScreenshot,
  openShellPage,
  waitFor,
} from '../tests/helpers/cdp-client.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE_URL = 'http://127.0.0.1:5290';
const OUT_DIR = join(root, 'docs', 'screenshots');

const SHOTS = [
  { path: '/', name: 'dashboard.png' },
  { path: '/users', name: 'users.png' },
  { path: '/products', name: 'products.png' },
  { path: '/playground', name: 'playground.png' },
  { path: '/settings', name: 'settings.png' },
];

/** 轮询等待 dev server 就绪。 */
async function waitForServer(url, timeoutMs = 60_000) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    try {
      const res = await globalThis.fetch(url, { signal: globalThis.AbortSignal.timeout(1_000) });
      if (res.ok) return;
    } catch {
      /* 继续轮询 */
    }
    if (Date.now() >= deadline) throw new Error(`dev server 超时未就绪：${url}`);
    await delay(300);
  }
}

async function main() {
  // 直接起 vite（不经 npm 包装层，便于 SIGTERM 干净回收子进程）
  const server = spawn(
    process.execPath,
    [join(root, 'node_modules', 'vite', 'bin', 'vite.js'), '--port', '5290', '--strictPort'],
    { cwd: root, stdio: 'ignore', env: process.env },
  );
  try {
    await waitForServer(`${BASE_URL}/`);
    const browser = await QaBrowser.launch();
    try {
      for (const shot of SHOTS) {
        await openShellPage(browser.session, BASE_URL, shot.path, VIEWPORTS.desktop1440);
        // 等首屏正文渲染（MSW 数据返回后 main 才有实质内容）
        await waitFor(
          () =>
            browser.session.evaluate(
              `(document.querySelector('main')?.innerText.length ?? 0) > 80`,
            ),
          { label: `内容渲染 ${shot.path}` },
        );
        await delay(1_200); // 等 ECharts 入场动画收敛，避免截到中间帧
        const file = await captureScreenshot(browser.session, join(OUT_DIR, shot.name));
        console.log(`captured: ${file}`);
      }
    } finally {
      await browser.close();
    }
  } finally {
    server.kill('SIGTERM');
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
