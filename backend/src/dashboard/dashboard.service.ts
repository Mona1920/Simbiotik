import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Employee } from '../employees/schemas/employee.schema';
import { Leave } from '../leaves/schemas/leave.schema';
import { Attendance } from '../attendance/attendance.schema';

const HOLIDAYS_2026 = [
  { name: "New Year's Day", date: '2026-01-01', day: 'Thursday' },
  { name: 'Republic Day', date: '2026-01-26', day: 'Monday' },
  { name: 'Ugadi', date: '2026-03-19', day: 'Thursday' },
  { name: 'Labour Day', date: '2026-05-01', day: 'Friday' },
  { name: 'Janmashtami', date: '2026-09-04', day: 'Friday' },
  { name: 'Ganesh Chaturthi', date: '2026-09-14', day: 'Monday' },
  { name: 'Gandhi Jayanti', date: '2026-10-02', day: 'Friday' },
  { name: 'Dussehra', date: '2026-10-20', day: 'Tuesday' },
  { name: 'Diwali', date: '2026-11-09', day: 'Monday' },
  { name: 'Christmas Day', date: '2026-12-25', day: 'Friday' },
];

const PRESENT_STATUSES = new Set(['Present']);

@Injectable()
export class DashboardService {
  constructor(
    @InjectModel(Employee.name) private employeeModel: Model<Employee>,
    @InjectModel(Leave.name) private leaveModel: Model<Leave>,
    @InjectModel(Attendance.name) private attendanceModel: Model<Attendance>,
  ) {}

  /** Local calendar date (YYYY-MM-DD) — avoids UTC off-by-one around midnight. */
  private todayString() {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: process.env.APP_TIMEZONE || 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  }

  private normalizeEmployeeId(value: unknown) {
    return String(value ?? '').trim().toUpperCase();
  }

  private resolveEmployeeId(employee: Employee) {
    return this.normalizeEmployeeId(employee.employeeId || employee._id);
  }

  private parseDob(dob?: string) {
    if (!dob) return null;
    const parts = dob.trim().split(/[-/]/);
    if (parts.length !== 3) return null;
    let day: number;
    let month: number;
    let year: number;
    if (parts[0].length === 4) {
      year = Number(parts[0]);
      month = Number(parts[1]) - 1;
      day = Number(parts[2]);
    } else {
      day = Number(parts[0]);
      month = Number(parts[1]) - 1;
      year = Number(parts[2]);
    }
    if (!day || month < 0 || !year) return null;
    return { day, month, year };
  }

  private groupBirthdaysByDate(
    entries: Array<{ name: string; employeeId: string; date: string; daysUntil: number; label: string } | null>,
  ) {
    const groups = new Map<string, { daysUntil: number; label: string; date: string; names: string[] }>();

    for (const entry of entries) {
      if (!entry) continue;
      const key = entry.date;
      const existing = groups.get(key);
      if (!existing) {
        groups.set(key, {
          daysUntil: entry.daysUntil,
          label: entry.label,
          date: entry.date,
          names: [entry.name],
        });
      } else {
        existing.names.push(entry.name);
      }
    }

    return Array.from(groups.values()).map((group) => ({
      daysUntil: group.daysUntil,
      label: group.label,
      date: group.date,
      name: group.names.join(' & '),
      names: group.names,
    }));
  }

  private getUpcomingBirthdays(employees: Employee[]) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const currentMonth = today.getMonth();

