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

  // Generate Receipt HTML
  function renderReceiptHTML(data, settings = {}) {
    const heading = settings.doc_heading || 'DELIVERY CHALLAN';
    const compName = settings.company_name || 'SRI BALAJI TRANSPORT & LOGISTICS';
    const compAddress = settings.company_address || '';
    const compPhone = settings.company_phone || '';
    const compGstin = settings.company_gstin || '';
    const terms = settings.terms_and_conditions || 'Goods once dispatched cannot be returned. Driver is responsible for safe transit.';

    const isPaid = (data.payment_status || '').toLowerCase() === 'paid';
    const unit = data.qty_unit || 'MT';

    const emptyQty = (parseFloat(data.empty_qty) || 0).toFixed(3);
    const fullQty = (parseFloat(data.full_qty) || 0).toFixed(3);
    const netQty = (parseFloat(data.net_qty) || 0).toFixed(3);
    const unitPrice = formatINR(data.unit_price);
    const subtotal = formatINR(data.subtotal);
    const adj = parseFloat(data.adjustment) || 0;
    const total = formatINR(data.total_amount);

    return `
      <div class="print-receipt-card" style="position: relative;">
        ${isPaid ? `
          <div class="print-paid-stamp">
            <span>★ VERIFIED ★</span>
            PAID
            <span style="font-size: 8px;">${(data.date_time || '').split(' ')[0]}</span>
          </div>
        ` : ''}

        <div class="print-heading">${heading}</div>
        <div class="print-company">
          <strong>${compName}</strong><br>
          ${compAddress ? `${compAddress}<br>` : ''}
          ${compPhone ? `Ph: ${compPhone}` : ''}
          ${compGstin ? ` | GSTIN: ${compGstin}` : ''}
        </div>

        <div class="print-meta-row">
          <span>Date: <strong>${data.date_time || '-'}</strong></span>
          <span>DC No: <strong>${data.ref_code || '-'}</strong></span>
        </div>

        <div class="print-challan-type-badge">
          [ ${(data.challan_type || 'Outgoing Slip').toUpperCase()} ]
        </div>

        <div class="print-line">
          <span class="print-label">Party Name:</span>
          <span class="print-value">${data.party_name || '-'}</span>
        </div>

        ${data.loading_location ? `
          <div class="print-line">
            <span class="print-label">Loading Location:</span>
            <span class="print-value">${data.loading_location}</span>
          </div>
        ` : ''}

        ${data.unloading_location ? `
          <div class="print-line">
            <span class="print-label">Unloading Location:</span>
            <span class="print-value">${data.unloading_location}</span>
          </div>
        ` : ''}

        ${data.transport_name ? `
          <div class="print-line">
            <span class="print-label">Transport Name:</span>
            <span class="print-value">${data.transport_name}</span>
          </div>
        ` : ''}

        <div class="print-line">
          <span class="print-label">Truck Number:</span>
          <span class="print-value" style="font-size: 11pt; letter-spacing: 0.5px;">${data.truck_full || '-'}</span>
        </div>

        <div class="print-line">
          <span class="print-label">Item Description:</span>
          <span class="print-value">${data.item_name || '-'}</span>
        </div>

        <div class="print-divider"></div>

        <div class="print-line">
          <span class="print-label">Empty Qty (Tare):</span>
          <span class="print-value">${emptyQty} ${unit}</span>
        </div>

        <div class="print-line">
          <span class="print-label">Full Qty (Gross):</span>
          <span class="print-value">${fullQty} ${unit}</span>
        </div>

        <div class="print-line" style="font-weight: 800; font-size: 10.5pt;">
          <span class="print-label">Net Qty (Weight):</span>
          <span class="print-value">${netQty} ${unit}</span>
        </div>

        <div class="print-line">
          <span class="print-label">Unit Price:</span>
          <span class="print-value">₹ ${unitPrice} / ${unit}</span>
        </div>

        <div class="print-line">
          <span class="print-label">Calculated Subtotal:</span>
          <span class="print-value">₹ ${subtotal}</span>
        </div>

        ${adj !== 0 ? `
          <div class="print-line">
            <span class="print-label">Adjustment / Rounding:</span>
            <span class="print-value">₹ ${formatINR(adj)}</span>
          </div>
        ` : ''}

        <div class="print-total-row">
          <span>TOTAL PAYABLE AMOUNT:</span>
          <span style="font-size: 13pt;">₹ ${total}</span>
        </div>

        <div class="print-line" style="margin-top: 4px;">
          <span class="print-label">Payment Mode:</span>
          <span class="print-value">${data.payment_mode || 'Cash'}</span>
        </div>

        <div class="print-line">
          <span class="print-label">Payment Status:</span>
          <span class="print-value" style="font-weight: 800;">${data.payment_status || 'Unpaid'}</span>
        </div>

        ${data.payment_ref ? `
          <div class="print-line">
            <span class="print-label">Payment Ref / Txn No:</span>
            <span class="print-value">${data.payment_ref}</span>
          </div>
        ` : ''}

        ${data.notes ? `
          <div class="print-divider"></div>
          <div style="font-size: 8.5pt; color: #222;">
            <strong>Remarks:</strong> ${data.notes}
          </div>
        ` : ''}

        <div class="print-signatures">
          <div class="print-sign-box">Driver Signature</div>
          <div class="print-sign-box">Authorized Signatory</div>
        </div>

        <div class="print-terms">
          ${terms}
        </div>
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
