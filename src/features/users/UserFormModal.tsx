import { useEffect } from 'react';
import { Col, Form, Input, Modal, Row, Select, Switch } from 'antd';
import { QUERY_MOBILE, useMediaQuery } from '@/hooks/useMediaQuery';
import { ROLE_OPTIONS } from './placeholderData';
import type { DemoUser, UserRole } from './placeholderData';
import styles from './UserFormModal.module.less';

/** 表单提交值（status 已由 Switch 收敛为布尔）。 */
interface UserFormValues {
  username: string;
  email: string;
  role: UserRole;
  status: boolean;
  note: string;
}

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
 * calc(100vw - 24px)），必填/邮箱/用户名唯一校验定位到字段；
 * 提交中禁用关闭与确认，失败错误留在弹窗内并保留输入。
 */
function UserFormModal({
  open,
  user,
  existingUsernames,
  submitting,
  error,
  onSubmit,
  onCancel,
}: UserFormModalProps) {
  const isMobile = useMediaQuery(QUERY_MOBILE);
  const [form] = Form.useForm<UserFormValues>();

  // 打开时重置到当前目标的 initialValues：form 实例跨弹窗开合存活，
  // 否则上一次输入/校验错误会残留到下一次打开。
  useEffect(() => {
    if (open) {
      form.resetFields();
    }
  }, [open, user, form]);

  const handleOk = (): void => {
    form
      .validateFields()
      .then((values) => onSubmit(values as UserFormValues))
      .catch(() => {
        // 校验失败：错误已由 Form 展示到对应字段，无需额外处理。
      });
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
      {/* key 随目标切换重挂载，避免残留上一次的字段值与校验状态。 */}
      <Form<UserFormValues>
        key={user?.id ?? 'create'}
        form={form}
        layout="vertical"
        initialValues={initialValuesFor(user)}
      >
        {error && (
          <p className={styles.formError} role="alert">
            {error}
          </p>
        )}
        <Row gutter={[16, 16]}>
          <Col xs={24} md={12}>
            <Form.Item
              name="username"
              label="用户名"
              rules={[
                { required: true, message: '请输入用户名' },
                { min: 2, message: '用户名至少 2 个字符' },
                {
                  validator: (_rule: unknown, value: string) => {
                    const trimmed = (value ?? '').trim();
                    if (
                      trimmed &&
                      existingUsernames.some((name) => name === trimmed && name !== user?.username)
                    ) {
                      return Promise.reject(new Error('用户名已存在'));
                    }
                    return Promise.resolve();
                  },
                },
              ]}
            >
              <Input placeholder="请输入用户名" allowClear />
            </Form.Item>
          </Col>
          <Col xs={24} md={12}>
            <Form.Item
              name="email"
              label="邮箱"
              rules={[
                { required: true, message: '请输入邮箱' },
                { type: 'email', message: '邮箱格式不正确' },
              ]}
            >
              <Input placeholder="name@example.com" allowClear />
            </Form.Item>
          </Col>
          <Col xs={24} md={12}>
            <Form.Item name="role" label="角色" rules={[{ required: true, message: '请选择角色' }]}>
              <Select placeholder="请选择角色" options={ROLE_OPTIONS} />
            </Form.Item>
          </Col>
          <Col xs={24} md={12}>
            <Form.Item
              name="status"
              label="状态"
              valuePropName="checked"
              extra="关闭后该账号将无法登录"
            >
              <Switch checkedChildren="正常" unCheckedChildren="禁用" />
            </Form.Item>
          </Col>
          <Col xs={24}>
            <Form.Item name="note" label="备注" rules={[{ max: 200, message: '备注最多 200 字' }]}>
              <Input.TextArea rows={3} maxLength={200} placeholder="选填" />
            </Form.Item>
          </Col>
        </Row>
      </Form>
    </Modal>
  );
}

export default UserFormModal;
export type { UserFormValues };
