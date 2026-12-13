import type {
  AdminAccount,
  AdmissionsLead,
  AppNotification,
  AttendanceRecord,
  ChatMessage,
  Classroom,
  Conversation,
  Course,
  CourseRegistration,
  CourseResource,
  HomeworkAssignment,
  HomeworkSubmission,
  ParentAccount,
  Quiz,
  QuizSubmission,
  RolePermission,
  ScheduleEvent,
  Student,
  TuitionInvoice,
  Tutor,
  TutorAvailabilitySlot,
  AdminRole,
  UserRole,
} from '@/types';
import {
  mockAdminAccounts,
  mockAttendanceList,
  mockClassrooms,
  mockCoursesCatalog,
  mockPermissionsMatrix,
  mockStudents,
  mockTuitionInvoices,
  mockTutors,
} from '@/data/mockData';
import { normalizePermissionsMatrix } from '@/lib/auth/permissions';
import { mockAdmissionsLeads } from '@/data/mockAdmissions';
import { mockHomeworkAssignments, mockHomeworkSubmissions } from '@/data/mockHomework';
import { mockCourseResources } from '@/data/mockResources';
import { mockQuizzes } from '@/data/mockQuizzes';
import { hashPassword } from '@/lib/auth/password';

export interface StoredUserRecord {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  avatar: string;
  role: UserRole;
  adminRole?: AdminRole;
  title: string;
  phone: string;
  department: string;
  address?: string;
  notes?: string;
  status: 'active' | 'suspended';
  lastLogin: string;
}

export interface StoredSessionRecord {
  id: string;
  userId: string;
  expiresAt: number;
  createdAt: number;
}

export interface MemoryDatabaseState {
  users: StoredUserRecord[];
  sessions: Map<string, StoredSessionRecord>;
  revokedSessions: Set<string>;
  revokedUsersBefore: Map<string, number>;
  permissions: RolePermission[];
  classrooms: Classroom[];
  tutors: Tutor[];
  tutorAvailability: TutorAvailabilitySlot[];
  students: Student[];
  courses: Course[];
  registrations: CourseRegistration[];
  events: ScheduleEvent[];
  attendance: AttendanceRecord[];
  invoices: TuitionInvoice[];
  homework: HomeworkAssignment[];
  homeworkSubmissions: HomeworkSubmission[];
  quizzes: Quiz[];
  quizSubmissions: QuizSubmission[];
  leads: AdmissionsLead[];
  notifications: AppNotification[];
  resources: CourseResource[];
  conversations: Conversation[];
  chatMessages: ChatMessage[];
}

