'use client';

import { RoomScreen } from '@/components/room-screen';
import { useEffect, useState } from 'react';

export default function PlayPage({ params }: { params: Promise<{ id: string }> }) {
  const [id, setId] = useState('');
  const [token, setToken] = useState('');
  useEffect(() => {
    void params.then((value) => {
      setId(value.id);
      setToken(sessionStorage.getItem(`eduplay-token-${value.id}`) ?? '');
    });
  }, [params]);
  if (!id) return null;
  if (!token)
    return (
      <main id="content" className="p-6">
        Hãy{' '}
        <a className="underline" href="/join">
          vào phòng
        </a>{' '}
        bằng mã trước.
      </main>
    );
  return <RoomScreen sessionId={id} role="player" token={token} />;
}
