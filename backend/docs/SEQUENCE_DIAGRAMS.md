# Simbiotik HRMS — Sequence Diagram Guide

This guide explains **how the system works step-by-step** using sequence diagrams.  
Read each diagram **top to bottom** — every arrow is one action in time order.

**Actors used in diagrams:**

| Actor | What it is |
|-------|------------|
| **User** | HR, Admin, Employee, Manager, or CA using the browser |
| **Browser / Frontend** | The web page (`index.html` + `js/app.js`, `modules.js`, etc.) |
| **API (Backend)** | NestJS server at `localhost:3001/api` |
| **MongoDB** | Database storing employees, leaves, payroll, etc. |
| **File Storage** | Folder `backend/uploads/` for PDF files |

---

## 1. Big Picture — What Happens When You Open the App

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Browser as Frontend (Browser)
    participant API as Backend API
    participant DB as MongoDB

    User->>Browser: Open http://localhost:3000
    Browser->>Browser: Check localStorage for saved login (JWT)

    alt Not logged in
        Browser->>User: Show Login page
    else Already logged in
        Browser->>API: GET /health (is server online?)
        API-->>Browser: { status: ok }
        Browser->>API: GET /dashboard, /employees, /leaves ... (with JWT)
        API->>DB: Query collections
        DB-->>API: Data
        API-->>Browser: JSON response
        Browser->>Browser: Save data in Store (localStorage)
        Browser->>User: Show Dashboard with charts & stats
    end
```

**In simple words:**  
The app first checks if you are already logged in. If yes, it calls the backend, loads all HR data, caches it in the browser, and renders the dashboard.

---

## 2. Login Flow

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Browser as Frontend
    participant API as Auth API
    participant DB as MongoDB

    User->>Browser: Enter email + password, click Sign In
    Browser->>API: POST /auth/login { email, password }

    API->>DB: Find user by email
    DB-->>API: User record (with bcrypt password hash)

    alt Wrong email or password
        API-->>Browser: 401 Unauthorized
        Browser->>User: Show error message
    else Valid credentials
        API->>API: bcrypt.compare(password, hash)
        API->>API: Create JWT token (role, employeeId, etc.)
        API-->>Browser: { token, name, role, employeeId }
        Browser->>Browser: Save user + token in localStorage
        Browser->>API: Sync all data (dashboard, leaves, ...)
        Browser->>User: Redirect to Main Dashboard
    end
```

**In simple words:**  
You send email/password → backend checks MongoDB → if correct, you get a **JWT token** (like a digital ID card). Every future request sends this token in the header: `Authorization: Bearer <token>`.

---

## 3. First-Time Admin Setup (Empty Database)

```mermaid
sequenceDiagram
    autonumber
    actor Admin as First Admin
    participant Browser as Frontend
    participant API as Auth API
    participant DB as MongoDB

    Admin->>Browser: Click "First time? Create admin account"
    Admin->>Browser: Fill name, email, password, employee ID
    Browser->>API: POST /auth/register { ... }

    API->>DB: Count users in database

    alt Database already has users
        API-->>Browser: 403 Forbidden
        Browser->>Admin: "Registration not allowed"
    else Database is empty
        API->>API: Hash password with bcrypt
        API->>DB: Insert first admin user
        API->>API: Sign JWT
        API-->>Browser: { token, role: admin, ... }
        Browser->>Admin: Logged in as Admin
    end
```

**In simple words:**  
This works **only once** — when no users exist. It creates the very first admin account so someone can start using the system.

---

## 4. Every Protected API Request (Security Check)

