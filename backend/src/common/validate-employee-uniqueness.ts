import { Model } from 'mongoose';
import { Employee } from '../employees/schemas/employee.schema';

export type EmployeeUniqueInput = {
  employeeId?: string;
  email?: string;
  officeMail?: string;
  mobile?: string;
  emergencyMobile?: string;
  aadhaar?: string;
  pan?: string;
  pfNo?: string;
  uan?: string;
  passport?: { number?: string };
  bankDetails?: { accountNumber?: string };
};

type FieldRule = {
  label: string;
  mongoField: string;
  getValue: (input: EmployeeUniqueInput) => string | undefined;
  getExisting: (doc: Record<string, unknown>) => string | undefined;
  normalize: (value: string) => string;
};

const FIELD_RULES: FieldRule[] = [
  {
    label: 'Employee ID',
    mongoField: 'employeeId',
    getValue: (input) => input.employeeId,
    getExisting: (doc) => String(doc.employeeId || ''),
    normalize: (value) => value.toUpperCase().trim(),
  },
  {
    label: 'Personal Gmail',
    mongoField: 'email',
    getValue: (input) => input.email,
    getExisting: (doc) => String(doc.email || ''),
    normalize: (value) => value.toLowerCase().trim(),
  },
  {
    label: 'Office Mail',
    mongoField: 'officeMail',
    getValue: (input) => input.officeMail,
    getExisting: (doc) => String(doc.officeMail || ''),
    normalize: (value) => value.toLowerCase().trim(),
  },
  {
    label: 'Mobile number',
    mongoField: 'mobile',
    getValue: (input) => input.mobile,
    getExisting: (doc) => String(doc.mobile || ''),
    normalize: (value) => value.replace(/\s/g, ''),
  },
  {
    label: 'Emergency mobile number',
    mongoField: 'emergencyMobile',
    getValue: (input) => input.emergencyMobile,
    getExisting: (doc) => String(doc.emergencyMobile || ''),
    normalize: (value) => value.replace(/\s/g, ''),
  },
  {
    label: 'Aadhaar number',
    mongoField: 'aadhaar',
    getValue: (input) => input.aadhaar,
    getExisting: (doc) => String(doc.aadhaar || ''),
    normalize: (value) => value.replace(/\s/g, ''),
  },
  {
    label: 'PAN',
    mongoField: 'pan',
    getValue: (input) => input.pan,
    getExisting: (doc) => String(doc.pan || ''),
    normalize: (value) => value.toUpperCase().trim(),
  },
  {
    label: 'PF Number',
    mongoField: 'pfNo',
    getValue: (input) => input.pfNo,
    getExisting: (doc) => String(doc.pfNo || ''),
    normalize: (value) => value.toUpperCase().trim(),
  },
  {
    label: 'UAN',
    mongoField: 'uan',
    getValue: (input) => input.uan,
    getExisting: (doc) => String(doc.uan || ''),
    normalize: (value) => value.replace(/\s/g, ''),
  },
  {
    label: 'Passport number',
    mongoField: 'passport.number',
    getValue: (input) => input.passport?.number,
    getExisting: (doc) => String((doc.passport as { number?: string } | undefined)?.number || ''),
    normalize: (value) => value.toUpperCase().trim(),
  },
  {
    label: 'Bank account number',
    mongoField: 'bankDetails.accountNumber',
    getValue: (input) => input.bankDetails?.accountNumber,
    getExisting: (doc) => String((doc.bankDetails as { accountNumber?: string } | undefined)?.accountNumber || ''),
    normalize: (value) => value.replace(/\s/g, ''),
  },
];

function buildConflictMessage(existing: Record<string, unknown>, input: EmployeeUniqueInput): string {
  const employeeLabel = String(existing.name || existing.employeeId || 'another employee');
  for (const rule of FIELD_RULES) {
    const incoming = rule.getValue(input);
    if (!incoming?.trim()) continue;
    const normalizedIncoming = rule.normalize(incoming);
    const normalizedExisting = rule.normalize(rule.getExisting(existing));
    if (normalizedIncoming && normalizedIncoming === normalizedExisting) {
      return `${rule.label} is already used by ${employeeLabel}.`;
    }
  }
  return 'One or more details are already registered to another employee.';
}

/** Each employee must have unique contact, identity, passport, and bank account values. */
export async function findEmployeeUniqueConflict(
  model: Model<Employee>,
  input: EmployeeUniqueInput,
  excludeId?: string,
): Promise<string | null> {
  const conditions: Record<string, string>[] = [];

  for (const rule of FIELD_RULES) {
    const raw = rule.getValue(input);
    if (!raw?.trim()) continue;
    conditions.push({ [rule.mongoField]: rule.normalize(raw) });
  }

  if (!conditions.length) return null;

  const query: Record<string, unknown> = { $or: conditions };
  if (excludeId) query._id = { $ne: excludeId };

  const conflict = await model.findOne(query).lean().exec();
  if (!conflict) return null;

  return buildConflictMessage(conflict as Record<string, unknown>, input);
}
