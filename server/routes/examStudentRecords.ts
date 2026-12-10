import express from 'express';
import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { db } from '../db.ts';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../auth.ts';
import { PRIVATE_EXAM_DIR, resolvePrivateExamFile } from '../upload.ts';

const router = express.Router();
const base = '/exam-controller/offline-examinations/:examId/students';
const guard = [requireAuth, requireRole('exam_controller')];
type Row = Record<string, any>;
class Invalid extends Error { constructor(message: string, public status = 400) { super(message); } }
function check(v: unknown, message: string, status = 400): asserts v { if (!v) throw new Invalid(message, status); }
function id(v: unknown) { const n = Number(v); check(Number.isSafeInteger(n) && n > 0, 'Invalid ID.'); return n; }
function exam(req: express.Request) {
  const e = db.prepare('SELECT e.*, a.status AS session_status FROM offline_examinations e JOIN academic_sessions a ON a.id=e.session_id WHERE e.id=?').get(id(req.params.examId)) as Row | undefined;
  check(e, 'Examination not found.', 404); return e;
}
function record(e: Row, recordId: number) {
  const s = db.prepare('SELECT * FROM offline_exam_students WHERE exam_id=? AND id=?').get(e.id, recordId) as Row | undefined;
  check(s, 'Examination student record not found.', 404); return s;
}
function endpoint(fn: (req: AuthenticatedRequest, res: express.Response) => void): express.RequestHandler {
  return (req,res,next) => { try { fn(req as AuthenticatedRequest,res); } catch(e) { if(e instanceof Invalid) res.status(e.status).json({error:e.message}); else next(e); } };
}
const images = multer({storage:multer.memoryStorage(),limits:{fileSize:2*1024*1024,files:2,fields:20,fieldSize:8192,parts:24},fileFilter:(_req,file,cb)=>{
  const ext=path.extname(file.originalname).toLowerCase();
  if ((ext==='.png'&&file.mimetype==='image/png')||(['.jpg','.jpeg'].includes(ext)&&file.mimetype==='image/jpeg')) cb(null,true);
  else cb(new Error('Only PNG and JPEG images are accepted.'));
}}).fields([{name:'photo',maxCount:1},{name:'signature',maxCount:1}]);
function imageType(b: Buffer) {
  if(b.length>=24 && b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) && b.toString('ascii',12,16)==='IHDR') return 'png';
  if(b.length>=4 && b[0]===255&&b[1]===216&&b[2]===255&&b[b.length-2]===255&&b[b.length-1]===217) return 'jpg';
  throw new Invalid('Invalid image file content.');
}
function saveImage(file: Express.Multer.File, folder: string, created: string[]) {
  const ext=imageType(file.buffer); check(file.mimetype===(ext==='png'?'image/png':'image/jpeg'),'Image content does not match its type.');
  const dir=path.join(PRIVATE_EXAM_DIR,folder); fs.mkdirSync(dir,{recursive:true});
  const name=crypto.randomBytes(24).toString('hex')+'.'+ext;
  const dest=path.join(dir,name); fs.writeFileSync(dest,file.buffer,{flag:'wx',mode:0o600}); created.push(dest); return folder+'/'+name;
}
function present(s: Row) {
  const {signature_path,...rest}=s;
  let photo='';
  // Legacy photos retain their existing URL. Private replacements are returned only to authenticated callers.
  if(/^\/uploads\/[A-Za-z0-9_.%-]+$/.test(String(s.photo_path))) photo=s.photo_path;
  else if(String(s.photo_path).startsWith('photos/')) { try { const f=resolvePrivateExamFile(s.photo_path); if(fs.statSync(f).size<=2*1024*1024){const b=fs.readFileSync(f);const ext=imageType(b);photo=`data:image/${ext==='jpg'?'jpeg':'png'};base64,${b.toString('base64')}`;} } catch { /* missing or invalid image */ } }
  return {...rest,photo_path:photo,has_signature:Boolean(signature_path)};
}
router.get(base,...guard,endpoint((req,res)=>{
  const e=exam(req); const rows=db.prepare('SELECT * FROM offline_exam_students WHERE exam_id=? ORDER BY class_id,CAST(roll_no AS INTEGER),full_name').all(e.id) as Row[];
  res.setHeader('Cache-Control','no-store'); res.json({students:rows.map(present)});
}));
router.get(base+'/:recordId/history',...guard,endpoint((req,res)=>{
  const e=exam(req),s=record(e,id(req.params.recordId));
  const history=db.prepare("SELECT l.id,l.action,l.reason,l.before_json,l.after_json,l.created_at,u.full_name AS actor_name FROM exam_audit_logs l LEFT JOIN users u ON u.id=l.actor_user_id WHERE l.exam_id=? AND l.entity_type='exam_student' AND l.entity_id=? ORDER BY l.id DESC").all(e.id,s.id);
  res.setHeader('Cache-Control','no-store');res.json({history});
}));
router.put(base+'/:recordId',...guard,images,endpoint((req,res)=>{
  const e=exam(req),s=record(e,id(req.params.recordId)),b=req.body??{};
  check(e.session_status==='Active'&&!['Closed','Archived'].includes(e.status),'Examination is read-only.',409);
  const reason=String(b.reason??'').trim();check(reason.length>0&&reason.length<=2000,'Correction reason is required (maximum 2000 characters).');
  // Preserve issued snapshots and prevent changes after downstream records exist.
  for(const t of ['offline_theory_marks','offline_practical_marks','offline_exam_results','exam_admit_cards','exam_marksheets','student_promotion_records']) {
    check(!db.prepare(`SELECT 1 FROM ${t} WHERE exam_id=? AND student_id=? LIMIT 1`).get(e.id,s.student_id),'Marks, documents or results already exist. Use the authorized correction/reissue workflow.',409);
  }
  check(!db.prepare("SELECT 1 FROM offline_marks_submissions WHERE exam_id=? AND class_id=? AND status IN ('submitted','approved','locked') LIMIT 1").get(e.id,s.class_id),'Class marks are submitted or locked.',409);
  const fields=['full_name','father_name','mother_name','roll_no','dob','gender','exam_centre','room','registration_no','remarks'] as const;
  const values:Row={}; for(const k of fields){values[k]=String(b[k]??s[k]).trim();check(values[k].length<=(k==='remarks'?2000:200),`Invalid ${k}.`);}
  check(values.full_name,'Student name is required.');
  if(values.dob){const d=new Date(values.dob+'T00:00:00Z');check(/^\d{4}-\d{2}-\d{2}$/.test(values.dob)&&Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===values.dob&&d.getTime()<=Date.now(),'Invalid date of birth.');}
  const eligibility=String(b.eligibility??s.eligibility);check(['Eligible','Pending','Ineligible'].includes(eligibility),'Invalid eligibility.');
  // Class labels must remain consistent with the registered class and subject schedule.
  check(String(b.class_name??s.class_name).trim()===s.class_name&&String(b.section_name??s.section_name).trim()===s.section_name,'Class or section changes require a separate registration transfer.',409);
  if(values.roll_no) check(!db.prepare('SELECT 1 FROM offline_exam_students WHERE exam_id=? AND class_id=? AND roll_no=? AND id<>?').get(e.id,s.class_id,values.roll_no,s.id),'Roll number already exists in this class.',409);
  if(values.registration_no) check(!db.prepare('SELECT 1 FROM offline_exam_students WHERE exam_id=? AND registration_no=? AND id<>?').get(e.id,values.registration_no,s.id),'Registration number already exists.',409);
  const files=(req.files??{}) as Record<string,Express.Multer.File[]>;const created:string[]=[];
  db.exec('BEGIN IMMEDIATE');
  try {
    const photo=files.photo?.[0]?saveImage(files.photo[0],'photos',created):s.photo_path;
    const signature=files.signature?.[0]?saveImage(files.signature[0],'signatures',created):s.signature_path;
    db.prepare(`UPDATE offline_exam_students SET ${fields.map(k=>k+'=?').join(',')},eligibility=?,photo_path=?,signature_path=? WHERE exam_id=? AND id=?`).run(...fields.map(k=>values[k]),eligibility,photo,signature,e.id,s.id);
    const after=record(e,s.id);
    db.prepare("INSERT INTO exam_audit_logs(exam_id,actor_user_id,action,reason,entity_type,entity_id,before_json,after_json) VALUES(?,?,'correct_student',?,'exam_student',?,?,?)").run(e.id,req.authUser!.userId,reason,s.id,JSON.stringify(s),JSON.stringify(after));
    db.exec('COMMIT');
  } catch(err) { db.exec('ROLLBACK'); for(const f of created) {try{fs.unlinkSync(f);}catch{}} throw err; }
  res.json({message:'Examination student record updated successfully.'});
}));
export default router;