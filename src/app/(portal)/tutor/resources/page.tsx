'use client';

import React from 'react';
import { ResourcesPageClient } from '@/components/resources/ResourcesPageClient';
import { useAuth } from '@/components/providers/AuthProvider';
import { TutorPermissionNotice } from '@/components/tutor/TutorPermissionNotice';

export default function TutorResourcesPage() {
  const { user, hasTutorPermission } = useAuth();
  if (user?.role === 'tutor' && !hasTutorPermission('tutor.resources.manage')) {
    return <TutorPermissionNotice featureName="Kho tài liệu & bài giảng" />;
  }
  return <ResourcesPageClient />;
}
