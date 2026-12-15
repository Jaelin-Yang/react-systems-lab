/**
 * 模块加载钩子（module customization hooks）：
 *  - 解析 `@/` 别名（对齐 vite.config.ts 的 alias）与无扩展名相对导入；
 *  - .tsx/.ts 用 vite 内置的 oxc 转译（jsx: automatic）；
 *  - .less/.css 以 Proxy stub 替身（CSS Modules 取 key 名作类名）。
 */
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL, URL } from 'node:url';
import { transformWithOxc } from 'vite';

const ROOT = path.resolve(fileURLToPath(new URL('.', import.meta.url)), '../..');
const SRC = path.join(ROOT, 'src');

const RESOLVE_EXTENSIONS = ['', '.tsx', '.ts', '.jsx', '.js', '.mjs', '.json', '.less', '.css'];

async function resolveFile(basePath) {
  for (const ext of RESOLVE_EXTENSIONS) {
    const candidate = basePath + ext;
    try {
      const info = await stat(candidate);
      if (info.isFile()) return candidate;
    } catch {
      // 依次尝试下一个候选扩展名
    }
  }
  // 目录 index 解析（对齐 vite：`./handlers` → `./handlers/index.ts`）
  for (const ext of RESOLVE_EXTENSIONS) {
    const candidate = path.join(basePath, `index${ext}`);
    try {
      const info = await stat(candidate);
      if (info.isFile()) return candidate;
    } catch {
      // 依次尝试下一个候选扩展名
    }
  }
  return null;
}

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('@/')) {
    const file = await resolveFile(path.join(SRC, specifier.slice(2)));
    if (!file) throw new Error(`Cannot resolve alias import "${specifier}"`);
    return { url: pathToFileURL(file).href, shortCircuit: true };
  }

  const isRelative = specifier.startsWith('./') || specifier.startsWith('../');
  if (isRelative && context.parentURL?.startsWith('file:')) {
    const parentDir = path.dirname(fileURLToPath(context.parentURL));
    const file = await resolveFile(path.resolve(parentDir, specifier));
    if (file) return { url: pathToFileURL(file).href, shortCircuit: true };
  }

  return nextResolve(specifier, context);
}

const TRANSFORMABLE = new Set(['.ts', '.tsx']);
const STYLED = new Set(['.less', '.css']);

export async function load(url, context, nextLoad) {
  if (!url.startsWith('file:')) return nextLoad(url, context);

  const filePath = fileURLToPath(url);
  const ext = path.extname(filePath);

  if (TRANSFORMABLE.has(ext) && !filePath.endsWith('.d.ts')) {
    const source = await readFile(filePath, 'utf8');
    const result = await transformWithOxc(source, filePath, {
      lang: ext === '.tsx' ? 'tsx' : 'ts',
      jsx: { runtime: 'automatic' },
    });
    if (result.errors?.length) {
      throw new Error(`Transform failed for ${filePath}: ${JSON.stringify(result.errors)}`);
    }
    return { format: 'module', source: result.code, shortCircuit: true };
  }

  if (STYLED.has(ext)) {
    const source = [
      'const styles = new Proxy({}, {',
      '  get: (_, key) => (typeof key === "string" ? key : undefined),',
      '});',
      'export default styles;',
      '',
    ].join('\n');
    return { format: 'module', source, shortCircuit: true };
  }

  return nextLoad(url, context);
}
