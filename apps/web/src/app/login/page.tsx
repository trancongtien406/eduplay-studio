'use client';

import { Topbar } from '@/components/chrome';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { Button } from '@eduplay/ui';
import Link from 'next/link';
import { useState } from 'react';

export default function LoginPage() {
  const { m } = useI18n();
  const [error, setError] = useState('');
  return (
    <>
      <Topbar />
      <main id="content" className="mx-auto max-w-md px-4">
        <h1 className="serif text-4xl">{m.login}</h1>
        <form
          className="mt-6 space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            void api('/v1/auth/login', {
              method: 'POST',
              body: JSON.stringify({ email: data.get('email'), password: data.get('password') }),
            })
              .then(() => (window.location.href = '/studio'))
              .catch((err: Error) => setError(err.message));
          }}
        >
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
              required
            />
          </label>
          {error ? (
            <p role="alert" className="text-[#7a2618]">
              {error}
            </p>
          ) : null}
          <Button type="submit">{m.login}</Button>
        </form>
        <p className="mt-4 text-sm">
          Chưa có tài khoản? <Link href="/signup">{m.signup}</Link>
        </p>
      </main>
    </>
  );
}
