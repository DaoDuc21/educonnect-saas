import React from 'react';
import { CourseRepository } from '@/lib/db/repositories/courses.repository';
import { UsersRepository } from '@/lib/db/repositories/users.repository';
import { PublicLandingClient } from '@/components/public/PublicLandingClient';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [courses, tutors] = await Promise.all([
    CourseRepository.listAll(),
    UsersRepository.listTutors(),
  ]);

  return <PublicLandingClient initialCourses={courses} initialTutors={tutors} />;
}
