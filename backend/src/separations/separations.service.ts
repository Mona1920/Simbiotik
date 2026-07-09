import {
  BadRequestException, ForbiddenException, Injectable, NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { join, basename } from 'path';
import * as fs from 'fs';
import { Response } from 'express';
import { Separation } from './schemas/separation.schema';
import { SeparationPolicy } from './schemas/separation-policy.schema';
import { Employee } from '../employees/schemas/employee.schema';
import { mapDoc } from '../common/map-id';
import {
  RESIGNATION_STATUS_CONFIG,
  resignationStatusTone,
} from './resignation-status.config';

const PENDING_APPROVAL = [
  'Submitted',
  'Pending Approvals',
  'Pending Manager Approval',
  'Pending HR Approval',
];
const APPROVAL_KEYS = ['manager', 'hr', 'hrGroup'] as const;
type ApprovalKey = typeof APPROVAL_KEYS[number];

const HR_ROLES = new Set(['admin', 'hr_manager']);
const MGR_ROLES = new Set(['admin', 'reporting_manager', 'manager', 'project_manager']);

function normRole(role: string) {
  const r = (role || '').toLowerCase();
  return r === 'manager' ? 'reporting_manager' : r;
}

@Injectable()
export class SeparationsService {
  constructor(
    @InjectModel(Separation.name) private model: Model<Separation>,
    @InjectModel(SeparationPolicy.name) private policyModel: Model<SeparationPolicy>,
    @InjectModel(Employee.name) private employeeModel: Model<Employee>,
  ) {}

  private today() {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: process.env.APP_TIMEZONE || 'Asia/Kolkata',
      year: 'numeric', month: '2-digit', day: '2-digit',
    }).format(new Date());
  }

  private parseDate(s: string) {
    const [y, m, d] = s.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  private fmtDate(d: Date) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  private addDays(s: string, days: number) {
    const d = this.parseDate(s);
    d.setDate(d.getDate() + days);
    return this.fmtDate(d);
  }

  private daysBetween(a: string, b: string) {
    return Math.ceil((this.parseDate(b).getTime() - this.parseDate(a).getTime()) / 86400000);
  }

  private normId(v: unknown) { return String(v ?? '').trim().toUpperCase(); }

  private async policy() {
    let p = await this.policyModel.findOne().exec();
    if (!p) p = await this.policyModel.create({});
    return p;
  }

  private enrich(doc: Separation) {
    const item = mapDoc(doc);
    if (item.lastWorkingDay && item.status === 'Notice Period') {
      item.remainingDays = Math.max(0, this.daysBetween(this.today(), item.lastWorkingDay));
    }
    item.resignationStatus = this.computeResignationStatus(item);
    item.resignationStatusTone = resignationStatusTone(item.resignationStatus);
    item.tracker = this.buildTracker(item);
    return item;
  }

  getResignationStatusConfig() {
    return { statuses: RESIGNATION_STATUS_CONFIG };
  }

  private workflowProgress(sep: any) {
    const pa = sep.parallelApprovals || { manager: 'Pending', hr: 'Pending', hrGroup: 'Pending' };
    const kt = sep.knowledgeTransfer || {};
    const ktDone = kt.status === 'Complete' || kt.status === 'Approved';
    const ktStarted = Boolean(kt.replacementEmployeeId || (kt.status && !['Pending', ''].includes(kt.status)));
    const assets = sep.assets || {};
    const assetsKeys = Object.keys(assets);
    const assetsDone = assetsKeys.length > 0 && assetsKeys.every((k) => assets[k] === 'Returned' || assets[k] === 'N/A');
    const assetsStarted = assetsKeys.some((k) => assets[k] !== 'Pending');
    const exitDone = Boolean(sep.exitInterview?.feedback);
    const settleDone = sep.settlement?.netPayable != null;
    const allApproved = APPROVAL_KEYS.every((k) => pa[k] === 'Approved');
    return { pa, ktDone, ktStarted, assetsDone, assetsStarted, exitDone, settleDone, allApproved };
  }

  private computeResignationStatus(sep: any): string {
    const { pa, ktDone, ktStarted, assetsDone, assetsStarted, exitDone, settleDone, allApproved } = this.workflowProgress(sep);

    if (sep.status === 'Rejected' || APPROVAL_KEYS.some((k) => pa[k] === 'Rejected')) {
      return 'Rejected';
    }
    if (sep.status === 'Separated') return 'Completed';
    if (sep.status === 'Withdrawn') return 'Draft';

    const postApproval = allApproved || ['Notice Period', 'Clearance'].includes(sep.status);
    if (postApproval) {
      if (settleDone && sep.status === 'Separated') return 'Completed';
      if (!ktStarted && !ktDone) return 'HR Group Approved';
      if (!ktDone) return 'Knowledge Transfer In Progress';
      if (!assetsDone) return 'Asset Clearance In Progress';
      if (!exitDone) return 'Exit Interview Scheduled';
      if (!settleDone) return 'Final Settlement In Progress';
      return sep.status === 'Separated' ? 'Completed' : 'Final Settlement In Progress';
    }

    if (pa.manager === 'Approved' && pa.hr === 'Approved' && pa.hrGroup === 'Pending') {
      return 'HR Approved';
    }
    if (pa.manager === 'Approved' && (pa.hr === 'Pending' || pa.hrGroup === 'Pending')) {
      return 'Manager Approved';
    }
    if (APPROVAL_KEYS.some((k) => pa[k] === 'Pending')) {
      return sep.status === 'Submitted' ? 'Submitted' : 'Pending Review';
    }
    return 'Submitted';
  }

  private trackerCurrentLabel(resignationStatus: string, sep: any): string | null {
    const { pa } = this.workflowProgress(sep);
    if (resignationStatus === 'Rejected') {
      if (pa.manager === 'Rejected') return 'Manager Approval';
      if (pa.hr === 'Rejected') return 'HR Approval';
      if (pa.hrGroup === 'Rejected') return 'HR Group Approval';
      return 'Manager Approval';
    }
    const map: Record<string, string> = {
      Submitted: 'Resignation Submitted',
      'Pending Review': pa.manager === 'Pending' ? 'Manager Approval'
        : pa.hr === 'Pending' ? 'HR Approval' : 'HR Group Approval',
      'Manager Approved': pa.hr === 'Pending' ? 'HR Approval' : 'HR Group Approval',
      'HR Approved': 'HR Group Approval',
      'HR Group Approved': 'Knowledge Transfer',
      'Knowledge Transfer In Progress': 'Knowledge Transfer',
      'Asset Clearance In Progress': 'Asset Clearance',
      'Exit Interview Scheduled': 'Exit Interview',
      'Final Settlement In Progress': 'Final Settlement',
      Completed: 'Separation Completed',
    };
    return map[resignationStatus] ?? null;
  }

  private buildTracker(sep: any) {
    const resignationStatus = sep.resignationStatus || this.computeResignationStatus(sep);
    const currentLabel = this.trackerCurrentLabel(resignationStatus, sep);
    const pa = sep.parallelApprovals || { manager: 'Pending', hr: 'Pending', hrGroup: 'Pending' };
    const rejected = resignationStatus === 'Rejected';
    const { ktDone, assetsDone, exitDone, settleDone, allApproved } = this.workflowProgress(sep);
    const inPostApproval = allApproved || ['Notice Period', 'Clearance', 'Separated'].includes(sep.status);
    const separated = sep.status === 'Separated';

    const step = (label: string, done: boolean, fail = false) => {
      const isCurrent = currentLabel === label && !done && !fail;
      return {
        label,
        state: fail ? 'rejected' : done ? 'completed' : isCurrent ? 'current' : 'pending',
      };
    };

    return [
      step('Resignation Submitted', true),
      step('Manager Approval', pa.manager === 'Approved', pa.manager === 'Rejected'),
      step('HR Approval', pa.hr === 'Approved', pa.hr === 'Rejected'),
      step('HR Group Approval', pa.hrGroup === 'Approved', pa.hrGroup === 'Rejected'),
      step('Knowledge Transfer', ktDone, false),
      step('Asset Clearance', assetsDone, false),
      step('Exit Interview', exitDone, false),
      step('Final Settlement', settleDone, false),
      step('Separation Completed', separated, false),
    ];
  }

  private pushHistory(sep: Separation, stage: string, action: string, user: any, comments?: string) {
    sep.approvalHistory = sep.approvalHistory || [];
    sep.approvalHistory.push({
      stage, action, byRole: user?.role || 'system', byName: user?.name || 'System',
      comments, at: new Date().toISOString(),
    });
    sep.markModified('approvalHistory');
  }

  private notify(sep: Separation, event: string, message: string, recipients: string[]) {
    sep.notifications = sep.notifications || [];
    sep.notifications.push({
      event, message, recipients, at: new Date().toISOString(), read: false,
    });
    sep.markModified('notifications');
  }

  private roleToApprovalKey(userRole: string, requestedKey?: string): ApprovalKey | null {
    const role = normRole(userRole);
    if (requestedKey && APPROVAL_KEYS.includes(requestedKey as ApprovalKey)) {
      if (requestedKey === 'manager' && MGR_ROLES.has(role)) return 'manager';
      if (requestedKey === 'hr' && HR_ROLES.has(role)) return 'hr';
      if (requestedKey === 'hrGroup' && HR_ROLES.has(role)) return 'hrGroup';
      return null;
    }
    if (MGR_ROLES.has(role) && !HR_ROLES.has(role)) return 'manager';
    if (HR_ROLES.has(role)) return 'hr';
    return null;
  }

  private migrateLegacySeparation(sep: Separation) {
    const legacy = sep as Separation & { managerApproval?: string; hrApproval?: string };
    let pa = sep.parallelApprovals;
    if (!pa?.manager && !pa?.hr && !pa?.hrGroup) {
      pa = {
        manager: legacy.managerApproval === 'Approved' || sep.status === 'Pending HR Approval'
          ? 'Approved'
          : legacy.managerApproval === 'Rejected' ? 'Rejected' : 'Pending',
        hr: legacy.hrApproval === 'Approved' ? 'Approved'
          : legacy.hrApproval === 'Rejected' ? 'Rejected' : 'Pending',
        hrGroup: 'Pending',
      };
      sep.parallelApprovals = pa;
      sep.markModified('parallelApprovals');
    }
    if (['Submitted', 'Pending Manager Approval', 'Pending HR Approval'].includes(sep.status)) {
      sep.status = 'Pending Approvals';
    }
  }

  private canApproveSeparation(sep: Separation) {
    if (['Rejected', 'Withdrawn', 'Separated'].includes(sep.status)) return false;
    const pa = sep.parallelApprovals || { manager: 'Pending', hr: 'Pending', hrGroup: 'Pending' };
    if (PENDING_APPROVAL.includes(sep.status)) return true;
    return APPROVAL_KEYS.some((k) => pa[k] === 'Pending');
  }

  private evaluateParallelApprovals(sep: Separation, user: any) {
    const pa = sep.parallelApprovals || { manager: 'Pending', hr: 'Pending', hrGroup: 'Pending' };
    if (APPROVAL_KEYS.some((k) => pa[k] === 'Rejected')) {
      sep.status = 'Rejected';
      return;
    }
    if (APPROVAL_KEYS.every((k) => pa[k] === 'Approved')) {
      const pol = { defaultNoticePeriodDays: sep.noticePeriodDays || 30 };
      const today = this.today();
      const lwd = sep.proposedLWD >= today ? sep.proposedLWD : this.addDays(today, pol.defaultNoticePeriodDays);
      sep.status = 'Notice Period';
      sep.noticeStartDate = today;
      sep.lastWorkingDay = lwd;
      sep.remainingDays = this.daysBetween(today, lwd);
      this.notify(sep, 'approval_completed', 'All approvals completed — notice period started', ['employee', 'manager', 'hr', 'hr_group']);
    }
  }

  async getPolicyConfig() { return mapDoc(await this.policy()); }

  async updatePolicy(data: Partial<SeparationPolicy>) {
    const p = await this.policy();
    if (data.defaultNoticePeriodDays != null) p.defaultNoticePeriodDays = Number(data.defaultNoticePeriodDays);
    if (data.exitInterviewMandatory != null) p.exitInterviewMandatory = Boolean(data.exitInterviewMandatory);
    if (data.allowWithdrawal != null) p.allowWithdrawal = Boolean(data.allowWithdrawal);
    await p.save();
    return mapDoc(p);
  }

  async findAll(user: { role: string; employeeId: string }) {
    const role = normRole(user.role);
    let q = this.model.find();
    if (role === 'employee') q = q.where('employeeId').equals(this.normId(user.employeeId));
    else if (MGR_ROLES.has(role) && !HR_ROLES.has(role)) {
      q = q.where('status').nin(['Withdrawn']);
    }
    const items = await q.sort({ createdAt: -1 }).exec();
    return items.map((item) => this.enrich(item));
  }

  async findOne(id: string) {
    const sep = await this.model.findById(id);
    if (!sep) throw new NotFoundException('Separation not found');
    return this.enrich(sep);
  }

  async findByEmployee(employeeId: string) {
    const sep = await this.model.findOne({
      employeeId: this.normId(employeeId),
      status: { $nin: ['Rejected', 'Withdrawn', 'Separated'] },
    }).sort({ createdAt: -1 }).exec();
    return sep ? this.enrich(sep) : null;
  }

  async create(data: any, files?: Express.Multer.File[], user?: any) {
    const employeeId = this.normId(data.employeeId || user?.employeeId);
    const existing = await this.model.findOne({
      employeeId, status: { $nin: ['Rejected', 'Withdrawn', 'Separated'] },
    });
    if (existing) throw new BadRequestException('Active resignation already exists');

    const pol = await this.policy();
    const today = this.today();
    const resignationDate = data.resignationDate || today;
    const minLWD = this.addDays(resignationDate, pol.defaultNoticePeriodDays);
    const proposedLWD = data.proposedLWD || minLWD;
    if (proposedLWD < minLWD) {
      throw new BadRequestException(`Minimum notice is ${pol.defaultNoticePeriodDays} days. Earliest LWD: ${minLWD}`);
    }

    const docPaths = files?.map((f) => `uploads/separation-documents/${f.filename}`) || [];
    const documentFiles = (files || []).map((f) => ({
      name: f.originalname,
      type: 'Resignation Letter',
      path: `uploads/separation-documents/${f.filename}`,
      uploadedBy: user?.name || 'Employee',
      uploadedAt: new Date().toISOString(),
      status: 'Uploaded',
    }));

    const sep = await this.model.create({
      employeeId,
      employeeName: data.employeeName || user?.name,
      applicantEmail: data.applicantEmail || user?.email,
      reason: data.reason,
      comments: data.comments || '',
      resignationDate,
      proposedLWD,
      noticePeriodDays: pol.defaultNoticePeriodDays,
      lastWorkingDay: proposedLWD,
      status: 'Submitted',
      parallelApprovals: { manager: 'Pending', hr: 'Pending', hrGroup: 'Pending' },
      documents: docPaths,
      documentFiles,
      appliedOn: new Date().toISOString(),
      approvalHistory: [{
        stage: 'Employee', action: 'Submitted', byRole: user?.role || 'employee',
        byName: user?.name || data.employeeName, at: new Date().toISOString(),
      }],
      notifications: [{
        event: 'resignation_submitted',
        message: `${data.employeeName || user?.name} submitted a resignation request`,
        recipients: ['manager', 'hr', 'hr_group', 'employee'],
        at: new Date().toISOString(),
        read: false,
      }],
    });
    return this.enrich(sep);
  }

  async parallelApprove(id: string, user: any, approvalKey: string, decision: string, comments?: string) {
    const key = approvalKey as ApprovalKey;
    if (!APPROVAL_KEYS.includes(key)) throw new BadRequestException('Invalid approval key');
    const allowed = this.roleToApprovalKey(user?.role, key);
    if (!allowed || allowed !== key) throw new ForbiddenException('Not authorized for this approval');

    const sep = await this.model.findById(id);
    if (!sep) throw new NotFoundException('Not found');

    this.migrateLegacySeparation(sep);
    if (!this.canApproveSeparation(sep)) {
      throw new BadRequestException('Resignation is not pending approval');
    }

    const pa = sep.parallelApprovals || { manager: 'Pending', hr: 'Pending', hrGroup: 'Pending' };
    if (pa[key] === 'Approved') return this.enrich(sep);
    if (pa[key] !== 'Pending') {
      throw new BadRequestException('This approval step is already completed');
    }

    sep.parallelApprovals = { ...pa, [key]: decision };
    sep.markModified('parallelApprovals');
    if (comments) {
      sep.approvalComments = { ...sep.approvalComments, [key]: comments };
      sep.markModified('approvalComments');
    }

    const stageLabel = key === 'hrGroup' ? 'HR Group' : key === 'hr' ? 'HR' : 'Manager';
    this.pushHistory(sep, stageLabel, decision, user, comments);

    if (decision === 'Rejected') {
      sep.status = 'Rejected';
      sep.rejectionReason = comments || `Rejected by ${stageLabel}`;
      sep.rejectedBy = stageLabel;
      this.notify(sep, 'rejection', `Resignation rejected by ${stageLabel}`, ['employee', 'manager', 'hr', 'hr_group']);
    } else {
      this.evaluateParallelApprovals(sep, user);
    }

    await sep.save();
    return this.enrich(sep);
  }

  async managerApprove(id: string, user: any, comments?: string) {
    return this.parallelApprove(id, user, 'manager', 'Approved', comments);
  }

  async managerReject(id: string, user: any, reason: string) {
    return this.parallelApprove(id, user, 'manager', 'Rejected', reason);
  }

  async hrApprove(id: string, user: any, comments?: string) {
    return this.parallelApprove(id, user, 'hr', 'Approved', comments);
  }

  async hrReject(id: string, user: any, reason: string) {
    return this.parallelApprove(id, user, 'hr', 'Rejected', reason);
  }

  async hrGroupApprove(id: string, user: any, comments?: string) {
    return this.parallelApprove(id, user, 'hrGroup', 'Approved', comments);
  }

  async hrGroupReject(id: string, user: any, reason: string) {
    return this.parallelApprove(id, user, 'hrGroup', 'Rejected', reason);
  }

  async withdraw(id: string, employeeId: string) {
    const sep = await this.model.findById(id);
    if (!sep) throw new NotFoundException('Not found');
    if (this.normId(sep.employeeId) !== this.normId(employeeId)) throw new ForbiddenException('Not your request');
    const pol = await this.policy();
    if (!pol.allowWithdrawal) throw new BadRequestException('Withdrawal not allowed');
    if (!PENDING_APPROVAL.includes(sep.status) && sep.status !== 'Pending Approvals') {
      this.migrateLegacySeparation(sep);
    }
    if (!PENDING_APPROVAL.includes(sep.status)) {
      throw new BadRequestException('Cannot withdraw now');
    }
    sep.status = 'Withdrawn';
    await sep.save();
    return mapDoc(sep);
  }

  async updateNoc(id: string, department: string, data: { status: string; comments?: string }, user: any) {
    const sep = await this.model.findById(id);
    if (!sep) throw new NotFoundException('Not found');
    sep.noc = { ...sep.noc, [department]: data.status };
    sep.markModified('noc');
    sep.nocHistory = sep.nocHistory || [];
    sep.nocHistory.push({
      department,
      status: data.status,
      approvedBy: user?.name,
      approvedAt: new Date().toISOString(),
      comments: data.comments,
    });
    sep.markModified('nocHistory');
    this.notify(sep, 'noc_updated', `NOC updated for ${department}`, ['manager', 'hr', 'hr_group', 'employee']);
    await sep.save();
    return this.enrich(sep);
  }

  async uploadDocument(id: string, file: Express.Multer.File, docType: string, user: any) {
    const sep = await this.model.findById(id);
    if (!sep) throw new NotFoundException('Not found');
    const entry = {
      name: file.originalname,
      type: docType || 'General',
      path: `uploads/separation-documents/${file.filename}`,
      uploadedBy: user?.name || 'User',
      uploadedAt: new Date().toISOString(),
      status: 'Uploaded',
    };
    sep.documentFiles = [...(sep.documentFiles || []), entry];
    sep.documents = [...(sep.documents || []), entry.path];
    sep.markModified('documentFiles');
    this.notify(sep, 'document_uploaded', `Document uploaded: ${entry.name}`, ['manager', 'hr', 'hr_group']);
    await sep.save();
    return this.enrich(sep);
  }

  async updateClearance(id: string, dept: string, status: string) {
    const sep = await this.model.findById(id);
    if (!sep) throw new NotFoundException('Not found');
    sep.clearances = { ...sep.clearances, [dept]: status };
    sep.markModified('clearances');
    const allDone = Object.values(sep.clearances).every((v) => v === 'Complete');
    if (allDone && sep.status === 'Notice Period') sep.status = 'Clearance';
    await sep.save();
    return this.enrich(sep);
  }

  async updateKT(id: string, data: any) {
    const sep = await this.model.findById(id);
    if (!sep) throw new NotFoundException('Not found');
    sep.knowledgeTransfer = { ...sep.knowledgeTransfer, ...data };
    sep.markModified('knowledgeTransfer');
    await sep.save();
    return this.enrich(sep);
  }

  async updateAssets(id: string, assets: Record<string, string>) {
    const sep = await this.model.findById(id);
    if (!sep) throw new NotFoundException('Not found');
    sep.assets = { ...sep.assets, ...assets };
    sep.markModified('assets');
    await sep.save();
    return this.enrich(sep);
  }

  async saveExitInterview(id: string, responses: Record<string, string>) {
    const sep = await this.model.findById(id);
    if (!sep) throw new NotFoundException('Not found');
    sep.exitInterview = responses;
    await sep.save();
    return this.enrich(sep);
  }

  async saveSettlement(id: string, settlement: Record<string, unknown>, user?: any) {
    const sep = await this.model.findById(id);
    if (!sep) throw new NotFoundException('Not found');
    sep.settlement = settlement;
    this.notify(sep, 'settlement_complete', 'Final settlement processed', ['employee', 'hr', 'hr_group']);
    await sep.save();
    return this.enrich(sep);
  }

  async markSeparated(id: string) {
    const sep = await this.model.findById(id);
    if (!sep) throw new NotFoundException('Not found');
    sep.status = 'Separated';
    await sep.save();
    await this.employeeModel.updateOne({ employeeId: sep.employeeId }, { status: 'Inactive' }).exec();
    this.notify(sep, 'separation_completed', 'Separation completed', ['employee', 'manager', 'hr', 'hr_group']);
    await sep.save();
    return this.enrich(sep);
  }

  async getDashboardStats() {
    const all = await this.model.find().exec();
    const active = all.filter((s) => !['Rejected', 'Withdrawn'].includes(s.status));
    return {
      totalResignations: active.length,
      noticePeriodActive: all.filter((s) => s.status === 'Notice Period').length,
      pendingApplications: all.filter((s) => PENDING_APPROVAL.includes(s.status) || s.status === 'Pending Approvals').length,
      complete: all.filter((s) => s.status === 'Separated').length,
      clearance: all.filter((s) => s.status === 'Clearance').length,
    };
  }

  async getReports() {
    const all = await this.model.find().exec();
    const byReason: Record<string, number> = {};
    for (const s of all) byReason[s.reason] = (byReason[s.reason] || 0) + 1;

    return {
      total: all.length,
      separated: all.filter((s) => s.status === 'Separated').length,
      pending: all.filter((s) => PENDING_APPROVAL.includes(s.status) || s.status === 'Pending Approvals').length,
      noticePeriod: all.filter((s) => s.status === 'Notice Period').length,
      clearancePending: all.filter((s) => s.status === 'Clearance').length,
      byReason,
      timeline: all.slice(0, 20).map((s) => {
        const item = mapDoc(s);
        return {
          employeeName: s.employeeName,
          employeeId: s.employeeId,
          status: s.status,
          resignationStatus: this.computeResignationStatus(item),
          resignationStatusTone: resignationStatusTone(this.computeResignationStatus(item)),
          appliedOn: s.appliedOn,
          approvals: s.parallelApprovals,
        };
      }),
      assetStatus: all.filter((s) => ['Notice Period', 'Clearance'].includes(s.status)).map((s) => ({
        employeeName: s.employeeName,
        assets: s.assets,
      })),
      settlementStatus: all.filter((s) => s.settlement).map((s) => ({
        employeeName: s.employeeName,
        settlement: s.settlement,
      })),
    };
  }

  async getNotifications(user: { role: string }) {
    const role = normRole(user.role);
    const recipient = HR_ROLES.has(role) ? 'hr' : MGR_ROLES.has(role) ? 'manager' : 'employee';
    const all = await this.model.find().sort({ updatedAt: -1 }).limit(50).exec();
    const notes: any[] = [];
    for (const sep of all) {
      for (const n of sep.notifications || []) {
        if (n.recipients?.includes(recipient) || n.recipients?.includes('hr_group') && HR_ROLES.has(role)) {
          notes.push({ ...n, separationId: sep._id?.toString(), employeeName: sep.employeeName });
        }
      }
    }
    return notes.slice(0, 30);
  }

  async downloadDocument(id: string, index: number, res: Response) {
    const sep = await this.model.findById(id);
    if (!sep) throw new NotFoundException('Not found');
    const files = sep.documentFiles?.length ? sep.documentFiles : (sep.documents || []).map((p, i) => ({ path: p, name: basename(p) }));
    const doc = files[index];
    if (!doc) throw new NotFoundException('Document not found');
    const full = join(process.cwd(), doc.path);
    if (!fs.existsSync(full)) throw new NotFoundException('File missing');
    return res.download(full, doc.name || basename(full));
  }
}
