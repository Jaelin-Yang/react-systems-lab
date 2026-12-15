import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Col, Form, Input, Modal, Row, Select, Switch } from 'antd';
import { QUERY_MOBILE, useMediaQuery } from '@/hooks/useMediaQuery';
import { ROLE_OPTIONS } from './placeholderData';
import type { DemoUser } from './placeholderData';
import { createUserFormSchema } from './userFormSchema';
import type { UserFormValues } from './userFormSchema';
import styles from './UserFormModal.module.less';

interface UserFormModalProps {
  open: boolean;
  /** 编辑目标；null = 新增。 */
  user: DemoUser | null;
  /** 已存在用户名（唯一性校验，排除自身）。 */
  existingUsernames: string[];
  submitting: boolean;
  /** 提交失败信息（保留输入，错误显示在表单内，spec §5.3）。 */
  error: string | null;
  onSubmit: (values: UserFormValues) => void;
  onCancel: () => void;
}

function initialValuesFor(user: DemoUser | null): UserFormValues {
  if (user) {
    return {
      username: user.username,
      email: user.email,
      role: user.role,
      status: user.status === 'active',
      note: user.note,
    };
  }
  return { username: '', email: '', role: 'viewer', status: true, note: '' };
}

/**
 * 用户表单弹窗（新增/编辑，spec §5.3）：双列表单（<768px 单列、宽度
 * calc(100vw - 24px)），RHF + Zod 字段级校验定位到字段；
 * 提交中禁用关闭与确认，失败错误留在弹窗内并保留输入。
 *
 * T16 裁定 3（整体替换）：antd Form 仅作布局（label / 栅格 / 错误展示），
 * 校验全部走 react-hook-form + zodResolver（见 userFormSchema.ts）。
 */
function UserFormModal(props: UserFormModalProps) {
  // key 随新增/编辑目标切换整体重挂载：useForm 的 defaultValues 自首帧即正确，
  // 避免上一次的字段值与校验状态残留（等价迁移前 Form key 的作用）。
  return <UserFormBody key={props.user?.id ?? 'create'} {...props} />;
}

function UserFormBody({
  open,
  user,
  existingUsernames,
  submitting,
  error,
  onSubmit,
  onCancel,
}: UserFormModalProps) {
  const isMobile = useMediaQuery(QUERY_MOBILE);
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<UserFormValues>({
    // resolver 随渲染重建：existingUsernames / 编辑目标变化即刻生效
    //（useForm 每次渲染同步 control._options，实测确认）。
    resolver: zodResolver(
      createUserFormSchema({
        existingUsernames,
        editingUsername: user?.username ?? null,
      }),
    ),
    defaultValues: initialValuesFor(user),
    mode: 'onChange',
  });

  // 同目标重开（key 不变，useForm 实例跨开合存活）：打开时重置到目标默认值，
  // 否则上一次输入/校验错误会残留到下一次打开（等价迁移前 resetFields）。
  useEffect(() => {
    if (open) reset(initialValuesFor(user));
  }, [open, user, reset]);

  const handleOk = (): void => {
    // 校验失败：错误经 zodResolver 写入 formState.errors 展示到字段，onSubmit 不触发。
    void handleSubmit((values) => onSubmit(values))();
  };

  return (
    <Modal
      open={open}
      title={user ? `编辑用户 ${user.username}` : '新增用户'}
      okText="提交"
      cancelText="取消"
      width={isMobile ? 'calc(100vw - 24px)' : 640}
      destroyOnHidden
      confirmLoading={submitting}
      okButtonProps={{ disabled: submitting }}
      cancelButtonProps={{ disabled: submitting }}
      closable={{ disabled: submitting }}
      mask={{ closable: !submitting }}
      keyboard={!submitting}
      onOk={handleOk}
      onCancel={onCancel}
    >
      <Form layout="vertical">
        {error && (
          <p className={styles.formError} role="alert">
            {error}
          </p>
        )}
        <Row gutter={[16, 16]}>
          <Col xs={24} md={12}>
            <Form.Item
              label="用户名"
              required
              validateStatus={errors.username ? 'error' : undefined}
              help={errors.username?.message}
            >
              <Controller
                name="username"
                control={control}
                render={({ field }) => <Input {...field} placeholder="请输入用户名" allowClear />}
              />
            </Form.Item>
          </Col>
          <Col xs={24} md={12}>
            <Form.Item
              label="邮箱"
              required
              validateStatus={errors.email ? 'error' : undefined}
              help={errors.email?.message}
            >
              <Controller
                name="email"
                control={control}
                render={({ field }) => (
                  <Input {...field} placeholder="name@example.com" allowClear />
                )}
              />
            </Form.Item>
          </Col>
          <Col xs={24} md={12}>
            <Form.Item
              label="角色"
              required
              validateStatus={errors.role ? 'error' : undefined}
              help={errors.role?.message}
            >
              <Controller
                name="role"
                control={control}
                render={({ field }) => (
                  <Select {...field} placeholder="请选择角色" options={ROLE_OPTIONS} />
                )}
              />
            </Form.Item>
          </Col>
          <Col xs={24} md={12}>
            <Form.Item label="状态" extra="关闭后该账号将无法登录">
              <Controller
                name="status"
                control={control}
                render={({ field }) => (
                  <Switch
                    checked={field.value}
                    onChange={field.onChange}
                    checkedChildren="正常"
                    unCheckedChildren="禁用"
                  />
                )}
              />
            </Form.Item>
          </Col>
          <Col xs={24}>
            <Form.Item
              label="备注"
              validateStatus={errors.note ? 'error' : undefined}
              help={errors.note?.message}
            >
              <Controller
                name="note"
                control={control}
                render={({ field }) => (
                  <Input.TextArea {...field} rows={3} maxLength={200} placeholder="选填" />
                )}
              />
            </Form.Item>
          </Col>
        </Row>
      </Form>
    </Modal>
  );
}

export default UserFormModal;
export type { UserFormValues };
