import { NextResponse } from 'next/server';
import { CourseRepository } from '@/lib/db/repositories/courses.repository';
import { UsersRepository } from '@/lib/db/repositories/users.repository';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const [courses, tutors, students] = await Promise.all([
      CourseRepository.listAll(),
      UsersRepository.listTutors(),
      UsersRepository.listStudents(),
    ]);

    return NextResponse.json({
      success: true,
      courses,
      tutors,
      stats: {
        coursesCount: courses.length,
        tutorsCount: tutors.length,
        studentsCount: students.length,
      },
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
