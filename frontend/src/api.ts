export type User = {
  id: number;
  loginId: string;
  displayName: string;
  role: 'USER' | 'ADMIN';
};

export type Post = {
  id: number;
  title: string;
  content: string;
  author: string;
  authorId: number | null;
  createdAt: string;
  updatedAt: string | null;
};

export type PostPage = {
  items: Post[];
  page: number;
  totalPages: number;
  totalElements: number;
};

export type NewPost = Pick<Post, 'title' | 'content'>;

export class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

const csrfToken = () =>
  document.cookie.split('; ').find((c) => c.startsWith('XSRF-TOKEN='))?.slice('XSRF-TOKEN='.length);

const fetchCsrfToken = () => call<void>('/api/auth/csrf');

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (init?.method && init.method !== 'GET') {
    if (!csrfToken()) await fetchCsrfToken();
    headers['X-XSRF-TOKEN'] = csrfToken() ?? '';
  }
  const res = await fetch(path, { ...init, headers });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new ApiError(res.status, body?.message ?? `요청 실패 (${res.status})`);
  }
  return res.status === 204 ? (undefined as T) : res.json();
}

export const me = () => call<User>('/api/auth/me');

// 로그인 · 로그아웃하면 CSRF 토큰이 바뀌므로 다시 받는다. 실패해도 다음 쓰기 요청 때 받는다.
export const login = async (loginId: string, password: string) => {
  const user = await call<User>('/api/auth/login', { method: 'POST', body: JSON.stringify({ loginId, password }) });
  await fetchCsrfToken().catch(() => {});
  return user;
};
export const logout = async () => {
  await call<void>('/api/auth/logout', { method: 'POST' });
  await fetchCsrfToken().catch(() => {});
};

export const listPosts = (q: string, page: number) =>
  call<PostPage>(`/api/posts?${new URLSearchParams({ q, page: String(page) })}`);
export const createPost = (p: NewPost) => call<Post>('/api/posts', { method: 'POST', body: JSON.stringify(p) });
export const updatePost = (id: number, p: NewPost) =>
  call<Post>(`/api/posts/${id}`, { method: 'PUT', body: JSON.stringify(p) });
export const deletePost =(id: number) => call<void>(`/api/posts/${id}`, { method: 'DELETE' });

export type Notice = {
  id: number;
  title: string;
  content: string;
  pinned: boolean;
  createdAt: string;
};

export const listNotices = () => call<Notice[]>('/api/notices');
export const createNotice = (n: Pick<Notice, 'title' | 'content' | 'pinned'>) =>
  call<Notice>('/api/notices', { method: 'POST', body: JSON.stringify(n) });
export const pinNotice = (id: number, pinned: boolean) =>
  call<Notice>(`/api/notices/${id}/pin`, { method: 'PUT', body: JSON.stringify({ pinned }) });