// Pre-computed scrypt hashes matching 02_seed.sql demo passwords
const SEED_USERS: StoredUserRecord[] = [
  {
    id: 'adm-1',
    email: 'dang.pham@educonnect.vn',
    passwordHash: 'scrypt$24b7f5b9488fe89ffb3c9decdb4d2913$6c9ed3213b2f2f0be568c84482f314d2052516eb2ecdf94e53ce0ca57c009d5c7048c17c2961a3c4ddf1b7e677f3ca9929be45714970f4bd5a3271bd6050dcd7',
    name: 'Phạm Hồng Đăng',
    avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&auto=format&fit=crop&q=80',
    role: 'admin',
    adminRole: 'super_admin',
    title: 'Giám Đốc Trung Tâm (Super Admin)',
    phone: '0903 888 999',
    department: 'Ban Giám Đốc',
    status: 'active',
    lastLogin: 'Hôm nay lúc 08:30',
  },
  {
    id: 'adm-2',
    email: 'huong.vu@educonnect.vn',
    passwordHash: 'scrypt$96615279a058679d20b1bcca5c8ebf47$01ac86584a8020d59769752f3592195aa437831df9ac798a4d718bd11497b1440e8aa764e1c27335f3c7de13d6c9d842c64738b715082dc34eadc6b8dacd7813',
    name: 'Vũ Thu Hương',
    avatar: 'https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?w=150&auto=format&fit=crop&q=80',
    role: 'admin',
    adminRole: 'academic_coordinator',
    title: 'Trưởng Ban Học Vụ & Điều Phối',
    phone: '0912 333 444',
    department: 'Phòng Đào Tạo & Học Vụ',
    status: 'active',
    lastLogin: 'Hôm nay lúc 07:15',
  },
  {
    id: 'adm-4',
    email: 'duc.do@educonnect.vn',
    passwordHash: 'scrypt$e72bb9a25127f3a24a5761e751c7d508$a7aa799d9ce787381f7c7784fc41334d98b2410800fb9c54bc60f7cf05630bf3b44c41bf73f8fc8fa738ffe21d01c48348a593db940b955a164f8d0d0c3cd675',
    name: 'Đỗ Minh Đức',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
    role: 'admin',
    adminRole: 'admissions',
    title: 'Chuyên Viên Tư Vấn & Tuyển Sinh',
    phone: '0934 111 222',
    department: 'Phòng Tuyển Sinh & CSKH',
    status: 'active',
    lastLogin: '06/09/2026',
  },
  {
    id: 'tut-1',
    email: 'hoang.tran@educonnect.vn',
    passwordHash: 'scrypt$2e182434b6a64e555c3b4ce1268998a6$108c074216f59dfaa1012a322eb7ec6f3e6cd3525d2df4cc85dcda3cdc08f17c7e25ab4d667492d2eba3cce2bea1f98504287164f4d17d377b7437904735b534',
    name: 'Thầy Trần Huy Hoàng',
    avatar: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=150&auto=format&fit=crop&q=80',
    role: 'tutor',
    title: 'Gia Sư Chuyên Toán & Luyện Thi',
    phone: '0912 345 678',
    department: 'Tổ Toán Học',
    status: 'active',
    lastLogin: 'Hôm nay',
  },
  {
    id: 'tut-2',
    email: 'linh.nguyen@educonnect.vn',
    passwordHash: 'scrypt$2e182434b6a64e555c3b4ce1268998a6$108c074216f59dfaa1012a322eb7ec6f3e6cd3525d2df4cc85dcda3cdc08f17c7e25ab4d667492d2eba3cce2bea1f98504287164f4d17d377b7437904735b534',
    name: 'Cô Nguyễn Thùy Linh',
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
    role: 'tutor',
    title: 'IELTS Academic & Tiếng Anh Học Thuật',
    phone: '0988 765 432',
    department: 'Tổ Ngoại Ngữ',
    status: 'active',
    lastLogin: 'Hôm nay',
  },
  {
    id: 'tut-3',
    email: 'quang.le@educonnect.vn',
    passwordHash: 'scrypt$2e182434b6a64e555c3b4ce1268998a6$108c074216f59dfaa1012a322eb7ec6f3e6cd3525d2df4cc85dcda3cdc08f17c7e25ab4d667492d2eba3cce2bea1f98504287164f4d17d377b7437904735b534',
    name: 'Thầy Lê Anh Quang',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
    role: 'tutor',
    title: 'Thạc Sĩ Vật Lý Ứng Dụng',
    phone: '0903 219 876',
    department: 'Tổ Tự Nhiên',
    status: 'active',
    lastLogin: 'Hôm nay',
  },
  {
    id: 'tut-4',
    email: 'thu.mai@educonnect.vn',
    passwordHash: 'scrypt$2e182434b6a64e555c3b4ce1268998a6$108c074216f59dfaa1012a322eb7ec6f3e6cd3525d2df4cc85dcda3cdc08f17c7e25ab4d667492d2eba3cce2bea1f98504287164f4d17d377b7437904735b534',
    name: 'Cô Mai Phương Thu',
    avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80',
    role: 'tutor',
    title: 'Thạc Sĩ Sư Phạm Ngữ Văn',
    phone: '0934 567 890',
    department: 'Tổ Ngữ Văn',
    status: 'active',
    lastLogin: 'Hôm nay',
  },
  {
    id: 'stu-1',
    email: 'quan.nguyen@educonnect.vn',
    passwordHash: 'scrypt$86565e87742aa4d970ac22540804194e$f9c987dba02c3e33af979523a8dfbeaf1467ca9d627e7a9d15941981a6ce76e47a0eacee33a991e721244e156d3c88bfabed932df001926abf925e684a706fb2',
    name: 'Nguyễn Minh Quân',
    avatar: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=150&auto=format&fit=crop&q=80',
    role: 'student',
    title: 'Học Sinh Lớp 12 Chuyên Tự Nhiên',
    phone: '0909 112 233',
    department: 'Khối 12',
    status: 'active',
    lastLogin: 'Hôm nay',
  },
  {
    id: 'stu-2',
    email: 'an.nguyen@educonnect.vn',
    passwordHash: 'scrypt$86565e87742aa4d970ac22540804194e$f9c987dba02c3e33af979523a8dfbeaf1467ca9d627e7a9d15941981a6ce76e47a0eacee33a991e721244e156d3c88bfabed932df001926abf925e684a706fb2',
    name: 'Nguyễn An (Bé An)',
    avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150&auto=format&fit=crop&q=80',
    role: 'student',
    title: 'Học Sinh Lớp 8 - THCS Giảng Võ',
    phone: '0918 889 900',
    department: 'Khối 8',
    status: 'active',
    lastLogin: 'Hôm nay',
  },
  {
    id: 'par-1',
    email: 'hung.nguyen@educonnect.vn',
    passwordHash: 'scrypt$620f4780df913bdd57979f3b1977b0fa$ead5cc9cbf4dcee1a713a23f69c48053160a43dfc095ea899717ad65ac6e8cfa0e491ab9f03a137aa850ffa43601d5aee3b520548603da977b98ff34d24dbee1',
    name: 'Nguyễn Văn Hùng',
    avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150&auto=format&fit=crop&q=80',
    role: 'parent',
    title: 'Phụ Huynh Em Nguyễn Minh Quân',
    phone: '0909 112 233',
    department: 'Hội Phụ Huynh',
    status: 'active',
    lastLogin: 'Hôm nay',
  },
  {
    id: 'par-2',
    email: 'my.hoang@educonnect.vn',
    passwordHash: 'scrypt$620f4780df913bdd57979f3b1977b0fa$ead5cc9cbf4dcee1a713a23f69c48053160a43dfc095ea899717ad65ac6e8cfa0e491ab9f03a137aa850ffa43601d5aee3b520548603da977b98ff34d24dbee1',
    name: 'Chị Hoàng Thảo My',
    avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&auto=format&fit=crop&q=80',
    role: 'parent',
    title: 'Phụ Huynh Bé Nguyễn An & Minh Thư',
    phone: '0918 889 900',
    department: 'Hội Phụ Huynh',
    status: 'active',
    lastLogin: 'Hôm nay',
  },
  {
    id: 'par-3',
    email: 'tuan.tran@educonnect.vn',
    passwordHash: 'scrypt$620f4780df913bdd57979f3b1977b0fa$ead5cc9cbf4dcee1a713a23f69c48053160a43dfc095ea899717ad65ac6e8cfa0e491ab9f03a137aa850ffa43601d5aee3b520548603da977b98ff34d24dbee1',
    name: 'Anh Trần Quốc Tuấn',
    avatar: '',
    role: 'parent',
    title: 'Phụ Huynh Em Trần Gia Bảo',
    phone: '0977 456 123',
    department: 'Hội Phụ Huynh',
    status: 'active',
    lastLogin: 'Chưa đăng nhập',
  },
  {
    id: 'par-4',
    email: 'lan.pham@educonnect.vn',
    passwordHash: 'scrypt$620f4780df913bdd57979f3b1977b0fa$ead5cc9cbf4dcee1a713a23f69c48053160a43dfc095ea899717ad65ac6e8cfa0e491ab9f03a137aa850ffa43601d5aee3b520548603da977b98ff34d24dbee1',
    name: 'Chị Phạm Thị Lan',
    avatar: '',
    role: 'parent',
    title: 'Phụ Huynh Em Phạm Khánh Linh',
    phone: '0983 221 100',
    department: 'Hội Phụ Huynh',
    status: 'active',
    lastLogin: 'Chưa đăng nhập',
  },
  {
    id: 'par-5',
    email: 'dung.le@educonnect.vn',
    passwordHash: 'scrypt$620f4780df913bdd57979f3b1977b0fa$ead5cc9cbf4dcee1a713a23f69c48053160a43dfc095ea899717ad65ac6e8cfa0e491ab9f03a137aa850ffa43601d5aee3b520548603da977b98ff34d24dbee1',
    name: 'Anh Lê Quang Dũng',
    avatar: '',
    role: 'parent',
    title: 'Phụ Huynh Em Lê Minh Khôi',
    phone: '0966 334 556',
    department: 'Hội Phụ Huynh',
    status: 'active',
    lastLogin: 'Chưa đăng nhập',
  },
];

