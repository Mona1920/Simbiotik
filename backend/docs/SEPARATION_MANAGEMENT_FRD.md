# Functional Requirements Document (FRD)

## Module: Separation Management

**Project:** Simbiotik HRMS  
**Version:** 1.0  
**Date:** July 2026  
**Status:** Proposed / To Be Implemented

---

## Table of Contents

1. [Purpose & Objectives](#1-purpose--objectives)
2. [Actors](#2-actors)
3. [Functional Requirements Summary](#3-functional-requirements-summary)
4. [Status Flow](#4-status-flow)
5. [Sequence Diagrams](#5-sequence-diagrams)
6. [User Roles & Permissions](#6-user-roles--permissions)
7. [Non-Functional Requirements](#7-non-functional-requirements)
8. [Expected Benefits](#8-expected-benefits)

---

## 1. Purpose & Objectives

### 1.1 Purpose

The Separation Management module automates and streamlines the employee exit process from resignation initiation until the employee officially leaves the organization. It ensures compliance with organizational policies, automates approval workflows, manages clearance activities, facilitates knowledge transfer, generates exit documents, and provides attrition analytics for strategic HR decisions.

### 1.2 Objectives

- Automate the employee resignation process
- Standardize exit procedures across the organization
- Ensure completion of departmental clearances
- Facilitate employee retention discussions before resignation acceptance
- Conduct structured exit interviews
- Generate final HR documents automatically
- Provide HR with employee attrition insights and reports

---

## 2. Actors

| Actor | Responsibilities |
|-------|------------------|
| **Employee** | Submit resignation, complete exit formalities |
| **Reporting Manager** | Review resignation, negotiate retention, approve/reject request |
| **HR** | Configure policies, manage workflow, conduct exit interview, approve separation |
| **IT Team** | Recover assets and revoke system access |
| **Finance Team** | Process final settlement and dues |
| **Administration** | Collect company assets and complete clearance |
| **Payroll** | Process final salary and statutory benefits |

---

## 3. Functional Requirements Summary

| ID | Area | Key Features |
|----|------|--------------|
| FR-SM-1 | Policy Configuration | Notice period, workflow, exit interview, clearance checklist, templates |
| FR-SM-2 | Employee Resignation | Submit reason, LWD, attachments; validate notice period |
| FR-SM-3 | Retention / Negotiation | Schedule meeting, offer revision/promotion/transfer, record outcome |
| FR-SM-4 | Notice Period | Auto-calculate dates, track remaining days, attendance during notice |
| FR-SM-5 | Exit Workflow | Auto-initiate HR, Manager, IT, Finance, Admin, Payroll clearances |
| FR-SM-6 | Department Clearance | Checklist per department; all must complete before separation |
| FR-SM-7 | Exit Interview | Structured questionnaire; store for reporting |
| FR-SM-8 | Knowledge Transfer | Upload KT docs, assign replacement, manager approval |
| FR-SM-9 | Final Settlement | Salary, encashment, bonus, recoveries; settlement statement |
| FR-SM-10 | Document Generation | Relieving letter, experience cert, F&F statement, etc. (PDF) |
| FR-SM-11 | Employee Deactivation | Mark Separated, disable login/SSO, archive profile |
| FR-SM-12 | Notifications | Email + in-app at every stage |
| FR-SM-13 | Dashboard & Analytics | Resignations, notice period, clearances, attrition reports |

---

## 4. Status Flow

```
Draft
  ↓
Submitted
  ↓
Pending Manager Approval
  ↓
Pending HR Approval
  ↓
Approved
  ↓
Notice Period
  ↓
Clearance
  ↓
Separated
```

**Alternate paths:**
- Manager/HR **Reject** → Resignation Rejected
- Employee **Withdraws** during retention → Withdrawn
- Clearance incomplete → remains in Clearance until all departments sign off

---

## 5. Sequence Diagrams

### 5.1 End-to-End Separation Lifecycle

```mermaid
sequenceDiagram
    autonumber
    actor Emp as Employee
    actor Mgr as Reporting Manager
    actor HR as HR
    actor Dept as IT / Finance / Admin / Payroll
    participant Portal as Employee Portal
    participant API as Separation API
    participant DB as MongoDB
    participant Notify as Notification Service

    Emp->>Portal: Submit resignation
    Portal->>API: POST /separations
    API->>DB: Create request (Submitted)
    API->>Notify: Notify Manager

    Mgr->>Portal: Review resignation
    alt Initiate retention
        Mgr->>Portal: Schedule retention meeting
        Portal->>API: POST /separations/:id/retention
        Note over Emp, Mgr: Negotiation (salary, promotion, transfer)
        alt Employee withdraws
            Emp->>Portal: Withdraw resignation
            API->>DB: status = Withdrawn
        else Continue resignation
            Mgr->>Portal: Approve
        end
    else Approve directly
        Mgr->>Portal: Approve
    end

    Portal->>API: PATCH /separations/:id/manager-approve
    API->>DB: status = Pending HR Approval
    API->>Notify: Notify HR

    HR->>Portal: Review & approve
    Portal->>API: PATCH /separations/:id/hr-approve
    API->>API: Calculate notice period dates
    API->>DB: status = Notice Period
    API->>API: Initiate exit workflow + clearance tasks
    API->>Notify: Notify all departments

    loop Each department
        Dept->>Portal: Complete clearance checklist
        Portal->>API: PATCH /separations/:id/clearance/:dept
        API->>DB: Mark dept tasks complete
    end

    HR->>Portal: Conduct exit interview
    Emp->>Portal: Upload KT documents
    Mgr->>Portal: Approve knowledge transfer
    Finance->>Portal: Process final settlement
    Payroll->>Portal: Process final salary

    API->>API: All clearances complete?
    API->>API: Generate PDF documents
    API->>DB: status = Separated
    API->>DB: Deactivate employee + disable login
    API->>Notify: Notify Employee — documents ready
```

**In simple words:** Resignation moves through Manager → HR → Notice Period → six department clearances → exit interview & KT → settlement → auto-generated documents → employee marked Separated.

---

### 5.2 Separation Policy Configuration (HR)

```mermaid
sequenceDiagram
    autonumber
    actor HR as HR Administrator
    participant Portal as HR Portal
    participant API as Separation API
    participant DB as MongoDB

    HR->>Portal: Open Separation Policy Settings
    Portal->>API: GET /separation-policies
    API->>DB: Load current policy
    API-->>Portal: Policy config

    HR->>Portal: Configure notice period by employee category
    HR->>Portal: Define approval workflow steps
    HR->>Portal: Set mandatory exit interview flag
    HR->>Portal: Define clearance checklist per department
    HR->>Portal: Configure document templates
    HR->>Portal: Set withdrawal policy rules

    Portal->>API: PUT /separation-policies
    API->>API: Validate policy rules
    API->>DB: Save / version policy
    API-->>Portal: Policy saved
    Portal->>HR: Confirmation — applies to new resignations
```

**Configurable items:** Notice period by category · Approval workflow · Exit interview mandatory · Department checklists · Settlement rules · Document templates · Withdrawal policy

---

### 5.3 Employee Resignation Submission

```mermaid
sequenceDiagram
    autonumber
    actor Emp as Employee
    participant Portal as Employee Portal
    participant API as Separation API
    participant Policy as Policy Engine
    participant DB as MongoDB
    participant Notify as Notification Service

    Emp->>Portal: Open "Submit Resignation"
    Portal->>API: GET /separation-policies (notice period rules)
    API-->>Portal: Policy for employee category

    Emp->>Portal: Enter reason, comments, proposed LWD
    Emp->>Portal: Attach optional document
    Emp->>Portal: Click Submit

    Portal->>API: POST /separations { reason, comments, proposedLWD, attachment }

    API->>Policy: Validate notice period (proposed LWD vs required days)
    alt Notice period insufficient
        Policy-->>API: Validation failed
        API-->>Portal: 400 — minimum notice X days
        Portal->>Emp: Show error + suggested LWD
    else Valid
        API->>DB: Insert separation { status: Submitted }
        API->>DB: Set status → Pending Manager Approval
        API->>Notify: Email + in-app → Reporting Manager
        API->>Notify: Confirmation → Employee
        API-->>Portal: Resignation created { id, status }
        Portal->>Emp: Show tracker — "Pending Manager Approval"
    end
```

**Inputs:** Resignation reason · Detailed comments · Proposed last working date · Optional attachment

---

### 5.4 Retention / Negotiation Process

```mermaid
sequenceDiagram
    autonumber
    actor Mgr as Reporting Manager
    actor Emp as Employee
    participant Portal as Portal
    participant API as Separation API
    participant DB as MongoDB
    participant Notify as Notification Service

    Mgr->>Portal: Open pending resignation
    Mgr->>Portal: Click "Initiate Retention Discussion"

    Portal->>API: POST /separations/:id/retention { type: meeting_scheduled }
    API->>DB: Record retention attempt
    API->>Notify: Schedule meeting — notify Employee

    Mgr->>Emp: Retention meeting (offline)
    Note over Mgr, Emp: Options: salary revision, promotion,<br/>department transfer, flexible work

    Mgr->>Portal: Record negotiation outcome

    alt Outcome: Employee withdraws
        Mgr->>Portal: Record — Employee Withdraws
        Portal->>API: PATCH /separations/:id/withdraw
        API->>DB: status = Withdrawn
        API->>Notify: Notify HR — resignation withdrawn
        Portal->>Emp: Resignation cancelled
    else Outcome: Continue resignation
        Mgr->>Portal: Record — Continue + offer details
        Portal->>API: PATCH /separations/:id/retention { outcome: continue, offers[] }
        API->>DB: Save negotiation record
        Mgr->>Portal: Approve resignation
        Portal->>API: PATCH /separations/:id/manager-approve
        API->>DB: status = Pending HR Approval
        API->>Notify: Notify HR
    else Outcome: Reject resignation request
        Mgr->>Portal: Reject with reason
        Portal->>API: PATCH /separations/:id/manager-reject
        API->>DB: status = Rejected
        API->>Notify: Notify Employee
    end
```

---

### 5.5 Manager & HR Approval Workflow

```mermaid
sequenceDiagram
    autonumber
    actor Mgr as Reporting Manager
    actor HR as HR Manager
    participant Portal as Portal
    participant API as Separation API
    participant DB as MongoDB
    participant Notify as Notification Service

    Note over Mgr, HR: Step 1 — Manager Approval

    Mgr->>Portal: Review resignation details
    Mgr->>Portal: Approve
    Portal->>API: PATCH /separations/:id/manager-approve
    API->>DB: managerApproval = Approved
    API->>DB: status = Pending HR Approval
    API->>Notify: Notify HR — new resignation pending

    Note over Mgr, HR: Step 2 — HR Approval

    HR->>Portal: Review resignation + manager notes
    HR->>Portal: Approve
    Portal->>API: PATCH /separations/:id/hr-approve
    API->>API: Calculate noticeStartDate, lastWorkingDay
    API->>DB: status = Approved → Notice Period
    API->>API: triggerExitWorkflow(separationId)
    API->>Notify: Notify Employee — approved, notice period starts
    API->>Notify: Notify departments — clearance tasks assigned
```

---

### 5.6 Notice Period Management

```mermaid
sequenceDiagram
    autonumber
    participant API as Separation API
    participant Policy as Policy Engine
    participant Attendance as Attendance Module
    participant Scheduler as Job Scheduler
    participant DB as MongoDB
    participant Notify as Notification Service
    actor Stakeholder as Employee / Manager / HR

    Note over API: Triggered on HR approval

    API->>Policy: Get notice period for employee category
    Policy-->>API: e.g. 30 days
    API->>API: noticeStartDate = today
    API->>API: lastWorkingDay = noticeStartDate + noticePeriod
    API->>DB: Save dates + status = Notice Period

    loop Daily during notice period
        Scheduler->>API: Check notice period progress
        API->>DB: remainingDays = lastWorkingDay - today
        API->>Attendance: Track attendance during notice
        Attendance->>DB: Record Present/Absent/Late

        alt 7 days before LWD
            API->>Notify: Remind Manager, HR, IT — exit approaching
        end
        alt 1 day before LWD
            API->>Notify: Final reminder — clearance must complete
        end
    end

    Stakeholder->>API: GET /separations/:id
    API-->>Stakeholder: { remainingDays, lastWorkingDay, attendanceSummary }
```

---

### 5.7 Exit Workflow Initiation & Department Task Assignment

```mermaid
sequenceDiagram
    autonumber
    participant API as Separation API
    participant Policy as Policy Engine
    participant DB as MongoDB
    participant Notify as Notification Service
    actor HR as HR
    actor Mgr as Manager
    actor IT as IT Team
    actor Fin as Finance
    actor Admin as Administration
    actor Pay as Payroll

    API->>Policy: Load clearance checklist template
    Policy-->>API: Tasks per department

    API->>DB: Create clearance record
    Note over DB: HR: exit interview, documents, status update<br/>Manager: KT, handover, close tasks<br/>IT: laptop, ID, email, VPN, licenses<br/>Admin: access card, locker, parking<br/>Finance: expenses, loan, advance, settlement<br/>Payroll: final salary, statutory benefits

    par Notify all departments in parallel
        API->>Notify: Task assigned → HR
        API->>Notify: Task assigned → Manager
        API->>Notify: Task assigned → IT
        API->>Notify: Task assigned → Finance
        API->>Notify: Task assigned → Admin
        API->>Notify: Task assigned → Payroll
    end

    API->>DB: status = Clearance (when notice period ends or parallel)
```

---

### 5.8 Department Clearance (Parallel with Gate)

```mermaid
sequenceDiagram
    autonumber
    actor IT as IT Team
    actor Admin as Administration
    actor Fin as Finance
    actor Mgr as Reporting Manager
    actor HR as HR
    actor Pay as Payroll
    participant Portal as Portal
    participant API as Separation API
    participant DB as MongoDB

    par IT Clearance
        IT->>Portal: Open IT clearance tasks
        IT->>Portal: Mark: Laptop returned ✓
        IT->>Portal: Mark: ID card disabled ✓
        IT->>Portal: Mark: Email disabled ✓
        IT->>Portal: Mark: VPN removed ✓
        IT->>Portal: Mark: Licenses revoked ✓
        Portal->>API: PATCH /separations/:id/clearance/it { allComplete: true }
        API->>DB: itClearance = Complete
    and Admin Clearance
        Admin->>Portal: Mark access card, locker, parking returned
        Portal->>API: PATCH /separations/:id/clearance/admin
        API->>DB: adminClearance = Complete
    and Finance Clearance
        Fin->>Portal: Verify expenses, loan, advance
        Fin->>Portal: Approve final settlement
        Portal->>API: PATCH /separations/:id/clearance/finance
        API->>DB: financeClearance = Complete
    and Manager Clearance
        Mgr->>Portal: Confirm KT + project handover + tasks closed
        Portal->>API: PATCH /separations/:id/clearance/manager
        API->>DB: managerClearance = Complete
    and HR Clearance
        HR->>Portal: Exit interview done, documents generated
        Portal->>API: PATCH /separations/:id/clearance/hr
        API->>DB: hrClearance = Complete
    and Payroll Clearance
        Pay->>Portal: Final salary + statutory benefits processed
        Portal->>API: PATCH /separations/:id/clearance/payroll
        API->>DB: payrollClearance = Complete
    end

    API->>API: allDepartmentsComplete()?
    alt Not all complete
        API->>DB: status remains Clearance
        Note over API: Block separation until all sign off
    else All departments complete
        API->>API: Proceed to document generation & deactivation
    end
```

**Gate rule:** Employee cannot be marked **Separated** until every department checklist is 100% complete.

---

### 5.9 Exit Interview

```mermaid
sequenceDiagram
    autonumber
    actor HR as HR Manager
    actor Emp as Employee
    participant Portal as HR Portal
    participant API as Separation API
    participant DB as MongoDB
    participant Notify as Notification Service

    API->>Notify: Notify HR — exit interview due
    API->>Notify: Notify Employee — interview scheduled

    HR->>Portal: Open exit interview form for employee
    HR->>Emp: Conduct interview (meeting)

    HR->>Portal: Record responses
    Note over HR, Portal: Reason · Job satisfaction · Manager feedback<br/>· Org feedback · Environment rating<br/>· Career growth · Suggestions · Rehire eligibility

    Portal->>API: POST /separations/:id/exit-interview { responses }
    API->>DB: Store interview record (reporting/analytics)
    API->>DB: Mark HR checklist item "Exit Interview Conducted" ✓
    API-->>Portal: Interview saved
    Portal->>HR: Available in Exit Interview Report
```

---

### 5.10 Knowledge Transfer

```mermaid
sequenceDiagram
    autonumber
    actor Emp as Employee
    actor Mgr as Reporting Manager
    participant Portal as Portal
    participant API as Separation API
    participant FS as File Storage
    participant DB as MongoDB

    Mgr->>Portal: Assign replacement employee
    Portal->>API: PATCH /separations/:id/kt { replacementEmployeeId }
    API->>Notify: Notify Employee + Replacement

    Emp->>Portal: Upload KT documents (PDF, docs)
    Portal->>API: POST /separations/:id/kt/documents (multipart)
    API->>FS: Save → uploads/knowledge-transfer/
    API->>DB: Record KT document metadata

    Emp->>Portal: Mark KT tasks complete
    Portal->>API: PATCH /separations/:id/kt { status: submitted }

    Mgr->>Portal: Review KT completeness
    alt KT incomplete
        Mgr->>Portal: Request revisions
        Portal->>API: PATCH /separations/:id/kt { status: revision_required }
        API->>Notify: Notify Employee
    else KT approved
        Mgr->>Portal: Approve knowledge transfer
        Portal->>API: PATCH /separations/:id/kt/approve
        API->>DB: managerClearance.ktComplete = true
    end
```

---

### 5.11 Final Settlement

```mermaid
sequenceDiagram
    autonumber
    actor Fin as Finance Team
    actor Pay as Payroll
    participant Portal as Portal
    participant API as Separation API
    participant PayrollMod as Payroll Module
    participant DB as MongoDB
    participant DocGen as Document Generator

    Fin->>Portal: Open final settlement for employee
    Portal->>API: GET /separations/:id/settlement
    API->>DB: Load employee, leave balance, loans, advances
    API->>PayrollMod: Get salary, bonus, incentive history
    API-->>Portal: Settlement worksheet (draft)

    Fin->>Portal: Enter / confirm components
    Note over Fin, Portal: Basic salary · Leave encashment · Bonus<br/>· Incentives · Recoveries · Deductions

    Portal->>API: POST /separations/:id/settlement { components }
    API->>API: netPayable = gross - deductions - recoveries
    API->>DB: Save settlement record

    Pay->>Portal: Process final salary payment
    Portal->>API: PATCH /separations/:id/clearance/payroll
    API->>DB: payrollClearance = Complete

    Fin->>Portal: Approve final settlement
    Portal->>API: PATCH /separations/:id/settlement/approve
    API->>DocGen: Generate F&F Settlement Statement (PDF)
    DocGen-->>API: PDF path
    API->>DB: Attach settlement document
    API->>Notify: Notify Employee — settlement complete
```

---

### 5.12 Document Generation & Employee Deactivation

```mermaid
sequenceDiagram
    autonumber
    participant API as Separation API
    participant DocGen as Document Generator
    participant FS as File Storage
    participant DB as MongoDB
    participant Auth as Auth Module
    participant SSO as SSO / Active Directory
    actor Emp as Employee
    participant Portal as Portal

    Note over API: All clearances + settlement complete

    API->>DocGen: Generate documents from templates
    par Parallel document generation
        DocGen->>FS: Resignation Acceptance Letter.pdf
        DocGen->>FS: Relieving Letter.pdf
        DocGen->>FS: Experience Certificate.pdf
        DocGen->>FS: No Due Certificate.pdf
        DocGen->>FS: Service Certificate.pdf
        DocGen->>FS: Full & Final Settlement Statement.pdf
    end
    DocGen-->>API: All PDFs ready
    API->>DB: Link documents to separation record
    API->>DB: employee.status = Separated
    API->>DB: Archive employee profile
    API->>DB: Remove active org mapping

    API->>Auth: Disable portal login (user.isActive = false)
    API->>SSO: Revoke SSO / AD access (integration hook)

    API->>DB: separation.status = Separated
    API->>Notify: Notify Employee — exit complete, download documents

    Emp->>Portal: Download exit documents
    Portal->>API: GET /separations/:id/documents/:type
    API->>FS: Stream PDF
    API-->>Emp: Document download
```

---

### 5.13 Notification Flow (All Stages)

```mermaid
sequenceDiagram
    autonumber
    participant API as Separation API
    participant Notify as Notification Service
    participant Email as Email Service
    participant InApp as In-App Notifications
    actor Emp as Employee
    actor Mgr as Manager
    actor HR as HR
    actor IT as IT
    actor Fin as Finance

    Note over API, Fin: Event-driven notifications

    API->>Notify: separation.submitted
    Notify->>Email: → Manager (new resignation)
    Notify->>InApp: → Employee (confirmation)

    API->>Notify: separation.manager_approved
    Notify->>Email: → HR (pending approval)
    Notify->>InApp: → Employee (manager approved)

    API->>Notify: separation.hr_approved
    Notify->>InApp: → Employee (notice period starts)
    Notify->>Email: → All departments (clearance assigned)

    API->>Notify: separation.clearance_pending
    Notify->>InApp: → IT, Finance, Admin, Manager, HR

    API->>Notify: separation.exit_interview_scheduled
    Notify->>Email: → Employee + HR

    API->>Notify: separation.settlement_complete
    Notify->>InApp: → Employee + Finance

    API->>Notify: separation.completed
    Notify->>Email: → Employee (documents ready)
    Notify->>InApp: → HR (separation closed)
```

---

### 5.14 HR Dashboard & Attrition Analytics

```mermaid
sequenceDiagram
    autonumber
    actor HR as HR Manager
    participant Portal as HR Dashboard
    participant API as Separation / Analytics API
    participant DB as MongoDB
    participant Report as Report Engine

    HR->>Portal: Open Separation Dashboard
    Portal->>API: GET /separations/dashboard

    API->>DB: Aggregate separation records
    API->>DB: Aggregate employee headcount history
    API-->>Portal: KPIs
    Note over Portal: Total resignations · Pending · Notice period<br/>· Exiting this month · Pending clearances<br/>· Exit interview status · Settlement pending<br/>· Avg notice period · Avg exit completion time

    HR->>Portal: Open Attrition Analytics
    Portal->>API: GET /separations/analytics?filters
    API->>Report: Compute trends
    Report->>DB: Query by department, location, gender, experience
    Report-->>API: Analytics dataset
    Note over API: Headcount trends · Dept-wise attrition<br/>· Top resignation reasons · Voluntary vs involuntary<br/>· Monthly attrition trend · Probation exits
    API-->>Portal: Charts + tables
    Portal->>HR: Display insights
```

---

### 5.15 Search, Filters & Reports

```mermaid
sequenceDiagram
    autonumber
    actor User as HR / Manager
    participant Portal as Portal
    participant API as Separation API
    participant DB as MongoDB
    participant Report as Report Engine

    User->>Portal: Search / filter separations
    Note over User, Portal: Name · Employee ID · Department<br/>· Designation · Manager · Status · LWD · Date range

    Portal->>API: GET /separations?search=&filters=
    API->>DB: Query with indexes
    API-->>Portal: Filtered list

    User->>Portal: Generate report
    Portal->>API: GET /separations/reports/:type
    Note over API: Types: Separation · Notice Period · Clearance Status<br/>· Exit Interview · Final Settlement · Attrition<br/>· Dept Attrition · Exit Timeline

    API->>Report: Build report payload
    Report->>DB: Aggregate data
    Report-->>API: Report data / PDF
    API-->>Portal: Download or view
    Portal->>User: Report displayed / exported
```

---

## 6. User Roles & Permissions

| Role | Permissions |
|------|-------------|
| **Employee** | Submit resignation, track status, upload documents, withdraw (per policy) |
| **Manager** | Review resignation, approve/reject, initiate retention, approve handover & KT |
| **HR** | Configure policies, manage workflow, conduct exit interview, generate documents, approve separation |
| **Finance** | Final settlement, expense/loan verification, settlement approval |
| **IT** | Asset recovery, access revocation checklist |
| **Admin** | Asset and facility clearance |
| **Payroll** | Final salary and statutory benefits processing |

---

## 7. Non-Functional Requirements

| Category | Requirement |
|----------|-------------|
| **Security** | Role-based access control on all separation endpoints |
| **Audit** | Audit trail for every approval, status change, and clearance action |
| **Notifications** | Email and in-app notifications at every workflow stage |
| **Documents** | Secure PDF storage; downloadable by authorized roles only |
| **UI** | Mobile-responsive separation tracker and clearance screens |
| **Integration** | API hooks for Payroll, ERP, Active Directory / SSO |
| **Availability** | High availability; complete audit logging for compliance |

---

## 8. Expected Benefits

- Standardized employee exit process across the organization
- Reduced manual HR effort through automation
- Faster approval and multi-department clearance workflow
- Improved compliance with company separation policies
- Better employee experience during the exit journey
- Complete visibility into pending exits and bottlenecks
- Data-driven attrition insights to improve retention strategies

---

## Appendix — Proposed API Endpoints (Implementation Reference)

| Method | Path | Actor | Purpose |
|--------|------|-------|---------|
| GET/PUT | `/separation-policies` | HR | Policy configuration |
| GET/POST | `/separations` | Employee | List / submit resignation |
| GET | `/separations/:id` | All (scoped) | Separation detail + tracker |
| PATCH | `/separations/:id/manager-approve` | Manager | Manager approval |
| PATCH | `/separations/:id/manager-reject` | Manager | Manager rejection |
| PATCH | `/separations/:id/hr-approve` | HR | HR approval + start notice |
| PATCH | `/separations/:id/withdraw` | Employee | Withdraw resignation |
| POST | `/separations/:id/retention` | Manager | Record retention attempt |
| PATCH | `/separations/:id/clearance/:dept` | Dept roles | Complete dept checklist |
| POST | `/separations/:id/exit-interview` | HR | Save exit interview |
| POST | `/separations/:id/kt/documents` | Employee | Upload KT docs |
| PATCH | `/separations/:id/kt/approve` | Manager | Approve KT |
| POST | `/separations/:id/settlement` | Finance | Final settlement |
| GET | `/separations/:id/documents/:type` | Employee/HR | Download exit PDFs |
| GET | `/separations/dashboard` | HR | Separation KPIs |
| GET | `/separations/analytics` | HR | Attrition analytics |
| GET | `/separations/reports/:type` | HR | Export reports |

---

## Related Documents

- [PROJECT_SPECIFICATION.md](./PROJECT_SPECIFICATION.md) — Current HRMS requirements, HLD, LLD
- [SEQUENCE_DIAGRAMS.md](./SEQUENCE_DIAGRAMS.md) — Existing module sequence diagrams
- [Exit-Workflow-Manager.pptx](./Exit-Workflow-Manager.pptx) — **12-slide exit workflow presentation** for review (Thank You slide, HRMS-Simbiotik Tech watermark)
- [HRMS_Separation_Management_Module.pptx](./HRMS_Separation_Management_Module.pptx) — **15-slide management presentation** (PowerPoint)
- [generate_separation_presentation.py](./generate_separation_presentation.py) — Script to regenerate the PPTX

---

*This FRD describes a proposed Separation Management module. It is not yet implemented in the current Simbiotik HRMS codebase.*
