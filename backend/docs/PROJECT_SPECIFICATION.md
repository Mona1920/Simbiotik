# Simbiotik HRMS — Requirements Specification, HLD & LLD

**Project:** Simbiotik Solutions Human Resource Management System (HRMS)  
**Version:** 1.0  
**Date:** July 2026  
**Stack:** NestJS + MongoDB (backend) · Vanilla JS SPA (frontend)

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Plan & Strategy](#2-plan--strategy)
3. [Requirements Specification](#3-requirements-specification)
4. [High-Level Design (HLD)](#4-high-level-design-hld)
5. [Low-Level Design (LLD)](#5-low-level-design-lld)
6. [Appendices](#6-appendices)

> **Visual guides:**
> - [SEQUENCE_DIAGRAMS.md](./SEQUENCE_DIAGRAMS.md) — Current system flows (login, leave, payroll, etc.)
> - [SEPARATION_MANAGEMENT_FRD.md](./SEPARATION_MANAGEMENT_FRD.md) — Proposed Separation Management module (FRD + sequence diagrams)

---

## 1. Executive Summary

Simbiotik HRMS is a role-based Human Resource Management System built for **Simbiotik Tech**. It covers the employee lifecycle from recruitment through onboarding, leave management, attendance analytics, payroll, tax documents, and performance management.

The system follows a **decoupled architecture**:

| Layer | Technology | Responsibility |
|-------|------------|----------------|
| **Frontend** | Static HTML/CSS/JS SPA | UI rendering, client cache, form validation |
| **Backend** | NestJS REST API | Business logic, auth, file storage, data persistence |
| **Database** | MongoDB (`hrms-simbiotik`) | Document storage for all HR entities |
| **File Storage** | Local filesystem (`uploads/`) | PDFs: employee docs, payslips, resumes, job postings |

**Base URLs:**
- Frontend: `http://localhost:3000` (static serve)
- Backend API: `http://localhost:3001/api`
- Swagger: `http://localhost:3001/api/docs`

---

## 2. Plan & Strategy

### 2.1 Documentation Approach

This document was produced using a **parallel subagent strategy** — three independent analysis tracks ran concurrently, then results were merged into this single specification.

```
┌─────────────────────────────────────────────────────────────────┐
│                    PROJECT SPECIFICATION                         │
└───────────────────────────┬─────────────────────────────────────┘
                            │
        ┌───────────────────┼───────────────────┐
        │                   │                   │
        ▼                   ▼                   ▼
┌───────────────┐  ┌───────────────┐  ┌───────────────────┐
│  Subagent 1   │  │  Subagent 2   │  │    Subagent 3     │
│   Backend     │  │   Frontend    │  │  Requirements &   │
│ Architecture  │  │ Architecture  │  │   Data Flows      │
└───────┬───────┘  └───────┬───────┘  └─────────┬─────────┘
        │                  │                    │
        ▼                  ▼                    ▼
  Modules, APIs,     Pages, roles,       Business rules,
  schemas, auth      state, UI perms     workflows, NFRs
        │                  │                    │
        └──────────────────┼────────────────────┘
                           ▼
              Merge → Requirements Spec + HLD + LLD
```

| Subagent | Scope | Output Used In |
|----------|-------|----------------|
| **Backend Explorer** | `backend/src/**` — modules, controllers, services, schemas, guards | §3 (functional reqs), §4 (HLD), §5 (LLD backend) |
| **Frontend Explorer** | `js/**`, `css/**`, `index.html` — pages, permissions, API client | §3 (UI reqs), §4 (HLD), §5 (LLD frontend) |
| **Requirements Explorer** | README, DTOs, seed, workflows, validation rules | §3 (full requirements), §5 (workflows) |

### 2.2 Implementation Phases (Recommended)

| Phase | Focus | Modules |
|-------|-------|---------|
| **Phase 1 — Foundation** | Auth, employee onboarding, dashboard | Auth, Employees, Dashboard |
| **Phase 2 — Core HR** | Leave workflow, attendance API | Leaves, Attendance (CRUD) |
| **Phase 3 — Finance** | Payroll, tax forms | Payroll |
| **Phase 4 — Talent** | Recruitment pipeline, performance | Jobs, Candidates, Performance |
| **Phase 5 — Analytics** | Live reports, feedback UI | Reports, Performance feedback |

### 2.3 Known Gaps to Address

| Gap | Priority | Recommendation |
|-----|----------|----------------|
| No attendance CRUD API | High | Add `AttendanceModule` with daily mark endpoint |
| Seed service disabled | Medium | Re-enable seed with demo data for dev |
| Reports use placeholder data | Medium | Wire reports to dashboard/analytics API |
| Performance feedback API not in UI | Low | Add feedback panel in Performance module |
| Payroll route ordering conflict | Low | Reorder `tax-forms` before `:id/payslip` |

---

## 3. Requirements Specification

### 3.1 Functional Requirements

#### FR-1: Authentication & Access Control

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-1.1 | System shall authenticate users via email/password and issue JWT tokens | Must |
| FR-1.2 | System shall allow first-admin bootstrap when user collection is empty | Must |
| FR-1.3 | HR Manager shall create portal login accounts for employees | Must |
| FR-1.4 | System shall enforce role-based access on all protected endpoints | Must |
| FR-1.5 | Passwords shall be hashed with bcrypt (10 rounds) | Must |
| FR-1.6 | JWT shall expire after configurable TTL (default 24h) | Must |

**Roles:** `admin`, `hr_manager`, `employee`, `reporting_manager`, `project_manager`, `ca`  
**Legacy alias:** `manager` → normalized to `reporting_manager`

---

#### FR-2: Dashboard

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-2.1 | Display total active employees count | Must |
| FR-2.2 | Display pending leave requests (org-wide or own for employees) | Must |
| FR-2.3 | Display present today count (active − on leave) | Must |
| FR-2.4 | Display on-leave today with expandable employee list | Must |
| FR-2.5 | Weekly attendance bar chart (Mon–Sun, present/eligible %) | Must |
| FR-2.6 | Upcoming birthdays in current calendar month | Should |
| FR-2.7 | Next company holiday from calendar | Should |

**Timezone:** `APP_TIMEZONE` (default `Asia/Kolkata`)

---

#### FR-3: Employee Management

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-3.1 | HR/Admin shall onboard employees with full profile | Must |
| FR-3.2 | Employee ID format: `SG00xxx` (unique, uppercase) | Must |
| FR-3.3 | Office email: `@simbiotiktech.com`; personal: `@gmail.com` | Must |
| FR-3.4 | Upload Aadhaar/PAN PDFs and education PDFs on create | Must |
| FR-3.5 | Validate DOB (age ≥ 18), PAN, Aadhaar, UAN, passport, bank uniqueness | Must |
| FR-3.6 | Admin/HR/CA shall view employee list and details | Must |
| FR-3.7 | Admin/HR shall edit employee records | Must |
| FR-3.8 | Create portal login during onboarding | Must |

---

#### FR-4: Leave Management

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-4.1 | Employees shall apply for sick or annual leave | Must |
| FR-4.2 | Multi-stage sequential approval based on applicant role | Must |
| FR-4.3 | Sick leave > 2 days requires medical document upload | Must |
| FR-4.4 | Applicant may soft-delete pending requests | Must |
| FR-4.5 | Approvers act only on their step when prior steps are approved | Must |
| FR-4.6 | Display 4-stage approval tracker in UI | Should |

**Approval chains:**

| Applicant Role | Steps (in order) |
|--------------|------------------|
| employee | Reporting Manager → Project Manager → HR |
| reporting_manager | Project Manager → HR |
| project_manager | HR |
| hr_manager | Admin |

**Leave balances (frontend only):** 6 sick + 18 annual days/year

---

#### FR-5: Attendance

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-5.1 | Store attendance per employee per day (unique index) | Must |
| FR-5.2 | Statuses: Present, Absent, Late, Half Day | Must |
| FR-5.3 | Dashboard shall compute weekly attendance from records | Must |
| FR-5.4 | REST API for attendance CRUD | Should *(not implemented)* |

**Present logic:** Present, Late, Half Day count as present; missing record on today/past days assumed present.

---

#### FR-6: Recruitment

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-6.1 | HR/Admin/PM shall create job postings with mandatory PDF | Must |
| FR-6.2 | Public PDF download for job details (no auth) | Must |
| FR-6.3 | HR/Admin shall manage candidate pipeline | Must |
| FR-6.4 | Employees shall submit referrals with resume | Must |
| FR-6.5 | Non-HR users see only their own referrals | Must |

---

#### FR-7: Payroll & Tax

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-7.1 | HR/Admin/CA shall upload monthly payslips (₹ gross/net) | Must |
| FR-7.2 | Employees view own payslips (last 6 months) | Must |
| FR-7.3 | HR/Admin/CA shall upload Form 16 / tax documents | Must |
| FR-7.4 | Download payslip PDF or text fallback | Must |

---

#### FR-8: Performance Management

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-8.1 | Managers/HR shall set performance goals with progress % | Must |
| FR-8.2 | Upload completed review PDFs | Must |
| FR-8.3 | HR/Admin shall upload performance templates | Must |
| FR-8.4 | Reporting Manager shall add feedback (visible to HR) | Must |
| FR-8.5 | Feedback UI in frontend | Should *(API exists, UI missing)* |

---

#### FR-9: Reports (Admin)

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-9.1 | KPI cards: headcount, leave YTD, open positions, attrition | Should |
| FR-9.2 | Analytics charts from live data | Could *(currently placeholder)* |

---

### 3.2 Non-Functional Requirements

| Category | Requirement |
|----------|-------------|
| **Security** | JWT Bearer auth; bcrypt passwords; role guards on endpoints |
| **Validation** | Global ValidationPipe (whitelist, transform) on all DTOs |
| **Timezone** | `Asia/Kolkata` for date calculations |
| **Locale** | `en-IN` currency (₹); `en-GB` date display |
| **API Docs** | Swagger at `/api/docs` |
| **Health Check** | `GET /api/health` returns status + DB name |
| **File Storage** | PDF-only uploads; local disk under `uploads/` |
| **CORS** | Enabled for frontend origin |
| **Availability** | Stateless API; MongoDB persistence |

---

### 3.3 Role Capability Matrix

| Capability | admin | hr_manager | employee | reporting_mgr | project_mgr | ca |
|------------|:-----:|:----------:|:--------:|:-------------:|:-----------:|:--:|
| Dashboard | ✓ | ✓ | ✓ | ✓ | ✓ | — |
| View employees | ✓ | ✓ | — | — | — | ✓ |
| Onboard employee | ✓ | ✓ | — | — | — | — |
| Apply leave | ✓ | ✓ | ✓ | ✓ | ✓ | — |
| Approve leave | ✓ | ✓ | — | ✓ | ✓ | — |
| Full recruitment pipeline | ✓ | ✓ | — | — | — | — |
| Submit referral | ✓ | ✓ | ✓ | ✓ | ✓ | — |
| Process payroll | ✓ | ✓ | — | — | — | ✓ |
| Performance goals | ✓ | ✓ | — | ✓ | — | — |
| Reports | ✓ | — | — | — | — | — |

---

## 4. High-Level Design (HLD)

### 4.1 System Context Diagram

```
                    ┌─────────────────────────────────────────┐
                    │           External Actors                │
                    │  Admin · HR · Employee · Manager · CA   │
                    └────────────────────┬────────────────────┘
                                         │
                                         │ HTTPS (Browser)
                                         ▼
┌────────────────────────────────────────────────────────────────────────┐
│                         Simbiotik HRMS                                  │
│  ┌──────────────────────┐         REST/JSON         ┌───────────────┐  │
│  │   Frontend SPA       │ ◄──────────────────────► │  NestJS API   │  │
│  │  (HTML/CSS/JS)       │      JWT Bearer Token     │  (Backend)    │  │
│  │  localhost:3000      │                           │ localhost:3001│  │
│  └──────────────────────┘                           └───────┬───────┘  │
│                                                              │          │
└──────────────────────────────────────────────────────────────┼──────────┘
                                                               │
                    ┌──────────────────────────────────────────┼──────────┐
                    │                                          │          │
                    ▼                                          ▼          ▼
            ┌──────────────┐                          ┌──────────────┐  ┌─────────┐
            │   MongoDB    │                          │  File System │  │ Swagger │
            │ hrms-simbiotik│                         │   uploads/   │  │  /docs  │
            └──────────────┘                          └──────────────┘  └─────────┘
```

### 4.2 Container Diagram

```
┌─────────────────────────────────────────────────────────────────────────┐
│                              FRONTEND                                    │
│  ┌─────────┐  ┌─────────┐  ┌──────────┐  ┌───────────┐  ┌──────────┐ │
│  │ app.js  │  │modules.js│  │  api.js  │  │ store.js  │  │validators│ │
│  │(router, │  │(views,  │  │(REST     │  │(localStorage│ │(forms)  │ │
│  │ events) │  │ perms)  │  │ client)  │  │  cache)   │  │          │ │
│  └─────────┘  └─────────┘  └──────────┘  └───────────┘  └──────────┘ │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    │ fetch + JWT
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                              BACKEND (NestJS)                            │
│  ┌──────────────────────────────────────────────────────────────────┐   │
│  │  Global: JwtAuthGuard · RolesGuard · ValidationPipe · CORS      │   │
│  └──────────────────────────────────────────────────────────────────┘   │
│  ┌────────┐ ┌───────────┐ ┌────────┐ ┌─────────┐ ┌─────────┐        │
│  │  Auth  │ │ Employees │ │ Leaves │ │Dashboard│ │  Jobs   │        │
│  └────────┘ └───────────┘ └────────┘ └─────────┘ └─────────┘        │
│  ┌────────────┐ ┌─────────┐ ┌─────────────┐                            │
│  │ Candidates │ │ Payroll │ │ Performance │                            │
│  └────────────┘ └─────────┘ └─────────────┘                            │
│  ┌──────────────────────────────────────────────────────────────────┐   │
│  │  Attendance Schema (read-only via Dashboard — no module yet)     │   │
│  └──────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
                          ┌─────────────────┐
                          │     MongoDB      │
                          │  10 collections  │
                          └─────────────────┘
```

### 4.3 Backend Module Dependency Graph

```
AppModule
├── ConfigModule (env)
├── MongooseModule (MongoDB)
├── JwtModule (global)
├── AuthModule
├── EmployeesModule ──────────────┐
├── LeavesModule                  │
├── DashboardModule ◄─────────────┤ (reads Employees, Leaves, Attendance)
├── JobsModule                    │
├── CandidatesModule              │
├── PayrollModule                 │
├── PerformanceModule             │
└── SeedModule (disabled)
```

### 4.4 Data Flow — Authenticated Request

```
Browser                Frontend              Backend              MongoDB
   │                      │                     │                    │
   │── navigate(page) ───►│                     │                    │
   │                      │── syncFromApi() ───►│                    │
   │                      │   GET /dashboard    │                    │
   │                      │   GET /employees    │── query ──────────►│
   │                      │   GET /leaves ...   │◄── documents ──────│
   │                      │◄── JSON + JWT OK ───│                    │
   │                      │── Store.set*()      │                    │
   │                      │── render HTML       │                    │
   │◄── DOM update ───────│                     │                    │
```

### 4.5 Security Architecture

```
Request
   │
   ▼
┌─────────────────┐     No/Invalid Token
│  JwtAuthGuard   │────────────────────────► 401 Unauthorized
└────────┬────────┘
         │ req.user = { sub, email, role, employeeId }
         ▼
┌─────────────────┐     Role not in @Roles()
│   RolesGuard    │────────────────────────► 403 Forbidden
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│   Controller    │──► Service ──► Mongoose Model ──► MongoDB
└─────────────────┘
```

**Public endpoints:** `GET /health`, `POST /auth/login`, `POST /auth/register`, `GET /jobs/:id/pdf`

### 4.6 Deployment Topology (Development)

| Component | Host | Port | Command |
|-----------|------|------|---------|
| MongoDB | localhost | 27017 | `mongod` |
| Backend | localhost | 3001 | `npm run start:dev` |
| Frontend | localhost | 3000 | `npx serve .` |

**Environment variables:**

| Variable | Default | Purpose |
|----------|---------|---------|
| `PORT` | 3001 | API port |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/hrms-simbiotik` | Database |
| `JWT_SECRET` | *(fallback in code)* | Token signing |
| `JWT_EXPIRES` | 24h | Token TTL |
| `APP_TIMEZONE` | Asia/Kolkata | Date calculations |

---

## 5. Low-Level Design (LLD)

### 5.1 Database Schema (Collections)

#### 5.1.1 Entity Relationship (Logical)

```
users ──(employeeId)──► employees
                            │
         ┌──────────────────┼──────────────────┬─────────────┐
         │                  │                  │             │
         ▼                  ▼                  ▼             ▼
      leaves            payrolls           attendance    performance
         │                  │                               │
         │                  │                          feedbacks
         │                  │
    documents[]         pdfPath
```

All relationships use **string `employeeId`** — no Mongoose `ref`/populate.

#### 5.1.2 Collection Definitions

**users**
```typescript
{
  email: string;      // unique, lowercase
  password: string;   // bcrypt hash
  name: string;
  role: Role;          // admin | hr_manager | employee | ...
  employeeId: string;  // links to employees.employeeId
}
```

**employees**
```typescript
{
  employeeId: string;     // SG00xxx, unique
  name, department, role, status;  // Active | Inactive
  email: string;          // @gmail.com
  officeMail: string;     // @simbiotiktech.com
  dob, joinDate, mobile, pan, aadhaar, uan, pfNo;
  address: { street, city, state, pincode };
  education: [{ degree, institution, year }];
  experience: [{ company, role, duration }];
  passport: { number, expiry };
  idDocuments: [{ name, path }];
  educationDocuments: [{ name, path }];
  supervisor, projectName, bgv;
  strict: false  // allows bankDetails, insurance extras
}
```

**leaves**
```typescript
{
  employeeId, employeeName, applicantEmail, applicantRole;
  leaveType: 'sick' | 'annual';
  fromDate, toDate: string;  // YYYY-MM-DD
  numberOfDays: number;
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected' | 'Deleted';
  approvals: {
    reporting_manager?: ApprovalStep;
    project_manager?: ApprovalStep;
    hr?: ApprovalStep;
    admin?: ApprovalStep;
  };
  documents: [{ name, path }];
}
```

**attendance**
```typescript
{
  employeeId: string;
  date: string;           // YYYY-MM-DD
  status: 'Present' | 'Absent' | 'Late' | 'Half Day';
  remarks?: string;
}
// Unique index: (employeeId, date)
```

**payrolls**
```typescript
{
  employeeId, employeeName, month;  // "July 2026"
  gross, net: number;
  status: string;
  type: 'payslip' | 'tax_form';
  pdfPath?: string;
  financialYear?: string;   // tax forms
  documentType?: string;    // "Form 16"
}
```

**jobs**, **candidates**, **performance**, **feedbacks**, **performancetemplates** — see backend schemas in `src/*/schemas/`.

---

### 5.2 Backend Module Design

#### 5.2.1 Auth Module

| Component | Responsibility |
|-----------|----------------|
| `AuthController` | login, register, createUser |
| `AuthService` | bcrypt compare/hash, JWT sign |
| `JwtAuthGuard` | Verify Bearer token, attach `req.user` |
| `RolesGuard` | Check `@Roles()` against `req.user.role` |

**Login sequence:**
1. Find user by lowercase email
2. `bcrypt.compare(password, hash)`
3. Sign JWT: `{ sub, email, name, role, employeeId }`
4. Return `{ token, ...profile }`

#### 5.2.2 Leave Approval Engine

File: `src/leaves/leave-approvals.ts`

```
buildApprovalsForRole(applicantRole)
    │
    ▼
Initialize steps based on role:
  employee      → [RM: Pending, PM: Pending, HR: Pending]
  reporting_mgr → [PM: Pending, HR: Pending]
  project_mgr   → [HR: Pending]
  hr_manager    → [Admin: Pending]
    │
    ▼
approveStep(leave, approverRole, status)
    │
    ├── Validate: step exists, is Pending, prior steps Approved
    ├── Update step status
    └── Compute overall: all Approved → Approved; any Rejected → Rejected
```

#### 5.2.3 Dashboard Service

File: `src/dashboard/dashboard.service.ts`

| Method | Logic |
|--------|-------|
| `getStats()` | Orchestrates all dashboard data |
| `getWeeklyAttendance()` | Mon–Sun dates; present/eligible per day |
| `countPresentForDate()` | Exclude on-leave; Present/Late/Half Day = present |
| `countOnLeaveForDate()` | Approved leaves overlapping date |
| `buildOnLeaveTodayList()` | Active employees on leave today |
| `getUpcomingBirthdays()` | DOB in current month |
| `getNextHoliday()` | From hardcoded `HOLIDAYS_2026` |

**Weekly bar height formula:**
```
height% = round(present / eligible × 100)
eligible = totalActive − onLeaveForDay
```

#### 5.2.4 File Upload Structure

```
backend/uploads/
├── employee-documents/
│   ├── id/           # Aadhaar, PAN PDFs
│   └── education/    # Degree certificates
├── leave-documents/  # Medical docs
├── job-pdfs/         # Job posting PDFs
├── resumes/          # Candidate resumes
├── payrolls/         # Payslip PDFs
├── performance-templates/
└── performance-docs/ # Review PDFs
```

Served at: `GET /uploads/{path}`

---

### 5.3 API Endpoint Catalog

| Method | Path | Auth | Roles | Purpose |
|--------|------|------|-------|---------|
| GET | `/health` | — | Public | Health check |
| POST | `/auth/login` | — | Public | Login |
| POST | `/auth/register` | — | Public | First admin only |
| POST | `/auth/users` | JWT | hr_manager | Create user |
| GET | `/dashboard` | JWT | All | Dashboard stats |
| GET | `/employees` | JWT | admin, hr, ca | List employees |
| POST | `/employees` | JWT | admin, hr | Onboard (multipart) |
| GET | `/employees/:id` | JWT | admin, hr, ca | Employee detail |
| PATCH | `/employees/:id` | JWT | admin, hr | Update employee |
| GET | `/employees/:id/documents/:type/:index` | JWT | admin, hr, ca | Download doc |
| GET | `/leaves` | JWT | All | List leaves |
| POST | `/leaves` | JWT | All | Apply leave |
| PATCH | `/leaves/:id/approve` | JWT | managers | Step approval |
| PATCH | `/leaves/:id/status` | JWT | managers | Bulk approve/reject |
| DELETE | `/leaves/:id` | JWT | All | Soft delete |
| GET | `/jobs` | JWT | All | List jobs |
| POST | `/jobs` | JWT | admin, hr, pm | Create job |
| GET | `/jobs/:id/pdf` | — | Public | Job PDF |
| GET | `/candidates` | JWT | mixed | Pipeline/referrals |
| POST | `/candidates` | JWT | mixed | Add candidate |
| GET | `/payroll` | JWT | All | List payslips |
| POST | `/payroll` | JWT | admin, hr, ca | Upload payslip |
| GET | `/payroll/tax-forms` | JWT | All | List tax forms |
| POST | `/payroll/tax-forms` | JWT | admin, hr, ca | Upload tax form |
| GET | `/performance` | JWT | All | List goals |
| POST | `/performance` | JWT | admin, hr, rm | Create goal |
| GET | `/performance/feedback` | JWT | All | List feedback |
| POST | `/performance/feedback` | JWT | reporting_mgr | Add feedback |

---

### 5.4 Frontend Module Design

#### 5.4.1 Module Structure

```
js/
├── app.js        # App controller: auth, routing, modals, sync, events
├── modules.js    # View renderers + ROLE_NAV + PERMS + dashboard charts
├── api.js        # REST client (fetch + JWT)
├── store.js      # localStorage cache + leave approval logic
└── validators.js # Form validation rules
```

#### 5.4.2 State Management

| State | Storage | Persistence |
|-------|---------|-------------|
| User + JWT | `Store.user` | localStorage `hrms_user` |
| Domain data | `Store.*` | localStorage `hrms_*` keys |
| Current page | `App.currentPage` | In-memory only |
| Sub-tab | `App.currentSubPage` | In-memory only |

**Sync flow (`syncFromApi`):**
1. Check `API.isOnline()`
2. Parallel fetch all permitted endpoints
3. `Store.set*(data)` for each domain
4. Re-render current page

#### 5.4.3 Navigation Model

No URL router. Sidebar buttons call:
```javascript
navigate(page, subPage?)
  → currentPage = page
  → currentSubPage = subPage || Modules.getDefaultSub(page, role)
  → syncFromApi()
  → renderApp()
```

#### 5.4.4 Permission Check

```javascript
Modules.canAccess(user, 'leave.approval')
  → PERMS['leave.approval'].includes(effectiveRole(user.role))
```

UI patterns:
- Locked sub-tabs: disabled + 🔒
- Hidden action buttons
- Locked panel message for unauthorized sections

#### 5.4.5 Dashboard Chart (Weekly Attendance)

**HTML structure:**
```html
<div class="chart-bars dashboard-weekly-chart">
  <div class="chart-bar-wrap">
    <span class="chart-bar-value">{present count}</span>
    <div class="chart-bar-plot">
      <div class="weekly-bar" style="--bar-height: {pct}"></div>
    </div>
    <span class="chart-bar-label">{Mon..Sun}</span>
  </div>
</div>
```

**Height calculation (frontend):**
```javascript
getWeeklyBarHeight(weekly, index) {
  const present = weekly.present[index] ?? 0;
  const eligible = weekly.eligible[index] ?? weekly.total ?? 0;
  return eligible ? Math.round((present / eligible) * 100) : 0;
}
```

**CSS:**
```css
.dashboard-weekly-chart .weekly-bar {
  height: calc(var(--bar-height, 0) * var(--weekly-plot-height) / 100);
}
```

---

### 5.5 Key Workflows

Detailed **Mermaid sequence diagrams** with explanations are in **[SEQUENCE_DIAGRAMS.md](./SEQUENCE_DIAGRAMS.md)**.

| Workflow | Diagram # |
|----------|-----------|
| App startup & data sync | 1 |
| Login | 2 |
| First admin bootstrap | 3 |
| JWT + role security on every request | 4 |
| Dashboard load & weekly chart | 5 |
| Employee onboarding | 6 |
| Leave application | 7 |
| Leave approval chain | 8 |
| Payroll upload & download | 9 |
| Recruitment referral | 10 |
| Frontend page navigation | 11 |
| End-to-end user journey | 12 |

---

### 5.6 Validation Rules Summary

| Entity | Field | Rule |
|--------|-------|------|
| User | password | Min 6 chars |
| Employee | employeeId | `^SG00[A-Za-z0-9]+$`, unique |
| Employee | email | Must end `@gmail.com`, unique |
| Employee | officeMail | Must end `@simbiotiktech.com`, unique |
| Employee | pan | `ABCDE1234F`, unique |
| Employee | aadhaar | 12 digits, unique |
| Employee | dob | Age ≥ 18 |
| Employee | idDocuments | ≥ 1 PDF required on create |
| Leave | leaveType | sick \| annual |
| Leave | documents | Required if sick && days > 2 |
| Job | pdf | Required on create |
| All uploads | file type | PDF only |

---

## 6. Appendices

### Appendix A — MongoDB Collections

| Collection | Purpose |
|------------|---------|
| `users` | Auth accounts |
| `employees` | Employee profiles |
| `leaves` | Leave requests |
| `attendance` | Daily attendance records |
| `jobs` | Job postings |
| `candidates` | Recruitment pipeline |
| `payrolls` | Payslips + tax forms |
| `performance` | Goals and reviews |
| `feedbacks` | Manager feedback |
| `performancetemplates` | Review templates |

### Appendix B — Tech Stack

| Layer | Technologies |
|-------|--------------|
| Backend | NestJS 10, Mongoose 8, JWT, bcrypt, class-validator, Swagger |
| Frontend | Vanilla JS ES6+, CSS custom properties, Google Fonts |
| Database | MongoDB |
| Dev Tools | TypeScript 5.7, Nest CLI |

### Appendix C — File Structure

```
Simbiotik/
├── index.html
├── css/styles.css
├── js/
│   ├── app.js
│   ├── modules.js
│   ├── api.js
│   ├── store.js
│   └── validators.js
├── assets/
└── backend/
    ├── src/
    │   ├── auth/
    │   ├── employees/
    │   ├── leaves/
    │   ├── dashboard/
    │   ├── jobs/
    │   ├── candidates/
    │   ├── payroll/
    │   ├── performance/
    │   ├── attendance/        # schema only
    │   ├── common/            # guards, validators
    │   └── seed/
    ├── uploads/
    ├── docs/
    │   └── PROJECT_SPECIFICATION.md  ← this file
    └── package.json
```

### Appendix D — Document Revision History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | July 2026 | Auto-generated | Initial requirements, HLD, LLD from codebase analysis |

---

*This specification is reverse-engineered from the Simbiotik HRMS codebase. It reflects implemented behavior, including known gaps and documentation inconsistencies.*