```mermaid
sequenceDiagram
    autonumber
    participant Browser as Frontend
    participant Guard as JwtAuthGuard
    participant Roles as RolesGuard
    participant Controller as Controller + Service
    participant DB as MongoDB

    Browser->>Guard: Request + Authorization: Bearer JWT

    alt Token missing or expired
        Guard-->>Browser: 401 Unauthorized
    else Token valid
        Guard->>Guard: Decode JWT → req.user { role, employeeId }
        Guard->>Roles: Pass to role check

        alt User role not allowed for this endpoint
            Roles-->>Browser: 403 Forbidden
        else Role allowed
            Roles->>Controller: Execute business logic
            Controller->>DB: Read / write data
            DB-->>Controller: Result
            Controller-->>Browser: 200 OK + JSON
        end
    end
```

**In simple words:**  
Every API call (except login) goes through two gates: **(1) valid JWT?** **(2) does your role have permission?** Only then does the actual work run.

---

## 5. Loading the Dashboard

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Browser as Frontend
    participant API as Dashboard API
    participant DB as MongoDB

    User->>Browser: Open Dashboard (or click Dashboard in sidebar)
    Browser->>API: GET /dashboard (JWT attached)

    API->>DB: Get all Active employees
    API->>DB: Get approved leaves for today
    API->>DB: Get attendance records (this week)
    API->>DB: Get pending leave requests

    API->>API: Calculate:<br/>• Total employees<br/>• On leave today<br/>• Present today<br/>• Weekly bar chart (Mon–Sun)<br/>• Upcoming birthdays<br/>• Next holiday

    API-->>Browser: { totalEmployees, attendance, weeklyAttendance, ... }
    Browser->>Browser: Store.setDashboard(data)
    Browser->>Browser: Render stat cards + weekly bar chart
    Browser->>User: Show dashboard UI
```

**Weekly bar chart calculation:**

```mermaid
sequenceDiagram
    participant API as DashboardService
    participant DB as MongoDB

    Note over API: For each day Mon–Sun this week
    API->>DB: Get attendance for that date
    API->>DB: Get who is on approved leave that date
    API->>API: eligible = active employees − on leave
    API->>API: present = count Present + Late + Half Day
    API->>API: bar height % = (present ÷ eligible) × 100
    Note over API: Frontend draws blue bar with that height
```

**In simple words:**  
Dashboard is **not stored as one document** — the backend calculates live numbers from employees, leaves, and attendance every time you load the page.

---

## 6. Employee Onboarding (HR Creates New Employee)

```mermaid
sequenceDiagram
    autonumber
    actor HR as HR Manager
    participant Browser as Frontend
    participant Val as Validators
    participant EmpAPI as Employees API
    participant AuthAPI as Auth API
    participant FS as File Storage
    participant DB as MongoDB

    HR->>Browser: Click "+ Onboard Employee", fill form + upload PDFs
    Browser->>Val: Validate SG00 ID, Gmail, PAN, Aadhaar, age 18+

    alt Validation fails
        Val-->>Browser: Show field errors
        Browser->>HR: Fix form
    else Validation passes
        Browser->>EmpAPI: POST /employees (multipart: form + PDFs)
        EmpAPI->>EmpAPI: Check uniqueness (email, PAN, Aadhaar...)
        EmpAPI->>FS: Save Aadhaar/PAN PDFs → uploads/employee-documents/id/
        EmpAPI->>FS: Save education PDFs → uploads/employee-documents/education/
        EmpAPI->>DB: Insert employee { status: Active, ... }
        EmpAPI-->>Browser: Employee created { id, employeeId }

        Browser->>AuthAPI: POST /auth/users { officeMail, password, role, employeeId }
        AuthAPI->>DB: Insert login account in users collection
        AuthAPI-->>Browser: User account created

        Browser->>HR: Success — employee can now log in
    end
