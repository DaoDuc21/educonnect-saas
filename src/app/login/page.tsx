'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { LoginPage } from '@/components/auth/LoginPage';
import { useAuth } from '@/components/providers/AuthProvider';
import { apiClient } from '@/lib/apiClient';

export default function LoginRoutePage() {
  const router = useRouter();
  const { setUser } = useAuth();

  return (
    <LoginPage
      onBackToHome={() => router.push('/')}
      onLoginSuccess={(user, redirectPath) => {
        apiClient.clearCache();
        setUser(user);
        router.replace(redirectPath);
      }}
    />
  );
}
