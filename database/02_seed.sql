-- ============================================================================
-- EDUCONNECT SAAS - PRODUCTION INITIAL SEED DATA (UNIFIED IDs & SCRYPT HASHES)
-- ============================================================================

-- 1. USERS & ACCOUNTS (Unified IDs: adm-*, tut-*, par-*, stu-*)
INSERT INTO users (id, email, password_hash, full_name, avatar_url, role, admin_role, title, phone, department, status)
VALUES
('adm-1', 'dang.pham@educonnect.vn', 'scrypt$24b7f5b9488fe89ffb3c9decdb4d2913$6c9ed3213b2f2f0be568c84482f314d2052516eb2ecdf94e53ce0ca57c009d5c7048c17c2961a3c4ddf1b7e677f3ca9929be45714970f4bd5a3271bd6050dcd7', 'Phạm Hồng Đăng', 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&auto=format&fit=crop&q=80', 'admin', 'super_admin', 'Giám Đốc Trung Tâm (Super Admin)', '0903 888 999', 'Ban Giám Đốc', 'active'),
('adm-2', 'huong.vu@educonnect.vn', 'scrypt$96615279a058679d20b1bcca5c8ebf47$01ac86584a8020d59769752f3592195aa437831df9ac798a4d718bd11497b1440e8aa764e1c27335f3c7de13d6c9d842c64738b715082dc34eadc6b8dacd7813', 'Vũ Thu Hương', 'https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?w=150&auto=format&fit=crop&q=80', 'admin', 'academic_coordinator', 'Trưởng Ban Học Vụ & Điều Phối', '0912 333 444', 'Phòng Đào Tạo & Học Vụ', 'active'),
('adm-4', 'duc.do@educonnect.vn', 'scrypt$e72bb9a25127f3a24a5761e751c7d508$a7aa799d9ce787381f7c7784fc41334d98b2410800fb9c54bc60f7cf05630bf3b44c41bf73f8fc8fa738ffe21d01c48348a593db940b955a164f8d0d0c3cd675', 'Đỗ Minh Đức', 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80', 'admin', 'admissions', 'Chuyên Viên Tư Vấn Tuyển Sinh', '0934 111 222', 'Phòng Tuyển Sinh & CSKH', 'active'),
('tut-1', 'hoang.tran@educonnect.vn', 'scrypt$2e182434b6a64e555c3b4ce1268998a6$108c074216f59dfaa1012a322eb7ec6f3e6cd3525d2df4cc85dcda3cdc08f17c7e25ab4d667492d2eba3cce2bea1f98504287164f4d17d377b7437904735b534', 'Thầy Trần Huy Hoàng', 'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=150&auto=format&fit=crop&q=80', 'tutor', NULL, 'Gia Sư Chuyên Toán & Luyện Thi', '0912 345 678', 'Tổ Toán Học', 'active'),
('tut-2', 'linh.nguyen@educonnect.vn', 'scrypt$2e182434b6a64e555c3b4ce1268998a6$108c074216f59dfaa1012a322eb7ec6f3e6cd3525d2df4cc85dcda3cdc08f17c7e25ab4d667492d2eba3cce2bea1f98504287164f4d17d377b7437904735b534', 'Cô Nguyễn Thùy Linh', 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80', 'tutor', NULL, 'Giảng Viên IELTS 8.5 Overall', '0988 765 432', 'Tổ Ngoại Ngữ', 'active'),
('tut-3', 'quang.le@educonnect.vn', 'scrypt$2e182434b6a64e555c3b4ce1268998a6$108c074216f59dfaa1012a322eb7ec6f3e6cd3525d2df4cc85dcda3cdc08f17c7e25ab4d667492d2eba3cce2bea1f98504287164f4d17d377b7437904735b534', 'Thầy Lê Anh Quang', 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80', 'tutor', NULL, 'Thạc Sĩ Vật Lý Ứng Dụng', '0903 219 876', 'Tổ Khoa Học Tự Nhiên', 'active'),
('tut-4', 'thu.mai@educonnect.vn', 'scrypt$2e182434b6a64e555c3b4ce1268998a6$108c074216f59dfaa1012a322eb7ec6f3e6cd3525d2df4cc85dcda3cdc08f17c7e25ab4d667492d2eba3cce2bea1f98504287164f4d17d377b7437904735b534', 'Cô Mai Phương Thu', 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80', 'tutor', NULL, 'Thạc Sĩ Sư Phạm Ngữ Văn', '0934 567 890', 'Tổ Ngữ Văn', 'active'),
('par-1', 'hung.nguyen@educonnect.vn', 'scrypt$620f4780df913bdd57979f3b1977b0fa$ead5cc9cbf4dcee1a713a23f69c48053160a43dfc095ea899717ad65ac6e8cfa0e491ab9f03a137aa850ffa43601d5aee3b520548603da977b98ff34d24dbee1', 'Nguyễn Văn Hùng', 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150&auto=format&fit=crop&q=80', 'parent', NULL, 'Phụ Huynh Em Nguyễn Minh Quân', '0909 112 233', 'Hội Phụ Huynh', 'active'),
('par-2', 'my.hoang@educonnect.vn', 'scrypt$620f4780df913bdd57979f3b1977b0fa$ead5cc9cbf4dcee1a713a23f69c48053160a43dfc095ea899717ad65ac6e8cfa0e491ab9f03a137aa850ffa43601d5aee3b520548603da977b98ff34d24dbee1', 'Chị Hoàng Thảo My', 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&auto=format&fit=crop&q=80', 'parent', NULL, 'Phụ Huynh Bé Nguyễn An & Minh Thư', '0918 889 900', 'Hội Phụ Huynh', 'active'),
('stu-1', 'quan.nguyen@educonnect.vn', 'scrypt$86565e87742aa4d970ac22540804194e$f9c987dba02c3e33af979523a8dfbeaf1467ca9d627e7a9d15941981a6ce76e47a0eacee33a991e721244e156d3c88bfabed932df001926abf925e684a706fb2', 'Nguyễn Minh Quân', 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=150&auto=format&fit=crop&q=80', 'student', NULL, 'Học Sinh Lớp 12 Chuyên Tự Nhiên', '0909 112 233', 'Khối 12', 'active'),
('stu-2', 'an.nguyen@educonnect.vn', 'scrypt$86565e87742aa4d970ac22540804194e$f9c987dba02c3e33af979523a8dfbeaf1467ca9d627e7a9d15941981a6ce76e47a0eacee33a991e721244e156d3c88bfabed932df001926abf925e684a706fb2', 'Nguyễn An (Bé An)', 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150&auto=format&fit=crop&q=80', 'student', NULL, 'Học Sinh Lớp 8 - THCS Giảng Võ', '0918 889 900', 'Khối 8', 'active'),
('stu-3', 'thu.nguyen@educonnect.vn', 'scrypt$86565e87742aa4d970ac22540804194e$f9c987dba02c3e33af979523a8dfbeaf1467ca9d627e7a9d15941981a6ce76e47a0eacee33a991e721244e156d3c88bfabed932df001926abf925e684a706fb2', 'Nguyễn Minh Thư (Bé Thư)', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'student', NULL, 'Học Sinh Lớp 5 - Tiểu Học Thực Nghiệm', '0918 889 900', 'Khối 5', 'active'),
('stu-4', 'baotran.student@educonnect.vn', 'scrypt$86565e87742aa4d970ac22540804194e$f9c987dba02c3e33af979523a8dfbeaf1467ca9d627e7a9d15941981a6ce76e47a0eacee33a991e721244e156d3c88bfabed932df001926abf925e684a706fb2', 'Trần Gia Bảo', 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80', 'student', NULL, 'Học Sinh Lớp 11 - THPT Chu Văn An', '0977 456 123', 'Khối 11', 'active'),
('stu-5', 'ngoc.le@educonnect.vn', 'scrypt$86565e87742aa4d970ac22540804194e$f9c987dba02c3e33af979523a8dfbeaf1467ca9d627e7a9d15941981a6ce76e47a0eacee33a991e721244e156d3c88bfabed932df001926abf925e684a706fb2', 'Lê Bảo Ngọc', 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80', 'student', NULL, 'Học Sinh Lớp 9 - Ôn Thi Vào 10', '0943 210 987', 'Khối 9', 'active')
ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    password_hash = EXCLUDED.password_hash,
    avatar_url = EXCLUDED.avatar_url;

-- 2. ROLE PERMISSIONS MATRIX
INSERT INTO role_permissions (id, module, action, label, description, super_admin, academic_coordinator, admissions)
VALUES
('perm-1', 'Master Schedule', 'Xem lịch tuần', 'Khung nhìn lịch tổng quan', 'Truy cập xem thời khóa biểu 7 ngày toàn trung tâm', TRUE, TRUE, TRUE),
('perm-2', 'Master Schedule', 'Xếp lịch & Thêm buổi học', 'Thêm, sửa, dời lịch học', 'Điều phối ca dạy, gán phòng học và xếp gia sư', TRUE, TRUE, FALSE),
('perm-3', 'Học Sinh', 'Ghi danh & Quản lý học viên', 'Hồ sơ học sinh', 'Thêm học sinh mới, chỉnh sửa thông tin, đổi lớp', TRUE, TRUE, TRUE),
('perm-4', 'Học Phí', 'Xem báo cáo doanh thu & KPI', 'Bảng theo dõi tài chính', 'Xem 3 thẻ KPI dự thu, đã thu, nợ đọng học phí', TRUE, TRUE, FALSE),
('perm-5', 'Học Phí', 'Duyệt thu tiền & Gửi nhắc nợ', 'Xử lý hóa đơn VietQR', 'Xác nhận thanh toán, gửi nhắc nhở phụ huynh', TRUE, FALSE, FALSE),
('perm-6', 'Gia Sư & Lương', 'Điều chỉnh & Duyệt lương gia sư', 'Bảng kê tiết dạy & Duyệt lương', 'Điều chỉnh đơn giá/giờ, tính toán và duyệt bảng chi trả', TRUE, FALSE, FALSE),
('perm-7', 'Tuyển Sinh', 'Tiếp nhận & Gửi yêu cầu cấp tài khoản', 'Quản lý phễu tuyển sinh & ghi danh', 'Tư vấn ghi danh và chuyển gửi Admin duyệt cấp tài khoản', TRUE, FALSE, TRUE),
('perm-8', 'Hệ Thống', 'Phân quyền & Cấp tài khoản hệ thống', 'Quản trị viên & Phê duyệt tài khoản', 'Duyệt yêu cầu cấp tài khoản học sinh, phân quyền hệ thống', TRUE, FALSE, FALSE)
ON CONFLICT (id) DO NOTHING;

-- 3. CLASSROOMS
INSERT INTO classrooms (id, branch_id, name, type, capacity, facilities, location, status)
VALUES
('room-a101', 'branch-main', 'Phòng A101 (Offline)', 'physical', 20, ARRAY['Máy chiếu 4K Laser', 'Điều hòa 2 chiều Daikin', 'Bảng từ chống lóa'], 'Tầng 1 - Dãy A', 'active'),
('room-b202', 'branch-main', 'Phòng Văn B202', 'physical', 25, ARRAY['Smart TV 75 inch 4K', 'Tủ sách văn học', 'Bảng trượt đa tầng'], 'Tầng 2 - Dãy B', 'active'),
('room-vip01', 'branch-main', 'Phòng VIP 01 (Gia sư 1-1)', 'physical', 4, ARRAY['Bàn kèm tròn cao cấp', 'iPad Pro M2', 'Cách âm chuẩn thu âm'], 'Tầng 1 - Khu C VIP', 'active'),
('room-lab-stem', 'branch-main', 'Phòng Lab STEM 1', 'lab', 16, ARRAY['16 Bộ Robotics', 'Máy in 3D', 'Màn hình tương tác 85"'], 'Tầng 2 - Khu STEM', 'active'),
('room-online-meet', 'branch-main', 'Phòng Online Meet (Google Meet Pro)', 'online', 40, ARRAY['Google Meet Enterprise', 'Bảng tương tác Canvas', 'Cloud Recording'], 'Cloud EduConnect', 'active')
ON CONFLICT (id) DO NOTHING;

-- 4. TUTOR PROFILES & AVAILABILITY
INSERT INTO tutor_profiles (id, user_id, subject, hourly_rate, rating, completed_hours_month, total_earnings_month, active_classes_count, salary_status, degrees, experience_years, quote, badge_title)
VALUES
('tut-prof-1', 'tut-1', 'Toán học Chuyên & Tuyển sinh 10', 350000, 4.98, 36.5, 12775000, 6, 'pending_approval', ARRAY['Thủ khoa ĐH Sư Phạm Hà Nội', 'Cựu học sinh Chuyên KHTN'], 8, 'Toán học không phải là học thuộc công thức, mà là nghệ thuật rèn luyện tư duy logic độc lập.', 'Thủ Khoa ĐH Sư Phạm Hà Nội'),
('tut-prof-2', 'tut-2', 'IELTS Academic & Tiếng Anh Học Thuật', 400000, 4.96, 28.0, 11200000, 4, 'approved', ARRAY['8.5 IELTS Overall', 'Thạc sĩ TESOL - University of Huddersfield'], 6, 'Ngôn ngữ là tấm hộ chiếu bước ra toàn cầu.', '8.5 IELTS Overall'),
('tut-prof-3', 'tut-3', 'Vật lý 10-11-12 & Luyện thi ĐGNL', 320000, 4.92, 24.5, 7840000, 4, 'pending_approval', ARRAY['Thạc sĩ Vật Lý Ứng Dụng - ĐH Bách Khoa', 'Giải Nhất Olympic Vật Lý QG'], 7, 'Hiểu bản chất thì vật lý sẽ trở nên gần gũi.', 'Thạc Sĩ Vật Lý • Olympic QG'),
('tut-prof-4', 'tut-4', 'Ngữ văn & Đọc hiểu tư duy', 300000, 4.95, 30.0, 9000000, 5, 'paid', ARRAY['Thạc sĩ Văn Học - ĐH Sư Phạm Hà Nội'], 8, 'Mỗi bài văn hay là một tiếng nói chân thành.', 'Thạc Sĩ Sư Phạm Ngữ Văn')
ON CONFLICT (id) DO NOTHING;

INSERT INTO tutor_availability (tutor_id, day_of_week, slot_code, start_time, end_time)
VALUES
('tut-1', 1, '19:30-21:00', '19:30', '21:00'),
('tut-1', 3, '19:30-21:00', '19:30', '21:00'),
('tut-1', 5, '19:30-21:00', '19:30', '21:00'),
('tut-2', 2, '18:00-20:00', '18:00', '20:00'),
('tut-2', 4, '18:00-20:00', '18:00', '20:00'),
('tut-3', 3, '15:00-16:30', '15:00', '16:30'),
('tut-3', 7, '15:00-16:30', '15:00', '16:30'),
('tut-4', 2, '18:30-20:00', '18:30', '20:00'),
('tut-4', 6, '18:30-20:00', '18:30', '20:00')
ON CONFLICT (tutor_id, day_of_week, slot_code) DO NOTHING;

-- 5. STUDENT PROFILES
INSERT INTO student_profiles (id, user_id, parent_id, grade, overall_progress, status, tuition_status, study_streak_days, exam_goal)
VALUES
('stu-prof-1', 'stu-1', 'par-1', 'Lớp 12 - Chuyên Tự Nhiên', 82, 'active', 'paid', 14, '{"examName": "Kỳ Thi Tốt Nghiệp THPT 2026", "targetScore": "Toán 9.2+", "targetDate": "2026-06-25"}'::jsonb),
('stu-prof-2', 'stu-2', 'par-2', 'Lớp 8 - THCS Giảng Võ', 76, 'active', 'pending', 9, '{"examName": "Thi Học Kỳ 1 Lớp 8", "targetScore": "9.0+", "targetDate": "2026-12-20"}'::jsonb),
('stu-prof-3', 'stu-3', 'par-2', 'Lớp 5 - Tiểu Học Thực Nghiệm', 90, 'active', 'paid', 18, '{"examName": "Cambridge Flyers", "targetScore": "15/15 Khiên", "targetDate": "2026-12-28"}'::jsonb),
('stu-prof-4', 'stu-4', 'par-1', 'Lớp 11 - THPT Chu Văn An', 64, 'active', 'overdue', 5, NULL),
('stu-prof-5', 'stu-5', 'par-1', 'Lớp 9 - Ôn Thi Vào 10', 88, 'active', 'paid', 11, NULL)
ON CONFLICT (id) DO NOTHING;

-- 6. COURSES
INSERT INTO courses (id, code, title, subject, grade_level, tutor_id, tutor_name, tutor_avatar, tutor_title, duration, price, original_price, schedule_description, rating, enrolled_count, max_students, features, banner_image, target_audience, course_overview, commitment_badge, status)
VALUES
('course-1', 'MATH-12-PRO', 'Toán 12 - Chinh Phục Điểm 9+ THPT Quốc Gia & ĐGNL', 'math', 'Lớp 12', 'tut-1', 'Thầy Trần Huy Hoàng', 'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=150&auto=format&fit=crop&q=80', 'Thủ khoa ĐH Sư Phạm • 8+ năm kinh nghiệm', '24 buổi (3 tháng)', 3200000, 4200000, 'Thứ 3 & Thứ 6 (19:30 - 21:00)', 4.98, 28, 30, ARRAY['Giáo trình độc quyền bám sát đề minh họa', 'Hệ thống thi thử online bấm giờ chuẩn Bộ GD', 'Chữa chi tiết từng câu trong vòng 12h'], 'https://images.unsplash.com/photo-1635070041078-e363dbe005cb?w=600&auto=format&fit=crop&q=80', 'Học sinh lớp 12 đặt mục tiêu thi đỗ ĐH Top đầu', 'Lộ trình tối ưu hóa các dạng toán Vận Dụng Cao, rèn phản xạ bấm máy tính Casio siêu tốc.', 'Cam kết đạt 8.5+ THPT QG', 'active'),
('course-2', 'ENG-IELTS-7', 'IELTS Academic Master 7.0+ Toàn Diện (4 Kỹ Năng)', 'english', 'Lớp 10 - 12 & Đại học', 'tut-2', 'Cô Nguyễn Thùy Linh', 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80', '8.5 IELTS Overall • Thạc sĩ TESOL', '32 buổi (4 tháng)', 4800000, 6500000, 'Thứ 2 & Thứ 5 (18:00 - 20:00)', 4.96, 22, 24, ARRAY['Sửa bài Writing 1:1 không giới hạn', 'Mock test phòng thi chuẩn quốc tế', 'Học lại miễn phí 100% nếu không đạt band'], 'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?w=600&auto=format&fit=crop&q=80', 'Học sinh THPT xét tuyển sớm đại học & săn học bổng', 'Phương pháp cá nhân hóa chuyên sâu theo chuẩn Hội đồng Anh.', 'Cam kết đầu ra 7.0+ bằng văn bản', 'active'),
('course-4', 'PHY-1112-CORE', 'Vật Lý 11 - 12 Cốt Lõi & Luyện Đề Đánh Giá Năng Lực', 'science', 'Lớp 11 - 12', 'tut-3', 'Thầy Lê Anh Quang', 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80', 'Thạc sĩ Vật Lý • Giải Nhất Olympic QG', '20 buổi (2.5 tháng)', 2600000, 3500000, 'Thứ 4 & Chủ Nhật (15:00 - 16:30)', 4.92, 16, 20, ARRAY['Mô phỏng thí nghiệm 3D trực quan', 'Ngân hàng 2,000+ câu trắc nghiệm ĐGNL'], 'https://images.unsplash.com/photo-1532094349884-543bc11b234d?w=600&auto=format&fit=crop&q=80', 'Học sinh thi tổ hợp KHTN và ĐGNL', 'Thấu hiểu tường tận Dao động cơ, Sóng cơ, Điện xoay chiều.', 'Bứt phá 9+ Lý THPT & ĐGNL', 'active'),
('course-5', 'LIT-9-PRO', 'Ngữ Văn 9 - Bí Quyết Viết Nghị Luận Điểm 9 Vào 10', 'literature', 'Lớp 9', 'tut-4', 'Cô Mai Phương Thu', 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80', 'Thạc sĩ Sư phạm Ngữ Văn', '16 buổi (2 tháng)', 2100000, 2800000, 'Thứ 3 & Thứ 7 (18:30 - 20:00)', 4.95, 25, 25, ARRAY['Kho dẫn chứng thời sự độc quyền', 'Chấm chữa bài viết chi tiết từng câu chữ'], 'https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?w=600&auto=format&fit=crop&q=80', 'Học sinh lớp 9 ôn thi vào 10', 'Công thức mở bài - kết bài ấn tượng và kỹ thuật nghị luận sắc sảo.', 'Cam kết điểm 8.5+ môn Văn vào 10', 'active')
ON CONFLICT (id) DO NOTHING;

-- 7. SCHEDULE EVENTS (No overlaps, real dates aligned to day_of_week)
INSERT INTO schedule_events (id, course_id, title, subject, day_of_week, date_str, start_time, end_time, start_hour, duration_hours, tutor_id, tutor_name, tutor_avatar, room, room_capacity, status, student_ids, student_names, online_meeting_url, description)
VALUES
('ev-1', 'course-1', 'Toán 12 - Giải Tích Vận Dụng Cao', 'math', 2, '2026-12-01', '19:30', '21:00', 19.5, 1.5, 'tut-1', 'Thầy Trần Huy Hoàng', 'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=150&auto=format&fit=crop&q=80', 'Phòng A101 (Offline)', 20, 'confirmed', ARRAY['stu-1', 'stu-4'], ARRAY['Nguyễn Minh Quân', 'Trần Gia Bảo'], 'https://meet.google.com/edu-math-12a', 'Chuyên đề Tích phân lượng giác và đổi biến số.'),
('ev-2', 'course-2', 'IELTS Academic Master 7.0+ (Writing & Speaking)', 'english', 1, '2026-11-30', '18:00', '20:00', 18.0, 2.0, 'tut-2', 'Cô Nguyễn Thùy Linh', 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80', 'Phòng Online Meet (Google Meet Pro)', 40, 'confirmed', ARRAY['stu-1'], ARRAY['Nguyễn Minh Quân'], 'https://meet.google.com/edu-ielts-01', 'Chiến thuật Academic Writing Task 2.'),
('ev-3', 'course-1', 'Toán 8 - Hình Học & Đại Số Bứt Phá', 'math', 3, '2026-12-02', '17:30', '19:00', 17.5, 1.5, 'tut-1', 'Thầy Trần Huy Hoàng', 'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=150&auto=format&fit=crop&q=80', 'Phòng VIP 01 (Gia sư 1-1)', 4, 'confirmed', ARRAY['stu-2'], ARRAY['Nguyễn An (Bé An)'], NULL, 'Định lý Ta-lét và tam giác đồng dạng.'),
('ev-4', 'course-4', 'Vật Lý 12 - Dao Động Cơ & Sóng', 'science', 3, '2026-12-02', '15:00', '16:30', 15.0, 1.5, 'tut-3', 'Thầy Lê Anh Quang', 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80', 'Phòng Lab STEM 1', 16, 'confirmed', ARRAY['stu-1', 'stu-4'], ARRAY['Nguyễn Minh Quân', 'Trần Gia Bảo'], NULL, 'Phương pháp đường tròn lượng giác.'),
('ev-5', 'course-5', 'Ngữ Văn 9 - Nghị Luận Xã Hội Chuyên Sâu', 'literature', 6, '2026-12-05', '18:30', '20:00', 18.5, 1.5, 'tut-4', 'Cô Mai Phương Thu', 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80', 'Phòng Văn B202', 25, 'confirmed', ARRAY['stu-5'], ARRAY['Lê Bảo Ngọc'], NULL, 'Lập luận phân tích dẫn chứng.')
ON CONFLICT (id) DO NOTHING;

-- 8. ATTENDANCE RECORDS
INSERT INTO attendance_records (id, session_id, student_id, student_name, student_avatar, date, status, remarks, comprehension_rating, homework_score)
VALUES
('att-1', 'ev-1', 'stu-1', 'Nguyễn Minh Quân', 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=150&auto=format&fit=crop&q=80', '2026-12-01', 'present', 'Hiểu bài rất nhanh, giải tốt tích phân từng phần.', 5, 9.5),
('att-2', 'ev-1', 'stu-4', 'Trần Gia Bảo', 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80', '2026-12-01', 'late', 'Đến muộn 10 phút, cần rèn thêm biến số lượng giác.', 4, 7.5),
('att-3', 'ev-3', 'stu-2', 'Nguyễn An (Bé An)', 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150&auto=format&fit=crop&q=80', '2026-12-02', 'present', 'Tập trung cao độ, làm đúng 100% câu hỏi trên bảng.', 5, 10.0)
ON CONFLICT (id) DO NOTHING;

-- 9. TUITION INVOICES
INSERT INTO tuition_invoices (id, student_id, student_name, course_name, amount, discount_amount, due_date, status, payment_date, payment_code, sessions_count)
VALUES
('inv-001', 'stu-1', 'Nguyễn Minh Quân', 'Toán 12 - Chinh Phục Điểm 9+ THPT Quốc Gia & ĐGNL', 3200000, 1000000, '2026-12-05', 'paid', '2026-11-28', 'EDU-HS01-T12', 24),
('inv-002', 'stu-2', 'Nguyễn An (Bé An)', 'Toán 8 Bứt Phá & Hình Học', 2400000, 0, '2026-12-15', 'pending', NULL, 'EDU-HS02-T12', 8),
('inv-003', 'stu-3', 'Nguyễn Minh Thư (Bé Thư)', 'Tiếng Anh Cambridge Flyers', 2200000, 0, '2026-12-12', 'paid', '2026-11-30', 'EDU-HS03-T12', 8),
('inv-004', 'stu-4', 'Trần Gia Bảo', 'Vật Lý 11 - 12 Cốt Lõi & Luyện Đề ĐGNL', 2600000, 0, '2026-11-25', 'overdue', NULL, 'EDU-HS04-T11', 20),
('inv-005', 'stu-5', 'Lê Bảo Ngọc', 'Ngữ Văn 9 - Bí Quyết Viết Nghị Luận Điểm 9 Vào 10', 2100000, 0, '2026-12-18', 'pending', NULL, 'EDU-HS05-T12', 16)
ON CONFLICT (id) DO NOTHING;

-- 10. QUIZZES & QUESTIONS (Consistent total_questions = actual question count)
INSERT INTO quizzes (id, course_id, course_title, subject, tutor_id, status, max_attempts, title, description, duration_minutes, total_questions, passing_score, assigned_date, due_date, difficulty_breakdown)
VALUES
('quiz-math-12', 'course-1', 'Toán 12 - Chinh Phục Điểm 9+ THPT Quốc Gia & ĐGNL', 'math', 'tut-1', 'published', 3, 'Khảo Sát Chất Lượng Toán 12 - Tích Phân & Số Phức', 'Đề kiểm tra đánh giá lỗ hổng kiến thức 4 cấp độ nhận thức Bloom.', 45, 4, 5.0, '2026-12-01', '2026-12-20 23:59', '{"recognitionCount": 1, "comprehensionCount": 1, "applicationCount": 1, "advancedCount": 1}'::jsonb)
ON CONFLICT (id) DO NOTHING;

INSERT INTO quiz_questions (id, quiz_id, order_number, content, difficulty_level, topic, options, correct_option_id, explanation, points)
VALUES
('q-math-1', 'quiz-math-12', 1, 'Họ tất cả các nguyên hàm của hàm số f(x) = 3x² + sin x là:', 'recognition', 'Nguyên hàm cơ bản', '[{"id":"opt-1a","label":"A","content":"F(x) = x³ - cos x + C"},{"id":"opt-1b","label":"B","content":"F(x) = x³ + cos x + C"},{"id":"opt-1c","label":"C","content":"F(x) = 6x + cos x + C"},{"id":"opt-1d","label":"D","content":"F(x) = 3x³ - cos x + C"}]'::jsonb, 'opt-1a', '∫3x² dx = x³ và ∫sin x dx = -cos x.', 2.5),
('q-math-2', 'quiz-math-12', 2, 'Tìm môđun của số phức z = 3 - 4i.', 'comprehension', 'Số phức', '[{"id":"opt-2a","label":"A","content":"|z| = 7"},{"id":"opt-2b","label":"B","content":"|z| = 5"},{"id":"opt-2c","label":"C","content":"|z| = 25"},{"id":"opt-2d","label":"D","content":"|z| = 1"}]'::jsonb, 'opt-2b', '|z| = √(3² + (-4)²) = 5.', 2.5),
('q-math-3', 'quiz-math-12', 3, 'Tính tích phân I = ∫[0 → 1] x·e^x dx.', 'application', 'Tích phân từng phần', '[{"id":"opt-3a","label":"A","content":"I = e"},{"id":"opt-3b","label":"B","content":"I = e - 1"},{"id":"opt-3c","label":"C","content":"I = 1"},{"id":"opt-3d","label":"D","content":"I = 2"}]'::jsonb, 'opt-3c', 'Đặt u = x, dv = e^x dx ⇒ I = [x·e^x]_0^1 - ∫_0^1 e^x dx = e - (e - 1) = 1.', 2.5),
('q-math-4', 'quiz-math-12', 4, 'Cho ∫[0 → π/2] sin x / (sin x + cos x) dx. Giá trị tích phân bằng:', 'advanced_application', 'Tích phân hàm ẩn & Đổi biến', '[{"id":"opt-4a","label":"A","content":"π/2"},{"id":"opt-4b","label":"B","content":"π/4"},{"id":"opt-4c","label":"C","content":"π/6"},{"id":"opt-4d","label":"D","content":"1"}]'::jsonb, 'opt-4b', 'Đặt t = π/2 - x ⇒ 2I = ∫[0 → π/2] 1 dx = π/2 ⇒ I = π/4.', 2.5)
ON CONFLICT (id) DO NOTHING;

-- 11. HOMEWORK, RESOURCES, ADMISSIONS, NOTIFICATIONS, CONVERSATIONS
INSERT INTO homework_assignments (id, session_id, session_title, subject, tutor_id, tutor_name, tutor_avatar, title, description, attachment_url, assigned_date, due_date, total_score, student_ids)
VALUES
('hw-1', 'ev-1', 'Toán 12 - Giải Tích Vận Dụng Cao', 'math', 'tut-1', 'Thầy Trần Huy Hoàng', 'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=150&auto=format&fit=crop&q=80', 'Chuyên đề 03: 15 Bài toán tích phân hàm ẩn', 'Hoàn thành câu 1 đến 15 và trình bày chi tiết các bước đặt ẩn phụ.', 'https://drive.google.com/file/d/edu-hw-1', '2026-12-01', '2026-12-10 23:59', 10, ARRAY['stu-1', 'stu-4'])
ON CONFLICT (id) DO NOTHING;

INSERT INTO homework_submissions (id, homework_id, student_id, student_name, student_avatar, status, submitted_at, submission_text, submission_file_url)
VALUES
('sub-1', 'hw-1', 'stu-1', 'Nguyễn Minh Quân', 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=150&auto=format&fit=crop&q=80', 'submitted', NOW(), 'Em đã hoàn thành đủ 15 câu, gửi thầy kiểm tra giúp em câu 14 ạ.', 'https://drive.google.com/file/d/edu-sub-1'),
('sub-2', 'hw-1', 'stu-4', 'Trần Gia Bảo', 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80', 'not_submitted', NULL, NULL, NULL)
ON CONFLICT (id) DO NOTHING;

INSERT INTO course_resources (id, course_id, course_title, title, type, file_url, file_size, description, uploaded_by, uploaded_by_id, grade_level, subject)
VALUES
('res-toan-01', 'course-1', 'Toán 12 - Chinh Phục Điểm 9+ THPT Quốc Gia & ĐGNL', 'Chuyên đề 01: Tích phân hàm ẩn & Đổi biến số (PDF)', 'pdf', 'https://drive.google.com/file/d/toan12-tichphan', '4.8 MB', 'Tổng hợp 120 bài toán vận dụng cao điểm 9+.', 'Thầy Trần Huy Hoàng', 'tut-1', 'Lớp 12', 'math'),
('res-ielts-01', 'course-2', 'IELTS Academic Master 7.0+ Toàn Diện (4 Kỹ Năng)', 'IELTS Writing Task 2: Academic Lexical Resource', 'pdf', 'https://drive.google.com/file/d/ielts-writing', '5.2 MB', 'Sổ tay 200 Collocations trọng tâm.', 'Cô Nguyễn Thùy Linh', 'tut-2', 'Lớp 10 - 12', 'english')
ON CONFLICT (id) DO NOTHING;

INSERT INTO admissions_leads (id, student_name, grade, parent_name, parent_phone, student_email, desired_course, consultant_id, consultant_name, status, notes, requested_at)
VALUES
('lead-1', 'Phạm Minh Trang', 'Lớp 11', 'Nguyễn Thị Hoa', '0983 999 111', 'minhtrang.pham@gmail.com', 'IELTS Academic Master 7.0+ Toàn Diện (4 Kỹ Năng)', 'adm-4', 'Đỗ Minh Đức', 'pending_provision', 'Phụ huynh đã đóng cọc khóa học. Cần Admin duyệt cấp tài khoản.', NOW()),
('lead-2', 'Lê Hoàng Nam', 'Lớp 12', 'Lê Văn Thắng', '0904 222 333', 'hoangnam.le@gmail.com', 'Toán 12 - Chinh Phục Điểm 9+ THPT Quốc Gia & ĐGNL', 'adm-4', 'Đỗ Minh Đức', 'consulting', 'Đang tư vấn lộ trình 3 tháng cấp tốc.', NULL)
ON CONFLICT (id) DO NOTHING;

INSERT INTO conversations (id, title, type, course_id, course_title, participants, last_message, last_message_time, unread_count, is_pinned, ticket_status)
VALUES
('conv-support', 'Hỗ Trợ Học Vụ & Điều Phối Trung Tâm', 'support', NULL, NULL, '[{"userId":"adm-2","name":"Vũ Thu Hương","role":"admin","title":"Trưởng Ban Học Vụ","avatar":"https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?w=150&auto=format&fit=crop&q=80"},{"userId":"stu-1","name":"Nguyễn Minh Quân","role":"student","title":"Học viên Lớp 12","avatar":"https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=150&auto=format&fit=crop&q=80"}]'::jsonb, 'Trung tâm đã ghi nhận yêu cầu hỗ trợ của em.', '10:15', 1, TRUE, 'in_progress')
ON CONFLICT (id) DO NOTHING;

INSERT INTO chat_messages (id, conversation_id, sender_id, sender_name, sender_role, sender_avatar, content, is_read)
VALUES
('msg-sup-1', 'conv-support', 'stu-1', 'Nguyễn Minh Quân', 'student', 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=150&auto=format&fit=crop&q=80', 'Em chào cô Hương ạ, em muốn kiểm tra lịch thi thử tuần này.', TRUE),
('msg-sup-2', 'conv-support', 'adm-2', 'Vũ Thu Hương', 'admin', 'https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?w=150&auto=format&fit=crop&q=80', 'Trung tâm đã ghi nhận yêu cầu hỗ trợ của em.', FALSE)
ON CONFLICT (id) DO NOTHING;
