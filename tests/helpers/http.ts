import axios, { AxiosInstance } from 'axios';
import { baseUrl } from './config';

export type ApiVersion = 'v1' | 'v2';
export type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';

export interface ApiResponse<T = any> {
  status: number;
  data: T;
  headers: Record<string, string>;
  /** Raw `set-cookie` header values (axios exposes an array). */
  setCookie: string[];
}

export interface RequestOptions {
  token?: string;
  data?: unknown;
  params?: Record<string, unknown>;
  headers?: Record<string, string>;
}

/** HTTP client that never throws on an HTTP error status: tests assert the status themselves. */
export function client(version: ApiVersion | 'root'): AxiosInstance {
  return axios.create({
    baseURL: version === 'root' ? baseUrl() : `${baseUrl()}/api/${version}`,
    timeout: 30000,
    validateStatus: () => true,
  });
}

function normalise(res: { status: number; data: any; headers: Record<string, any> }): ApiResponse {
  const headers: Record<string, string> = {};
  let setCookie: string[] = [];
  for (const [k, v] of Object.entries(res.headers)) {
    if (k.toLowerCase() === 'set-cookie') setCookie = Array.isArray(v) ? v.map(String) : [String(v)];
    headers[k.toLowerCase()] = Array.isArray(v) ? v.join(', ') : String(v);
  }
  return { status: res.status, data: res.data, headers, setCookie };
}

/** General request: authorisation header only when a token is given, optional extra headers and query parameters. */
export async function request<T = any>(version: ApiVersion | 'root', method: Method, url: string, opts: RequestOptions = {}): Promise<ApiResponse<T>> {
  const headers: Record<string, string> = { ...(opts.headers ?? {}) };
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
  // The API answers 415 to a body-less POST, PUT or PATCH: an empty JSON object is sent instead.
  const data = opts.data === undefined && ['post', 'put', 'patch'].includes(method) ? {} : opts.data;
  const res = await client(version).request({ method, url, data, params: opts.params, headers });
  return normalise(res) as ApiResponse<T>;
}

/** Shortcut kept for the services: positional token, body and query parameters. */
export function call<T = any>(
  version: ApiVersion,
  method: Method,
  url: string,
  token?: string,
  data?: unknown,
  params?: Record<string, unknown>,
): Promise<ApiResponse<T>> {
  return request<T>(version, method, url, { token, data, params });
}

/** Multipart upload (CSV and export import): one file field plus an optional JSON `config` field. */
export async function upload<T = any>(
  version: ApiVersion,
  method: 'put' | 'post',
  url: string,
  token: string,
  file: { field: string; name: string; content: Buffer | string },
  config?: unknown,
): Promise<ApiResponse<T>> {
  const form = new FormData();
  if (config !== undefined) form.append('config', JSON.stringify(config));
  form.append(file.field, new Blob([new Uint8Array(typeof file.content === 'string' ? Buffer.from(file.content) : file.content)]), file.name);
  const res = await client(version).request({ method, url, data: form, headers: { Authorization: `Bearer ${token}` } });
  return normalise(res) as ApiResponse<T>;
}
