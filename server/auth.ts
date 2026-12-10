import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { db } from './db.ts';

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');
const ROLES = new Set(['admin','principal','chairman','exam_controller','teacher','student']);
function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET?.trim();
  return secret && secret.length >= 16 ? secret : EPHEMERAL_SECRET;
}
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  return `${salt}:${crypto.scryptSync(password, salt, 64).toString('hex')}`;
}
export function verifyPassword(password: string, storedHash: string): boolean {
  if (typeof password !== 'string' || password.length > 1024 || typeof storedHash !== 'string') return false;
  const parts = storedHash.split(':');
  if (parts.length !== 2 || !/^[a-f0-9]{32}$/i.test(parts[0]) || !/^[a-f0-9]{128}$/i.test(parts[1])) return false;
  try {
    return crypto.timingSafeEqual(crypto.scryptSync(password, parts[0], 64), Buffer.from(parts[1], 'hex'));
  } catch { return false; }
}
export interface AuthTokenPayload {
  userId: number;
  loginId: string;
  role: string;
  fullName: string;
  exp: number;
  credentialVersion?: string;
}
type Account = { id: number; login_id: string; role: string; full_name: string; status: string; password_hash: string; force_password_change: number };
function account(id: number): Account | undefined {
  return db.prepare('SELECT id, login_id, role, full_name, status, password_hash, force_password_change FROM users WHERE id = ?').get(id) as Account | undefined;
}
function credentialVersion(user: Account): string {
  return crypto.createHmac('sha256', getSessionSecret()).update(JSON.stringify(['credential-v1', user.id, user.password_hash, user.role, user.login_id])).digest('base64url');
}
function equal(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x,y);
}
export function signAuthToken(payload: Omit<AuthTokenPayload, 'exp'>): string {
  const user = account(payload.userId);
  if (!user || !ROLES.has(user.role) || ['inactive','disabled'].includes(user.status.toLowerCase())) throw new Error('Account unavailable.');
  const fullPayload: AuthTokenPayload = { userId: user.id, loginId: user.login_id, role: user.role, fullName: user.full_name, exp: Date.now() + 12 * 60 * 60 * 1000, credentialVersion: credentialVersion(user) };
  const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  return `${encoded}.${crypto.createHmac('sha256', getSessionSecret()).update(encoded).digest('base64url')}`;
}
export function verifyAuthToken(token: string): AuthTokenPayload | null {
  if (typeof token !== 'string' || token.length > 8192) return null;
  const parts = token.split('.');
  if (parts.length !== 2 || !parts.every(p => /^[A-Za-z0-9_-]+$/.test(p))) return null;
  const [encoded, signature] = parts;
  if (!equal(signature, crypto.createHmac('sha256', getSessionSecret()).update(encoded).digest('base64url'))) return null;
  try {
    const p = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as AuthTokenPayload;
    if (!p || !Number.isSafeInteger(p.userId) || p.userId <= 0 || !ROLES.has(p.role) || typeof p.loginId !== 'string' || typeof p.fullName !== 'string' || !Number.isFinite(p.exp) || p.exp <= Date.now() || typeof p.credentialVersion !== 'string') return null;
    return p;
  } catch { return null; }
}
export function isEnvAdminConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSCODE?.trim());
}
export function hasAdminRecordInDb(): boolean {
  return Boolean(db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get());
}
export function ensureEnvAdminUser(): void {
  const pass = process.env.ADMIN_PASSCODE?.trim();
  if (!pass || hasAdminRecordInDb()) return;
  if (pass.length < 8 || pass.length > 128) throw new Error('ADMIN_PASSCODE must contain 8–128 characters.');
  db.prepare("INSERT INTO users (login_id, role, full_name, password_hash, status, designation) VALUES ('admin', 'admin', 'System Administrator', ?, 'Active', 'Portal Administrator')").run(hashPassword(pass));
}
export interface AuthenticatedRequest extends Request { authUser?: AuthTokenPayload; }
export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  res.setHeader('Cache-Control', 'no-store');
  const header = req.headers.authorization;
  const payload = header?.startsWith('Bearer ') ? verifyAuthToken(header.slice(7).trim()) : null;
  if (!payload) { res.status(401).json({ error: 'Authentication required or session expired.' }); return; }
  const user = account(payload.userId);
  if (!user || !ROLES.has(user.role) || ['inactive','disabled'].includes(user.status.toLowerCase())) {
    res.status(403).json({ error: 'User account is inactive or unavailable.' }); return;
  }
  if (!equal(payload.credentialVersion!, credentialVersion(user))) {
    res.status(401).json({ error: 'Credentials changed. Please sign in again.' }); return;
  }
  const route = req.originalUrl.split('?')[0].replace(/\/+$/, '');
  const passwordRoute = (req.method === 'POST' && route === '/api/auth/change-password') || (req.method === 'GET' && route === '/api/auth/me');
  if (Number(user.force_password_change) === 1 && !passwordRoute) {
    res.status(403).json({ error: 'Change your password before continuing.', code: 'PASSWORD_CHANGE_REQUIRED', force_password_change: true }); return;
  }
  req.authUser = { userId: user.id, loginId: user.login_id, role: user.role, fullName: user.full_name, exp: payload.exp, credentialVersion: payload.credentialVersion };
  next();
}
export function requireRole(...allowedRoles: string[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.authUser) { res.status(401).json({ error: 'Authentication required.' }); return; }
    if (!allowedRoles.includes(req.authUser.role)) { res.status(403).json({ error: 'You do not have permission to perform this action.' }); return; }
    next();
  };
}