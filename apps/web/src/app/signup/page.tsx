'use client';

import { Topbar } from '@/components/chrome';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { Button } from '@eduplay/ui';
import { useState } from 'react';

export default function SignupPage() {
  const { m } = useI18n();
  const [error, setError] = useState('');
  return (
    <>
      <Topbar />
      <main id="content" className="mx-auto max-w-md px-4">
        <h1 className="serif text-4xl">{m.signup}</h1>
        <form
          className="mt-6 space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            void api('/v1/auth/signup', {
              method: 'POST',
              body: JSON.stringify({
                name: data.get('name'),
                email: data.get('email'),
                password: data.get('password'),
                organizationName: data.get('organizationName'),
              }),
            })
              .then(() => (window.location.href = '/studio'))
              .catch((err: Error) => setError(err.message));
          }}
        >
          <label className="block">
            Tên
            <input className="mt-1 w-full rounded-xl border px-3 py-3" name="name" required />
          </label>
          <label className="block">
            Tên trường / tổ chức
            <input
              className="mt-1 w-full rounded-xl border px-3 py-3"
              name="organizationName"
              required
            />
          </label>
          <label className="block">
            Email
            <input
              className="mt-1 w-full rounded-xl border px-3 py-3"
              name="email"
              type="email"
              required
            />
          </label>
          <label className="block">
            Mật khẩu
            <input
              className="mt-1 w-full rounded-xl border px-3 py-3"
              name="password"
              type="password"
              minLength={8}
              required
            />
          </label>
          {error ? <p className="text-[var(--vermilion)]">{error}</p> : null}
          <Button type="submit">Tạo và vào studio</Button>
        </form>
      </main>
    </>
  );
}
