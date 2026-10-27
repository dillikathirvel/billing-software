/**
 * Delivery Challan System - Excel Import/Export & SQLite Backup Module
 */

const ExcelBackup = (() => {
  let parsedImportRows = [];

  // Download Full Excel Backup (.xlsx)
  function exportFullExcel() {
    window.location.href = '/api/backup/export/excel';
    App.toast('Generating Excel workbook backup...', 'success');
  }

  // Download Sample Template (.xlsx)
  function downloadTemplate() {
    window.location.href = '/api/backup/template';
    App.toast('Downloading sample import template...', 'success');
  }

  // Download SQLite .db direct file
  function downloadSqliteDb() {
    window.location.href = '/api/backup/database/download';
    App.toast('Downloading SQLite database file...', 'success');
  }

  // Upload and Preview Excel file
  async function previewExcelImport() {
    const fileInput = document.getElementById('excel-file-input');
    if (!fileInput.files || fileInput.files.length === 0) {
      return App.toast('Please select an Excel (.xlsx) file first', 'warning');
    }

    const file = fileInput.files[0];
    const formData = new FormData();
    formData.append('file', file);

    App.toast('Inspecting and validating Excel file...', 'warning');

    try {
      const res = await fetch('/api/backup/import/preview', {
        method: 'POST',
        body: formData
      });

      const result = await res.json();
      if (!result.success) {
        return App.toast(result.error || 'Failed to parse Excel file', 'danger');
      }

      parsedImportRows = result.rows || [];

      // Update counters
      document.getElementById('import-stat-valid').textContent = `Valid Rows: ${result.validCount}`;
      document.getElementById('import-stat-invalid').textContent = `Errors: ${result.invalidCount}`;
      document.getElementById('import-stat-existing').textContent = `Existing in DB: ${result.existingCount}`;

      // Render preview table
      const tbody = document.getElementById('import-preview-tbody');
      if (parsedImportRows.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" style="text-align: center; padding: 20px;">No rows found in worksheet.</td></tr>';
      } else {
        tbody.innerHTML = parsedImportRows.map(r => {
          let statusBadge = '';
          if (!r.isValid) {
            statusBadge = `<span class="badge badge-unpaid" title="${r.errors.join(', ')}">❌ ${r.errors[0]}</span>`;
          } else if (r.existsInDb) {
            statusBadge = `<span class="badge badge-partial">⚠️ Exists in DB (${r.ref_code})</span>`;
          } else {
            statusBadge = `<span class="badge badge-paid">✔️ Ready to Import</span>`;
          }

          return `
            <tr>
              <td>#${r.rowNumber}</td>
              <td style="font-family: var(--font-mono); font-weight: 700;">${r.ref_code || '(Auto Gen)'}</td>
              <td style="font-weight: 600;">${r.party_name || '-'}</td>
              <td style="font-family: var(--font-mono);">${r.truck_full || '-'}</td>
              <td>${r.item_name || '-'}</td>
              <td style="font-family: var(--font-mono);">${r.net_qty} ${r.qty_unit}</td>
              <td style="font-family: var(--font-mono);">₹ ${PrintPreview.formatINR(r.total_amount)}</td>
              <td>${statusBadge}</td>
            </tr>
          `;
        }).join('');
      }

      App.openModal('modal-import-preview');
    } catch (err) {
      console.error('Error previewing Excel:', err);
      App.toast('Network error uploading file', 'danger');
    }
  }

  // Execute Import
  async function executeImport() {
    if (!parsedImportRows || parsedImportRows.length === 0) return;

    const strategy = document.getElementById('import-strategy').value;

    try {
      const res = await fetch('/api/backup/import/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rows: parsedImportRows,
          strategy
        })
      });

      const result = await res.json();
      App.closeModal('modal-import-preview');

      if (!result.success) {
        return App.toast(result.error || 'Import failed', 'danger');
      }

      App.toast(`Import complete: ${result.importedCount} added, ${result.updatedCount} updated, ${result.skippedCount} skipped.`, 'success');

      // Clear input
      document.getElementById('excel-file-input').value = '';
      parsedImportRows = [];

      // Refresh data
      App.loadDashboardStats();
      ChallanList.loadChallans();
      ChallanForm.loadMasterDatalists();
    } catch (err) {
      console.error('Error executing import:', err);
      App.toast('Network error during import', 'danger');
    }
  }

  // Restore SQLite Database
  async function restoreSqliteDb() {
    const fileInput = document.getElementById('sqlite-file-input');
    if (!fileInput.files || fileInput.files.length === 0) {
      return App.toast('Please select a .db SQLite file first', 'warning');
    }

    if (!confirm('CAUTION: Restoring will replace your current database records with the uploaded backup. A safety backup of your existing database will be created. Continue?')) {
      return;
    }

    const file = fileInput.files[0];
    const formData = new FormData();
    formData.append('dbfile', file);

    App.toast('Restoring database from backup...', 'warning');

    try {
      const res = await fetch('/api/backup/database/restore', {
        method: 'POST',
        body: formData
      });

      const result = await res.json();
      if (!result.success) {
        return App.toast(result.error || 'Failed to restore database', 'danger');
      }

      alert(result.message || 'Database restored successfully! The page will now reload.');
      window.location.reload();
    } catch (err) {
      console.error('Error restoring database:', err);
      App.toast('Network error restoring database', 'danger');
    }
  }

  function init() {
    document.getElementById('btn-export-full-excel').addEventListener('click', exportFullExcel);
    document.getElementById('btn-download-import-template').addEventListener('click', downloadTemplate);
    document.getElementById('btn-download-sqlite-db').addEventListener('click', downloadSqliteDb);
    document.getElementById('btn-upload-excel-preview').addEventListener('click', previewExcelImport);
    document.getElementById('btn-execute-import').addEventListener('click', executeImport);
    document.getElementById('btn-restore-sqlite-db').addEventListener('click', restoreSqliteDb);
  }

  return {
    init,
    exportFullExcel
  };
})();
