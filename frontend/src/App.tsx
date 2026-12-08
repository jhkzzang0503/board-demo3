import { FormEvent, useEffect, useState } from 'react';
import { ApiError, createPost, deletePost, listPosts, login, logout, me, PostPage, updatePost, User } from './api';
import { formatDate } from './formatDate';
import Notices from './Notices';

export default function App() {
  // undefined: 로그인 여부 확인 중 · null: 비로그인
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [error, setError] = useState('');

  useEffect(() => {
    me().then(setUser).catch((e: ApiError) => {
      setUser(null);
      if (e.status !== 401) setError(e.message);
    });
  }, []);

  return (
    <main>
      <h1>게시판</h1>
      {user === null && <Login initialError={error} onLogin={(u) => { setError(''); setUser(u); }} />}
      {user && <Board key={user.id} user={user} onSignedOut={() => setUser(null)} />}
    </main>
  );
}

function Login({ initialError, onLogin }: { initialError: string; onLogin: (user: User) => void }) {
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(initialError);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      onLogin(await login(loginId, password));
    } catch (err) {
      setPassword('');
      setError((err as Error).message);
    }
  };

  return (
    <form onSubmit={submit} className="card">
      <input placeholder="아이디" autoComplete="username" maxLength={30} value={loginId} onChange={(e) => setLoginId(e.target.value)} />
      <input type="password" placeholder="비밀번호" autoComplete="current-password" maxLength={72} value={password} onChange={(e) => setPassword(e.target.value)} />
      <button type="submit">로그인</button>
      {error && <p className="error">{error}</p>}
    </form>
  );
}

function Board({ user, onSignedOut }: { user: User; onSignedOut: () => void }) {
  // null: 아직 불러오기 전 (빈 상태 문구를 먼저 보이지 않는다)
  const [result, setResult] = useState<PostPage | null>(null);
  const [keyword, setKeyword] = useState('');
  // 실제로 조회 중인 검색어 · 페이지. 입력 중인 keyword 와 따로 둔다
  const [query, setQuery] = useState({ q: '', page: 0 });
  const [open, setOpen] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ title: '', content: '' });

  // 401 이면 세션이 끝난 것이므로 로그인 화면으로 돌아간다
  const fail = (e: ApiError) => (e.status === 401 ? onSignedOut() : setError(e.message));

  // query 를 새 객체로 바꾸면 다시 불러온다. 늦게 온 이전 응답은 버린다
  useEffect(() => {
    let stale = false;
    listPosts(query.q, query.page)
      .then((r) => {
        if (stale) return;
        // 마지막 글을 지워 페이지가 비면 앞 페이지로
        if (r.items.length === 0 && query.page > 0) setQuery({ ...query, page: query.page - 1 });
        else setResult(r);
      })
      .catch((e: ApiError) => { if (!stale) fail(e); });
    return () => { stale = true; };
  }, [query]);

  const search = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setQuery({ q: keyword.trim(), page: 0 });
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await createPost(form);
      setForm({ title: '', content: '' });
      // 새 글이 보이도록 전체 목록 첫 페이지로
      setKeyword('');
      setQuery({ q: '', page: 0 });
    } catch (err) {
      fail(err as ApiError);
    }
  };

  const remove = async (id: number) => {
    setError('');
    await deletePost(id).catch(fail);
    setQuery((current) => ({ ...current }));
  };

  // 수정 중인 글 (한 번에 하나). null 이면 수정 중이 아니다
  const [editing, setEditing] = useState<{ id: number; title: string; content: string } | null>(null);

  const saveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setError('');
    try {
      await updatePost(editing.id, { title: editing.title, content: editing.content });
      setEditing(null);
      // 보던 검색어 · 페이지 그대로 다시 불러온다
      setQuery((current) => ({ ...current }));
    } catch (err) {
      fail(err as ApiError);
    }
  };

  const signOut = () =>logout().then(onSignedOut).catch(fail);

  // 검색 · 페이지 이동으로 수정 폼이 안 보이면 오류는 위 글쓰기 칸에 보인다
  const editingShown = editing !== null && open === editing.id && result?.items.some((p) => p.id === editing.id);

  return (
    <>
      <div className="user">
        <span>{user.displayName}</span>
        <button type="button" onClick={signOut}>로그아웃</button>
      </div>

      <form onSubmit={submit} className="card">
        <input placeholder="제목" maxLength={255} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <textarea placeholder="내용" rows={3} maxLength={4000} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} />
        <button type="submit">글쓰기</button>
        {error && !editingShown && <p className="error">{error}</p>}
      </form>

      <Notices user={user} fail={fail} />

      <form onSubmit={search} className="search">
        <input type="search" aria-label="검색어" placeholder="제목 · 본문 · 작성자 검색" maxLength={100} value={keyword} onChange={(e) => setKeyword(e.target.value)} />
        <button type="submit">검색</button>
      </form>

      {result?.items.length === 0 && <p className="card empty">{query.q ? '검색 결과가 없습니다' : '글이 없습니다'}</p>}

      <ul className="list">
        {result?.items.map((p) => (
          <li key={p.id} className="card">
            <button className="title" onClick={() => setOpen(open === p.id ? null : p.id)}>{p.title}</button>
            <span className="meta" title={formatDate(p.createdAt).full}>{p.author} · {formatDate(p.createdAt).short}</span>
            {p.updatedAt && (
              <span className="meta" title={formatDate(p.updatedAt).full}> · 수정됨 {formatDate(p.updatedAt).short}</span>
            )}
            {open === p.id && (editing?.id === p.id ? (
              <form onSubmit={saveEdit} className="body">
                <input aria-label="제목" maxLength={255} value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} />
                <textarea aria-label="내용" rows={3} maxLength={4000} value={editing.content} onChange={(e) => setEditing({ ...editing, content: e.target.value })} />
                <button type="submit">저장</button>
                <button type="button" className="ghost" onClick={() => { setEditing(null); setError(''); }}>취소</button>
                {error && <p className="error">{error}</p>}
              </form>
            ) : (
              <div className="body">
                <p>{p.content}</p>
                {p.authorId === user.id && (
                  <>
                    <button className="ghost" onClick={() => { setError(''); setEditing({ id: p.id, title: p.title, content: p.content }); }}>수정</button>
                    <button className="ghost" onClick={() => remove(p.id)}>삭제</button>
                  </>
                )}
              </div>
            ))}
          </li>
        ))}
      </ul>

      {result && result.totalPages > 1 && (
        <nav className="pager">
          <button type="button" disabled={query.page === 0} onClick={() => setQuery({ ...query, page: query.page - 1 })}>이전</button>
          <span>{query.page + 1} / {result.totalPages}</span>
          <button type="button" disabled={query.page + 1 >= result.totalPages} onClick={() => setQuery({ ...query, page: query.page + 1 })}>다음</button>
        </nav>
      )}
    </>
  );
}