```

**In simple words:**  
Onboarding is **two steps**: (1) create the employee profile + documents, (2) create their portal login. The employee uses **office email** to sign in.

---

## 7. Employee Applies for Leave

```mermaid
sequenceDiagram
    autonumber
    actor Emp as Employee
    participant Browser as Frontend
    participant API as Leaves API
    participant Engine as Leave Approval Engine
    participant FS as File Storage
    participant DB as MongoDB

    Emp->>Browser: Fill leave form (dates, type, reason)
    Emp->>Browser: Optionally upload medical PDF (sick > 2 days)
    Browser->>API: POST /leaves (multipart)

    API->>API: Read applicant from JWT (employeeId, role, name)
    API->>Engine: buildApprovalsForRole(applicantRole)

    Note over Engine: employee → RM → PM → HR<br/>reporting_mgr → PM → HR<br/>project_mgr → HR<br/>hr_manager → Admin

    Engine-->>API: approvals { reporting_manager: Pending, ... }

    alt Sick leave > 2 days, no documents
        API-->>Browser: 400 Bad Request
    else Valid request
        API->>FS: Save medical docs (if any)
        API->>DB: Insert leave { status: Pending, approvals }
        API-->>Browser: Leave created
        Browser->>Emp: Show request with approval tracker
    end
```

**In simple words:**  
When you apply, the system **automatically builds the approval chain** based on your role. Your manager(s) must approve **in order** — you can't skip steps.

---

## 8. Manager Approves Leave (Step by Step)

```mermaid
sequenceDiagram
    autonumber
    actor Mgr as Reporting Manager
    participant Browser as Frontend
    participant API as Leaves API
    participant Engine as Leave Approval Engine
    participant DB as MongoDB

    Mgr->>Browser: Open Leave → Approvals tab
    Browser->>Browser: Show pending requests for Mgr's step
    Mgr->>Browser: Click Approve on a request
    Browser->>API: PATCH /leaves/:id/approve { status: Approved }

    API->>DB: Load leave record
    API->>Engine: approveStep(leave, reporting_manager, Approved)

    Engine->>Engine: Is this manager's step Pending?
    Engine->>Engine: Are all previous steps Approved?

    alt Not allowed yet
        Engine-->>API: Error — wrong step or order
        API-->>Browser: 400 Bad Request
    else Allowed
        Engine->>Engine: Set reporting_manager step = Approved
        Engine->>Engine: Check if ALL steps Approved → status = Approved
        API->>DB: Update leave
        API-->>Browser: Updated leave
        Browser->>Mgr: UI refreshes — next manager can now act
    end
```

**Full approval chain for a regular employee:**

```mermaid
sequenceDiagram
    autonumber
    actor Emp as Employee
    actor RM as Reporting Manager
    actor PM as Project Manager
    actor HR as HR Manager
    participant API as Leaves API

    Emp->>API: Apply leave
    Note over API: status = Pending

    RM->>API: Approve (step 1)
    Note over API: RM = Approved, still Pending overall

    PM->>API: Approve (step 2)
    Note over API: PM = Approved, still Pending overall

    HR->>API: Approve (step 3)
    Note over API: All steps Approved → status = Approved
```

**In simple words:**  
Approvals are **sequential**, like a relay race. Reporting Manager first, then Project Manager, then HR. Any rejection stops the whole request.

---

## 9. Payroll — HR Uploads Payslip, Employee Downloads

```mermaid
sequenceDiagram
    autonumber
    actor HR as HR / CA
    actor Emp as Employee
    participant Browser as Frontend
    participant API as Payroll API
    participant FS as File Storage
    participant DB as MongoDB

    rect rgb(240, 248, 255)
        Note over HR, DB: UPLOAD (HR/CA side)
        HR->>Browser: Process Payroll → select employee, month, amounts
        HR->>Browser: Attach payslip PDF
        Browser->>API: POST /payroll (multipart)
        API->>FS: Save PDF → uploads/payrolls/
        API->>DB: Insert { type: payslip, gross, net, month, employeeId }
        API-->>Browser: Success
    end

    rect rgb(240, 255, 240)
        Note over Emp, DB: DOWNLOAD (Employee side)
        Emp->>Browser: Open Payroll → Download Payslip
        Browser->>API: GET /payroll (JWT = employee)
        API->>DB: Find payslips for this employeeId (last 6 months)
        API-->>Browser: List of payslips
        Emp->>Browser: Click Download on a month
        Browser->>API: GET /payroll/:id/payslip
        API->>FS: Read PDF file
        API-->>Browser: PDF file stream
        Browser->>Emp: File download starts
    end