function buildUnifiedEvents(): ScheduleEvent[] {
  return [
    {
      id: 'ev-1',
      courseId: 'course-1',
      title: 'Toán 12 - Giải Tích Vận Dụng Cao',
      subject: 'math',
      dayOfWeek: 2,
      dateStr: '2026-12-01',
      startTime: '19:30',
      endTime: '21:00',
      startHour: 19.5,
      durationHours: 1.5,
      tutorId: 'tut-1',
      tutorName: 'Thầy Trần Huy Hoàng',
      tutorAvatar: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=150&auto=format&fit=crop&q=80',
      room: 'Phòng A101 (Offline)',
      roomCapacity: 20,
      status: 'confirmed',
      studentIds: ['stu-1', 'stu-4'],
      studentNames: ['Nguyễn Minh Quân', 'Trần Gia Bảo'],
      onlineMeetingUrl: 'https://meet.google.com/edu-math-12a',
      documentUrl: 'https://drive.google.com/file/d/toan12-tichphan',
      description: 'Chuyên đề Tích phân lượng giác và phương pháp đổi biến số nâng cao.',
      slidesData: [
        {
          id: 's1',
          badge: 'Bài 1 • Khởi động',
          title: 'Ôn Tập Bảng Nguyên Hàm Cơ Bản & Đổi Biến Số',
          bullets: [
            'Nhận diện nhanh các dạng đặt t = u(x) với hàm lượng giác và logarit.',
            'Kỹ thuật vi phân dưới dấu tích phân rút gọn 50% thời gian làm bài.',
          ],
        },
        {
          id: 's2',
          badge: 'Bài 2 • Trọng tâm',
          title: 'Tích Phân Từng Phần & Hàm Ẩn Điểm 9+',
          bullets: [
            'Quy tắc Nhất Log - Nhì Đa - Tam Lượng - Tứ Mũ.',
            'Phương pháp chọn hàm phụ triệt tiêu f\'(x) trong các bài toán hàm ẩn THPT QG.',
          ],
        },
      ],
    },
    {
      id: 'ev-2',
      courseId: 'course-2',
      title: 'IELTS Academic Master 7.0+ (Writing & Speaking)',
      subject: 'english',
      dayOfWeek: 1,
      dateStr: '2026-11-30',
      startTime: '18:00',
      endTime: '20:00',
      startHour: 18.0,
      durationHours: 2.0,
      tutorId: 'tut-2',
      tutorName: 'Cô Nguyễn Thùy Linh',
      tutorAvatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
      room: 'Phòng Online Meet (Google Meet Pro)',
      roomCapacity: 40,
      status: 'confirmed',
      studentIds: ['stu-1'],
      studentNames: ['Nguyễn Minh Quân'],
      onlineMeetingUrl: 'https://meet.google.com/edu-ielts-01',
      documentUrl: 'https://drive.google.com/file/d/ielts-writing',
      description: 'Chiến thuật Academic Writing Task 2 & phản xạ Speaking Part 3.',
    },
    {
      id: 'ev-3',
      courseId: 'course-1',
      title: 'Toán 8 - Hình Học & Đại Số Bứt Phá',
      subject: 'math',
      dayOfWeek: 3,
      dateStr: '2026-12-02',
      startTime: '17:30',
      endTime: '19:00',
      startHour: 17.5,
      durationHours: 1.5,
      tutorId: 'tut-1',
      tutorName: 'Thầy Trần Huy Hoàng',
      tutorAvatar: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=150&auto=format&fit=crop&q=80',
      room: 'Phòng VIP 01 (Gia sư 1-1)',
      roomCapacity: 4,
      status: 'confirmed',
      studentIds: ['stu-2'],
      studentNames: ['Nguyễn An (Bé An)'],
      description: 'Định lý Ta-lét và các trường hợp tam giác đồng dạng.',
    },
    {
      id: 'ev-4',
      courseId: 'course-4',
      title: 'Vật Lý 12 - Dao Động Cơ & Sóng',
      subject: 'science',
      dayOfWeek: 3,
      dateStr: '2026-12-02',
      startTime: '15:00',
      endTime: '16:30',
      startHour: 15.0,
      durationHours: 1.5,
      tutorId: 'tut-3',
      tutorName: 'Thầy Lê Anh Quang',
      tutorAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
      room: 'Phòng Lab STEM 1',
      roomCapacity: 16,
      status: 'confirmed',
      studentIds: ['stu-1', 'stu-4'],
      studentNames: ['Nguyễn Minh Quân', 'Trần Gia Bảo'],
      description: 'Phương pháp đường tròn lượng giác trong dao động điều hòa.',
    },
    {
      id: 'ev-5',
      courseId: 'course-5',
      title: 'Ngữ Văn 9 - Nghị Luận Xã Hội Chuyên Sâu',
      subject: 'literature',
      dayOfWeek: 6,
      dateStr: '2026-12-05',
      startTime: '18:30',
      endTime: '20:00',
      startHour: 18.5,
      durationHours: 1.5,
      tutorId: 'tut-4',
      tutorName: 'Cô Mai Phương Thu',
      tutorAvatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80',
      room: 'Phòng Văn B202',
      roomCapacity: 25,
      status: 'confirmed',
      studentIds: ['stu-5'],
      studentNames: ['Lê Bảo Ngọc'],
      description: 'Lập luận phân tích dẫn chứng thời sự đạt điểm 9+.',
    },
    {
      id: 'ev-6',
      courseId: 'course-3',
      title: 'Toán Tư Duy & Cambridge Flyers (Bé Thư)',
      subject: 'english',
      dayOfWeek: 4,
      dateStr: '2026-12-03',
      startTime: '17:30',
      endTime: '19:00',
      startHour: 17.5,
      durationHours: 1.5,
      tutorId: 'tut-2',
      tutorName: 'Cô Nguyễn Thùy Linh',
      tutorAvatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
      room: 'Phòng VIP 02',
      roomCapacity: 6,
      status: 'confirmed',
      studentIds: ['stu-3'],
      studentNames: ['Nguyễn Minh Thư (Bé Thư)'],
      description: 'Luyện kỹ năng Listening & Speaking chuẩn Cambridge Flyers.',
    },
  ];
}

