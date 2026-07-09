const SeparationPages = (() => {
  const PERMS = {
    hr: ['admin', 'hr_manager'],
    manager: ['admin', 'reporting_manager', 'manager', 'project_manager'],
    hrGroup: ['admin', 'hr_manager'],
    employee: ['admin', 'hr_manager', 'employee', 'reporting_manager', 'manager', 'project_manager'],
    reports: ['admin', 'hr_manager', 'reporting_manager', 'manager', 'project_manager'],
    documents: ['admin', 'hr_manager', 'reporting_manager', 'manager', 'project_manager', 'employee'],
    noc: ['admin', 'hr_manager', 'reporting_manager', 'manager', 'project_manager'],
  };

  const TABS = [
    { id: 'dashboard', label: 'Dashboard', perm: 'employee' },
    { id: 'my-resignation', label: 'My Resignation', perm: 'employee' },
    { id: 'list', label: 'Resignation List', perm: 'manager' },
    { id: 'approvals', label: 'Approvals', perm: 'manager' },
    { id: 'documents', label: 'Documents', perm: 'documents' },
    { id: 'noc', label: 'NOC', perm: 'noc' },
    { id: 'clearance', label: 'Clearance', perm: 'hrGroup' },
    { id: 'kt', label: 'Knowledge Transfer', perm: 'manager' },
    { id: 'assets', label: 'Assets', perm: 'hr' },
    { id: 'exit-interview', label: 'Exit Interview', perm: 'hr' },
    { id: 'settlement', label: 'Final Settlement', perm: 'hr' },
    { id: 'reports', label: 'Reports', perm: 'reports' },
    { id: 'policy', label: 'Policy Settings', perm: 'hr' },
  ];

  const PENDING_STATUSES = ['Submitted', 'Pending Approvals', 'Pending Manager Approval', 'Pending HR Approval'];

  function normalizeParallel(s) {
    if (s.parallelApprovals) return s;
    const pa = { manager: 'Pending', hr: 'Pending', hrGroup: 'Pending' };
    if (s.status === 'Pending HR Approval') pa.manager = 'Approved';
    if (s.managerApproval === 'Approved' || s.managerApproval === 'Rejected') pa.manager = s.managerApproval;
    if (s.hrApproval === 'Approved' || s.hrApproval === 'Rejected') pa.hr = s.hrApproval;
    return { ...s, parallelApprovals: pa };
  }
  const NOC_DEPTS = ['manager', 'hr', 'it', 'finance', 'admin', 'security'];
  const DOC_TYPES = [
    'Resignation Letter', 'Employee Submitted Documents', 'Exit Interview Form',
    'Clearance Forms', 'Asset Handover Documents', 'Knowledge Transfer Documents',
    'Final Settlement Documents', 'Experience Letter', 'Relieving Letter', 'Other',
  ];

  function role(user) {
    const r = (user?.role || '').toLowerCase();
    return r === 'manager' ? 'reporting_manager' : r;
  }

  function can(user, key) {
    return PERMS[key]?.includes(role(user)) ?? false;
  }

  function canTab(user, tab) {
    if (tab.perm === 'employee') return true;
    if (tab.perm === 'documents') return can(user, 'documents');
    if (tab.perm === 'reports') return can(user, 'reports');
    if (tab.perm === 'noc') return can(user, 'noc') || role(user) === 'employee';
    return can(user, tab.perm);
  }

  function fmt(d) {
    if (!d) return '—';
    const s = String(d).split('T')[0];
    return new Date(s).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }

  function esc(v) {
    return String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  }

  function statusConfig() {
    return Store.getSeparationStatusConfig()?.statuses || [];
  }

  function statusTone(sep) {
    if (sep?.resignationStatusTone) return sep.resignationStatusTone;
    const match = statusConfig().find((c) => c.value === sep?.resignationStatus);
    return match?.tone || 'grey';
  }

  function statusEmoji(sep) {
    const label = sep?.resignationStatus || '';
    if (label === 'Completed') return '🟪';
    if (label === 'Rejected') return '🟥';
    if (label.includes('In Progress') || label === 'Exit Interview Scheduled') return '🟧';
    if (['Manager Approved', 'HR Approved', 'HR Group Approved'].includes(label)) return '🟩';
    if (label === 'Pending Review') return '🟨';
    if (label === 'Submitted') return '🟦';
    return '⬜';
  }

  function resignationStatusBadge(sep) {
    const label = sep?.resignationStatus;
    if (!label || label === 'Draft') return '';
    const tone = statusTone(sep);
    const emoji = statusEmoji(sep);
    return `<span class="resignation-status-badge tone-${esc(tone)}" data-resignation-status="${esc(label)}">${emoji} ${esc(label)}</span>`;
  }

  function activeResignationForUser(user) {
    return Store.getSeparations()
      .map(normalizeParallel)
      .find((s) => Store.isOwnSeparation(s, user) && Store.isSeparationActive(s) && s.resignationStatus && s.resignationStatus !== 'Draft');
  }

  function dashboardSepForWidget(user) {
    const own = activeResignationForUser(user);
    if (own) return own;
    if (can(user, 'manager') || can(user, 'hr')) {
      return Store.getSeparations()
        .map(normalizeParallel)
        .filter((s) => !Store.isOwnSeparation(s, user) && Store.isSeparationActive(s) && s.resignationStatus && s.resignationStatus !== 'Draft')
        .sort((a, b) => new Date(b.resignationDate || 0) - new Date(a.resignationDate || 0))[0] || null;
    }
    return null;
  }

  function dashboardTrackerHtml(sep) {
    const steps = (sep?.tracker || []).slice(0, 5);
    if (!steps.length) return '';
    return `
      <div class="sep-dashboard-tracker">
        ${steps.map((step) => `
          <div class="sep-dashboard-tracker-step ${esc(step.state)}">
            <span class="sep-dashboard-tracker-icon">${trackerIcon(step.state, false)}</span>
            <span class="sep-dashboard-tracker-label">${esc(step.label)}</span>
          </div>`).join('')}
      </div>`;
  }

  /** Merged Resignation Status + compact tracker — Next Holiday–style (dashboard only) */
  function renderDashboardResignationWidget(user, sepOverride) {
    const sep = sepOverride || dashboardSepForWidget(user);
    if (!sep?.resignationStatus || sep.resignationStatus === 'Draft') return '';
    const emoji = statusEmoji(sep);
    return `
      <div class="panel highlight-panel" id="separation-dashboard-status" data-resignation-status="${esc(sep.resignationStatus)}" aria-label="Resignation status">
        <div class="panel-header"><h3>Resignation Status</h3></div>
        <div class="panel-body">
          <div class="highlight-card">
            <div class="highlight-title">${emoji} ${esc(sep.resignationStatus)}</div>
            ${dashboardTrackerHtml(sep)}
          </div>
        </div>
      </div>`;
  }

  /** Compact unified status + progress card (sticky sidebar on sub-pages) */
  function renderStatusSidePanel(sep, user) {
    if (!sep?.resignationStatus || sep.resignationStatus === 'Draft') return '';
    return `
      <div class="sep-sidebar-card" id="separation-status-sidebar" data-resignation-status="${esc(sep.resignationStatus)}" aria-label="Resignation progress">
        <div class="sep-sidebar-status">${resignationStatusBadge(sep)}</div>
        <div class="sep-sidebar-divider" role="separator"></div>
        ${trackerHtml(sep, true)}
      </div>`;
  }

  function renderStatusSidebar(sep, user) {
    const panel = renderStatusSidePanel(sep, user);
    if (!panel) return '';
    return `<div class="dashboard-side-panels separation-sticky-side">${panel}</div>`;
  }

  function separationPageLayout(mainHtml, sep, user) {
    const sidebar = sep ? renderStatusSidebar(sep, user) : '';
    if (!sidebar) return mainHtml;
    return `
      <div class="dashboard-panels separation-page-layout">
        <div class="separation-main">${mainHtml}</div>
        ${sidebar}
      </div>`;
  }

  function badge(status) {
    const cls = {
      Approved: 'badge-approved', Rejected: 'badge-rejected', Pending: 'badge-pending',
      Separated: 'badge-approved', Withdrawn: 'badge-deleted', Complete: 'badge-approved',
      'Notice Period': 'badge-annual', Clearance: 'badge-sick',
      'Pending Approvals': 'badge-pending', Submitted: 'badge-pending',
    }[status] || 'badge-pending';
    return `<span class="badge ${cls}">${esc(status)}</span>`;
  }

  function isPendingApproval(s) {
    return PENDING_STATUSES.includes(s.status);
  }

  function stats() {
    const d = Store.getSeparationDashboard() || {};
    return {
      total: d.totalResignations ?? 0,
      notice: d.noticePeriodActive ?? 0,
      pending: d.pendingApplications ?? 0,
      complete: d.complete ?? 0,
    };
  }

  function statsGrid() {
    const s = stats();
    return `
      <div class="stats-grid">
        <div class="stat-card accent-blue"><div class="label">Total Resignations</div><div class="value">${s.total}</div><div class="change">Active resignation requests</div></div>
        <div class="stat-card accent-amber"><div class="label">Notice Period (Active)</div><div class="value">${s.notice}</div><div class="change">Employees serving notice</div></div>
        <div class="stat-card accent-green"><div class="label">Pending Applications</div><div class="value">${s.pending}</div><div class="change">Awaiting approval</div></div>
        <div class="stat-card accent-red"><div class="label">Completed Separations</div><div class="value">${s.complete}</div><div class="change">Successfully separated</div></div>
      </div>`;
  }

  function locked(msg) {
    return `<div class="locked-panel"><div class="locked-icon">🔒</div><h3>Access Restricted</h3><p>${msg}</p></div>`;
  }

  function trackerIcon(state, compact = false) {
    if (state === 'completed') return compact ? '✓' : '✅';
    if (state === 'current') return '⏳';
    if (state === 'rejected') return '❌';
    return '○';
  }

  const TRACKER_LABEL_SHORT = {
    'Resignation Submitted': 'Submitted',
    'Manager Approval': 'Manager',
    'HR Approval': 'HR',
    'HR Group Approval': 'HR Group',
    'Knowledge Transfer': 'KT',
    'Asset Clearance': 'Assets',
    'Exit Interview': 'Exit',
    'Final Settlement': 'Settlement',
    'Separation Completed': 'Completed',
  };

  function trackerStepLabel(label, compact = false) {
    if (!compact) return label;
    return TRACKER_LABEL_SHORT[label] || label;
  }

  function trackerHtml(sep, compact = false) {
    const steps = sep?.tracker || [];
    if (!steps.length) return '';
    return `
      <div class="exit-tracker${compact ? ' exit-tracker-compact' : ''}">
        ${steps.map((step) => `
          <div class="exit-tracker-step ${esc(step.state)}">
            <span class="exit-tracker-icon">${trackerIcon(step.state, compact)}</span>
            <span class="exit-tracker-label">${esc(trackerStepLabel(step.label, compact))}</span>
          </div>`).join('')}
      </div>`;
  }

  function parallelBadges(s) {
    const sep = normalizeParallel(s);
    const pa = sep.parallelApprovals || { manager: 'Pending', hr: 'Pending', hrGroup: 'Pending' };
    return `
      <div class="approval-tracker">
        ${[
          { key: 'manager', label: 'Reporting Manager' },
          { key: 'hr', label: 'HR' },
          { key: 'hrGroup', label: 'HR Group' },
        ].map(({ key, label }) => {
          const st = pa[key] || 'Pending';
          const cls = st === 'Approved' ? 'approved' : st === 'Rejected' ? 'rejected' : 'pending';
          return `<div class="approval-box ${cls}"><span class="approval-label">${label}</span><span class="approval-status">${esc(st)}</span></div>`;
        }).join('')}
      </div>`;
  }

  function myPendingSlots(s, user) {
    const sep = normalizeParallel(s);
    const pa = sep.parallelApprovals || {};
    const slots = [];
    if (can(user, 'manager') && pa.manager === 'Pending') {
      slots.push({ key: 'manager', label: 'Reporting Manager', approveAttr: 'data-sep-mgr-approve', rejectAttr: 'data-sep-mgr-reject' });
    }
    if (can(user, 'hr') && pa.hr === 'Pending') {
      slots.push({ key: 'hr', label: 'HR', approveAttr: 'data-sep-hr-approve', rejectAttr: 'data-sep-hr-reject' });
    }
    if (can(user, 'hr') && pa.hrGroup === 'Pending') {
      slots.push({ key: 'hrGroup', label: 'HR Group', approveAttr: 'data-sep-hrgroup-approve', rejectAttr: 'data-sep-hrgroup-reject' });
    }
    return slots;
  }

  function approvalActions(s, user) {
    if (!isPendingApproval(s) || Store.isOwnSeparation(s, user)) return '';
    const pa = normalizeParallel(s).parallelApprovals || {};
    const isHR = can(user, 'hr');
    const isMgr = can(user, 'manager');
    const parts = [];
    if (isMgr && pa.manager === 'Pending') {
      parts.push(`<button class="btn btn-success btn-sm" type="button" data-sep-mgr-approve="${s.id}">Mgr Approve</button>
        <button class="btn btn-danger btn-sm" type="button" data-sep-mgr-reject="${s.id}">Mgr Reject</button>`);
    }
    if (isHR && pa.hr === 'Pending') {
      parts.push(`<button class="btn btn-success btn-sm" type="button" data-sep-hr-approve="${s.id}">HR Approve</button>
        <button class="btn btn-danger btn-sm" type="button" data-sep-hr-reject="${s.id}">HR Reject</button>`);
    }
    if (isHR && pa.hrGroup === 'Pending') {
      parts.push(`<button class="btn btn-success btn-sm" type="button" data-sep-hrgroup-approve="${s.id}">HR Group Approve</button>
        <button class="btn btn-danger btn-sm" type="button" data-sep-hrgroup-reject="${s.id}">HR Group Reject</button>`);
    }
    return parts.join(' ');
  }

  function recentResignationsTable(items, user) {
    if (!items.length) {
      return '<div class="empty-state"><p>No resignation records yet.</p></div>';
    }
    return `
      <div class="recent-resignations-scroll">
        <table class="data-table recent-resignations-table">
          <thead><tr>
            <th>Employee</th>
            <th>Reason</th>
            <th>Resignation Date</th>
            <th>Last Working Day</th>
            <th>Actions</th>
          </tr></thead>
          <tbody>${items.map(s => `
            <tr>
              <td><strong>${esc(s.employeeName)}</strong><br><span class="form-hint">${esc(s.employeeId)}</span></td>
              <td class="sep-reason-cell" title="${esc(s.reason)}">${esc(s.reason)}</td>
              <td>${fmt(s.resignationDate)}</td>
              <td>${fmt(s.proposedLWD || s.lastWorkingDay)}</td>
              <td class="table-actions sep-actions-cell">
                <button class="btn btn-secondary btn-sm" type="button" data-sep-detail="${s.id}">Details</button>
                ${approvalActions(s, user)}
                ${Store.isOwnSeparation(s, user) && isPendingApproval(s) ? `
                  <button class="btn btn-danger btn-sm" type="button" data-sep-withdraw="${s.id}">Withdraw</button>` : ''}
              </td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>`;
  }

  function tableRows(items, user, opts = {}) {
    if (!items.length) return '<div class="empty-state"><p>No records found.</p></div>';
    return `
      <table class="data-table">
        <thead><tr>
          <th>Employee</th><th>Reason</th><th>Resignation Date</th><th>Last Working Day</th><th>Resignation Status</th>
          ${opts.actions ? '<th>Actions</th>' : ''}
        </tr></thead>
        <tbody>${items.map(s => `
          <tr>
            <td><strong>${esc(s.employeeName)}</strong><br><span class="form-hint">${esc(s.employeeId)}</span></td>
            <td>${esc(s.reason)}</td>
            <td>${fmt(s.resignationDate)}</td>
            <td>${fmt(s.proposedLWD || s.lastWorkingDay)}</td>
            <td>${resignationStatusBadge(normalizeParallel(s)) || badge(s.status)}</td>
            ${opts.actions ? `<td class="table-actions">
              <button class="btn btn-secondary btn-sm" type="button" data-sep-detail="${s.id}">Details</button>
              ${approvalActions(s, user)}
              ${Store.isOwnSeparation(s, user) && isPendingApproval(s) ? `
                <button class="btn btn-danger btn-sm" type="button" data-sep-withdraw="${s.id}">Withdraw</button>` : ''}
            </td>` : ''}
          </tr>`).join('')}</tbody>
      </table>`;
  }

  function historyBlock(s) {
    const h = s.approvalHistory || [];
    if (!h.length) return '<p class="form-hint">No approval history yet.</p>';
    return `<ul class="birthday-list">${h.map(e => `
      <li class="birthday-item"><span class="birthday-icon">✓</span><div>
        <strong>${esc(e.stage)} — ${esc(e.action)}</strong>
        <span class="birthday-meta">${esc(e.byName)} (${esc(e.byRole)}) · ${fmt(e.at?.split('T')[0])}</span>
        ${e.comments ? `<span class="birthday-meta">${esc(e.comments)}</span>` : ''}
      </div></li>`).join('')}</ul>`;
  }

  function commentsBlock(s) {
    const c = s.approvalComments || {};
    const entries = [
      { label: 'Manager', text: c.manager },
      { label: 'HR', text: c.hr },
      { label: 'HR Group', text: c.hrGroup },
    ].filter(e => e.text);
    if (!entries.length) return '<p class="form-hint">No comments yet.</p>';
    return entries.map(e => `<p><strong>${e.label}:</strong> ${esc(e.text)}</p>`).join('');
  }

  function clearanceBlock(s, user) {
    const c = s.clearances || {};
    const depts = ['manager', 'hr', 'it', 'finance', 'admin', 'payroll'];
    const canEdit = can(user, 'hrGroup');
    return depts.map(d => `
      <div class="info-card" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.5rem">
        <span>${d.toUpperCase()}</span>
        ${canEdit ? `
          <select data-sep-clearance="${s.id}" data-sep-dept="${d}" class="sub-tab-select" style="width:auto">
            ${['Pending','In Progress','Complete'].map(v => `<option value="${v}" ${c[d]===v?'selected':''}>${v}</option>`).join('')}
          </select>` : badge(c[d] || 'Pending')}
      </div>`).join('');
  }

  function renderNotificationsSidePanel() {
    const notes = Store.getSeparationNotifications() || [];
    if (!notes.length) return '';
    return `
      <div class="panel">
        <div class="panel-header"><h3>Recent Notifications</h3></div>
        <div class="panel-body" style="padding:0">
          <ul class="birthday-list">${notes.slice(0, 8).map(n => `
            <li class="birthday-item"><span class="birthday-icon">🔔</span><div>
              <strong>${esc(n.message)}</strong>
              <span class="birthday-meta">${esc(n.employeeName || '')} · ${fmt(n.at?.split('T')[0])}</span>
            </div></li>`).join('')}
          </ul>
        </div>
      </div>`;
  }

  function renderDashboardSidePanels(user) {
    const status = renderDashboardResignationWidget(user);
    const notifs = renderNotificationsSidePanel();
    if (!status && !notifs) return '';
    return `<div class="dashboard-side-panels">${status}${notifs}</div>`;
  }

  function renderDashboard(user) {
    if (!can(user, 'manager') && !can(user, 'hr')) {
      const active = Store.getSeparations().find(s => Store.isOwnSeparation(s, user) && Store.isSeparationActive(s));
      if (!active) {
        return `<div class="panel"><div class="panel-body"><p class="form-hint">No active resignation. Go to <strong>My Resignation</strong> to apply.</p></div></div>`;
      }
      return `
        <div class="dashboard-panels">
          <div class="panel">
            <div class="panel-header"><h3>My Exit Progress</h3></div>
            <div class="panel-body">
              ${active.status === 'Rejected' ? `<p class="form-hint" style="color:var(--danger)"><strong>Rejection:</strong> ${esc(active.rejectionReason)} (${esc(active.rejectedBy || '')})</p>` : ''}
              <p><strong>Notice Period:</strong> ${active.noticePeriodDays || 30} days</p>
              <p><strong>Expected LWD:</strong> ${fmt(active.lastWorkingDay || active.proposedLWD)}</p>
              ${active.remainingDays != null ? `<p><strong>Remaining:</strong> ${active.remainingDays} day(s)</p>` : ''}
              <h4 style="margin-top:1rem">Comments</h4>${commentsBlock(active)}
              <h4 style="margin-top:1rem">Approval History</h4>${historyBlock(active)}
            </div>
          </div>
          ${active.resignationStatus && active.resignationStatus !== 'Draft'
            ? `<div class="dashboard-side-panels">${renderDashboardResignationWidget(user, active)}</div>`
            : ''}
        </div>`;
    }
    const recent = Store.getSeparations();
    return `${statsGrid()}
      <div class="dashboard-panels">
        <div class="panel recent-resignations-panel">
          <div class="panel-header"><h3>Recent Resignations</h3></div>
          <div class="panel-body">${recentResignationsTable(recent, user)}</div>
        </div>
        ${renderDashboardSidePanels(user)}
      </div>`;
  }

  function renderMyResignation(user) {
    const all = Store.getSeparations().filter(s => Store.isOwnSeparation(s, user));
    const active = all.find(s => Store.isSeparationActive(s));
    const pol = Store.getSeparationPolicy();
    const notice = pol?.defaultNoticePeriodDays || 30;
    return `
      <div class="panel" style="margin-bottom:1.5rem">
        <div class="panel-header"><h3>Submit Resignation</h3>
          ${!active ? '<button class="btn btn-primary btn-sm" id="btn-submit-resignation" type="button">Apply for Resignation</button>' : ''}
        </div>
        <div class="panel-body">${active ? `
          <div class="info-card">
            ${active.status === 'Rejected' ? `<p style="color:var(--danger)"><strong>Rejection Reason:</strong> ${esc(active.rejectionReason)}</p>` : ''}
            <p><strong>Reason:</strong> ${esc(active.reason)}</p>
            <p><strong>Resignation Date:</strong> ${fmt(active.resignationDate)}</p>
            <p><strong>Notice Period:</strong> ${active.noticePeriodDays || notice} days</p>
            <p><strong>Expected LWD:</strong> ${fmt(active.lastWorkingDay || active.proposedLWD)}</p>
            ${active.remainingDays != null ? `<p><strong>Remaining:</strong> ${active.remainingDays} day(s)</p>` : ''}
            <h4 style="margin-top:1rem">Approval Stages</h4>${parallelBadges(active)}
            <h4 style="margin-top:1rem">Comments</h4>${commentsBlock(active)}
            <h4 style="margin-top:1rem">Approval History</h4>${historyBlock(active)}
            <h4 style="margin-top:1rem">Upload Document</h4>
            <div class="form-row">
              <select id="sep-doc-type" class="sub-tab-select">${DOC_TYPES.map(t => `<option>${esc(t)}</option>`).join('')}</select>
              <input type="file" id="sep-doc-file" accept=".pdf,.png,.jpg,.jpeg,.doc,.docx" />
              <button class="btn btn-secondary btn-sm" type="button" id="btn-upload-sep-doc" data-sep-id="${active.id}">Upload</button>
            </div>
          </div>` : `<p class="form-hint">Minimum notice period: ${notice} days.</p>`}
        </div>
      </div>
      ${all.length ? `<div class="panel"><div class="panel-header"><h3>History</h3></div>
        <div class="panel-body" style="padding:0">${tableRows(all, user, { actions: true })}</div></div>` : ''}`;
  }

  function renderList(user) {
    if (!can(user, 'manager') && !can(user, 'hr')) return locked('Only managers and HR can view the resignation list.');
    const items = Store.getSeparations().filter(s => !Store.isOwnSeparation(s, user));
    return `<div class="panel"><div class="panel-header"><h3>Resignation List</h3></div>
      <div class="panel-body" style="padding:0">${tableRows(items, user, { actions: true })}</div></div>`;
  }

  function renderApprovals(user) {
    if (!can(user, 'manager') && !can(user, 'hr')) {
      return locked('Only Reporting Manager, Project Manager, or HR can access approvals.');
    }
    const items = Store.getSeparations()
      .map(normalizeParallel)
      .filter(s => !Store.isOwnSeparation(s, user))
      .filter(s => isPendingApproval(s))
      .filter(s => myPendingSlots(s, user).length > 0);

    if (!items.length) {
      return `<div class="panel"><div class="panel-header"><h3>Pending Approvals</h3></div>
        <div class="panel-body"><div class="empty-state"><p>No resignation requests awaiting your approval.</p>
        <p class="form-hint">When an employee submits a resignation, it appears here with <strong>Approval Stages</strong> and Approve/Reject buttons for your role.</p></div></div></div>`;
    }

    return `<div class="panel"><div class="panel-header"><h3>Pending Approvals</h3>
      <span class="form-hint">All three stages must approve — Manager, HR, and HR Group act in parallel</span></div>
      <div class="panel-body">
        <div class="leave-grid">${items.map(s => {
          const slots = myPendingSlots(s, user);
          const initials = (s.employeeName || '?').split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
          return `
          <div class="leave-card leave-card-approval">
            <div class="leave-card-employee">
              <span class="leave-employee-avatar">${initials}</span>
              <div>
                <div class="leave-employee-name">${esc(s.employeeName)}</div>
                <div class="form-hint">${esc(s.employeeId)}</div>
              </div>
            </div>
            <div class="leave-card-header">${resignationStatusBadge(s) || badge(s.status)}</div>
            <div class="leave-card-dates">Resignation: ${fmt(s.resignationDate)} · LWD: ${fmt(s.proposedLWD || s.lastWorkingDay)}</div>
            <div class="leave-card-reason">${esc(s.reason)}</div>
            ${s.comments ? `<div class="form-hint" style="margin-top:0.35rem">Comments: ${esc(s.comments)}</div>` : ''}
            <div class="approval-section">
              <p class="approval-title">Approval Stages</p>
              ${parallelBadges(s)}
            </div>
            ${slots.map(slot => `
              <div class="approval-section" style="margin-top:0.5rem;padding-top:0.5rem">
                <p class="approval-title">Your action — ${esc(slot.label)}</p>
                <div class="leave-card-actions">
                  <button class="btn btn-success btn-sm" type="button" ${slot.approveAttr}="${s.id}">Approve</button>
                  <button class="btn btn-danger btn-sm" type="button" ${slot.rejectAttr}="${s.id}">Reject</button>
                </div>
              </div>`).join('')}
            <div class="leave-card-actions" style="margin-top:0.5rem">
              <button class="btn btn-secondary btn-sm" type="button" data-sep-detail="${s.id}">View Details</button>
            </div>
          </div>`;
        }).join('')}
        </div>
      </div></div>`;
  }

  function docDownloadUrl(sepId, index) {
    return `${API.BASE}/separations/${sepId}/documents/${index}`;
  }

  function renderDocuments(user) {
    const isEmp = role(user) === 'employee' && !can(user, 'hr') && !can(user, 'manager');
    const items = isEmp
      ? Store.getSeparations().filter(s => Store.isOwnSeparation(s, user))
      : Store.getSeparations().filter(s => !['Withdrawn'].includes(s.status));

    const rows = [];
    for (const s of items) {
      const files = s.documentFiles?.length ? s.documentFiles : (s.documents || []).map((p, i) => ({
        name: p.split('/').pop(), type: 'Document', path: p, uploadedBy: '—', uploadedAt: s.appliedOn, status: 'Uploaded',
      }));
      files.forEach((f, i) => {
        rows.push({ sep: s, file: f, index: i });
      });
    }

    if (!rows.length) return `<div class="panel"><div class="panel-body"><div class="empty-state"><p>No documents uploaded yet.</p></div></div></div>`;

    return `<div class="panel"><div class="panel-header"><h3>Separation Documents</h3></div>
      <div class="panel-body" style="padding:0">
        <table class="data-table">
          <thead><tr><th>Employee</th><th>Document</th><th>Type</th><th>Uploaded By</th><th>Date</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>${rows.map(({ sep, file, index }) => `
            <tr>
              <td>${esc(sep.employeeName)}<br><span class="form-hint">${esc(sep.employeeId)}</span></td>
              <td>${esc(file.name)}</td>
              <td>${esc(file.type || 'General')}</td>
              <td>${esc(file.uploadedBy || '—')}</td>
              <td>${fmt(file.uploadedAt)}</td>
              <td>${badge(file.status || 'Uploaded')}</td>
              <td>
                <button class="btn btn-secondary btn-sm" type="button" data-sep-doc-download="${sep.id}" data-sep-doc-index="${index}">Download</button>
              </td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div></div>`;
  }

  function nocBlock(s, user, canEdit) {
    const noc = s.noc || {};
    const history = (s.nocHistory || []).slice(-6).reverse();
    return `
      <div class="info-card" style="margin-bottom:1rem">
        <h4>${esc(s.employeeName)} (${esc(s.employeeId)})</h4>
        <table class="data-table" style="margin-top:0.5rem">
          <thead><tr><th>Department</th><th>Status</th>${canEdit ? '<th>Update</th>' : '<th>Approved By</th>'}</tr></thead>
          <tbody>${NOC_DEPTS.map(d => {
            const hist = history.find(h => h.department === d);
            return `<tr>
              <td>${d.toUpperCase()}</td>
              <td>${badge(noc[d] || 'Pending')}</td>
              <td>${canEdit ? `
                <select data-sep-noc="${s.id}" data-sep-noc-dept="${d}" class="sub-tab-select" style="width:auto">
                  ${['Pending','Approved','Rejected'].map(v => `<option value="${v}" ${noc[d]===v?'selected':''}>${v}</option>`).join('')}
                </select>` : `${esc(hist?.approvedBy || '—')}<br><span class="form-hint">${fmt(hist?.approvedAt)}</span>`}
              </td>
            </tr>`;
          }).join('')}
          </tbody>
        </table>
        ${history.length ? `<h5 style="margin-top:0.75rem">NOC History</h5>
          <ul class="birthday-list">${history.map(h => `
            <li class="birthday-item"><span class="birthday-icon">📋</span><div>
              <strong>${esc(h.department?.toUpperCase())} — ${esc(h.status)}</strong>
              <span class="birthday-meta">${esc(h.approvedBy || '')} · ${fmt(h.approvedAt?.split('T')[0])}</span>
              ${h.comments ? `<span class="birthday-meta">${esc(h.comments)}</span>` : ''}
            </div></li>`).join('')}</ul>` : ''}
      </div>`;
  }

  function renderNOC(user) {
    const isEmp = role(user) === 'employee' && !can(user, 'hr') && !can(user, 'manager');
    const canEdit = can(user, 'noc') && !isEmp;
    const items = isEmp
      ? Store.getSeparations().filter(s => Store.isOwnSeparation(s, user) && Store.isSeparationActive(s))
      : Store.getSeparations().filter(s => !['Rejected', 'Withdrawn', 'Separated'].includes(s.status));

    if (!items.length) return `<div class="panel"><div class="panel-body"><div class="empty-state"><p>No NOC records.</p></div></div></div>`;

    return `<div class="panel"><div class="panel-header"><h3>NOC (No Objection Certificate)</h3>
      ${isEmp ? '<span class="form-hint">View-only — departments update NOC independently</span>' : ''}</div>
      <div class="panel-body">${items.map(s => nocBlock(s, user, canEdit)).join('')}</div></div>`;
  }

  function renderClearance(user) {
    if (!can(user, 'hrGroup')) return locked('HR Group access required.');
    const items = Store.getSeparations().filter(s => ['Notice Period','Clearance'].includes(s.status));
    return `<div class="panel"><div class="panel-header"><h3>HR Clearance Tasks</h3></div>
      <div class="panel-body">${items.length ? items.map(s => `
        <div class="info-card" style="margin-bottom:1rem">
          <h4>${esc(s.employeeName)} (${esc(s.employeeId)})</h4>
          ${clearanceBlock(s, user)}
        </div>`).join('') : '<div class="empty-state"><p>No clearance tasks pending.</p></div>'}
      </div></div>`;
  }

  function renderKT(user) {
    const items = can(user, 'hr') || can(user, 'manager')
      ? Store.getSeparations().filter(s => !['Rejected','Withdrawn','Separated'].includes(s.status) && !Store.isOwnSeparation(s, user))
      : Store.getSeparations().filter(s => Store.isOwnSeparation(s, user) && Store.isSeparationActive(s));
    return `<div class="panel"><div class="panel-header"><h3>Knowledge Transfer</h3></div>
      <div class="panel-body">${items.length ? items.map(s => `
        <div class="info-card" style="margin-bottom:1rem">
          <h4>${esc(s.employeeName)}</h4>
          <p>Status: ${badge(s.knowledgeTransfer?.status || 'Pending')}</p>
          ${can(user,'manager') && !Store.isOwnSeparation(s,user) ? `
            <div class="form-row" style="margin-top:0.5rem">
              <input type="text" placeholder="Replacement Employee ID" value="${esc(s.knowledgeTransfer?.replacementEmployeeId||'')}" data-sep-kt-id="${s.id}" data-sep-kt-field="replacementEmployeeId" />
              <button class="btn btn-primary btn-sm" type="button" data-sep-kt-save="${s.id}">Save KT Assignment</button>
            </div>` : ''}
        </div>`).join('') : '<div class="empty-state"><p>No KT tasks.</p></div>'}
      </div></div>`;
  }

  function renderAssets(user) {
    if (!can(user, 'hr')) return locked('HR access required.');
    const items = Store.getSeparations().filter(s => ['Notice Period','Clearance'].includes(s.status));
    const keys = ['laptop','idCard','accessCard','other'];
    return `<div class="panel"><div class="panel-header"><h3>Asset Recovery</h3></div>
      <div class="panel-body">${items.length ? items.map(s => `
        <div class="info-card" style="margin-bottom:1rem"><h4>${esc(s.employeeName)}</h4>
          ${keys.map(k => `<div style="display:flex;justify-content:space-between;margin:0.25rem 0">
            <span>${k}</span>
            <select data-sep-asset="${s.id}" data-sep-asset-key="${k}">
              ${['Pending','Returned','N/A'].map(v => `<option ${(s.assets||{})[k]===v?'selected':''}>${v}</option>`).join('')}
            </select></div>`).join('')}
          <button class="btn btn-secondary btn-sm" type="button" data-sep-assets-save="${s.id}" style="margin-top:0.5rem">Save Assets</button>
        </div>`).join('') : '<div class="empty-state"><p>No asset tasks.</p></div>'}
      </div></div>`;
  }

  function renderExitInterview(user) {
    if (!can(user, 'hr')) return locked('HR access required.');
    const items = Store.getSeparations().filter(s => ['Notice Period','Clearance'].includes(s.status));
    return `<div class="panel"><div class="panel-header"><h3>Exit Interview</h3></div>
      <div class="panel-body">${items.length ? items.map(s => `
        <div class="info-card" style="margin-bottom:1rem"><h4>${esc(s.employeeName)}</h4>
          <textarea rows="3" placeholder="Interview notes / feedback" data-sep-exit-id="${s.id}" style="width:100%">${esc(s.exitInterview?.feedback||'')}</textarea>
          <button class="btn btn-primary btn-sm" type="button" data-sep-exit-save="${s.id}" style="margin-top:0.5rem">Save Interview</button>
        </div>`).join('') : '<div class="empty-state"><p>No exit interviews pending.</p></div>'}
      </div></div>`;
  }

  function renderSettlement(user) {
    if (!can(user, 'hr')) return locked('HR access required.');
    const items = Store.getSeparations().filter(s => ['Notice Period','Clearance'].includes(s.status));
    return `<div class="panel"><div class="panel-header"><h3>Final Settlement</h3></div>
      <div class="panel-body">${items.length ? items.map(s => `
        <div class="info-card" style="margin-bottom:1rem"><h4>${esc(s.employeeName)}</h4>
          <input type="number" placeholder="Net payable amount" value="${s.settlement?.netPayable||''}" data-sep-settle-id="${s.id}" style="width:100%;margin-bottom:0.5rem" />
          <button class="btn btn-primary btn-sm" type="button" data-sep-settle-save="${s.id}">Save Settlement</button>
          ${s.status === 'Clearance' ? `<button class="btn btn-success btn-sm" type="button" data-sep-complete="${s.id}" style="margin-left:0.5rem">Mark Exited</button>` : ''}
        </div>`).join('') : '<div class="empty-state"><p>No settlement tasks.</p></div>'}
      </div></div>`;
  }

  function renderReports(user) {
    if (!can(user, 'reports')) return locked('Reports available to Manager, HR, and HR Group.');
    const r = Store.getSeparationReports() || {};
    const timeline = r.timeline || [];
    return `${statsGrid()}
      <div class="panel"><div class="panel-header"><h3>Separation Reports</h3>
        <button class="btn btn-secondary btn-sm" type="button" id="btn-export-sep-csv">Export CSV</button>
      </div>
        <div class="panel-body">
          <div class="stats-grid" style="margin-bottom:1rem">
            <div class="info-card"><strong>Total Records:</strong> ${r.total ?? 0}</div>
            <div class="info-card"><strong>Separated:</strong> ${r.separated ?? 0}</div>
            <div class="info-card"><strong>Pending Approvals:</strong> ${r.pending ?? 0}</div>
            <div class="info-card"><strong>Notice Period:</strong> ${r.noticePeriod ?? 0}</div>
          </div>
          ${r.byReason ? `<h4>By Reason</h4><ul>${Object.entries(r.byReason).map(([k,v]) => `<li>${esc(k)}: ${v}</li>`).join('')}</ul>` : ''}
          <h4 style="margin-top:1rem">Approval Timeline</h4>
          ${timeline.length ? `<table class="data-table"><thead><tr><th>Employee</th><th>Resignation Status</th><th>Applied</th><th>Manager</th><th>HR</th><th>HR Group</th></tr></thead>
            <tbody>${timeline.map(t => `<tr>
              <td>${esc(t.employeeName)}</td>
              <td>${t.resignationStatus ? `<span class="resignation-status-badge tone-${esc(t.resignationStatusTone || 'grey')}">${esc(t.resignationStatus)}</span>` : badge(t.status)}</td>
              <td>${fmt(t.appliedOn)}</td>
              <td>${esc(t.approvals?.manager || '—')}</td><td>${esc(t.approvals?.hr || '—')}</td><td>${esc(t.approvals?.hrGroup || '—')}</td>
            </tr>`).join('')}</tbody></table>` : '<p class="form-hint">No timeline data.</p>'}
          <h4 style="margin-top:1rem">Asset Status</h4>
          ${(r.assetStatus || []).length ? `<ul>${r.assetStatus.map(a => `<li>${esc(a.employeeName)}: ${JSON.stringify(a.assets)}</li>`).join('')}</ul>` : '<p class="form-hint">No active asset records.</p>'}
        </div>
      </div>`;
  }

  function renderPolicy(user) {
    if (!can(user, 'hr')) return locked('HR access required.');
    const p = Store.getSeparationPolicy() || {};
    return `<div class="panel"><div class="panel-header"><h3>Notice Period Policy</h3></div>
      <div class="panel-body">
        <div class="form-group"><label>Default Notice Period (days)</label>
          <input type="number" id="sep-policy-days" value="${p.defaultNoticePeriodDays || 30}" min="1" /></div>
        <div class="form-group"><label><input type="checkbox" id="sep-policy-exit" ${p.exitInterviewMandatory !== false ? 'checked' : ''} /> Exit interview mandatory</label></div>
        <div class="form-group"><label><input type="checkbox" id="sep-policy-withdraw" ${p.allowWithdrawal !== false ? 'checked' : ''} /> Allow withdrawal</label></div>
        <button class="btn btn-primary btn-sm" id="btn-save-sep-policy" type="button">Save Policy</button>
      </div></div>`;
  }

  function renderSubTabs(user, subPage) {
    const tabs = TABS.filter(t => canTab(user, t));
    return `
      <div class="sub-tabs">
        <label class="sub-tabs-label" for="sub-tab-select">Section</label>
        <select id="sub-tab-select" class="sub-tab-select">
          ${tabs.map(t => `<option value="${t.id}" ${subPage === t.id ? 'selected' : ''}>${t.label}</option>`).join('')}
        </select>
      </div>`;
  }

  function render(user, subPage) {
    const sp = subPage || 'dashboard';
    const content = {
      dashboard: renderDashboard,
      'my-resignation': renderMyResignation,
      list: renderList,
      approvals: renderApprovals,
      documents: renderDocuments,
      noc: renderNOC,
      clearance: renderClearance,
      kt: renderKT,
      assets: renderAssets,
      'exit-interview': renderExitInterview,
      settlement: renderSettlement,
      reports: renderReports,
      policy: renderPolicy,
    }[sp] || renderDashboard;
    const mainHtml = renderSubTabs(user, sp) + content(user);
    if (sp === 'dashboard') return mainHtml;
    return separationPageLayout(mainHtml, activeResignationForUser(user), user);
  }

  function defaultSub(user) {
    if (can(user, 'hr')) return 'dashboard';
    if (can(user, 'manager')) return 'approvals';
    return 'my-resignation';
  }

  function showDetailModal(sep) {
    if (!sep) return;
    openModal(`Resignation — ${sep.employeeName}`, `
      <p><strong>Resignation Status:</strong> ${resignationStatusBadge(sep) || badge(sep.status)}</p>
      <p><strong>Reason:</strong> ${esc(sep.reason)}</p>
      <p><strong>Resignation Date:</strong> ${fmt(sep.resignationDate)}</p>
      <p><strong>LWD:</strong> ${fmt(sep.lastWorkingDay || sep.proposedLWD)}</p>
      ${sep.rejectionReason ? `<p style="color:var(--danger)"><strong>Rejection:</strong> ${esc(sep.rejectionReason)}</p>` : ''}
      <h4 style="margin-top:1rem">Tracker</h4>${trackerHtml(sep)}
      <h4 style="margin-top:1rem">Parallel Approvals</h4>${parallelBadges(sep)}
      <h4 style="margin-top:1rem">Comments</h4>${commentsBlock(sep)}
      <h4 style="margin-top:1rem">History</h4>${historyBlock(sep)}`,
      `<button class="btn btn-secondary" type="button" id="sep-detail-close">Close</button>`);
    document.getElementById('sep-detail-close')?.addEventListener('click', closeModal);
  }

  return { render, defaultSub, showDetailModal, renderStatusSidePanel, can, PERMS, TABS, docDownloadUrl };
})();
