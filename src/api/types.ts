import type { AxiosRequestConfig } from 'axios';

/** 统一响应信封：Client 解析与 Mock 响应共用的唯一定义（方向 mocks → api）。 */
export interface ApiEnvelope<T> {
  code: string;
  message?: string;
  data: T;
}

/** 信封成功码：2xx 响应中 code 非此值一律按业务错误抛出。 */
export const API_SUCCESS_CODE = 'OK';

/**
 * 请求配置扩展类型：在 AxiosRequestConfig 之上声明本项目扩展项。
 * （T07 只定义扩展点；业务级参数由各调用方按需附加。）
 */
export interface ApiRequestConfig extends AxiosRequestConfig {
  /** 跳过信封解析、原样返回响应体（面向非信封接口）。默认 false。 */
  skipParse?: boolean;
  /** 跳过请求拦截器的 Token 注入（公开接口不需要携带凭证）。默认 false。 */
  skipAuth?: boolean;
}