let cachedPlainBootstrapPwd = '';
let cachedPlainBootstrapHash = '';
let warnedInvalidHash = false;
let warnedMissingBootstrap = false;

export function resolveBootstrapAdminHash(): string {
  const envHash = (process.env.ADMIN_PASSWORD_HASH || '').trim();
  if (envHash) {
    if (/^scrypt\$[a-f0-9]+\$[a-f0-9]+$/i.test(envHash)) {
      return envHash;
    }
    if (!warnedInvalidHash) {
      warnedInvalidHash = true;
      console.warn('[Auth Bootstrap] ADMIN_PASSWORD_HASH không đúng định dạng scrypt$salt$hash.');
    }
  }

  const envPlain = (process.env.ADMIN_PASSWORD || '').trim();
  if (envPlain) {
    if (envPlain !== cachedPlainBootstrapPwd || !cachedPlainBootstrapHash) {
      cachedPlainBootstrapPwd = envPlain;
      cachedPlainBootstrapHash = hashPassword(envPlain);
    }
    return cachedPlainBootstrapHash;
  }

  if (
    !warnedMissingBootstrap &&
    process.env.NODE_ENV !== 'test' &&
    process.env.SEED_DEMO_DATA !== 'true'
  ) {
    warnedMissingBootstrap = true;
    console.warn(
      '[Auth Bootstrap] Chưa cấu hình ADMIN_PASSWORD_HASH hoặc ADMIN_PASSWORD trong .env — tài khoản Admin đang tạm khóa đăng nhập.'
    );
  }
  return '';
}

