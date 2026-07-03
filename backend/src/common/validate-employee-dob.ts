/** Shown when DOB is today, in the future, or makes the employee younger than 18. */
export const EMPLOYEE_MIN_AGE_ERROR = 'Employee must be at least 18 years old.';

/** Parse YYYY-MM-DD into a local calendar date (midnight). */
function parseDateOnly(value: string): Date | null {
  const parts = value.trim().split('-');
  if (parts.length !== 3) return null;

  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  if (!year || month < 0 || !day) return null;

  const date = new Date(year, month, day);
  if (date.getFullYear() !== year || date.getMonth() !== month || date.getDate() !== day) {
    return null;
  }
  date.setHours(0, 0, 0, 0);
  return date;
}

function formatDateOnly(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/**
 * Latest selectable DOB: the calendar date exactly 18 years before today.
 * Selecting this date means the employee turns 18 today (minimum allowed age).
 */
export function getMaxEmployeeDob(): string {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const maxDob = new Date(today);
  maxDob.setFullYear(maxDob.getFullYear() - 18);
  return formatDateOnly(maxDob);
}

/**
 * Enforces 18+ age for employee registration:
 * - Today and future dates are rejected (age < 18).
 * - Any DOB after the max allowed date is rejected (younger than 18).
 * - DOB on the max allowed date is accepted (exactly 18 today).
 */
export function validateEmployeeDob(dob?: string): string | null {
  if (!dob?.trim()) return 'Date of Birth is required';

  const parsed = parseDateOnly(dob);
  if (!parsed) return 'Invalid Date of Birth';

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const maxDob = new Date(today);
  maxDob.setFullYear(maxDob.getFullYear() - 18);

  if (parsed.getTime() >= today.getTime() || parsed.getTime() > maxDob.getTime()) {
    return EMPLOYEE_MIN_AGE_ERROR;
  }

  return null;
}
