'use client';

import { RoomScreen } from '@/components/room-screen';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Suspense } from 'react';

function Display({ id }: { id: string }) {
  const params = useSearchParams();
  const token = params.get('token') ?? '';
  if (!token)
    return (
      <main id="content" className="p-8">
        Thiếu token màn chiếu.
      </main>
    );
  return <RoomScreen sessionId={id} role="display" token={token} />;
}

export default function DisplayPage({ params }: { params: Promise<{ id: string }> }) {
  const [id, setId] = useState('');
  useEffect(() => {
    void params.then((value) => setId(value.id));
  }, [params]);
  if (!id) return null;
  return (
    <Suspense fallback={<p className="bg-[var(--ink)] p-8 text-white">…</p>}>
      <Display id={id} />
    </Suspense>
  );
}