export function buildProductionInitialState(): MemoryDatabaseState {
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@taskeduca.id.vn').trim().toLowerCase();
  const adminName = (process.env.ADMIN_NAME || 'Quản Trị Viên EduConnect').trim();
  const adminPasswordHash = resolveBootstrapAdminHash();

  const defaultOnlineRoom: Classroom = {
    id: 'room-online-1',
    name: 'Phòng Học Trực Tuyến (Google Meet)',
    type: 'online',
    capacity: 30,
    facilities: ['Google Meet', 'Bảng trắng trực tuyến'],
    location: 'Online',
    status: 'active',
  };

  return {
    users: [
      {
        id: 'adm-1',
        email: adminEmail,
        passwordHash: adminPasswordHash,
        name: adminName,
        avatar: '',
        role: 'admin',
        adminRole: 'super_admin',
        title: 'Giám Đốc Trung Tâm (Super Admin)',
        phone: '',
        department: 'Ban Giám Đốc',
        status: 'active',
        lastLogin: 'Chưa đăng nhập',
      },
    ],
    sessions: new Map(),
    revokedSessions: new Set(),
    revokedUsersBefore: new Map(),
    permissions: normalizePermissionsMatrix(mockPermissionsMatrix),
    classrooms: [defaultOnlineRoom],
    tutors: [],
    tutorAvailability: [],
    students: [],
    courses: [],
    registrations: [],
    events: [],
    attendance: [],
    invoices: [],
    homework: [],
    homeworkSubmissions: [],
    quizzes: [],
    quizSubmissions: [],
    leads: [],
    notifications: [],
    resources: [],
    conversations: [],
    chatMessages: [],
  };
}

export function buildInitialState(): MemoryDatabaseState {
  if (process.env.SEED_DEMO_DATA === 'true') {
    return buildDemoInitialState();
  }
  return buildProductionInitialState();
}

