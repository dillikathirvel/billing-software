/**
 * Delivery Challan System - Masters Management (Parties & Transporters)
 */

const Masters = (() => {
  let isEditingParty = false;
  let editingPartyId = null;

  let isEditingTrans = false;
  let editingTransId = null;

  // ---------------- Parties Master ----------------
  async function loadParties() {
    const tbody = document.getElementById('parties-tbody');
    try {
      const res = await fetch('/api/parties');
      const result = await res.json();
      if (!result.success) return;

      const parties = result.data || [];
      if (parties.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; color: var(--text-muted); padding: 24px;">No parties registered yet.</td></tr>';
        return;
      }

      tbody.innerHTML = parties.map(p => `
        <tr>
          <td style="color: var(--text-muted); font-size: 12px;">#${p.id}</td>
          <td style="font-weight: 700;">${p.name}</td>
          <td>${p.phone || '-'}</td>
          <td>${p.address || '-'}</td>
          <td style="font-family: var(--font-mono); font-size: 12px;">${p.gstin || '-'}</td>
          <td style="text-align: center; white-space: nowrap;">
            <button class="btn btn-secondary btn-sm party-edit-btn" data-id="${p.id}" title="Edit Party">✏️</button>
            <button class="btn btn-outline-danger btn-sm party-delete-btn" data-id="${p.id}" data-name="${p.name}" title="Delete Party">🗑️</button>
          </td>
        </tr>
      `).join('');

      tbody.querySelectorAll('.party-edit-btn').forEach(btn => {
        btn.addEventListener('click', () => openEditPartyModal(btn.dataset.id));
      });

      tbody.querySelectorAll('.party-delete-btn').forEach(btn => {
        btn.addEventListener('click', () => deleteParty(btn.dataset.id, btn.dataset.name));
      });
    } catch (err) {
      console.error('Error loading parties:', err);
    }
  }

  function openAddPartyModal() {
    isEditingParty = false;
    editingPartyId = null;
    document.getElementById('party-modal-title').textContent = 'Add New Party';
    document.getElementById('party-crud-form').reset();
    document.getElementById('crud-party-id').value = '';
    App.openModal('modal-party-form');
  }

  async function openEditPartyModal(id) {
    try {
      const res = await fetch('/api/parties');
      const result = await res.json();
      const party = (result.data || []).find(p => p.id === parseInt(id, 10));
      if (!party) return;

      isEditingParty = true;
      editingPartyId = party.id;
      document.getElementById('party-modal-title').textContent = 'Edit Party';
      document.getElementById('crud-party-id').value = party.id;
      document.getElementById('crud-party-name').value = party.name;
      document.getElementById('crud-party-phone').value = party.phone || '';
      document.getElementById('crud-party-address').value = party.address || '';
      document.getElementById('crud-party-gstin').value = party.gstin || '';

      App.openModal('modal-party-form');
    } catch (err) {
      console.error('Error opening party edit:', err);
    }
  }

  async function saveParty(e) {
    e.preventDefault();
    const name = document.getElementById('crud-party-name').value.trim();
    const phone = document.getElementById('crud-party-phone').value.trim();
    const address = document.getElementById('crud-party-address').value.trim();
    const gstin = document.getElementById('crud-party-gstin').value.trim();

    if (!name) return App.toast('Party name is required', 'danger');

    try {
      const url = isEditingParty ? `/api/parties/${editingPartyId}` : '/api/parties';
      const method = isEditingParty ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phone, address, gstin })
      });

      const result = await res.json();
      if (!result.success) {
        return App.toast(result.error || 'Failed to save party', 'danger');
      }

      App.toast(result.message || 'Party saved successfully', 'success');
      App.closeModal('modal-party-form');
      loadParties();
      ChallanForm.loadMasterDatalists();
    } catch (err) {
      console.error('Error saving party:', err);
      App.toast('Network error saving party', 'danger');
    }
  }

  async function deleteParty(id, name) {
    if (!confirm(`Are you sure you want to delete party "${name}"?`)) return;
    try {
      const res = await fetch(`/api/parties/${id}`, { method: 'DELETE' });
      const result = await res.json();
      if (!result.success) {
        return App.toast(result.error || 'Failed to delete party', 'danger');
      }
      App.toast(result.message || 'Party deleted', 'success');
      loadParties();
      ChallanForm.loadMasterDatalists();
    } catch (err) {
      console.error('Error deleting party:', err);
    }
  }

  // ---------------- Transporters Master ----------------
  async function loadTransporters() {
    const tbody = document.getElementById('transporters-tbody');
    try {
      const res = await fetch('/api/transport');
      const result = await res.json();
      if (!result.success) return;

      const transporters = result.data || [];
      if (transporters.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; color: var(--text-muted); padding: 24px;">No transporters registered yet.</td></tr>';
        return;
      }

      tbody.innerHTML = transporters.map(t => `
        <tr>
          <td style="color: var(--text-muted); font-size: 12px;">#${t.id}</td>
          <td style="font-weight: 700;">${t.name}</td>
          <td>${t.contact || '-'}</td>
          <td>${t.phone || '-'}</td>
          <td style="text-align: center; white-space: nowrap;">
            <button class="btn btn-secondary btn-sm trans-edit-btn" data-id="${t.id}" title="Edit Transporter">✏️</button>
            <button class="btn btn-outline-danger btn-sm trans-delete-btn" data-id="${t.id}" data-name="${t.name}" title="Delete Transporter">🗑️</button>
          </td>
        </tr>
      `).join('');

      tbody.querySelectorAll('.trans-edit-btn').forEach(btn => {
        btn.addEventListener('click', () => openEditTransModal(btn.dataset.id));
      });

      tbody.querySelectorAll('.trans-delete-btn').forEach(btn => {
        btn.addEventListener('click', () => deleteTransporter(btn.dataset.id, btn.dataset.name));
      });
    } catch (err) {
      console.error('Error loading transporters:', err);
    }
  }

  function openAddTransModal() {
    isEditingTrans = false;
    editingTransId = null;
    document.getElementById('trans-modal-title').textContent = 'Add New Transporter';
    document.getElementById('trans-crud-form').reset();
    document.getElementById('crud-trans-id').value = '';
    App.openModal('modal-trans-form');
  }

  async function openEditTransModal(id) {
    try {
      const res = await fetch('/api/transport');
      const result = await res.json();
      const trans = (result.data || []).find(t => t.id === parseInt(id, 10));
      if (!trans) return;

      isEditingTrans = true;
      editingTransId = trans.id;
      document.getElementById('trans-modal-title').textContent = 'Edit Transporter';
      document.getElementById('crud-trans-id').value = trans.id;
      document.getElementById('crud-trans-name').value = trans.name;
      document.getElementById('crud-trans-contact').value = trans.contact || '';
      document.getElementById('crud-trans-phone').value = trans.phone || '';

      App.openModal('modal-trans-form');
    } catch (err) {
      console.error('Error opening transporter edit:', err);
    }
  }

  async function saveTransporter(e) {
    e.preventDefault();
    const name = document.getElementById('crud-trans-name').value.trim();
    const contact = document.getElementById('crud-trans-contact').value.trim();
    const phone = document.getElementById('crud-trans-phone').value.trim();

    if (!name) return App.toast('Transporter name is required', 'danger');

    try {
      const url = isEditingTrans ? `/api/transport/${editingTransId}` : '/api/transport';
      const method = isEditingTrans ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, contact, phone })
      });

      const result = await res.json();
      if (!result.success) {
        return App.toast(result.error || 'Failed to save transporter', 'danger');
      }

      App.toast(result.message || 'Transporter saved successfully', 'success');
      App.closeModal('modal-trans-form');
      loadTransporters();
      ChallanForm.loadMasterDatalists();
    } catch (err) {
      console.error('Error saving transporter:', err);
      App.toast('Network error saving transporter', 'danger');
    }
  }

  async function deleteTransporter(id, name) {
    if (!confirm(`Are you sure you want to delete transporter "${name}"?`)) return;
    try {
      const res = await fetch(`/api/transport/${id}`, { method: 'DELETE' });
      const result = await res.json();
      if (!result.success) {
        return App.toast(result.error || 'Failed to delete transporter', 'danger');
      }
      App.toast(result.message || 'Transporter deleted', 'success');
      loadTransporters();
      ChallanForm.loadMasterDatalists();
    } catch (err) {
      console.error('Error deleting transporter:', err);
    }
  }

  function init() {
    // Party modal openers & form
    document.getElementById('btn-open-add-party-modal').addEventListener('click', openAddPartyModal);
    document.getElementById('btn-add-party-modal').addEventListener('click', openAddPartyModal);
    document.getElementById('party-crud-form').addEventListener('submit', saveParty);

    // Transporter modal openers & form
    document.getElementById('btn-open-add-trans-modal').addEventListener('click', openAddTransModal);
    document.getElementById('trans-crud-form').addEventListener('submit', saveTransporter);
  }

  return {
    init,
    loadParties,
    loadTransporters
  };
})();