    const entries = employees
      .map((employee) => {
        const parsed = this.parseDob(employee.dob);
        if (!parsed) return null;
        // Only birthdays still coming up in the current calendar month.
        if (parsed.month !== currentMonth) return null;
        const next = new Date(today.getFullYear(), parsed.month, parsed.day);
        if (next.getTime() < today.getTime()) return null;
        const daysUntil = Math.ceil((next.getTime() - today.getTime()) / 86400000);
        const month = String(next.getMonth() + 1).padStart(2, '0');
        const day = String(next.getDate()).padStart(2, '0');
        return {
          name: employee.name,
          employeeId: employee.employeeId,
          date: `${next.getFullYear()}-${month}-${day}`,
          daysUntil,
          label: next.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }),
        };
      })
      .filter(Boolean);

    return this.groupBirthdaysByDate(entries)
      .sort((a, b) => a.daysUntil - b.daysUntil);
  }

  private getNextHoliday() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const upcoming = HOLIDAYS_2026
      .map((holiday) => ({ ...holiday, at: new Date(`${holiday.date}T00:00:00`) }))
      .filter((holiday) => holiday.at >= today)
      .sort((a, b) => a.at.getTime() - b.at.getTime());
    const next = upcoming[0];
    if (!next) return null;
    const daysUntil = Math.ceil((next.at.getTime() - today.getTime()) / 86400000);
    return {
      name: next.name,
      date: next.date,
      day: next.day,
      daysUntil,
      label: next.at.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
    };
  }

  private formatDateString(date: Date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private parseDateString(dateStr: string) {
    const [year, month, day] = dateStr.split('-').map(Number);
    return new Date(year, month - 1, day);
  }

  /** Monday–Sunday date strings for the week containing today (app calendar). */
  private getCurrentWeekDateStrings() {
    const today = this.parseDateString(this.todayString());
    const weekday = today.getDay();
    const mondayOffset = weekday === 0 ? -6 : 1 - weekday;
    const monday = new Date(today);
    monday.setDate(today.getDate() + mondayOffset);

    return Array.from({ length: 7 }, (_, index) => {
      const day = new Date(monday);
      day.setDate(monday.getDate() + index);
      return this.formatDateString(day);
    });
  }

  private countsAsPresent(status: string | undefined, assumePresentIfMissing: boolean) {
    const normalized = String(status || '').trim();
    if (normalized === 'Absent') return false;
    if (normalized === 'Present' || normalized === 'Late' || normalized === 'Half Day') return true;
    return assumePresentIfMissing && !normalized;
  }

  private countOnLeaveForDate(
    dateStr: string,
    activeEmployees: Employee[],
    approvedLeaves: Leave[],
  ) {
    const activeIds = new Set(activeEmployees.map((employee) => this.resolveEmployeeId(employee)));
    return new Set(
      approvedLeaves
        .filter(
          (leave) =>
            leave.fromDate <= dateStr
            && leave.toDate >= dateStr
            && activeIds.has(this.normalizeEmployeeId(leave.employeeId)),
        )
        .map((leave) => this.normalizeEmployeeId(leave.employeeId)),
    ).size;
  }

  private countPresentForDate(
    dateStr: string,
    activeEmployees: Employee[],
    approvedLeaves: Leave[],
    attendanceRecords: Attendance[],
    todayString: string,
  ) {
    if (dateStr > todayString) return 0;

    const activeIds = new Set(activeEmployees.map((employee) => this.resolveEmployeeId(employee)));
    const onLeaveIds = new Set(
      approvedLeaves
        .filter((leave) => leave.fromDate <= dateStr && leave.toDate >= dateStr)
        .map((leave) => this.normalizeEmployeeId(leave.employeeId))
        .filter((employeeId) => activeIds.has(employeeId)),
    );

    const dayRecords = attendanceRecords.filter((record) => record.date === dateStr);
    const isToday = dateStr === todayString;
    const assumePresentIfMissing = isToday || dayRecords.length === 0;

    const attendanceByEmployeeId = new Map<string, string>();
    for (const record of dayRecords) {
      const employeeId = this.normalizeEmployeeId(record.employeeId);
      if (!employeeId || !activeIds.has(employeeId) || attendanceByEmployeeId.has(employeeId)) continue;
      attendanceByEmployeeId.set(employeeId, String(record.status || '').trim());
    }

    let present = 0;
    for (const employee of activeEmployees) {
      const employeeId = this.resolveEmployeeId(employee);
      if (onLeaveIds.has(employeeId)) continue;
      const status = attendanceByEmployeeId.get(employeeId);
      if (this.countsAsPresent(status, assumePresentIfMissing)) present += 1;
    }
    return present;
  }

  private async getWeeklyAttendance(activeEmployees: Employee[]) {
    const labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const total = activeEmployees.length;
    const weekDates = this.getCurrentWeekDateStrings();
    const todayString = this.todayString();

    if (!total) {
      return {
        labels,
        present: labels.map(() => 0),
        eligible: labels.map(() => 0),
        total: 0,
        heights: labels.map(() => 0),
      };
    }

    const [attendanceRecords, approvedLeaves] = await Promise.all([
      this.attendanceModel.find({ date: { $in: weekDates } }).exec(),
      this.leaveModel.find({
        status: 'Approved',
        fromDate: { $lte: weekDates[6] },
        toDate: { $gte: weekDates[0] },
      }).exec(),
    ]);

    const present = weekDates.map((dateStr) =>
      this.countPresentForDate(dateStr, activeEmployees, approvedLeaves, attendanceRecords, todayString),
    );
    const eligible = weekDates.map((dateStr) => {
      if (dateStr > todayString) return 0;
      return Math.max(0, total - this.countOnLeaveForDate(dateStr, activeEmployees, approvedLeaves));
    });
    const heights = present.map((value, index) => {
      const dayEligible = eligible[index];
      if (!dayEligible) return 0;
      return Math.round((value / dayEligible) * 100);
    });

    return {
      labels,
      present,
      eligible,
      total,
      heights,
    };
  }

  private buildOnLeaveTodayList(activeEmployees: Employee[], approvedLeaves: Leave[]) {
    const activeById = new Map(
      activeEmployees.map((employee) => [this.resolveEmployeeId(employee), employee]),
    );
    const seen = new Set<string>();
    const list: Array<{
      name: string;
      employeeId: string;
      leaveType: string;
      fromDate: string;
      toDate: string;
    }> = [];

    for (const leave of approvedLeaves) {
      const employeeId = this.normalizeEmployeeId(leave.employeeId);
      if (!activeById.has(employeeId) || seen.has(employeeId)) continue;
      seen.add(employeeId);
      const employee = activeById.get(employeeId)!;
      list.push({
        name: employee.name || leave.employeeName,
        employeeId: String(employee.employeeId || employeeId),
        leaveType: leave.leaveType,
        fromDate: leave.fromDate,
        toDate: leave.toDate,
      });
    }

    return list.sort((a, b) => a.name.localeCompare(b.name));
  }

  private isPresentStatus(status?: string) {
    return PRESENT_STATUSES.has(String(status || '').trim());
  }

  async getStats() {
    const todayString = this.todayString();

    const [employees, pendingLeaves, approvedLeaves, attendanceRecords] = await Promise.all([
      this.employeeModel.find().exec(),
      this.leaveModel.countDocuments({ status: 'Pending' }),
      this.leaveModel.find({
        status: 'Approved',
        fromDate: { $lte: todayString },
        toDate: { $gte: todayString },
      }).exec(),
      this.attendanceModel.find({ date: todayString }).exec(),
    ]);

    const allEmployees = employees || [];
    const activeEmployees = allEmployees.filter((employee) => employee.status === 'Active');
    const totalEmployees = activeEmployees.length;

    const activeEmployeeIds = new Set(activeEmployees.map((employee) => this.resolveEmployeeId(employee)));

    const onLeaveEmployeeIds = new Set(
      approvedLeaves
        .filter((leave) => activeEmployeeIds.has(this.normalizeEmployeeId(leave.employeeId)))
        .map((leave) => this.normalizeEmployeeId(leave.employeeId)),
    );

    const onLeaveToday = this.buildOnLeaveTodayList(activeEmployees, approvedLeaves);

    const attendanceByEmployeeId = new Map<string, string>();
    for (const record of attendanceRecords || []) {
      const employeeId = this.normalizeEmployeeId(record.employeeId);
      if (!employeeId || !activeEmployeeIds.has(employeeId)) continue;
      if (!attendanceByEmployeeId.has(employeeId)) {
        attendanceByEmployeeId.set(employeeId, String(record.status || '').trim());
      }
    }

    let presentToday = 0;
    for (const employee of activeEmployees) {
      const employeeId = this.resolveEmployeeId(employee);
      if (onLeaveEmployeeIds.has(employeeId)) continue;

      const status = attendanceByEmployeeId.get(employeeId);
      if (status === 'Absent') continue;
      if (status === undefined || this.isPresentStatus(status)) {
        presentToday += 1;
      }
    }

    const onLeave = onLeaveToday.length;
    const absentToday = Math.max(0, totalEmployees - presentToday - onLeave);

    return {
      asOfDate: todayString,
      totalEmployees,
      onLeave,
      onLeaveToday,
      leaveRequests: pendingLeaves,
      attendance: {
        present: presentToday,
        absent: absentToday,
        onLeave,
      },
      weeklyAttendance: await this.getWeeklyAttendance(activeEmployees),
      upcomingBirthdays: this.getUpcomingBirthdays(activeEmployees),
      nextHoliday: this.getNextHoliday(),
    };
  }
}
