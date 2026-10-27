const challanService = require('../services/challanService');
const { db } = require('./database');

function seedInitialChallans() {
  const count = db.prepare('SELECT COUNT(*) as count FROM challans').get().count;
  if (count > 0) return;

  const samples = [
    {
      date_time: challanService.formatDisplayDateTime(new Date(Date.now() - 3600 * 1000 * 4)),
      challan_type: 'Outgoing Slip',
      party_name: 'Kaveri Steels & Infra',
      loading_location: 'Quarry Unit - 1, Sankari',
      unloading_location: 'Metro Project Site, Coimbatore',
      transport_name: 'Balaji Roadways',
      truck_state: 'TN',
      truck_rto: '20',
      truck_series: 'DL',
      truck_number: '6717',
      truck_full: 'TN 20 DL 6717',
      item_name: 'M-Sand (Manufactured Sand)',
      qty_unit: 'MT',
      empty_qty: 12.350,
      full_qty: 35.850,
      unit_price: 950.00,
      adjustment: 0,
      payment_mode: 'Cash',
      payment_status: 'Paid',
      payment_ref: 'CASH-REC-101',
      notes: 'Driver confirmed receipt in good condition. Weighed at Sankari weighbridge.'
    },
    {
      date_time: challanService.formatDisplayDateTime(new Date(Date.now() - 3600 * 1000 * 2)),
      challan_type: 'Outgoing Slip',
      party_name: 'Murugan Builders & Contractors',
      loading_location: 'Central Stockyard, Salem',
      unloading_location: 'Highway Bypass Km 42 Site',
      transport_name: 'Greenline Logistics',
      truck_state: 'TN',
      truck_rto: '30',
      truck_series: 'AK',
      truck_number: '4590',
      truck_full: 'TN 30 AK 4590',
      item_name: '20mm Blue Metal Gravel',
      qty_unit: 'MT',
      empty_qty: 14.200,
      full_qty: 42.600,
      unit_price: 820.00,
      adjustment: 0,
      payment_mode: 'UPI / GPay',
      payment_status: 'Unpaid',
      payment_ref: '',
      notes: 'Unloading supervision by site supervisor Mr. Velu.'
    },
    {
      date_time: challanService.formatDisplayDateTime(new Date(Date.now() - 3600 * 1000 * 24)),
      challan_type: 'Incoming Slip',
      party_name: 'Apex Aggregates & Quarries',
      loading_location: 'Bhavani River Source, Erode',
      unloading_location: 'Central Stockyard, Salem',
      transport_name: 'National Goods Carrier',
      truck_state: 'TN',
      truck_rto: '28',
      truck_series: 'E',
      truck_number: '8912',
      truck_full: 'TN 28 E 8912',
      item_name: 'Portland Pozzolana Cement',
      qty_unit: 'MT',
      empty_qty: 10.500,
      full_qty: 32.500,
      unit_price: 7200.00,
      adjustment: 0,
      payment_mode: 'Bank Transfer',
      payment_status: 'Paid',
      payment_ref: 'NEFT-88902194',
      notes: 'Batch #B-409 inspected for quality moisture.'
    }
  ];

  for (const s of samples) {
    try {
      challanService.createChallan(s);
    } catch (e) {
      console.error('Error seeding challan:', e.message);
    }
  }
}

module.exports = { seedInitialChallans };
