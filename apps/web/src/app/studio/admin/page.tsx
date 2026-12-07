'use client';

import { Topbar } from '@/components/chrome';
import { api } from '@/lib/api';
import { Button } from '@eduplay/ui';
import { useEffect, useState } from 'react';

interface Overview {
  retentionDays: number;
  cartoonAvatars: boolean;
  teachers: { userId: string; name: string; email: string; role: string; status: string }[];
  classes: {
    id: string;
    name: string;
    students: { displayName: string; internalCode: string }[];
  }[];
}

export default function AdminPage() {
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  useEffect(() => {
    void api<Overview>('/v1/admin/overview')
      .then(setData)
      .catch((err: Error) => setError(err.message));
  }, []);
  if (!data) {
    return (
      <>
        <Topbar studio />
        <main id="content" className="p-8">
          <p role="status">{error || 'Đang tải…'}</p>
        </main>
      </>
    );
  }
  return (
    <>
      <Topbar studio />
      <main id="content" className="mx-auto max-w-4xl space-y-6 px-4 pb-16">
        <h1 className="serif text-4xl">Quản trị trường</h1>
        <p className="text-sm">
          Quản lý giáo viên, lớp, thời gian lưu dữ liệu và gói avatar. Không thu thập email học
          sinh.
        </p>
        <section className="rounded-3xl bg-white p-4">
          <h2 className="serif text-2xl">Gói avatar hoạt hình</h2>
          <label className="mt-3 flex items-center gap-2">
            <input
              type="checkbox"
              checked={data.cartoonAvatars}
              onChange={(event) => {
                const cartoon = event.target.checked;
                void api('/v1/auth/avatar-packs', {
                  method: 'PATCH',
                  body: JSON.stringify({ cartoon }),
                }).then(() => setData({ ...data, cartoonAvatars: cartoon }));
              }}
            />
            Cho phép cả trường dùng gói hoạt hình. Giáo viên vẫn tắt được trong từng phòng.
          </label>
        </section>
        <section className="rounded-3xl bg-white p-4">
          <h2 className="serif text-2xl">Lưu dữ liệu</h2>
          <p className="mt-2 text-sm">
            Sau {data.retentionDays} ngày, buổi đã kết thúc được ẩn danh: bí danh thành “Ẩn danh”,
            đáp án thô bị xóa.
          </p>
          <form
            className="mt-3 flex flex-wrap gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              const days = Number(new FormData(event.currentTarget).get('days'));
              void api('/v1/admin/retention', { method: 'PATCH', body: JSON.stringify({ days }) })
                .then(() => setData({ ...data, retentionDays: days }))
                .catch((err: Error) => setError(err.message));
            }}
          >
            <input
              name="days"
              type="number"
              min={7}
              max={3650}
              defaultValue={data.retentionDays}
              className="w-28 rounded-xl border px-3 py-2"
            />
            <Button type="submit">Lưu số ngày</Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() =>
                void api<{ anonymizedSessions: number }>('/v1/admin/retention/apply', {
                  method: 'POST',
                })
                  .then((row) => setNotice(`Đã ẩn danh ${row.anonymizedSessions} buổi`))
                  .catch((err: Error) => setError(err.message))
              }
            >
              Áp dụng ngay
            </Button>
          </form>
        </section>
        <section className="rounded-3xl bg-white p-4">
          <h2 className="serif text-2xl">Giáo viên và đồng tác giả</h2>
          <ul className="mt-2 space-y-1">
            {data.teachers.map((teacher) => (
              <li key={teacher.userId}>
                {teacher.name} · {teacher.email} · {teacher.role}
              </li>
            ))}
          </ul>
          <form
            className="mt-3 grid gap-2 md:grid-cols-2"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              void api('/v1/admin/teachers', {
                method: 'POST',
                body: JSON.stringify({
                  name: form.get('name'),
                  email: form.get('email'),
                  password: form.get('password'),
                  role: form.get('role'),
                }),
              })
                .then(() => api<Overview>('/v1/admin/overview').then(setData))
                .catch((err: Error) => setError(err.message));
            }}
          >
            <input name="name" required placeholder="Tên" className="rounded-xl border px-3 py-2" />
            <input
              name="email"
              type="email"
              required
              placeholder="Email giáo viên"
              className="rounded-xl border px-3 py-2"
            />
            <input
              name="password"
              type="password"
              required
              minLength={8}
              placeholder="Mật khẩu tạm"
              className="rounded-xl border px-3 py-2"
            />
            <select name="role" className="rounded-xl border px-3 py-2">
              <option value="TEACHER">Giáo viên</option>
              <option value="COAUTHOR">Đồng tác giả</option>
            </select>
            <Button type="submit">Thêm vào trường</Button>
          </form>
        </section>
        <section className="rounded-3xl bg-white p-4">
          <h2 className="serif text-2xl">Lớp và mã nội bộ</h2>
          {data.classes.map((room) => (
            <article key={room.id} className="mt-3">
              <h3 className="font-semibold">{room.name}</h3>
              <ul>
                {room.students.map((student) => (
                  <li key={student.internalCode}>
                    {student.displayName} · {student.internalCode}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </section>
        {notice ? <p>{notice}</p> : null}
        {error ? <p className="text-[var(--vermilion)]">{error}</p> : null}
      </main>
    </>
  );
}
