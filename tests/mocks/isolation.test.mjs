/**
 * BETE-25 / T06 隔离（AC-1 目录就位 + AC-2 零直接 import）。
 *  - src/mocks/{handlers,data,scenarios} 三目录必须存在；
 *  - src/ 下除 mocks 自身与 app/providers/initMsw.ts（唯一授权的 MSW 启动点，
 *    T12 自 main.tsx 迁入 —— main.tsx 现在同样受检）外，
 *    任何 .ts/.tsx 不得 import Mock 数据/handlers/scenarios。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../src');
const MOCKS = path.join(SRC, 'mocks');
/** 唯一授权的 MSW 启动点（T12：自 main.tsx 迁至 providers/initMsw.ts，懒加载 + DEV 判断）。 */
const MSW_BOOTSTRAP = path.join(SRC, 'app', 'providers', 'initMsw.ts');

test('AC-1：handlers / data / scenarios 三目录就位', async () => {
  for (const dir of ['handlers', 'data', 'scenarios']) {
    const info = await stat(path.join(MOCKS, dir));
    assert.ok(info.isDirectory(), `src/mocks/${dir} 应为目录`);
  }
});

/** 递归收集 src/ 下全部 .ts/.tsx（排除 mocks 自身与 MSW 启动点）。 */
async function collectSourceFiles(dir) {
  const files = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'mocks') continue;
      files.push(...(await collectSourceFiles(fullPath)));
    } else if (/\.(ts|tsx)$/.test(entry.name) && fullPath !== MSW_BOOTSTRAP) {
      files.push(fullPath);
    }
  }
  return files;
}

/** 提取 import / 动态 import 的模块标识符。 */
function extractSpecifiers(source) {
  const specifiers = [];
  const re = /(?:from\s+|import\s*\(\s*|import\s+)['"]([^'"]+)['"]/g;
  let match;
  while ((match = re.exec(source)) !== null) specifiers.push(match[1]);
  return specifiers;
}

/** 标识符是否指向 src/mocks（绝对别名或相对路径收敛到 mocks 目录）。 */
function pointsToMocks(specifier, file) {
  if (specifier === '@/mocks' || specifier.startsWith('@/mocks/')) return true;
  if (!specifier.startsWith('.')) return false;
  const resolved = path.resolve(path.dirname(file), specifier);
  return resolved === MOCKS || resolved.startsWith(MOCKS + path.sep);
}

test('AC-2：src/（mocks 除外）零命中直接 import Mock 文件', async () => {
  const files = await collectSourceFiles(SRC);
  assert.ok(files.length > 0, '应至少收集到一个源码文件');

  const violations = [];
  for (const file of files) {
    const source = await readFile(file, 'utf8');
    for (const specifier of extractSpecifiers(source)) {
      if (pointsToMocks(specifier, file)) {
        violations.push(`${path.relative(SRC, file)} → ${specifier}`);
      }
    }
  }
  assert.deepEqual(violations, [], `禁止直接 import mocks：\n${violations.join('\n')}`);
});
