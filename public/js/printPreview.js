/**
 * Delivery Challan System - Print & Receipt Preview Module
 */

const PrintPreview = (() => {
  // Format currency in Indian numbering format
  function formatINR(val) {
    const num = parseFloat(val) || 0;
    return num.toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  // Escape text before putting it into the receipt HTML
  function esc(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // One receipt row: label on the left, value on the right
  function row(label, value, cls = '') {
    return `
        <div class="rc-row ${cls}">
          <span class="rc-label">${label}</span>
          <span class="rc-value">${value}</span>
        </div>`;
  }

  // Generate Receipt HTML (layout matches the client's thermal slip)
  function renderReceiptHTML(data, settings = {}) {
    const heading = settings.doc_heading || 'Delivery Challan';
    const unit = esc(data.qty_unit || 'MT');

    const emptyQty = (parseFloat(data.empty_qty) || 0).toFixed(3);
    const fullQty = (parseFloat(data.full_qty) || 0).toFixed(3);
    const netQty = (parseFloat(data.net_qty) || 0).toFixed(3);
    const adj = parseFloat(data.adjustment) || 0;

    // "Outgoing Slip" -> "OUTGOING TRIP"
    const tripLabel = String(data.challan_type || 'Outgoing Slip')
      .replace(/\s*slip\s*$/i, '')
      .toUpperCase() + ' TRIP';

    return `
      <div class="print-receipt-card">
        <div class="rc-head rc-serif">
          <div class="rc-heading">${esc(heading)}</div>
          <div class="rc-date">Date: ${esc(data.date_time || '-')}</div>
          <div class="rc-ref">DC/Ref #: <span class="rc-ref-no">${esc(data.ref_code || '-')}</span></div>
        </div>
        <div class="rc-sep"></div>
        <div class="rc-trip">${esc(tripLabel)}</div>
        ${row('Party:', esc(data.party_name || '-'))}
        ${data.loading_location ? row('Loading:', esc(data.loading_location)) : ''}
        ${data.unloading_location ? row('UnLoading:', esc(data.unloading_location)) : ''}
        ${data.transport_name ? row('Transport:', esc(data.transport_name)) : ''}
        ${row('Truck #:', esc(data.truck_full || '-'), 'rc-big')}
        ${row('Item:', esc(data.item_name || '-'), 'rc-big')}
        ${row('Empty Qty:', `${emptyQty} ${unit}`)}
        ${row('Full Qty:', `${fullQty} ${unit}`)}
        ${row('Net Qty:', `${netQty} ${unit}`)}
        <div class="rc-price-block rc-serif">
          ${row('Unit Price:', formatINR(data.unit_price))}
          ${row('Subtotal:', `₹ ${formatINR(data.subtotal)}`)}
          ${adj !== 0 ? row('Adjustment:', `₹ ${formatINR(adj)}`) : ''}
        </div>
        ${row('Total:', `₹ ${formatINR(data.total_amount)}`, 'rc-total')}
        ${row('Payment Mode', esc(data.payment_mode || 'Cash'), 'rc-serif rc-pay')}
      </div>
    `;
  }

  let currentPreviewData = null;

  function openPreview(data, settings) {
    currentPreviewData = data;
    const modal = document.getElementById('modal-print-preview');
    const container = document.getElementById('modal-receipt-render');
    container.innerHTML = renderReceiptHTML(data, settings || window.AppSettings || {});
    modal.classList.add('active');
  }

  function printDirect(data, settings) {
    const printArea = document.getElementById('printable-receipt-area');
    const s = settings || window.AppSettings || {};

    // Check receipt width mode: '58mm', '80mm', or 'A4'
    document.body.classList.remove('print-mode-58mm', 'print-mode-80mm');
    if (s.print_receipt_width === '58mm') {
      document.body.classList.add('print-mode-58mm');
    } else if (s.print_receipt_width === '80mm') {
      document.body.classList.add('print-mode-80mm');
    }

    printArea.innerHTML = renderReceiptHTML(data, s);

    // Give browser a short tick to layout DOM then print
    setTimeout(() => {
      window.print();
    }, 150);
  }

  // Attach Print Now button from modal
  document.addEventListener('DOMContentLoaded', () => {
    const btnModalPrint = document.getElementById('btn-modal-print-now');
    if (btnModalPrint) {
      btnModalPrint.addEventListener('click', () => {
        if (currentPreviewData) {
          printDirect(currentPreviewData, window.AppSettings);
        }
      });
    }
  });

  return {
    renderReceiptHTML,
    openPreview,
    printDirect,
    formatINR
  };
})();
