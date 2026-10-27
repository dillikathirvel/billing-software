# Local Delivery Challan Management System

A complete, offline, local-first Delivery Challan Management System built with **Node.js, Express, SQLite, ExcelJS, and Vanilla HTML5/CSS/JavaScript**.

Designed specifically for logistics operators, quarry units, construction material suppliers, and weighbridge operations on Windows PCs.

---

## Key Features

1. **Local & 100% Offline**:
   - Runs locally on your Windows PC (`http://localhost:3000`).
   - SQLite database stored on disk at `data/challans.db`.
   - No external cloud services, internet dependencies, or paid APIs required.

2. **Sequential DC / Ref Auto-Numbering**:
   - Monotonically increments from `1` (e.g., `DC-0001`, `DC-0002`).
   - Audit guarantee: Reference numbers are **never reused** even if a record is deleted.
   - Configurable prefix (`DC-`) and padding in Settings.

3. **Challan Details & Live Calculations**:
   - **Challan Type**: Outgoing Slip or Incoming Slip toggle.
   - **Date & Time**: Auto-stamped with local date & time (`DD-MM-YYYY HH:MM am/pm`) with manual edit and one-click refresh button.
   - **Truck Number**: 4-part input boxes for State (`TN`), RTO (`20`), Series (`DL`), and Number (`6717`), auto-uppercasing and auto-tabbing, displaying as `TN 20 DL 6717`.
   - **Quantities**:
     - `Empty Qty` (Tare weight, 3 decimals).
     - `Full Qty` (Gross weight, 3 decimals).
     - `Net Qty = Full Qty - Empty Qty` (automatically recalculated, strictly validated against negative net quantities).
     - Default unit: Metric Tonnes (`MT`).
   - **Pricing**:
     - `Unit Price` (2 decimals).
     - `Subtotal = Net Qty × Unit Price`.
     - `Adjustment / Rounding` transparently shown (+/-).
     - `Total Amount` in Indian Rupee format (`₹ 22,400.00`).
   - **Payment & Stamp**:
     - Modes: Cash, UPI / GPay, Bank Transfer, Credit, Other.
     - Status: Paid, Unpaid, Partially Paid.
     - **Circular Rubber PAID Stamp** automatically rendered on printed challan when status is `Paid`.

4. **Dedicated Receipt Print & Preview**:
   - Matches standard delivery challan slip format.
   - Narrow receipt card with rectangular border, monospaced typography, left-aligned labels, right-aligned values, bold total, and signature boxes.
   - Print preview modal to inspect the exact receipt before printing.
   - Clean `@media print` CSS excluding all navigation menus, browser buttons, and app controls.
   - Supports both standard A4 printers and 80mm/100mm thermal POS roll printers.

5. **Searchable & Filterable Records**:
   - Search across Reference Number, Party, Truck Number, Item, and Locations.
   - Date range filters (`From Date`, `To Date`).
   - Filter by Challan Type (`Outgoing Slip` / `Incoming Slip`).
   - Filter by Payment Status (`Paid` / `Unpaid` / `Partially Paid`).
   - Single-click View Details, Edit (retains original reference number!), Re-print, and Safe Delete.

6. **Excel Integration & Backup**:
   - **Export to Excel**: Generates `.xlsx` workbooks with separate sheets for `Challans`, `Parties`, `Transporters`, `Items`, and `Settings`.
   - **Export Filtered**: One-click download of filtered search results.
   - **Import from Excel**: Previews and validates uploaded sheets (validates headers, required fields, numbers, dates, and duplicate reference codes) before committing.
   - **SQLite Direct Backup & Restore**: Download raw `challans.db` and upload to restore with automated safety snapshots.

---

## Windows Quick Setup & Installation

### Prerequisites
- Windows 10 or Windows 11.
- **Node.js** (v18, v20, v22, or v24). Download from [https://nodejs.org/](https://nodejs.org/).

### Starting the Application

#### Option 1: 1-Click Batch File (Recommended for Daily Desktop Use)
Double-click `start.bat` in the project directory. It will install packages on first run, launch the local server, and open `http://localhost:3000` in your default browser.

#### Option 2: Command Line
1. Open PowerShell or Command Prompt in the folder:
   ```powershell
   cd "d:\billing software"
   ```
2. Install dependencies:
   ```powershell
   npm install
   ```
3. Start the server:
   ```powershell
   npm start
   ```
4. Open your browser and navigate to:
   ```
   http://localhost:3000
   ```

---

## Project Structure

```
d:\billing software\
├── package.json               # Node.js project manifest & dependencies
├── server.js                  # Express application binding to 127.0.0.1
├── start.bat                  # 1-click Windows launcher
├── README.md                  # Documentation
├── .gitignore                 # Git ignore file
├── data/
│   └── challans.db            # Local SQLite database (auto-created on start)
├── db/
│   ├── database.js            # SQLite initialization, schema, sequences, and seed masters
│   └── seed.js                # Initial demo challan records
├── routes/
│   ├── challans.js            # Challan CRUD, stats, and sequence preview
│   ├── parties.js             # Parties master CRUD
│   ├── transport.js           # Transporters master CRUD
│   ├── items.js               # Items master CRUD
│   ├── locations.js           # Loading / unloading locations
│   ├── settings.js            # System and receipt preferences
│   └── backup.js              # Excel export/import and SQLite file backup/restore
├── services/
│   ├── challanService.js      # Business logic, calculations, and sequence safety
│   └── excelService.js        # Multi-sheet Excel workbook builder and validation engine
└── public/
    ├── index.html             # Single-page application interface
    ├── css/
    │   ├── style.css          # Design system, layout, and UI styles
    │   └── print.css          # Dedicated receipt print styles (@media print)
    └── js/
        ├── app.js             # Main router, dashboard stats, modals, toasts
        ├── challanForm.js     # Challan form, 4-box truck widget, calculations
        ├── challanList.js     # Search, filter, edit, view, delete
        ├── printPreview.js    # Receipt template renderer, print preview modal
        ├── masters.js         # Party and transporter masters
        ├── excelBackup.js     # Excel export, import wizard, DB backup/restore
        └── settings.js        # Settings management
```

---

## Keyboard Shortcuts

- `Alt + N`: Jump directly to New Challan Form.
- `Escape`: Close any active modal dialog.
- Truck Number Widget: Typing 2 characters in State or RTO automatically tabs to the next box.

---

## Data Safety & Portability

- All challans are stored in `d:\billing software\data\challans.db`.
- To transfer your data to a new computer, simply copy the `data\challans.db` file or use the **"Download SQLite Database"** button under **Excel & Backup** in the application menu.
