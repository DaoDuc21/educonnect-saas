'use client';

import React from 'react';
import { ChatPageClient } from '@/components/chat/ChatPageClient';
import { useAuth } from '@/components/providers/AuthProvider';
import { TutorPermissionNotice } from '@/components/tutor/TutorPermissionNotice';

export default function TutorMessagesPage() {
  const { user, hasTutorPermission } = useAuth();
  if (user?.role === 'tutor' && !hasTutorPermission('tutor.messages.use')) {
    return <TutorPermissionNotice featureName="Hộp thư trao đổi" />;
  }
  return <ChatPageClient />;
}
