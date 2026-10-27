/**
 * Delivery Challan System - Form & Calculations Module
 */

const ChallanForm = (() => {
  let isEditing = false;
  let editingId = null;
  let formDirty = false;

  // Format Date-Time to "DD-MM-YYYY HH:MM am/pm"
  function getFormattedCurrentDateTime() {
    const d = new Date();
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    let hours = d.getHours();
    const minutes = String(d.getMinutes()).padStart(2, '0');
    const ampm = hours >= 12 ? 'pm' : 'am';
    hours = hours % 12;
    hours = hours ? hours : 12;
    const formattedHours = String(hours).padStart(2, '0');
    return `${day}-${month}-${year} ${formattedHours}:${minutes} ${ampm}`;
  }

  // Load next sequential reference code preview
  async function fetchNextRef() {
    if (isEditing) return;
    try {
      const res = await fetch('/api/challans/next-ref');
      const data = await res.json();
      if (data.success) {
        document.getElementById('form-ref-code-display').textContent = data.nextCode;
        updateLiveReceipt();
      }
    } catch (err) {
      console.error('Error fetching next reference:', err);
    }
  }

  // Fetch Master Data for Datalists
  async function loadMasterDatalists() {
    try {
      // Parties
      const pRes = await fetch('/api/parties');
      const pData = await pRes.json();
      if (pData.success) {
        const partyList = document.getElementById('party-datalist');
        partyList.innerHTML = pData.data.map(p => `<option value="${p.name}"></option>`).join('');
      }

      // Transporters
      const tRes = await fetch('/api/transport');
      const tData = await tRes.json();
      if (tData.success) {
        const transList = document.getElementById('transport-datalist');
        transList.innerHTML = tData.data.map(t => `<option value="${t.name}"></option>`).join('');
      }

      // Items
      const iRes = await fetch('/api/items');
      const iData = await iRes.json();
      if (iData.success) {
        window.ItemsCache = iData.data;
        const itemList = document.getElementById('item-datalist');
        itemList.innerHTML = iData.data.map(i => `<option value="${i.name}"></option>`).join('');
      }

      // Locations
      const lRes = await fetch('/api/locations');
      const lData = await lRes.json();
      if (lData.success) {
        const loadList = document.getElementById('loading-datalist');
        const unloadList = document.getElementById('unloading-datalist');
        const options = lData.data.map(l => `<option value="${l.name}"></option>`).join('');
        loadList.innerHTML = options;
        unloadList.innerHTML = options;
      }
    } catch (err) {
      console.error('Error loading master datalists:', err);
    }
  }

  // Calculate Net Qty, Subtotal, and Total
  function recalculate() {
    const emptyQty = Math.max(0, parseFloat(document.getElementById('form-empty-qty').value) || 0);
    const fullQty = Math.max(0, parseFloat(document.getElementById('form-full-qty').value) || 0);
    const warning = document.getElementById('qty-validation-warning');

    let netQty = 0;
    if (fullQty < emptyQty && fullQty > 0) {
      warning.style.display = 'block';
      netQty = 0;
    } else {
      warning.style.display = 'none';
      netQty = Math.max(0, fullQty - emptyQty);
    }

    document.getElementById('form-net-qty').value = netQty.toFixed(3);

    const unitPrice = Math.max(0, parseFloat(document.getElementById('form-unit-price').value) || 0);
    const rawSubtotal = Number((netQty * unitPrice).toFixed(2));
    document.getElementById('form-subtotal').value = rawSubtotal.toFixed(2);

    const adjustment = parseFloat(document.getElementById('form-adjustment').value) || 0;
    let total = Math.max(0, rawSubtotal + adjustment);

    // Apply currency rounding rule
    const roundingRule = (window.AppSettings && window.AppSettings.currency_rounding) || 'none';
    if (roundingRule === 'round') total = Math.round(total);
    else if (roundingRule === 'floor') total = Math.floor(total);
    else if (roundingRule === 'ceil') total = Math.ceil(total);

    // Update highlights
    document.getElementById('calc-net-display').textContent = netQty.toFixed(3);
    document.getElementById('calc-price-display').textContent = PrintPreview.formatINR(unitPrice);
    document.getElementById('calc-subtotal-display').textContent = PrintPreview.formatINR(rawSubtotal);
    document.getElementById('calc-adj-display').textContent = PrintPreview.formatINR(adjustment);
    document.getElementById('calc-total-display').textContent = PrintPreview.formatINR(total);

    updateLiveReceipt();
  }

  // Format combined truck string
  function getCombinedTruck() {
    const state = (document.getElementById('truck-box-state').value || '').trim().toUpperCase();
    const rto = (document.getElementById('truck-box-rto').value || '').trim().toUpperCase();
    const series = (document.getElementById('truck-box-series').value || '').trim().toUpperCase();
    const number = (document.getElementById('truck-box-number').value || '').trim().toUpperCase();

    const parts = [state, rto, series, number].filter(p => p.length > 0);
    return parts.join(' ');
  }

  // Update Live Receipt Sidebar
  function updateLiveReceipt() {
    const refCode = document.getElementById('form-ref-code-display').textContent || 'DC-0001';
    const dateTime = document.getElementById('form-date-time').value || getFormattedCurrentDateTime();
    const challanType = document.getElementById('form-challan-type').value || 'Outgoing Slip';
    const partyName = document.getElementById('form-party-name').value || '-';
    const loading = document.getElementById('form-loading-location').value || '-';
    const unloading = document.getElementById('form-unloading-location').value || '-';
    const transport = document.getElementById('form-transport-name').value || '-';
    const truck = getCombinedTruck() || '-';
    const item = document.getElementById('form-item-name').value || '-';
    const unit = document.getElementById('form-qty-unit').value || 'MT';

    const empty = parseFloat(document.getElementById('form-empty-qty').value) || 0;
    const full = parseFloat(document.getElementById('form-full-qty').value) || 0;
    const net = parseFloat(document.getElementById('form-net-qty').value) || 0;
    const price = parseFloat(document.getElementById('form-unit-price').value) || 0;
    const subtotal = parseFloat(document.getElementById('form-subtotal').value) || 0;
    const total = parseFloat(document.getElementById('calc-total-display').textContent.replace(/,/g, '')) || 0;

    const payMode = document.getElementById('form-payment-mode').value;
    const payStatus = document.getElementById('form-payment-status').value;

    document.getElementById('live-rec-ref').textContent = refCode;
    document.getElementById('live-rec-date').textContent = dateTime;
    document.getElementById('live-rec-type').textContent = `[ ${challanType.toUpperCase()} ]`;
    document.getElementById('live-rec-party').textContent = partyName;
    document.getElementById('live-rec-loading').textContent = loading;
    document.getElementById('live-rec-unloading').textContent = unloading;
    document.getElementById('live-rec-transport').textContent = transport;
    document.getElementById('live-rec-truck').textContent = truck;
    document.getElementById('live-rec-item').textContent = item;

    document.querySelectorAll('.live-rec-unit').forEach(el => el.textContent = unit);
    document.getElementById('live-rec-empty').textContent = empty.toFixed(3);
    document.getElementById('live-rec-full').textContent = full.toFixed(3);
    document.getElementById('live-rec-net').textContent = net.toFixed(3);
    document.getElementById('live-rec-price').textContent = PrintPreview.formatINR(price);
    document.getElementById('live-rec-subtotal').textContent = PrintPreview.formatINR(subtotal);
    document.getElementById('live-rec-total').textContent = PrintPreview.formatINR(total);

    document.getElementById('live-rec-paymode').textContent = payMode;
    document.getElementById('live-rec-paystatus').textContent = payStatus;

    // Stamp display
    const stampEl = document.getElementById('live-stamp-paid');
    if (payStatus.toLowerCase() === 'paid') {
      stampEl.style.display = 'flex';
      document.getElementById('live-stamp-date').textContent = dateTime.split(' ')[0] || '';
    } else {
      stampEl.style.display = 'none';
    }

    // Header & Company updates
    if (window.AppSettings) {
      document.getElementById('live-rec-heading').textContent = window.AppSettings.doc_heading || 'DELIVERY CHALLAN';
      document.getElementById('display-doc-heading').textContent = window.AppSettings.doc_heading || 'DELIVERY CHALLAN';
      document.getElementById('live-rec-company').innerHTML = `
        <strong>${window.AppSettings.company_name || 'SRI BALAJI TRANSPORT'}</strong><br>
        <span style="font-size: 10px;">Ph: ${window.AppSettings.company_phone || ''}</span>
      `;
    }
  }

  // Get current form values as object
  function getFormData() {
    const truckState = document.getElementById('truck-box-state').value.trim().toUpperCase();
    const truckRto = document.getElementById('truck-box-rto').value.trim().toUpperCase();
    const truckSeries = document.getElementById('truck-box-series').value.trim().toUpperCase();
    const truckNumber = document.getElementById('truck-box-number').value.trim().toUpperCase();
    const truckFull = getCombinedTruck();

    return {
      ref_code: document.getElementById('form-ref-code-display').textContent,
      date_time: document.getElementById('form-date-time').value.trim() || getFormattedCurrentDateTime(),
      challan_type: document.getElementById('form-challan-type').value,
      party_name: document.getElementById('form-party-name').value.trim(),
      loading_location: document.getElementById('form-loading-location').value.trim(),
      unloading_location: document.getElementById('form-unloading-location').value.trim(),
      transport_name: document.getElementById('form-transport-name').value.trim(),
      truck_state: truckState,
      truck_rto: truckRto,
      truck_series: truckSeries,
      truck_number: truckNumber,
      truck_full: truckFull,
      item_name: document.getElementById('form-item-name').value.trim(),
      qty_unit: document.getElementById('form-qty-unit').value.trim() || 'MT',
      empty_qty: parseFloat(document.getElementById('form-empty-qty').value) || 0,
      full_qty: parseFloat(document.getElementById('form-full-qty').value) || 0,
      net_qty: parseFloat(document.getElementById('form-net-qty').value) || 0,
      unit_price: parseFloat(document.getElementById('form-unit-price').value) || 0,
      subtotal: parseFloat(document.getElementById('form-subtotal').value) || 0,
      adjustment: parseFloat(document.getElementById('form-adjustment').value) || 0,
      total_amount: parseFloat(document.getElementById('calc-total-display').textContent.replace(/,/g, '')) || 0,
      payment_mode: document.getElementById('form-payment-mode').value,
      payment_status: document.getElementById('form-payment-status').value,
      payment_ref: document.getElementById('form-payment-ref').value.trim(),
      notes: document.getElementById('form-notes').value.trim()
    };
  }

  // Reset / Clear form
  function resetForm() {
    isEditing = false;
    editingId = null;
    formDirty = false;

    document.getElementById('form-challan-id').value = '';
    document.getElementById('challan-form').reset();
    document.getElementById('form-date-time').value = getFormattedCurrentDateTime();
    document.getElementById('form-challan-type').value = 'Outgoing Slip';

    document.getElementById('btn-type-outgoing').classList.add('active');
    document.getElementById('btn-type-incoming').classList.remove('active');

    document.getElementById('truck-combined-preview').textContent = 'TN 20 DL 6717';
    document.getElementById('form-empty-qty').value = '0.000';
    document.getElementById('form-full-qty').value = '';
    document.getElementById('form-net-qty').value = '0.000';
    document.getElementById('form-unit-price').value = '0.00';
    document.getElementById('form-subtotal').value = '0.00';
    document.getElementById('form-adjustment').value = '0.00';
    document.getElementById('qty-validation-warning').style.display = 'none';

    document.getElementById('btn-form-save').innerHTML = '<span>💾</span> Save Challan';

    fetchNextRef();
    recalculate();
  }

  // Populate form with existing challan for editing
  function populateForEdit(challan) {
    isEditing = true;
    editingId = challan.id;
    formDirty = false;

    document.getElementById('form-challan-id').value = challan.id;
    document.getElementById('form-ref-code-display').textContent = challan.ref_code;
    document.getElementById('form-date-time').value = challan.date_time;

    document.getElementById('form-challan-type').value = challan.challan_type;
    if (challan.challan_type === 'Incoming Slip') {
      document.getElementById('btn-type-incoming').classList.add('active');
      document.getElementById('btn-type-outgoing').classList.remove('active');
    } else {
      document.getElementById('btn-type-outgoing').classList.add('active');
      document.getElementById('btn-type-incoming').classList.remove('active');
    }

    document.getElementById('form-party-name').value = challan.party_name;
    document.getElementById('form-loading-location').value = challan.loading_location || '';
    document.getElementById('form-unloading-location').value = challan.unloading_location || '';
    document.getElementById('form-transport-name').value = challan.transport_name || '';

    // Truck parts
    document.getElementById('truck-box-state').value = challan.truck_state || '';
    document.getElementById('truck-box-rto').value = challan.truck_rto || '';
    document.getElementById('truck-box-series').value = challan.truck_series || '';
    document.getElementById('truck-box-number').value = challan.truck_number || '';
    document.getElementById('truck-combined-preview').textContent = challan.truck_full || getCombinedTruck();

    document.getElementById('form-item-name').value = challan.item_name;
    document.getElementById('form-qty-unit').value = challan.qty_unit || 'MT';
    document.getElementById('form-empty-qty').value = Number(challan.empty_qty).toFixed(3);
    document.getElementById('form-full-qty').value = Number(challan.full_qty).toFixed(3);
    document.getElementById('form-net-qty').value = Number(challan.net_qty).toFixed(3);
    document.getElementById('form-unit-price').value = Number(challan.unit_price).toFixed(2);
    document.getElementById('form-subtotal').value = Number(challan.subtotal).toFixed(2);
    document.getElementById('form-adjustment').value = Number(challan.adjustment || 0).toFixed(2);

    document.getElementById('form-payment-mode').value = challan.payment_mode || 'Cash';
    document.getElementById('form-payment-status').value = challan.payment_status || 'Unpaid';
    document.getElementById('form-payment-ref').value = challan.payment_ref || '';
    document.getElementById('form-notes').value = challan.notes || '';

    document.getElementById('btn-form-save').innerHTML = '<span>💾</span> Update Challan';

    recalculate();
  }

  // Save Challan (POST or PUT)
  async function saveChallan(andPrint = false) {
    const data = getFormData();

    // Validation
    if (!data.party_name) {
      App.toast('Please enter a Party Name', 'danger');
      document.getElementById('form-party-name').focus();
      return null;
    }
    if (!data.item_name) {
      App.toast('Please enter an Item Name', 'danger');
      document.getElementById('form-item-name').focus();
      return null;
    }
    if (data.full_qty <= 0) {
      App.toast('Full Quantity must be greater than zero', 'danger');
      document.getElementById('form-full-qty').focus();
      return null;
    }
    if (data.empty_qty > data.full_qty) {
      App.toast('Empty Quantity cannot exceed Full Quantity', 'danger');
      document.getElementById('form-empty-qty').focus();
      return null;
    }

    try {
      const url = isEditing ? `/api/challans/${editingId}` : '/api/challans';
      const method = isEditing ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });

      const result = await res.json();
      if (!result.success) {
        App.toast(result.error || 'Failed to save challan', 'danger');
        return null;
      }

      App.toast(result.message || 'Challan saved successfully!', 'success');
      loadMasterDatalists(); // refresh datalists with any newly saved party/item

      if (andPrint) {
        PrintPreview.printDirect(result.data, window.AppSettings);
      }

      resetForm();
      App.loadDashboardStats();
      return result.data;
    } catch (err) {
      console.error('Error saving challan:', err);
      App.toast('Network or server error while saving', 'danger');
      return null;
    }
  }

  // Setup Event Listeners
  function init() {
    // Challan Type Toggles
    const btnOut = document.getElementById('btn-type-outgoing');
    const btnIn = document.getElementById('btn-type-incoming');
    const inputType = document.getElementById('form-challan-type');

    btnOut.addEventListener('click', () => {
      btnOut.classList.add('active');
      btnIn.classList.remove('active');
      inputType.value = 'Outgoing Slip';
      updateLiveReceipt();
    });

    btnIn.addEventListener('click', () => {
      btnIn.classList.add('active');
      btnOut.classList.remove('active');
      inputType.value = 'Incoming Slip';
      updateLiveReceipt();
    });

    // Time stamp button
    document.getElementById('btn-now-time').addEventListener('click', () => {
      document.getElementById('form-date-time').value = getFormattedCurrentDateTime();
      updateLiveReceipt();
    });

    // 4-box Truck Number widget auto-tabbing & uppercase
    const tState = document.getElementById('truck-box-state');
    const tRto = document.getElementById('truck-box-rto');
    const tSeries = document.getElementById('truck-box-series');
    const tNumber = document.getElementById('truck-box-number');
    const truckBadge = document.getElementById('truck-combined-preview');

    function onTruckChange() {
      truckBadge.textContent = getCombinedTruck() || '-';
      updateLiveReceipt();
    }

    tState.addEventListener('input', (e) => {
      tState.value = tState.value.toUpperCase().replace(/[^A-Z]/g, '');
      if (tState.value.length >= 2) tRto.focus();
      onTruckChange();
    });

    tRto.addEventListener('input', (e) => {
      tRto.value = tRto.value.toUpperCase().replace(/[^0-9]/g, '');
      if (tRto.value.length >= 2) tSeries.focus();
      onTruckChange();
    });

    tSeries.addEventListener('input', (e) => {
      tSeries.value = tSeries.value.toUpperCase().replace(/[^A-Z]/g, '');
      if (tSeries.value.length >= 2) tNumber.focus();
      onTruckChange();
    });

    tNumber.addEventListener('input', (e) => {
      tNumber.value = tNumber.value.replace(/[^0-9]/g, '');
      onTruckChange();
    });

    // Backspace navigation
    [tRto, tSeries, tNumber].forEach((box, idx) => {
      box.addEventListener('keydown', (e) => {
        if (e.key === 'Backspace' && box.value === '') {
          const prevBoxes = [tState, tRto, tSeries];
          prevBoxes[idx].focus();
        }
      });
    });

    // Calculation inputs
    ['form-empty-qty', 'form-full-qty', 'form-unit-price', 'form-adjustment'].forEach(id => {
      const el = document.getElementById(id);
      el.addEventListener('input', () => {
        formDirty = true;
        recalculate();
      });
    });

    // Master items auto-fill price & unit if selected
    document.getElementById('form-item-name').addEventListener('change', (e) => {
      const val = e.target.value.trim().toLowerCase();
      if (window.ItemsCache) {
        const found = window.ItemsCache.find(i => i.name.toLowerCase() === val);
        if (found) {
          if (found.unit) document.getElementById('form-qty-unit').value = found.unit;
          if (found.default_price && (!document.getElementById('form-unit-price').value || parseFloat(document.getElementById('form-unit-price').value) === 0)) {
            document.getElementById('form-unit-price').value = Number(found.default_price).toFixed(2);
            recalculate();
          }
        }
      }
      updateLiveReceipt();
    });

    // Live update triggers for other inputs
    ['form-party-name', 'form-loading-location', 'form-unloading-location', 'form-transport-name', 'form-date-time', 'form-payment-mode', 'form-payment-status', 'form-qty-unit'].forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', () => {
          formDirty = true;
          updateLiveReceipt();
        });
        el.addEventListener('change', () => {
          formDirty = true;
          updateLiveReceipt();
        });
      }
    });

    // Form submission
    document.getElementById('challan-form').addEventListener('submit', (e) => {
      e.preventDefault();
      saveChallan(false);
    });

    // Save and Print button
    document.getElementById('btn-form-save-print').addEventListener('click', () => {
      saveChallan(true);
    });

    // Print Preview button
    document.getElementById('btn-form-preview').addEventListener('click', () => {
      PrintPreview.openPreview(getFormData(), window.AppSettings);
    });

    // Live panel print button
    document.getElementById('btn-live-print-trigger').addEventListener('click', () => {
      PrintPreview.printDirect(getFormData(), window.AppSettings);
    });

    // New Challan button
    document.getElementById('btn-form-new').addEventListener('click', () => {
      if (formDirty && !confirm('Discard unsaved changes and start a new challan?')) return;
      resetForm();
    });

    // Clear Form button
    document.getElementById('btn-form-clear').addEventListener('click', () => {
      if (formDirty && !confirm('Are you sure you want to clear the form? Unsaved data will be lost.')) return;
      resetForm();
    });

    // Cancel button
    document.getElementById('btn-form-cancel').addEventListener('click', () => {
      if (formDirty && !confirm('Leave without saving?')) return;
      resetForm();
      App.switchView('dashboard');
    });

    // Initialize clock and ref
    document.getElementById('form-date-time').value = getFormattedCurrentDateTime();
    fetchNextRef();
    loadMasterDatalists();
  }

  return {
    init,
    resetForm,
    populateForEdit,
    fetchNextRef,
    loadMasterDatalists,
    recalculate
  };
})();