function buildDemoInitialState(): MemoryDatabaseState {
  const tutorsCopy: Tutor[] = JSON.parse(JSON.stringify(mockTutors));
  tutorsCopy[0].avatar = 'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=150&auto=format&fit=crop&q=80';

  const coursesCopy: Course[] = JSON.parse(JSON.stringify(mockCoursesCatalog));
  coursesCopy.forEach((c) => {
    if (c.tutorName.includes('Hoàng')) {
      c.tutorAvatar = 'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=150&auto=format&fit=crop&q=80';
    }
  });

  const quizzesCopy: Quiz[] = JSON.parse(JSON.stringify(mockQuizzes));
  // Fix broken courseIds and all-A bias in seed
  if (quizzesCopy[0]) {
    quizzesCopy[0].courseId = 'course-1';
    quizzesCopy[0].courseTitle = coursesCopy[0].title;
    quizzesCopy[0].tutorId = 'tut-1';
    quizzesCopy[0].status = 'published';
    quizzesCopy[0].maxAttempts = 3;
  }
  if (quizzesCopy[1]) {
    quizzesCopy[1].courseId = 'course-2';
    quizzesCopy[1].courseTitle = coursesCopy[1].title;
    quizzesCopy[1].tutorId = 'tut-2';
    quizzesCopy[1].status = 'published';
    quizzesCopy[1].maxAttempts = 3;
  }

  const resourcesCopy: CourseResource[] = JSON.parse(JSON.stringify(mockCourseResources)).map(
    (r: CourseResource) => ({
      ...r,
      uploadedById:
        r.courseId === 'course-1' || r.courseId === 'course-3'
          ? 'tut-1'
          : r.courseId === 'course-2'
          ? 'tut-2'
          : r.courseId === 'course-4'
          ? 'tut-3'
          : 'tut-4',
    })
  );

  const registrations: CourseRegistration[] = [
    {
      id: 'reg-2026-001',
      courseId: 'course-2',
      courseTitle: 'IELTS Academic Master 7.0+ Toàn Diện (4 Kỹ Năng)',
      subject: 'english',
      tutorName: 'Cô Nguyễn Thùy Linh',
      tutorAvatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
      price: 4800000,
      duration: '32 buổi (4 tháng)',
      scheduleDescription: 'Thứ 2 & Thứ 5 (18:00 - 20:00)',
      studentId: 'stu-1',
      studentName: 'Nguyễn Minh Quân',
      studentPhone: '0909 112 233',
      studentEmail: 'quan.nguyen@educonnect.vn',
      grade: 'Lớp 12',
      targetGoal: 'Đạt IELTS 7.5 để nộp hồ sơ xét tuyển ĐH Ngoại Thương',
      selectedSchedule: 'Ca tối: Thứ 2 & Thứ 5 (18:00 - 20:00)',
      learningFormat: 'online',
      confirmedTerms: true,
      centerStatus: 'pending',
      paymentStatus: 'unpaid',
      paymentCode: 'DK-IELTS-7721',
      currentStep: 3,
      createdAt: '2026-12-01 14:30',
    },
    {
      id: 'reg-2026-002',
      courseId: 'course-1',
      courseTitle: 'Toán 12 - Chinh Phục Điểm 9+ THPT Quốc Gia & ĐGNL',
      subject: 'math',
      tutorName: 'Thầy Trần Huy Hoàng',
      tutorAvatar: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=150&auto=format&fit=crop&q=80',
      price: 3200000,
      duration: '24 buổi (3 tháng)',
      scheduleDescription: 'Thứ 3 & Thứ 6 (19:30 - 21:00)',
      studentId: 'stu-4',
      studentName: 'Trần Gia Bảo',
      studentPhone: '0977 456 123',
      studentEmail: 'baotran.student@educonnect.vn',
      grade: 'Lớp 11',
      targetGoal: 'Bứt phá điểm 9.2+ môn Toán thi ĐGNL',
      selectedSchedule: 'Ca tối: Thứ 3 & Thứ 6 (19:30 - 21:00)',
      learningFormat: 'online',
      confirmedTerms: true,
      centerStatus: 'approved',
      approvedAt: '2026-12-01 16:15',
      approvedBy: 'Vũ Thu Hương (Học Vụ)',
      assignedRoom: 'Phòng Online Meet (Google Meet Pro)',
      paymentStatus: 'unpaid',
      paymentCode: 'DK-TOAN12-8812',
      currentStep: 4,
      createdAt: '2026-12-01 11:20',
    },
  ];

  const attendance: AttendanceRecord[] = JSON.parse(JSON.stringify(mockAttendanceList)).filter(
    (a: AttendanceRecord) => a.id !== 'att-4'
  );

  const conversations: Conversation[] = [
    {
      id: 'conv-support',
      title: 'Hỗ Trợ Học Vụ & Điều Phối Trung Tâm',
      type: 'support',
      isPinned: true,
      avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
      participants: [
        {
          userId: 'adm-2',
          name: 'Vũ Thu Hương',
          role: 'admin',
          title: 'Trưởng Ban Học Vụ',
          avatar: 'https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?w=150&auto=format&fit=crop&q=80',
        },
        {
          userId: 'adm-1',
          name: 'Phạm Hồng Đăng',
          role: 'admin',
          title: 'Giám Đốc Trung Tâm',
          avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&auto=format&fit=crop&q=80',
        },
        {
          userId: 'stu-1',
          name: 'Nguyễn Minh Quân',
          role: 'student',
          title: 'Học viên Lớp 12',
          avatar: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=150&auto=format&fit=crop&q=80',
        },
      ],
      lastMessage: 'Trung tâm đã ghi nhận đơn xin chuyển ca học của em và gửi lịch xếp phòng mới.',
      lastMessageTime: '10:15 Hôm nay',
      unreadCount: 1,
      ticketStatus: 'in_progress',
    },
    {
      id: 'conv-toan12',
      title: 'Lớp Toán 12 - Thầy Trần Huy Hoàng',
      type: 'group',
      courseId: 'course-1',
      courseTitle: coursesCopy[0].title,
      isPinned: true,
      pinnedAnnouncement: {
        content: 'Lịch thi thử THPT Quốc Gia môn Toán diễn ra vào 08:00 sáng Chủ Nhật tuần này!',
        pinnedBy: 'Thầy Trần Huy Hoàng',
        pinnedAt: 'Hôm qua lúc 18:30',
      },
      avatar: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=150&auto=format&fit=crop&q=80',
      participants: [
        {
          userId: 'tut-1',
          name: 'Thầy Trần Huy Hoàng',
          role: 'tutor',
          title: 'Gia sư Toán',
          avatar: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=150&auto=format&fit=crop&q=80',
        },
        {
          userId: 'stu-1',
          name: 'Nguyễn Minh Quân',
          role: 'student',
          title: 'Học viên',
          avatar: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=150&auto=format&fit=crop&q=80',
        },
        {
          userId: 'stu-4',
          name: 'Trần Gia Bảo',
          role: 'student',
          title: 'Học viên',
          avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
        },
      ],
      lastMessage: 'Thầy đã gửi link bài giảng chuyên đề Tích phân trên Thư viện nhé!',
      lastMessageTime: '09:30 Hôm nay',
      unreadCount: 2,
    },
    {
      id: 'conv-phuhuynh-an',
      title: 'Trao Đổi Học Tập: Bé Nguyễn An & Minh Thư',
      type: 'direct',
      avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&auto=format&fit=crop&q=80',
      participants: [
        {
          userId: 'adm-2',
          name: 'Vũ Thu Hương',
          role: 'admin',
          title: 'Điều Phối Học Vụ',
          avatar: 'https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?w=150&auto=format&fit=crop&q=80',
        },
        {
          userId: 'par-2',
          name: 'Chị Hoàng Thảo My',
          role: 'parent',
          title: 'Phụ huynh Bé An & Bé Thư',
          avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&auto=format&fit=crop&q=80',
        },
      ],
      lastMessage: 'Bé An tiếp thu rất tốt phần hình học đồng dạng tuần này ạ!',
      lastMessageTime: 'Hôm qua',
      unreadCount: 0,
    },
  ];

  const chatMessages: ChatMessage[] = [
    {
      id: 'msg-sup-1',
      conversationId: 'conv-support',
      senderId: 'stu-1',
      senderName: 'Nguyễn Minh Quân',
      senderRole: 'student',
      senderAvatar: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=150&auto=format&fit=crop&q=80',
      content: 'Em chào cô Hương ạ. Em muốn hỏi lịch thi thử Toán 12 tuần này.',
      timestamp: '09:40',
      isRead: true,
    },
    {
      id: 'msg-sup-2',
      conversationId: 'conv-support',
      senderId: 'adm-2',
      senderName: 'Vũ Thu Hương',
      senderRole: 'admin',
      senderAvatar: 'https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?w=150&auto=format&fit=crop&q=80',
      content: 'Trung tâm đã ghi nhận đơn xin chuyển ca học của em và gửi lịch xếp phòng mới.',
      timestamp: '10:15',
      isRead: false,
    },
    {
      id: 'msg-toan-1',
      conversationId: 'conv-toan12',
      senderId: 'tut-1',
      senderName: 'Thầy Trần Huy Hoàng',
      senderRole: 'tutor',
      senderAvatar: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=150&auto=format&fit=crop&q=80',
      content: 'Thầy đã gửi link bài giảng chuyên đề Tích phân trên Thư viện nhé!',
      timestamp: '09:30',
      attachmentUrl: 'https://drive.google.com/file/d/toan12-tichphan',
      attachmentName: 'Chuyen_De_Tich_Phan_12.pdf',
      isRead: false,
    },
    {
      id: 'msg-an-1',
      conversationId: 'conv-phuhuynh-an',
      senderId: 'adm-2',
      senderName: 'Vũ Thu Hương',
      senderRole: 'admin',
      senderAvatar: 'https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?w=150&auto=format&fit=crop&q=80',
      content: 'Bé An tiếp thu rất tốt phần hình học đồng dạng tuần này ạ!',
      timestamp: '16:20',
      isRead: true,
    },
  ];

  const notifications: AppNotification[] = [
    {
      id: 'notif-admin-1',
      title: 'Yêu cầu cấp tài khoản học sinh mới',
      message: 'Phòng Tuyển sinh yêu cầu cấp tài khoản cho học sinh Trần Gia Bảo.',
      type: 'registration',
      timestamp: '15 phút trước',
      createdAt: new Date(Date.now() - 15 * 60_000).toISOString(),
      isRead: false,
      targetRole: 'admin',
      targetTab: 'admissions-leads',
      entityId: 'lead-1',
    },
    {
      id: 'notif-tutor-1',
      title: 'Học sinh đã nộp bài tập về nhà',
      message: 'Nguyễn Minh Quân đã nộp bài Chuyên đề 03: Tích phân hàm ẩn.',
      type: 'homework',
      timestamp: '25 phút trước',
      createdAt: new Date(Date.now() - 25 * 60_000).toISOString(),
      isRead: false,
      targetRole: 'tutor',
      targetUserId: 'tut-1',
      targetTab: 'homework-management',
      entityId: 'hw-1',
    },
    {
      id: 'notif-student-1',
      title: 'Đề thi khảo sát Toán 12 đang mở',
      message: 'Thầy Trần Huy Hoàng đã mở đề Khảo sát chất lượng Toán 12 (45 phút).',
      type: 'homework',
      timestamp: '1 giờ trước',
      createdAt: new Date(Date.now() - 60 * 60_000).toISOString(),
      isRead: false,
      targetRole: 'student',
      targetUserId: 'stu-1',
      targetTab: 'homework',
      entityId: 'quiz-math-12',
    },
    {
      id: 'notif-parent-1',
      title: 'Bé Nguyễn An đã hoàn thành buổi học Toán 8',
      message: 'Thầy Hoàng nhận xét: Tập trung cao độ, hiểu bài 5/5 sao.',
      type: 'schedule',
      timestamp: '2 giờ trước',
      createdAt: new Date(Date.now() - 120 * 60_000).toISOString(),
      isRead: false,
      targetRole: 'parent',
      targetUserId: 'par-2',
      targetTab: 'progress',
      entityId: 'stu-2',
    },
  ];

  const tutorAvailability: TutorAvailabilitySlot[] = [
    { id: 1, tutorId: 'tut-1', dayOfWeek: 1, slotCode: '19:30-21:00', startTime: '19:30', endTime: '21:00' },
    { id: 2, tutorId: 'tut-1', dayOfWeek: 2, slotCode: '19:30-21:00', startTime: '19:30', endTime: '21:00' },
    { id: 3, tutorId: 'tut-1', dayOfWeek: 3, slotCode: '17:30-19:00', startTime: '17:30', endTime: '19:00' },
    { id: 4, tutorId: 'tut-1', dayOfWeek: 5, slotCode: '19:30-21:00', startTime: '19:30', endTime: '21:00' },
    { id: 5, tutorId: 'tut-2', dayOfWeek: 1, slotCode: '18:00-20:00', startTime: '18:00', endTime: '20:00' },
    { id: 6, tutorId: 'tut-2', dayOfWeek: 4, slotCode: '18:00-20:00', startTime: '18:00', endTime: '20:00' },
    { id: 7, tutorId: 'tut-3', dayOfWeek: 3, slotCode: '15:00-16:30', startTime: '15:00', endTime: '16:30' },
    { id: 8, tutorId: 'tut-4', dayOfWeek: 6, slotCode: '18:30-20:00', startTime: '18:30', endTime: '20:00' },
  ];

  const invoicesCopy: TuitionInvoice[] = JSON.parse(JSON.stringify(mockTuitionInvoices));
  if (invoicesCopy[4]) {
    // Fix stu-5 invoice consistency (stu-5 tuitionStatus: 'paid')
    invoicesCopy[4].status = 'paid';
    invoicesCopy[4].paymentDate = '2026-11-29';
  }

  return {
    users: JSON.parse(JSON.stringify(SEED_USERS)),
    sessions: new Map(),
    revokedSessions: new Set(),
    revokedUsersBefore: new Map(),
    permissions: normalizePermissionsMatrix(mockPermissionsMatrix),
    classrooms: JSON.parse(JSON.stringify(mockClassrooms)),
    tutors: enrichTutorsWithUsers(tutorsCopy, SEED_USERS),
    tutorAvailability,
    students: enrichStudentsWithUsers(JSON.parse(JSON.stringify(mockStudents)), SEED_USERS),
    courses: coursesCopy,
    registrations,
    events: buildUnifiedEvents(),
    attendance,
    invoices: invoicesCopy,
    homework: JSON.parse(JSON.stringify(mockHomeworkAssignments)),
    homeworkSubmissions: JSON.parse(JSON.stringify(mockHomeworkSubmissions)),
    quizzes: quizzesCopy,
    quizSubmissions: [],
    leads: JSON.parse(JSON.stringify(mockAdmissionsLeads)),
    notifications,
    resources: resourcesCopy,
    conversations,
    chatMessages,
  };
}

