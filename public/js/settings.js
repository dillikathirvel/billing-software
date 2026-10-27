/**
 * Delivery Challan System - Settings Management Module
 */

const Settings = (() => {
  async function loadSettings() {
    try {
      const res = await fetch('/api/settings');
      const result = await res.json();
      if (!result.success) return;

      window.AppSettings = result.data || {};
      const s = window.AppSettings;

      // Populate form
      if (document.getElementById('set-company-name')) {
        document.getElementById('set-company-name').value = s.company_name || '';
        document.getElementById('set-company-phone').value = s.company_phone || '';
        document.getElementById('set-company-address').value = s.company_address || '';
        document.getElementById('set-company-gstin').value = s.company_gstin || '';
        document.getElementById('set-doc-heading').value = s.doc_heading || 'DELIVERY CHALLAN';
        document.getElementById('set-ref-prefix').value = s.ref_prefix || 'DC-';
        document.getElementById('set-ref-padding').value = s.ref_padding || '4';
        document.getElementById('set-default-unit').value = s.default_unit || 'MT';
        document.getElementById('set-currency-rounding').value = s.currency_rounding || 'none';
        document.getElementById('set-receipt-width').value = s.print_receipt_width || '80mm';
        document.getElementById('set-terms').value = s.terms_and_conditions || '';
      }

      // Update form & receipt labels
      if (document.getElementById('display-doc-heading')) {
        document.getElementById('display-doc-heading').textContent = s.doc_heading || 'DELIVERY CHALLAN';
      }
      if (document.getElementById('form-qty-unit') && !document.getElementById('form-qty-unit').value) {
        document.getElementById('form-qty-unit').value = s.default_unit || 'MT';
      }
    } catch (err) {
      console.error('Error loading settings:', err);
    }
  }

  async function saveSettings(e) {
    e.preventDefault();

    const payload = {
      company_name: document.getElementById('set-company-name').value.trim(),
      company_phone: document.getElementById('set-company-phone').value.trim(),
      company_address: document.getElementById('set-company-address').value.trim(),
      company_gstin: document.getElementById('set-company-gstin').value.trim(),
      doc_heading: document.getElementById('set-doc-heading').value.trim() || 'DELIVERY CHALLAN',
      ref_prefix: document.getElementById('set-ref-prefix').value.trim() || 'DC-',
      ref_padding: document.getElementById('set-ref-padding').value.trim() || '4',
      default_unit: document.getElementById('set-default-unit').value.trim() || 'MT',
      currency_rounding: document.getElementById('set-currency-rounding').value,
      print_receipt_width: document.getElementById('set-receipt-width').value,
      terms_and_conditions: document.getElementById('set-terms').value.trim()
    };

    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const result = await res.json();
      if (!result.success) {
        return App.toast(result.error || 'Failed to save settings', 'danger');
      }

      window.AppSettings = result.data;
      App.toast('Settings updated successfully', 'success');
      ChallanForm.fetchNextRef();
      ChallanForm.recalculate();
    } catch (err) {
      console.error('Error saving settings:', err);
      App.toast('Network error saving settings', 'danger');
    }
  }

  function init() {
    const form = document.getElementById('settings-form');
    if (form) form.addEventListener('submit', saveSettings);
    loadSettings();
  }

  return {
    init,
    loadSettings
  };
})();
