/**
 * T14 / AC-3：UI-08 偏好全局 store（Zustand + persist）。
 *
 * Zustand vs TanStack Query 分工（CLAUDE.md 规则 13）：
 * - 本 store 只放「客户端 UI 偏好」——主题占位值 / 侧栏折叠 / 表格密度这类
 *   刷新要恢复的轻量客户端状态；
 * - 服务端数据（列表、详情、提交回包）一律走 TanStack Query（`src/api` +
 *   `features/<name>/hooks/queries.ts`），不写入本 store，反向亦然
 *   （`tests/integration/prefsStore.test.mjs` 双向 grep 断言）。
 *
 * 持久化（spec 裁定 2：三键直接读写在 src/ 清零，本任务内迁移完毕）：
 * - 仍是三个 legacy 纯字符串键 —— persist 快照由 StateStorage 适配器拆写 /
 *   聚合读回三键，键名与值格式与迁移前逐字节一致（ui-regression 浏览器断言依赖），
 *   直接 localStorage 读写只存在于本文件；
 * - 未设置 / 非法值：sidebar → null（ShellLayout 以 `?? isTablet` 回落断点默认），
 *   theme → 'light'，density → 'default'；「恢复默认」写回 'false'/'light'/'default'
 *   （出厂基准 DEFAULT_PREFS）；
 * - 隐私模式 / SSR：读写 try/catch 静默降级，仅内存生效。
 */
import { create } from 'zustand';
import { persist, type PersistStorage } from 'zustand/middleware';

/** 主题模式：本范围仅浅色主题（深色 Disabled·规划中），跟随系统仅记录偏好（裁定 4：值恢复，无视觉切换）。 */
export type ThemeMode = 'light' | 'system';

/** 表格密度：映射 antd Table size（紧凑 small / 默认 middle / 宽松 large）。 */
export type TableDensity = 'compact' | 'default' | 'cozy';

/** 设置页视图形状（sidebarCollapsed 必为布尔；store 内部用 null 表「未设置」）。 */
export interface SettingsPrefs {
  /** 默认折叠侧栏（经共享 store 即时作用于当前 Shell，刷新/新会话按持久化值恢复 —— 裁定 7）。 */
  sidebarCollapsed: boolean;
  /** 主题模式。 */
  themeMode: ThemeMode;
  /** 表格密度。 */
  tableDensity: TableDensity;
}

/** 存储键（全部以 rsl: 前缀集中管理；直接读写仅限本文件）。 */
export const SIDEBAR_COLLAPSED_KEY = 'rsl:sidebar-collapsed';
export const THEME_MODE_KEY = 'rsl:theme-mode';
export const TABLE_DENSITY_KEY = 'rsl:table-density';

/** 出厂默认值（「恢复默认」的基准）。 */
export const DEFAULT_PREFS: Readonly<SettingsPrefs> = Object.freeze({
  sidebarCollapsed: false,
  themeMode: 'light',
  tableDensity: 'default',
});

/** 持久化快照（persist partialize 的形状；sidebar null = 未设置）。 */
interface PrefsSnapshot {
  sidebarCollapsed: boolean | null;
  themeMode: ThemeMode;
  tableDensity: TableDensity;
}

/** 未设置 / 非法值的回落快照（初始态；与出厂基准的差别仅在 sidebar 为 null）。 */
const UNSET_SNAPSHOT: PrefsSnapshot = {
  sidebarCollapsed: null,
  themeMode: DEFAULT_PREFS.themeMode,
  tableDensity: DEFAULT_PREFS.tableDensity,
};

/**
 * 类型收窄 + 非法值回落（persist merge 的最后一道防线，导出供单测直驱）：
 * 非对象 / 字段类型错 / 枚举越界 → 对应回落 UNSET_SNAPSHOT。
 */