```

**In simple words:**  
HR uploads payslips with PDF. Employees only see **their own** payslips, limited to the **last 6 months**.

---

## 10. Recruitment — Employee Refers a Candidate

```mermaid
sequenceDiagram
    autonumber
    actor Emp as Employee
    participant Browser as Frontend
    participant API as Candidates API
    participant FS as File Storage
    participant DB as MongoDB

    Emp->>Browser: Recruitment → Referrals → Add referral
    Emp->>Browser: Enter name, select job, upload resume PDF
    Browser->>API: POST /candidates (multipart)

    API->>API: Set referredBy = "Name (SG00123)" from JWT
    API->>FS: Save resume → uploads/resumes/
    API->>DB: Insert candidate { stage: Screening, job, referredBy }
    API-->>Browser: Candidate created

    Note over Emp, DB: HR sees ALL candidates in pipeline.<br/>Employee sees ONLY their own referrals.
```

**In simple words:**  
Any employee can refer someone. HR manages the full pipeline; employees only see referrals they submitted.

---

## 11. Frontend Page Navigation (No URL Router)

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Browser as app.js
    participant Mod as modules.js
    participant API as api.js
    participant Store as store.js

    User->>Browser: Click sidebar "Leave Request"
    Browser->>Browser: navigate('leave', 'apply')
    Browser->>Browser: currentPage = 'leave'

    Browser->>API: syncFromApi() — refresh all data
    API->>API: Parallel GET requests with JWT
    API-->>Store: Update localStorage cache

    Browser->>Mod: renderPageContent(user, 'leave')
    Mod->>Mod: Check PERMS — can user see approval tab?
    Mod->>Mod: Build HTML string for leave page
    Mod-->>Browser: HTML
    Browser->>Browser: innerHTML + bindEvents()
    Browser->>User: Leave page displayed
```

**In simple words:**  
There is **no React Router** — clicking the sidebar changes an in-memory variable (`currentPage`), re-fetches data, and re-draws the whole page HTML.

---

## 12. Complete User Journey (End-to-End)

```mermaid
sequenceDiagram
    autonumber
    actor Admin
    actor HR
    actor Emp as Employee
    participant System as Simbiotik HRMS

    Admin->>System: Register first admin account
    HR->>System: Login → Onboard employees → Create logins
    Emp->>System: Login → View dashboard

    Emp->>System: Apply for leave
    HR->>System: Approve leave (final HR step)
    Emp->>System: See status = Approved

    HR->>System: Upload monthly payslip
    Emp->>System: Download own payslip

    Emp->>System: Submit job referral
    HR->>System: Review candidate in recruitment pipeline

    Admin->>System: View reports & org-wide stats
```

**In simple words:**  
Typical lifecycle: **Admin sets up** → **HR onboards people** → **Employees self-serve** (leave, payslips, referrals) → **Managers approve** → **HR/CA handles payroll**.

---

## Quick Reference — Which Diagram to Read?

| I want to understand… | Read diagram # |
|------------------------|----------------|
| Overall app startup | **1** |
| How login works | **2** |
| First admin creation | **3** |
| Why some API calls fail (401/403) | **4** |
| Dashboard numbers & bar chart | **5** |
| Adding a new employee | **6** |
| Applying for leave | **7** |
| Manager approving leave | **8** |
| Payslip upload/download | **9** |
| Job referrals | **10** |
| Sidebar navigation | **11** |
| Full story from admin to employee | **12** |

---

*Related document: [PROJECT_SPECIFICATION.md](./PROJECT_SPECIFICATION.md) — full requirements, HLD, and LLD.*