const globalForMem = globalThis as unknown as {
  __educonnectMemoryDb?: MemoryDatabaseState;
  __educonnectSyncHydrateHook?: () => void;
  __educonnectResetRevisionHook?: () => void;
};

export function getMemoryStore(): MemoryDatabaseState {
  if (!globalForMem.__educonnectMemoryDb) {
    globalForMem.__educonnectMemoryDb = buildInitialState();
    globalForMem.__educonnectSyncHydrateHook?.();
  }
  return globalForMem.__educonnectMemoryDb;
}

export function replaceMemoryStoreState(nextState: MemoryDatabaseState): MemoryDatabaseState {
  globalForMem.__educonnectMemoryDb = nextState;
  return globalForMem.__educonnectMemoryDb;
}

export function resetMemoryStore(): MemoryDatabaseState {
  globalForMem.__educonnectMemoryDb = buildInitialState();
  globalForMem.__educonnectResetRevisionHook?.();
  return globalForMem.__educonnectMemoryDb;
}

export function toAdminAccounts(users: StoredUserRecord[]): AdminAccount[] {
  return users
    .filter((u) => u.role === 'admin')
    .map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      avatar: u.avatar,
      role: u.adminRole || 'admissions',
      title: u.title,
      department: u.department,
      status: u.status,
      lastLogin: u.lastLogin,
      phone: u.phone,
    }));
}

