import { FormEvent, useEffect, useState } from 'react';
import { ApiError, createNotice, listNotices, Notice, pinNotice, User } from './api';
import { formatDate } from './formatDate';

const emptyForm = { title: '', content: '', pinned: true };

// 목록 위의 공지 영역. 작성 · 고정 버튼은 관리자에게만 보인다 (권한 확인은 서버가 한다)
export default function Notices({ user, fail }: { user: User; fail: (e: ApiError) => void }) {
  const admin = user.role === 'ADMIN';
  const [notices, setNotices] = useState<Notice[]>([]);
  const [open, setOpen] = useState<number | null>(null);
  const [form, setForm] = useState(emptyForm);

  const load = () => listNotices().then(setNotices).catch(fail);
  useEffect(() => { load(); }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await createNotice(form);
      setForm(emptyForm);
      load();
    } catch (err) {
      fail(err as ApiError);
    }
  };

  const pin = async (n: Notice) => {
    await pinNotice(n.id, !n.pinned).catch(fail);
    load();
  };

  return (
    <>
      {admin && (
        <form onSubmit={submit} className="card">
          <input placeholder="공지 제목" maxLength={255} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <textarea placeholder="공지 내용" rows={3} maxLength={4000} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} />
          <label><input type="checkbox" checked={form.pinned} onChange={(e) => setForm({ ...form, pinned: e.target.checked })} /> 상단 고정</label>
          <button type="submit">공지 쓰기</button>
        </form>
      )}

      <ul className="list">
        {notices.map((n) => (
          <li key={n.id} className="card notice">
            <button className="title" onClick={() => setOpen(open === n.id ? null : n.id)}>
              [공지] {n.title}{!n.pinned && ' (고정 해제)'}
            </button>
            <span className="meta" title={formatDate(n.createdAt).full}>{formatDate(n.createdAt).short}</span>
            {open === n.id && <div className="body"><p>{n.content}</p></div>}
            {admin && <button className="ghost" onClick={() => pin(n)}>{n.pinned ? '고정 해제' : '고정'}</button>}
          </li>
        ))}
      </ul>
    </>
  );
}
