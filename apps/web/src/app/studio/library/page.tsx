'use client';

import { useEffect } from 'react';

export default function LibraryIndex() {
  useEffect(() => {
    window.location.href = '/studio';
  }, []);
  return null;
}