export function enrichTutorsWithUsers(tutors: Tutor[], users: StoredUserRecord[]): Tutor[] {
  const userMap = new Map(users.map((u) => [u.id, u]));
  return tutors.map((t) => {
    const u = userMap.get(t.id);
    return {
      ...t,
      tutorType: t.tutorType || 'instructor',
      status: t.status || u?.status || 'active',
      lastLogin: t.lastLogin || u?.lastLogin || 'Chưa đăng nhập',
      department: t.department ?? u?.department ?? '',
      email: t.email || u?.email || '',
      phone: t.phone ?? u?.phone ?? '',
      avatar: t.avatar !== undefined ? t.avatar : u?.avatar || '',
    };
  });
}

export function enrichStudentsWithUsers(students: Student[], users: StoredUserRecord[]): Student[] {
  const userMap = new Map(users.map((u) => [u.id, u]));
  return students.map((s) => {
    const u = userMap.get(s.id);
    return {
      ...s,
      email: s.email || u?.email || '',
      accountStatus: s.accountStatus || u?.status || (s.status === 'suspended' ? 'suspended' : 'active'),
      lastLogin: s.lastLogin || u?.lastLogin || 'Chưa đăng nhập',
    };
  });
}

export function toParentAccounts(users: StoredUserRecord[], students: Student[]): ParentAccount[] {
  const childrenByParent = new Map<string, Student[]>();
  for (const stu of students) {
    if (!stu.parentId) continue;
    const list = childrenByParent.get(stu.parentId) || [];
    list.push(stu);
    childrenByParent.set(stu.parentId, list);
  }

  return users
    .filter((u) => u.role === 'parent')
    .map((u) => {
      const children = childrenByParent.get(u.id) || [];
      return {
        id: u.id,
        name: u.name,
        email: u.email,
        phone: u.phone || '',
        avatar: u.avatar || '',
        title: u.title || '',
        status: u.status,
        lastLogin: u.lastLogin || 'Chưa đăng nhập',
        childrenIds: children.map((c) => c.id),
        childrenNames: children.map((c) => c.name),
        address: u.address || '',
        notes: u.notes || '',
      };
    });
}
