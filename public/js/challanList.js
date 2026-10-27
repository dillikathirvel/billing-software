/**
 * Delivery Challan System - Challan List & Management Module
 */

const ChallanList = (() => {
  let pendingDeleteId = null;
  let pendingDeleteRef = null;

  // Build filter query string
  function getFilterQuery() {
    const search = document.getElementById('filter-search').value.trim();
    const type = document.getElementById('filter-type').value;
    const status = document.getElementById('filter-status').value;
    const fromDate = document.getElementById('filter-from-date').value;
    const toDate = document.getElementById('filter-to-date').value;

    const params = new URLSearchParams();
    if (search) params.append('search', search);
    if (type && type !== 'all') params.append('type', type);
    if (status && status !== 'all') params.append('payment_status', status);
    if (fromDate) params.append('from_date', fromDate);
    if (toDate) params.append('to_date', toDate);

    return params.toString();
  }

  // Load and render challan records
  async function loadChallans() {
    const tbody = document.getElementById('existing-challans-tbody');
    const counter = document.getElementById('challan-list-counter');
    tbody.innerHTML = '<tr><td colspan="10" style="text-align: center; padding: 24px;">Loading challans...</td></tr>';

    try {
      const q = getFilterQuery();
      const res = await fetch(`/api/challans?${q}`);
      const result = await res.json();

      if (!result.success) {
        tbody.innerHTML = `<tr><td colspan="10" style="text-align: center; color: var(--danger); padding: 24px;">${result.error || 'Failed to load records'}</td></tr>`;
        return;
      }

      const list = result.data || [];
      counter.textContent = `Showing ${list.length} challan${list.length === 1 ? '' : 's'}`;

      if (list.length === 0) {
        tbody.innerHTML = '<tr><td colspan="10" style="text-align: center; color: var(--text-muted); padding: 32px;">No matching challans found.</td></tr>';
        return;
      }

      tbody.innerHTML = list.map(ch => {
        const typeClass = ch.challan_type === 'Incoming Slip' ? 'badge-incoming' : 'badge-outgoing';
        const statusClass = ch.payment_status === 'Paid' ? 'badge-paid' : (ch.payment_status === 'Partially Paid' ? 'badge-partial' : 'badge-unpaid');

        return `
          <tr data-id="${ch.id}">
            <td style="font-family: var(--font-mono); font-weight: 700; color: var(--primary);">${ch.ref_code}</td>
            <td style="font-size: 12px; white-space: nowrap;">${ch.date_time}</td>
            <td><span class="badge ${typeClass}">${ch.challan_type}</span></td>
            <td style="font-weight: 600;">${ch.party_name}</td>
            <td style="font-family: var(--font-mono); font-size: 12px; font-weight: 700;">${ch.truck_full || '-'}</td>
            <td>${ch.item_name}</td>
            <td style="text-align: right; font-family: var(--font-mono); font-weight: 600;">${Number(ch.net_qty).toFixed(3)} ${ch.qty_unit || 'MT'}</td>
            <td style="text-align: right; font-family: var(--font-mono); font-weight: 700; color: var(--text-main);">₹ ${PrintPreview.formatINR(ch.total_amount)}</td>
            <td><span class="badge ${statusClass}">${ch.payment_status}</span></td>
            <td style="text-align: center; white-space: nowrap;">
              <button class="btn btn-secondary btn-sm action-view" data-id="${ch.id}" title="View Details">👁️</button>
              <button class="btn btn-secondary btn-sm action-edit" data-id="${ch.id}" title="Edit Challan">✏️</button>
              <button class="btn btn-secondary btn-sm action-print" data-id="${ch.id}" title="Print Receipt">🖨️</button>
              <button class="btn btn-outline-danger btn-sm action-delete" data-id="${ch.id}" data-ref="${ch.ref_code}" title="Delete Challan">🗑️</button>
            </td>
          </tr>
        `;
      }).join('');

      attachRowActions();
    } catch (err) {
      console.error('Error loading challans:', err);
      tbody.innerHTML = '<tr><td colspan="10" style="text-align: center; color: var(--danger); padding: 24px;">Network error loading records.</td></tr>';
    }
  }

  // Attach button click events to table rows
  function attachRowActions() {
    // View Details
    document.querySelectorAll('.action-view').forEach(btn => {
      btn.addEventListener('click', () => viewChallan(btn.dataset.id));
    });

    // Edit Challan
    document.querySelectorAll('.action-edit').forEach(btn => {
      btn.addEventListener('click', () => editChallan(btn.dataset.id));
    });

    // Print Again
    document.querySelectorAll('.action-print').forEach(btn => {
      btn.addEventListener('click', () => printChallan(btn.dataset.id));
    });

    // Delete Challan
    document.querySelectorAll('.action-delete').forEach(btn => {
      btn.addEventListener('click', () => confirmDelete(btn.dataset.id, btn.dataset.ref));
    });
  }

  // View Challan Modal
  async function viewChallan(id) {
    try {
      const res = await fetch(`/api/challans/${id}`);
      const result = await res.json();
      if (!result.success) return App.toast('Challan not found', 'danger');

      const ch = result.data;
      document.getElementById('view-modal-ref').textContent = ch.ref_code;

      const body = document.getElementById('view-modal-body');
      body.innerHTML = `
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 20px;">
          <div>
            <div style="font-size: 11px; text-transform: uppercase; color: var(--text-muted); font-weight: 700;">Challan Type</div>
            <div style="font-weight: 700; font-size: 14px;">${ch.challan_type}</div>
          </div>
          <div>
            <div style="font-size: 11px; text-transform: uppercase; color: var(--text-muted); font-weight: 700;">Date and Time</div>
            <div style="font-size: 14px;">${ch.date_time}</div>
          </div>
          <div>
            <div style="font-size: 11px; text-transform: uppercase; color: var(--text-muted); font-weight: 700;">Party Name</div>
            <div style="font-weight: 700; font-size: 14px;">${ch.party_name}</div>
          </div>
          <div>
            <div style="font-size: 11px; text-transform: uppercase; color: var(--text-muted); font-weight: 700;">Truck Number</div>
            <div style="font-family: var(--font-mono); font-weight: 700; font-size: 15px;">${ch.truck_full || '-'}</div>
          </div>
          <div>
            <div style="font-size: 11px; text-transform: uppercase; color: var(--text-muted); font-weight: 700;">Transport Name</div>
            <div>${ch.transport_name || '-'}</div>
          </div>
          <div>
            <div style="font-size: 11px; text-transform: uppercase; color: var(--text-muted); font-weight: 700;">Loading Location</div>
            <div>${ch.loading_location || '-'}</div>
          </div>
          <div>
            <div style="font-size: 11px; text-transform: uppercase; color: var(--text-muted); font-weight: 700;">Unloading Location</div>
            <div>${ch.unloading_location || '-'}</div>
          </div>
          <div>
            <div style="font-size: 11px; text-transform: uppercase; color: var(--text-muted); font-weight: 700;">Item Description</div>
            <div style="font-weight: 600;">${ch.item_name}</div>
          </div>
        </div>

        <div style="background: #f8fafc; border: 1px solid var(--border-light); border-radius: 8px; padding: 14px; margin-bottom: 16px;">
          <div style="display: flex; justify-content: space-between; margin-bottom: 6px; font-size: 13px;">
            <span>Empty Qty (Tare):</span>
            <span style="font-family: var(--font-mono); font-weight: 600;">${Number(ch.empty_qty).toFixed(3)} ${ch.qty_unit || 'MT'}</span>
          </div>
          <div style="display: flex; justify-content: space-between; margin-bottom: 6px; font-size: 13px;">
            <span>Full Qty (Gross):</span>
            <span style="font-family: var(--font-mono); font-weight: 600;">${Number(ch.full_qty).toFixed(3)} ${ch.qty_unit || 'MT'}</span>
          </div>
          <div style="display: flex; justify-content: space-between; margin-bottom: 6px; font-size: 14px; font-weight: 700; color: var(--primary);">
            <span>Net Qty:</span>
            <span style="font-family: var(--font-mono);">${Number(ch.net_qty).toFixed(3)} ${ch.qty_unit || 'MT'}</span>
          </div>
          <div style="display: flex; justify-content: space-between; margin-bottom: 6px; font-size: 13px;">
            <span>Unit Price:</span>
            <span style="font-family: var(--font-mono);">₹ ${PrintPreview.formatINR(ch.unit_price)} / ${ch.qty_unit || 'MT'}</span>
          </div>
          <div style="display: flex; justify-content: space-between; margin-bottom: 6px; font-size: 13px;">
            <span>Subtotal:</span>
            <span style="font-family: var(--font-mono);">₹ ${PrintPreview.formatINR(ch.subtotal)}</span>
          </div>
          ${Number(ch.adjustment || 0) !== 0 ? `
            <div style="display: flex; justify-content: space-between; margin-bottom: 6px; font-size: 13px;">
              <span>Adjustment:</span>
              <span style="font-family: var(--font-mono);">₹ ${PrintPreview.formatINR(ch.adjustment)}</span>
            </div>
          ` : ''}
          <div style="display: flex; justify-content: space-between; padding-top: 8px; border-top: 1px dashed #cbd5e1; font-size: 16px; font-weight: 800;">
            <span>Total Payable Amount:</span>
            <span style="color: var(--success); font-family: var(--font-mono);">₹ ${PrintPreview.formatINR(ch.total_amount)}</span>
          </div>
        </div>

        <div style="display: flex; justify-content: space-between; font-size: 13px;">
          <span>Payment Mode: <strong>${ch.payment_mode || 'Cash'}</strong></span>
          <span>Payment Status: <strong class="badge ${ch.payment_status === 'Paid' ? 'badge-paid' : 'badge-unpaid'}">${ch.payment_status || 'Unpaid'}</strong></span>
          <span>Payment Ref: <strong>${ch.payment_ref || '-'}</strong></span>
        </div>

        ${ch.notes ? `
          <div style="margin-top: 12px; font-size: 12.5px; background: #fff; border: 1px solid #e2e8f0; padding: 10px; border-radius: 4px;">
            <strong>Notes:</strong> ${ch.notes}
          </div>
        ` : ''}
      `;

      // Modal action buttons
      document.getElementById('btn-view-modal-edit').onclick = () => {
        App.closeModal('modal-view-challan');
        editChallan(id);
      };

      document.getElementById('btn-view-modal-print').onclick = () => {
        PrintPreview.printDirect(ch, window.AppSettings);
      };

      App.openModal('modal-view-challan');
    } catch (err) {
      console.error('Error viewing challan:', err);
    }
  }

  // Edit Challan
  async function editChallan(id) {
    try {
      const res = await fetch(`/api/challans/${id}`);
      const result = await res.json();
      if (!result.success) return App.toast('Challan not found', 'danger');

      ChallanForm.populateForEdit(result.data);
      App.switchView('new-challan');
      App.toast(`Editing Challan ${result.data.ref_code}. Reference number is preserved.`, 'warning');
    } catch (err) {
      console.error('Error opening edit challan:', err);
    }
  }

  // Print Challan directly
  async function printChallan(id) {
    try {
      const res = await fetch(`/api/challans/${id}`);
      const result = await res.json();
      if (result.success) {
        PrintPreview.openPreview(result.data, window.AppSettings);
      }
    } catch (err) {
      console.error('Error printing challan:', err);
    }
  }

  // Confirm and Delete Challan
  function confirmDelete(id, refCode) {
    pendingDeleteId = id;
    pendingDeleteRef = refCode;
    document.getElementById('delete-challan-ref').textContent = refCode;
    App.openModal('modal-delete-confirm');
  }

  // Execute Delete
  async function executeDelete() {
    if (!pendingDeleteId) return;
    try {
      const res = await fetch(`/api/challans/${pendingDeleteId}`, { method: 'DELETE' });
      const result = await res.json();

      App.closeModal('modal-delete-confirm');

      if (!result.success) {
        App.toast(result.error || 'Failed to delete challan', 'danger');
        return;
      }

      App.toast(result.message || 'Challan deleted permanently.', 'success');
      loadChallans();
      App.loadDashboardStats();
    } catch (err) {
      console.error('Error deleting challan:', err);
      App.toast('Network error during deletion', 'danger');
    } finally {
      pendingDeleteId = null;
      pendingDeleteRef = null;
    }
  }

  // Setup Event Listeners
  function init() {
    // Filter controls
    ['filter-search', 'filter-type', 'filter-status', 'filter-from-date', 'filter-to-date'].forEach(id => {
      const el = document.getElementById(id);
      el.addEventListener('input', () => loadChallans());
      el.addEventListener('change', () => loadChallans());
    });

    // Reset filters
    document.getElementById('btn-filter-reset').addEventListener('click', () => {
      document.getElementById('filter-search').value = '';
      document.getElementById('filter-type').value = 'all';
      document.getElementById('filter-status').value = 'all';
      document.getElementById('filter-from-date').value = '';
      document.getElementById('filter-to-date').value = '';
      loadChallans();
    });

    // Export Filtered to Excel
    document.getElementById('btn-export-filtered').addEventListener('click', () => {
      const q = getFilterQuery();
      window.location.href = `/api/backup/export/excel?filtered=true&${q}`;
    });

    // New Challan button from list view
    document.getElementById('btn-new-challan-from-list').addEventListener('click', () => {
      ChallanForm.resetForm();
      App.switchView('new-challan');
    });

    // Delete confirm button
    document.getElementById('btn-confirm-delete').addEventListener('click', executeDelete);
  }

  return {
    init,
    loadChallans,
    viewChallan,
    editChallan,
    printChallan
  };
})();
