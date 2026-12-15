/**
 * BETE-27 T16（AC-4）：用户表单 Zod schema — 校验行为与迁移前 antd 规则逐条对齐。
 *  - 校验失败路径：必填 / 邮箱格式 / 用户名唯一（trim 比较、排除自身）/ 备注 ≤200，
 *    错误文案逐字断言（首条错误与 zodResolver 取值一致）；
 *  - 成功路径：合法值通过，trim 后产出；
 *  - 角色枚举与 ROLE_OPTIONS 运行时全集一致；
 *  - 源码级：UserFormModal 走 RHF + zodResolver，antd rules 校验已移除。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { URL } from 'node:url';
import { createUserFormSchema } from '@/features/users/userFormSchema';
import { ROLE_OPTIONS } from '@/features/users/placeholderData';

const VALID = {
  username: '新用户',
  email: 'new@example.com',
  role: 'viewer',
  status: true,
  note: '',
};

/** 校验并按字段收集错误（每字段取第一条 issue —— 与 zodResolver 行为一致）。 */
function fieldErrors(schema, values) {
  const result = schema.safeParse(values);
  assert.equal(result.success, false, `期望校验失败：${JSON.stringify(values)}`);
  const errors = {};
  for (const issue of result.error.issues) {
    const field = issue.path.join('.');
    if (!(field in errors)) errors[field] = issue.message;
  }
  return errors;
}

test('AC-4: 校验失败 — 必填：空用户名/空邮箱出必填文案（首条错误与迁移前对齐）', () => {
  const schema = createUserFormSchema({ existingUsernames: [] });
  assert.deepEqual(fieldErrors(schema, { ...VALID, username: '' }), {
    username: '请输入用户名',
  });
  assert.deepEqual(fieldErrors(schema, { ...VALID, email: '' }), {
    email: '请输入邮箱',
  });
});

test('AC-4: 校验失败 — 用户名：至少 2 字 / 唯一（trim 比较、编辑排除自身）', () => {
  const schema = createUserFormSchema({
    existingUsernames: ['张三', '李四'],
    editingUsername: '张三',
  });
  assert.deepEqual(fieldErrors(schema, { ...VALID, username: 'a' }), {
    username: '用户名至少 2 个字符',
  });
  assert.deepEqual(fieldErrors(schema, { ...VALID, username: '李四' }), {
    username: '用户名已存在',
  });
  assert.deepEqual(fieldErrors(schema, { ...VALID, username: ' 李四 ' }), {
    username: '用户名已存在',
  });
  assert.equal(
    schema.safeParse({ ...VALID, username: '张三' }).success,
    true,
    '编辑时应排除自身（自己的用户名不算重复）',
  );
});

test('AC-4: 校验失败 — 邮箱格式不正确；备注 >200 字出 200 字文案', () => {
  const schema = createUserFormSchema({ existingUsernames: [] });
  assert.deepEqual(fieldErrors(schema, { ...VALID, email: 'not-an-email' }), {
    email: '邮箱格式不正确',
  });
  assert.deepEqual(fieldErrors(schema, { ...VALID, note: 'x'.repeat(201) }), {
    note: '备注最多 200 字',
  });
  assert.equal(
    schema.safeParse({ ...VALID, note: 'x'.repeat(200) }).success,
    true,
    '200 字应通过（边界含）',
  );
});

test('AC-4: 校验失败 — 角色枚举：非法角色出「请选择角色」，ROLE_OPTIONS 全集通过', () => {
  const schema = createUserFormSchema({ existingUsernames: [] });
  assert.deepEqual(fieldErrors(schema, { ...VALID, role: 'root' }), {
    role: '请选择角色',
  });
  for (const option of ROLE_OPTIONS) {
    assert.equal(
      schema.safeParse({ ...VALID, role: option.value }).success,
      true,
      `角色 ${option.value}（ROLE_OPTIONS 成员）应通过`,
    );
  }
});

test('AC-4: 成功路径 — 合法值通过且 trim 后产出（类型由 z.infer 推导）', () => {
  const schema = createUserFormSchema({ existingUsernames: ['张三'] });
  const result = schema.safeParse({
    username: '  新用户  ',
    email: ' new@example.com ',
    role: 'admin',
    status: false,
    note: '选填备注',
  });
  assert.equal(result.success, true, JSON.stringify(result.error?.issues ?? []));
  assert.deepEqual(
    result.data,
    {
      username: '新用户',
      email: 'new@example.com',
      role: 'admin',
      status: false,
      note: '选填备注',
    },
    '产出应为 trim 后的表单提交值',
  );
});

test('AC-4: UserFormModal 走 RHF + Zod（源码级：useForm/zodResolver 在位，antd rules 校验已移除）', () => {
  const url = new URL('../../src/features/users/UserFormModal.tsx', import.meta.url);
  const source = readFileSync(url, 'utf8');
  assert.match(source, /useForm</, '应使用 react-hook-form 的 useForm');
  assert.match(source, /zodResolver/, '应挂 zodResolver');
  assert.match(source, /Controller/, '字段应经 RHF Controller 绑定');
  assert.ok(!source.includes('Form.useForm'), '不应再用 antd Form.useForm');
  assert.ok(!/rules=\{\[/.test(source), 'Form.Item 不应再挂 rules 校验（校验收敛到 Zod）');
});