export function sanitizePrefsSnapshot(raw: unknown): PrefsSnapshot {
  if (typeof raw !== 'object' || raw === null) return { ...UNSET_SNAPSHOT };
  const record = raw as Record<string, unknown>;
  return {
    sidebarCollapsed: typeof record.sidebarCollapsed === 'boolean' ? record.sidebarCollapsed : null,
    themeMode:
      record.themeMode === 'light' || record.themeMode === 'system'
        ? record.themeMode
        : UNSET_SNAPSHOT.themeMode,
    tableDensity:
      record.tableDensity === 'compact' ||
      record.tableDensity === 'default' ||
      record.tableDensity === 'cozy'
        ? record.tableDensity
        : UNSET_SNAPSHOT.tableDensity,
  };
}

/** 存储不可用（隐私模式 / SSR）时返回 null，按未设置降级。 */
function readKey(key: string): string | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeKey(key: string, value: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
  } catch {
    // 存储写入失败时静默降级：偏好仅在当前会话内存中保持。
  }
}

/** 聚合读三 legacy 键 → 类型化快照（字符串 → 枚举/布尔的收窄边界）。 */
function readSnapshot(): PrefsSnapshot {
  const sidebarRaw = readKey(SIDEBAR_COLLAPSED_KEY);
  return sanitizePrefsSnapshot({
    sidebarCollapsed: sidebarRaw === 'true' ? true : sidebarRaw === 'false' ? false : null,
    themeMode: readKey(THEME_MODE_KEY),
    tableDensity: readKey(TABLE_DENSITY_KEY),
  });
}

/**
 * 三 legacy 键 ↔ 单份 persist 快照的适配器（裁定 2 的落点）：
 * - getItem：聚合读三键并收窄类型，非法 / 缺失按 UNSET_SNAPSHOT 回落；
 * - setItem：只写快照中出现的字段；sidebar 为 null（未设置）跳过写，
 *   绝不落 'null' 字面量 —— 保持「键缺失」语义（ShellLayout `?? isTablet`）；
 * - name 参数被忽略：不落第四个 blob 键，避免双数据源。
 */
const prefsStorage: PersistStorage<PrefsSnapshot> = {
  getItem: () => {
    try {
      return { state: readSnapshot(), version: 0 };
    } catch {
      return null;
    }
  },
  setItem: (_name, value) => {
    try {
      const snapshot = sanitizePrefsSnapshot(value.state);
      if (snapshot.sidebarCollapsed !== null) {
        writeKey(SIDEBAR_COLLAPSED_KEY, String(snapshot.sidebarCollapsed));
      }
      writeKey(THEME_MODE_KEY, snapshot.themeMode);
      writeKey(TABLE_DENSITY_KEY, snapshot.tableDensity);
    } catch {
      // 快照解析失败：跳过本轮持久化（内存态不受影响）。
    }
  },
  removeItem: () => {
    // 本 store 无 remove 语义：「恢复默认」写回出厂值，不删键。
  },
};

export interface PrefsState extends PrefsSnapshot {
  setSidebarCollapsed: (sidebarCollapsed: boolean) => void;
  setThemeMode: (themeMode: ThemeMode) => void;
  setTableDensity: (tableDensity: TableDensity) => void;
  /** 恢复默认：三键写回出厂值（'false' / 'light' / 'default'）。 */
  resetPrefs: () => void;
}

export const usePrefsStore = create<PrefsState>()(
  persist(
    (set) => ({
      ...UNSET_SNAPSHOT,
      setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
      setThemeMode: (themeMode) => set({ themeMode }),
      setTableDensity: (tableDensity) => set({ tableDensity }),
      resetPrefs: () => set({ ...DEFAULT_PREFS }),
    }),
    {
      // 逻辑名：适配器忽略它，不落这个键 —— 实际持久化是三个 rsl: legacy 键。
      name: 'rsl:prefs',
      storage: prefsStorage,
      partialize: (state): PrefsSnapshot => ({
        sidebarCollapsed: state.sidebarCollapsed,
        themeMode: state.themeMode,
        tableDensity: state.tableDensity,
      }),
      // 持久化值一律经 sanitize（含 getItem 未命中的 undefined 分支）再并入当前态。
      merge: (persistedState, currentState) => ({
        ...currentState,
        ...sanitizePrefsSnapshot(persistedState),
      }),
    },
  ),
);
