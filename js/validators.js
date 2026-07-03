const Validators = (() => {
  const DOB_AGE_ERROR = 'Employee must be at least 18 years old.';

  /** Parse YYYY-MM-DD into a local calendar date (midnight). */
  function parseDateOnly(value) {
    const parts = String(value).trim().split('-');
    if (parts.length !== 3) return null;
    const year = Number(parts[0]);
    const month = Number(parts[1]) - 1;
    const day = Number(parts[2]);
    if (!year || month < 0 || !day) return null;
    const date = new Date(year, month, day);
    if (date.getFullYear() !== year || date.getMonth() !== month || date.getDate() !== day) return null;
    date.setHours(0, 0, 0, 0);
    return date;
  }

  function formatDateOnly(date) {
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${month}-${day}`;
  }

  /**
   * Latest selectable DOB: exactly 18 years before today.
   * Used as the HTML date input `max` so today/future dates cannot be picked.
   */
  function maxEmployeeDob() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const maxDob = new Date(today);
    maxDob.setFullYear(maxDob.getFullYear() - 18);
    return formatDateOnly(maxDob);
  }

  /**
   * Employee must be at least 18: reject today, future dates, and DOBs younger than 18.
   * DOB equal to maxEmployeeDob() is valid (exactly 18 years old today).
   */
  function dob(value) {
    if (!value?.trim()) return 'Date of Birth is required';
    const parsed = parseDateOnly(value);
    if (!parsed) return 'Invalid Date of Birth';

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const maxDob = new Date(today);
    maxDob.setFullYear(maxDob.getFullYear() - 18);

    if (parsed.getTime() >= today.getTime() || parsed.getTime() > maxDob.getTime()) {
      return DOB_AGE_ERROR;
    }
    return null;
  }

  const patterns = {
    employeeId: /^SG00[A-Za-z0-9]+$/,
    officeMail: /^[a-zA-Z0-9._%+-]+@simbiotiktech\.com$/,
    personalEmail: /^[a-zA-Z0-9._%+-]+@gmail\.com$/,
    pan: /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/,
    aadhaar: /^[0-9]{12}$/,
    uan: /^[0-9]{12}$/,
    mobile: /^[6-9][0-9]{9}$/,
    bankAccount: /^[0-9]{9,18}$/,
    ifsc: /^[A-Z]{4}0[A-Z0-9]{6}$/
  };

  function test(pattern, value, label) {
    if (!value?.trim()) return `${label} is required`;
    if (!pattern.test(value.trim())) return `Invalid ${label}`;
    return null;
  }

  const UNIQUE_EMPLOYEE_CHECKS = [
    {
      label: 'Employee ID',
      get: (data) => String(data.employeeId || '').toUpperCase().trim(),
      pick: (employee) => String(employee.employeeId || '').toUpperCase().trim(),
    },
    {
      label: 'Personal Gmail',
      get: (data) => String(data.email || '').toLowerCase().trim(),
      pick: (employee) => String(employee.email || '').toLowerCase().trim(),
    },
    {
      label: 'Office Mail',
      get: (data) => String(data.officeMail || '').toLowerCase().trim(),
      pick: (employee) => String(employee.officeMail || '').toLowerCase().trim(),
    },
    {
      label: 'Mobile number',
      get: (data) => String(data.mobile || '').replace(/\s/g, ''),
      pick: (employee) => String(employee.mobile || '').replace(/\s/g, ''),
    },
    {
      label: 'Emergency mobile number',
      get: (data) => String(data.emergencyMobile || '').replace(/\s/g, ''),
      pick: (employee) => String(employee.emergencyMobile || '').replace(/\s/g, ''),
    },
    {
      label: 'Aadhaar number',
      get: (data) => String(data.aadhaar || '').replace(/\s/g, ''),
      pick: (employee) => String(employee.aadhaar || '').replace(/\s/g, ''),
    },
    {
      label: 'PAN',
      get: (data) => String(data.pan || '').toUpperCase().trim(),
      pick: (employee) => String(employee.pan || '').toUpperCase().trim(),
    },
    {
      label: 'PF Number',
      get: (data) => String(data.pfNo || '').toUpperCase().trim(),
      pick: (employee) => String(employee.pfNo || '').toUpperCase().trim(),
    },
    {
      label: 'UAN',
      get: (data) => String(data.uan || '').replace(/\s/g, ''),
      pick: (employee) => String(employee.uan || '').replace(/\s/g, ''),
    },
    {
      label: 'Passport number',
      get: (data) => String(data.passport?.number || '').toUpperCase().trim(),
      pick: (employee) => String(employee.passport?.number || '').toUpperCase().trim(),
    },
    {
      label: 'Bank account number',
      get: (data) => String(data.bankDetails?.accountNumber || '').replace(/\s/g, ''),
      pick: (employee) => String(employee.bankDetails?.accountNumber || '').replace(/\s/g, ''),
    },
  ];

  /** Prevent duplicate contact, identity, passport, and bank details across employees. */
  function employeeFieldConflict(employees, data, excludeEmployeeId) {
    const others = (employees || []).filter((employee) => {
      if (!excludeEmployeeId) return true;
      return employee.id !== excludeEmployeeId && employee.employeeId !== excludeEmployeeId;
    });

    for (const rule of UNIQUE_EMPLOYEE_CHECKS) {
      const value = rule.get(data);
      if (!value) continue;
      const duplicate = others.find((employee) => {
        const existing = rule.pick(employee);
        return existing && existing === value;
      });
      if (duplicate) {
        const who = duplicate.name || duplicate.employeeId || 'another employee';
        return `${rule.label} is already used by ${who}.`;
      }
    }
    return null;
  }

  return {
    employeeId: (v) => test(patterns.employeeId, v, 'Employee ID (format: SG00xxx)'),
    officeMail: (v) => test(patterns.officeMail, v, 'Office Mail (@simbiotiktech.com)'),
    personalEmail: (v) => test(patterns.personalEmail, v, 'Personal Email (Gmail)'),
    pan: (v) => test(patterns.pan, v.toUpperCase(), 'PAN Number'),
    aadhaar: (v) => test(patterns.aadhaar, v.replace(/\s/g, ''), 'Aadhaar Number'),
    uan: (v) => test(patterns.uan, v.replace(/\s/g, ''), 'UAN Number'),
    pf: (v) => {
      const val = v?.trim().toUpperCase();
      if (!val) return 'PF Number is required';
      if (val.length < 10 || val.length > 22) return 'Invalid PF Number';
      return null;
    },
    mobile: (v) => test(patterns.mobile, v.replace(/\s/g, ''), 'Mobile Number'),
    bankAccount: (v) => test(patterns.bankAccount, v.replace(/\s/g, ''), 'Account Number'),
    ifsc: (v) => test(patterns.ifsc, v.toUpperCase(), 'IFSC Code'),
    required: (v, label) => (!v?.trim() ? `${label} is required` : null),
    maxEmployeeDob,
    dob,
    employeeFieldConflict
  };
})();
