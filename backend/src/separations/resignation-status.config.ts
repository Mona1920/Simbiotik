export const RESIGNATION_STATUS_VALUES = [
  'Draft',
  'Submitted',
  'Pending Review',
  'Manager Approved',
  'HR Approved',
  'HR Group Approved',
  'Rejected',
  'Knowledge Transfer In Progress',
  'Asset Clearance In Progress',
  'Exit Interview Scheduled',
  'Final Settlement In Progress',
  'Completed',
] as const;

export type ResignationStatusValue = typeof RESIGNATION_STATUS_VALUES[number];

export const RESIGNATION_STATUS_TONES = ['grey', 'blue', 'green', 'orange', 'red', 'purple'] as const;
export type ResignationStatusTone = typeof RESIGNATION_STATUS_TONES[number];

export const RESIGNATION_STATUS_CONFIG: Array<{
  value: ResignationStatusValue;
  tone: ResignationStatusTone;
}> = [
  { value: 'Draft', tone: 'grey' },
  { value: 'Submitted', tone: 'blue' },
  { value: 'Pending Review', tone: 'blue' },
  { value: 'Manager Approved', tone: 'green' },
  { value: 'HR Approved', tone: 'green' },
  { value: 'HR Group Approved', tone: 'green' },
  { value: 'Rejected', tone: 'red' },
  { value: 'Knowledge Transfer In Progress', tone: 'orange' },
  { value: 'Asset Clearance In Progress', tone: 'orange' },
  { value: 'Exit Interview Scheduled', tone: 'orange' },
  { value: 'Final Settlement In Progress', tone: 'orange' },
  { value: 'Completed', tone: 'purple' },
];

export function resignationStatusTone(status: string): ResignationStatusTone {
  return RESIGNATION_STATUS_CONFIG.find((c) => c.value === status)?.tone ?? 'grey';
}
