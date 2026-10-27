/**
 * Delivery Challan System - Main Application Orchestrator
 */

const App = (() => {
  let currentView = 'dashboard';

  // Toast Notification System
  function toast(message, type = 'info', duration = 3500) {
    const container = document.getElementById('toast-container');
    const el = document.createElement('div');
    el.className = `toast toast-${type}`;

    let icon = 'ℹ️';
    if (type === 'success') icon = '✅';
    else if (type === 'danger') icon = '❌';
    else if (type === 'warning') icon = '⚠️';

    el.innerHTML = `<span>${icon}</span><div>${message}</div>`;
    container.appendChild(el);

    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateX(30px)';
      el.style.transition = 'all 0.25s ease-out';
      setTimeout(() => el.remove(), 250);
    }, duration);
  }

  // Modal Dialog Handlers
  function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.classList.add('active');
  }

  function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.classList.remove('active');
  }

  // Switch Active View
  function switchView(viewName) {
    currentView = viewName;

    // Update sidebar navigation buttons
    document.querySelectorAll('.sidebar-nav .nav-item').forEach(btn => {
      if (btn.dataset.view === viewName) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });

    // Update View Panels
    document.querySelectorAll('.view-panel').forEach(panel => {
      if (panel.id === `view-${viewName}`) {
        panel.classList.add('active');
      } else {
        panel.classList.remove('active');
      }
    });

    // Update Topbar Title
    const titleMap = {
      'dashboard': 'Dashboard Overview',
      'new-challan': 'Delivery Challan Form',
      'existing-challans': 'View Existing Challans',
      'parties': 'Parties Master',
      'transport': 'Transport Management',
      'excel-backup': 'Excel Export, Import & Database Backup',
      'settings': 'System Settings & Preferences'
    };
    document.getElementById('page-title').textContent = titleMap[viewName] || 'Delivery Challan System';

    // View specific hooks
    if (viewName === 'dashboard') {
      loadDashboardStats();
    } else if (viewName === 'existing-challans') {
      ChallanList.loadChallans();
    } else if (viewName === 'parties') {
      Masters.loadParties();
    } else if (viewName === 'transport') {
      Masters.loadTransporters();
    } else if (viewName === 'new-challan') {
      ChallanForm.loadMasterDatalists();
      ChallanForm.fetchNextRef();
      ChallanForm.recalculate();
    }
  }

  // Load Dashboard Stats & Recent Challans
  async function loadDashboardStats() {
    try {
      const res = await fetch('/api/challans/stats');
      const result = await res.json();
      if (!result.success) return;

      const s = result.stats;

      document.getElementById('dash-total-challans').textContent = s.totalChallans;
      document.getElementById('dash-today-count').textContent = s.todayCount;
      document.getElementById('dash-outgoing-count').textContent = s.outgoingCount;
      document.getElementById('dash-incoming-count').textContent = s.incomingCount;

      document.getElementById('dash-total-volume').textContent = `${Number(s.totalNetQty).toFixed(3)} MT`;
      document.getElementById('dash-total-amount').textContent = `₹ ${PrintPreview.formatINR(s.totalAmount)}`;

      document.getElementById('dash-paid-count').textContent = `${s.paidCount} Paid`;
      document.getElementById('dash-unpaid-count').textContent = `${s.unpaidCount} Unpaid`;

      // Render Recent Challans table
      const tbody = document.getElementById('dash-recent-table-body');
      const recents = s.recentChallans || [];

      if (recents.length === 0) {
        tbody.innerHTML = '<tr><td colspan="10" style="text-align: center; color: var(--text-muted); padding: 24px;">No challans issued yet. Click "+ New Challan" to begin.</td></tr>';
        return;
      }

      tbody.innerHTML = recents.map(ch => {
        const typeClass = ch.challan_type === 'Incoming Slip' ? 'badge-incoming' : 'badge-outgoing';
        const statusClass = ch.payment_status === 'Paid' ? 'badge-paid' : (ch.payment_status === 'Partially Paid' ? 'badge-partial' : 'badge-unpaid');

        return `
          <tr>
            <td style="font-family: var(--font-mono); font-weight: 700; color: var(--primary);">${ch.ref_code}</td>
            <td style="font-size: 12px; white-space: nowrap;">${ch.date_time}</td>
            <td><span class="badge ${typeClass}">${ch.challan_type}</span></td>
            <td style="font-weight: 600;">${ch.party_name}</td>
            <td style="font-family: var(--font-mono); font-size: 12px; font-weight: 700;">${ch.truck_full || '-'}</td>
            <td>${ch.item_name}</td>
            <td style="text-align: right; font-family: var(--font-mono); font-weight: 600;">${Number(ch.net_qty).toFixed(3)} ${ch.qty_unit || 'MT'}</td>
            <td style="text-align: right; font-family: var(--font-mono); font-weight: 700;">₹ ${PrintPreview.formatINR(ch.total_amount)}</td>
            <td><span class="badge ${statusClass}">${ch.payment_status}</span></td>
            <td style="text-align: center; white-space: nowrap;">
              <button class="btn btn-secondary btn-sm dash-view-btn" data-id="${ch.id}" title="View Details">👁️</button>
              <button class="btn btn-secondary btn-sm dash-edit-btn" data-id="${ch.id}" title="Edit Challan">✏️</button>
              <button class="btn btn-secondary btn-sm dash-print-btn" data-id="${ch.id}" title="Print Receipt">🖨️</button>
            </td>
          </tr>
        `;
      }).join('');

      // Attach row events
      tbody.querySelectorAll('.dash-view-btn').forEach(btn => {
        btn.addEventListener('click', () => ChallanList.viewChallan(btn.dataset.id));
      });
      tbody.querySelectorAll('.dash-edit-btn').forEach(btn => {
        btn.addEventListener('click', () => ChallanList.editChallan(btn.dataset.id));
      });
      tbody.querySelectorAll('.dash-print-btn').forEach(btn => {
        btn.addEventListener('click', () => ChallanList.printChallan(btn.dataset.id));
      });
    } catch (err) {
      console.error('Error loading dashboard stats:', err);
    }
  }

  // Realtime clock in footer
  function startClock() {
    const clockEl = document.getElementById('current-clock');
    function updateTime() {
      const d = new Date();
      let hours = d.getHours();
      const minutes = String(d.getMinutes()).padStart(2, '0');
      const ampm = hours >= 12 ? 'PM' : 'AM';
      hours = hours % 12 || 12;
      clockEl.textContent = `${hours}:${minutes} ${ampm}`;
    }
    updateTime();
    setInterval(updateTime, 1000);
  }

  // Initialize Application
  function init() {
    // Navigation events
    document.querySelectorAll('.sidebar-nav .nav-item').forEach(btn => {
      btn.addEventListener('click', () => {
        switchView(btn.dataset.view);
      });
    });

    // Top action buttons
    document.getElementById('btn-quick-new-challan').addEventListener('click', () => {
      ChallanForm.resetForm();
      switchView('new-challan');
    });

    document.getElementById('btn-quick-export-excel').addEventListener('click', () => {
      ExcelBackup.exportFullExcel();
    });

    document.getElementById('btn-view-all-challans').addEventListener('click', () => {
      switchView('existing-challans');
    });

    // Modal close triggers
    document.querySelectorAll('[data-close-modal]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const modal = e.target.closest('.modal-overlay');
        if (modal) modal.classList.remove('active');
      });
    });

    // Close modal on background click
    document.querySelectorAll('.modal-overlay').forEach(modal => {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.classList.remove('active');
      });
    });

    // Keyboard Shortcuts
    window.addEventListener('keydown', (e) => {
      // Escape closes modals
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-overlay.active').forEach(m => m.classList.remove('active'));
      }
      // Alt+N switches to New Challan
      if (e.altKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        ChallanForm.resetForm();
        switchView('new-challan');
      }
    });

    // Init modules
    Settings.init();
    ChallanForm.init();
    ChallanList.init();
    Masters.init();
    ExcelBackup.init();

    startClock();
    loadDashboardStats();
  }

  return {
    init,
    switchView,
    loadDashboardStats,
    toast,
    openModal,
    closeModal
  };
})();

// Bootstrap when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  App.init();
});
