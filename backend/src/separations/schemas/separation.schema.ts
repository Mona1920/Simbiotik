import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export const SEPARATION_STATUSES = [
  'Submitted',
  'Pending Approvals',
  'Pending Manager Approval',
  'Pending HR Approval',
  'Notice Period',
  'Clearance',
  'Separated',
  'Rejected',
  'Withdrawn',
] as const;

export const APPROVAL_DECISION = ['Pending', 'Approved', 'Rejected'] as const;

@Schema({ timestamps: true, collection: 'separations' })
export class Separation extends Document {
  @Prop({ required: true }) employeeId: string;
  @Prop({ required: true }) employeeName: string;
  @Prop() applicantEmail?: string;
  @Prop({ required: true }) reason: string;
  @Prop() comments?: string;
  @Prop({ required: true }) resignationDate: string;
  @Prop({ required: true }) proposedLWD: string;
  @Prop() noticePeriodDays?: number;
  @Prop() noticeStartDate?: string;
  @Prop() lastWorkingDay?: string;
  @Prop() remainingDays?: number;
  @Prop({ default: 'Submitted', enum: SEPARATION_STATUSES }) status: string;

  @Prop({
    type: {
      manager: { type: String, default: 'Pending' },
      hr: { type: String, default: 'Pending' },
      hrGroup: { type: String, default: 'Pending' },
    },
    default: { manager: 'Pending', hr: 'Pending', hrGroup: 'Pending' },
  })
  parallelApprovals: { manager: string; hr: string; hrGroup: string };

  @Prop({
    type: {
      manager: String,
      hr: String,
      hrGroup: String,
    },
    default: {},
  })
  approvalComments: { manager?: string; hr?: string; hrGroup?: string };

  @Prop() rejectionReason?: string;
  @Prop() rejectedBy?: string;

  @Prop({
    type: [{
      stage: String,
      action: String,
      byRole: String,
      byName: String,
      comments: String,
      at: String,
    }],
    default: [],
  })
  approvalHistory: Array<{
    stage: string;
    action: string;
    byRole: string;
    byName: string;
    comments?: string;
    at: string;
  }>;

  @Prop({
    type: {
      manager: { type: String, default: 'Pending' },
      hr: { type: String, default: 'Pending' },
      it: { type: String, default: 'Pending' },
      finance: { type: String, default: 'Pending' },
      admin: { type: String, default: 'Pending' },
      security: { type: String, default: 'Pending' },
    },
    default: {
      manager: 'Pending', hr: 'Pending', it: 'Pending',
      finance: 'Pending', admin: 'Pending', security: 'Pending',
    },
  })
  noc: Record<string, string>;

  @Prop({
    type: [{
      department: String,
      approvedBy: String,
      approvedAt: String,
      comments: String,
      status: String,
    }],
    default: [],
  })
  nocHistory: Array<{
    department: string;
    approvedBy?: string;
    approvedAt?: string;
    comments?: string;
    status: string;
  }>;

  @Prop({
    type: {
      hr: { type: String, default: 'Pending' },
      manager: { type: String, default: 'Pending' },
      it: { type: String, default: 'Pending' },
      finance: { type: String, default: 'Pending' },
      admin: { type: String, default: 'Pending' },
      payroll: { type: String, default: 'Pending' },
    },
    default: {
      hr: 'Pending', manager: 'Pending', it: 'Pending',
      finance: 'Pending', admin: 'Pending', payroll: 'Pending',
    },
  })
  clearances: Record<string, string>;

  @Prop({
    type: {
      status: { type: String, default: 'Pending' },
      replacementEmployeeId: String,
      managerNotes: String,
      documents: { type: [String], default: [] },
    },
    default: { status: 'Pending', documents: [] },
  })
  knowledgeTransfer: {
    status: string;
    replacementEmployeeId?: string;
    managerNotes?: string;
    documents: string[];
  };

  @Prop({
    type: {
      laptop: { type: String, default: 'Pending' },
      idCard: { type: String, default: 'Pending' },
      accessCard: { type: String, default: 'Pending' },
      other: { type: String, default: 'Pending' },
    },
    default: { laptop: 'Pending', idCard: 'Pending', accessCard: 'Pending', other: 'Pending' },
  })
  assets: Record<string, string>;

  @Prop({ type: Object, default: null }) exitInterview?: Record<string, string> | null;
  @Prop({ type: Object, default: null }) settlement?: Record<string, unknown> | null;

  @Prop({
    type: [{
      name: String,
      type: String,
      path: String,
      uploadedBy: String,
      uploadedAt: String,
      status: { type: String, default: 'Uploaded' },
    }],
    default: [],
  })
  documentFiles: Array<{
    name: string;
    type: string;
    path: string;
    uploadedBy: string;
    uploadedAt: string;
    status: string;
  }>;

  @Prop({ type: [String], default: [] }) documents: string[];

  @Prop({
    type: [{
      event: String,
      message: String,
      recipients: [String],
      at: String,
      read: { type: Boolean, default: false },
    }],
    default: [],
  })
  notifications: Array<{
    event: string;
    message: string;
    recipients: string[];
    at: string;
    read: boolean;
  }>;

  @Prop() appliedOn?: string;
}

export const SeparationSchema = SchemaFactory.createForClass(Separation);
