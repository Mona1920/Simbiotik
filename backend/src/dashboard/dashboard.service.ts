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

    const entries = employees
      .map((employee) => {
        const parsed = this.parseDob(employee.dob);
        if (!parsed) return null;
        let next = new Date(today.getFullYear(), parsed.month, parsed.day);
        if (next < today) next = new Date(today.getFullYear() + 1, parsed.month, parsed.day);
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
      .sort((a, b) => a.daysUntil - b.daysUntil)
      .slice(0, 5);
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

  private getWeeklyAttendance(activeCount: number) {
    const labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const rates = [0.92, 0.9, 0.88, 0.91, 0.86, 0.35, 0.12];
    const present = rates.map((rate) => Math.max(0, Math.round(activeCount * rate)));
    const max = Math.max(...present, 1);
    return {
      labels,
      present,
      total: activeCount,
      heights: present.map((value) => Math.round((value / max) * 100)),
    };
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

    const employeeIds = new Set(allEmployees.map((employee) => this.resolveEmployeeId(employee)));

    const onLeaveEmployeeIds = new Set(
      approvedLeaves
        .filter((leave) => employeeIds.has(this.normalizeEmployeeId(leave.employeeId)))
        .map((leave) => this.normalizeEmployeeId(leave.employeeId)),
    );

    const attendanceByEmployeeId = new Map<string, string>();
    for (const record of attendanceRecords || []) {
      const employeeId = this.normalizeEmployeeId(record.employeeId);
      if (!employeeId || !employeeIds.has(employeeId)) continue;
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

    const onLeave = onLeaveEmployeeIds.size;
    const absentToday = Math.max(0, totalEmployees - presentToday - onLeave);

    return {
      asOfDate: todayString,
      totalEmployees,
      onLeave,
      leaveRequests: pendingLeaves,
      attendance: {
        present: presentToday,
        absent: absentToday,
        onLeave,
      },
      weeklyAttendance: this.getWeeklyAttendance(totalEmployees),
      upcomingBirthdays: this.getUpcomingBirthdays(activeEmployees),
      nextHoliday: this.getNextHoliday(),
    };
  }
}
