'use client';

import { RoomScreen } from '@/components/room-screen';
import { useEffect, useState } from 'react';

export default function HostPage({ params }: { params: Promise<{ id: string }> }) {
  const [id, setId] = useState('');
  useEffect(() => {
    void params.then((value) => setId(value.id));
  }, [params]);
  if (!id) return null;
  return <RoomScreen sessionId={id} role="host" />;
}
