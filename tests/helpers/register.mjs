/**
 * 测试进程入口（--import 挂载）：注册 TSX/CSS 模块加载钩子，
 * 使 node --test 能直接 import src/ 下的 .tsx 组件（零新增依赖）。
 */
import { register } from 'node:module';

register('./tsx-loader.mjs', import.meta.url);
