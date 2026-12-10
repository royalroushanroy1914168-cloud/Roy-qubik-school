export type UserRole = 'admin' | 'principal' | 'chairman' | 'exam_controller' | 'teacher' | 'student';
export interface AuthUser { id: number; login_id: string; role: UserRole; full_name: string; designation: string; force_password_change: boolean; }
export interface SiteDateRule { id: string; name: string; start_date: string; end_date: string; hero_badge: string; hero_title: string; hero_subtitle: string; hero_bg: string; announcement: string; }
export interface SiteSettings {
  school_name: string; school_sub: string; affiliation_badge: string; session_year: string; phone: string; email: string; address: string;
  hero_badge: string; hero_title: string; hero_subtitle: string; hero_bg: string; school_banner_url: string; footer_logo_url: string;
  about_heading: string; about_subheading: string; about_para1: string; about_para2: string; about_image_url: string;
  announcement: string; notice_ticker: string; bottom_ticker: string; footer_school_name: string; footer_about: string; footer_address: string; footer_phone: string; footer_email: string; footer_copyright: string;
  facebook_url: string; instagram_url: string; youtube_url: string; schedules?: SiteDateRule[]; active_schedule_name?: string | null;
}
export interface PublicStats { total_students: number; total_teachers: number; total_classes: number; total_notices: number; visitor_count: number; }
export interface SchoolClass { id: number; class_name: string; section_name: string; sort_order: number; }
export interface SubjectItem { id: number; subject_code: string; subject_name: string; class_id: number; class_name?: string; section_name?: string; }
export interface NoticeItem { id: number; title: string; description: string; notice_date: string; is_important: number; is_published: number; is_emergency: number; pdf_path: string; image_path: string; created_by: string; created_at: string; }
export type AppPage = 'home' | 'about' | 'academics' | 'notices' | 'admissions' | 'slip' | 'reports' | 'contact' | 'login' | 'portal';

// Shared examination and academic session contracts.
export type MarkComponent = 'theory' | 'practical';
export type MarksStatus = 'draft' | 'submitted' | 'returned' | 'approved' | 'locked' | 'not_submitted';
export type ExamStatus = 'Draft' | 'Published' | 'Active' | 'Closed' | 'Archived';
export type ExamType = 'Unit' | 'Half Yearly' | 'Annual' | 'Custom';
export type ResultStatus = 'Pass' | 'Fail' | 'Pending';
export type PromotionStatus = 'Promoted' | 'Retained' | 'Pending' | 'Graduated';
export interface AcademicSession { id: number; session_year: string; start_date: string; end_date: string; status: string; }
export interface OfflineExamination { id: number; exam_name: string; session_year: string; exam_type: string; start_date: string; end_date: string; status: string; annual_promotion: boolean; theory_deadline?: string; practical_deadline?: string; result_date?: string; instructions?: string; }
export interface ExamClass { id: number; exam_id: number; class_id: number; class_name: string; section_name: string; }
export interface ExamSubjectConfig { id: number; exam_id: number; class_id: number; subject_id: number; subject_name: string; theory_max: number; practical_max: number; theory_pass: number; practical_pass: number; }
export interface ExaminationSchedule { id: number; exam_id: number; class_id: number; subject_id: number; subject_name: string; component: MarkComponent; exam_date: string; start_time: string; end_time: string; max_marks: number; passing_marks: number; room?: string; reporting_time?: string; }
export interface ExamStudent { student_id: number; admission_no: string; roll_no: string; full_name: string; father_name: string; mother_name: string; photo_path: string; theory_marks: number | null; practical_marks: number | null; theory_absent: boolean; practical_absent: boolean; }
export interface ExamStudentRecord { id: number; exam_id: number; student_id: number; admission_no: string; full_name: string; father_name: string; mother_name: string; photo_path: string; class_name: string; section_name: string; roll_no: string; dob: string; session_year: string; eligibility: string; remarks?: string; }
export interface AssignedExam { id: number; exam_name: string; session_year: string; class_name: string; subject_name: string; exam_date: string; theory_max: number; practical_max: number; theory_status: string; practical_status: string; }
export interface ExamPDFHeader { school_name: string; school_address: string; school_information: string; affiliation_no: string; udise_code: string; logo_url: string; school_seal_url?: string; principal_signature_url?: string; exam_controller_signature_url?: string; school_building_url?: string; }
export interface ExamPDFSettings extends ExamPDFHeader { instructions?: string; issue_date?: string; footer?: string; }
export interface ExamPayload { exam: AssignedExam; students: ExamStudent[]; teacher_name: string; teacher_signature_url: string; theory_remarks?: string; practical_remarks?: string; header: ExamPDFHeader; }
export interface MarkEntry { student_id: number; marks: number | null; absent: boolean; }
export interface MarksSubmission { component: MarkComponent; action: 'draft' | 'submit'; marks: MarkEntry[]; }
export interface GradeRule { minimum_percentage: number; grade: string; }
export interface DivisionRule { minimum_percentage: number; division: string; }
export interface SubjectResult { subject_id: number; subject_name: string; theory_max: number; practical_max: number; theory_marks: number | null; practical_marks: number | null; theory_absent: boolean; practical_absent: boolean; remarks: string; }
export interface OfflineExamResult { id: number; exam_id: number; student_id: number; total_max: number; total_obtained: number | null; percentage: number | null; grade: string; division: string; result_status: ResultStatus; published: boolean; subjects: SubjectResult[]; }
export interface AdmitCardData { header: ExamPDFHeader; student: ExamStudentRecord; exam_name: string; session_year: string; schedule: ExaminationSchedule[]; instructions: string; issue_date: string; }
export interface MarksheetData { header: ExamPDFHeader; student: ExamStudentRecord; exam_name: string; session_year: string; result: OfflineExamResult; grade_scheme: GradeRule[]; issue_date: string; }
export interface StudentPromotionRecord { id: number; student_id: number; admission_no: string; full_name: string; from_session: string; to_session: string; from_class: string; to_class: string | null; status: PromotionStatus; outstanding_fees: number; }
export interface PrincipalExamRow { id: number; exam_name: string; session_year: string; class_name: string; status: string; registered_students: number; pending_theory: number; pending_practical: number; published_results: number; passed: number; failed: number; }
export interface PrincipalSessionRow extends AcademicSession { promoted: number; retained: number; pending: number; outstanding_fees: number; }
export interface SessionTeacherAssignment { id: number; session_year: string; teacher_user_id: number; teacher_name: string; class_id: number; class_name: string; subject_id: number; subject_name: string; timetable_slot: string; is_class_teacher: number; }
export interface ExamAuditLog { id: number; exam_id: number; actor_user_id: number; action: string; reason: string; created_at: string; }