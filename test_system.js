const http = require('http');
const fs = require('fs');
const path = require('path');

// Test runner for Delivery Challan System
async function request(options, postData = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = [];
      res.on('data', chunk => data.push(chunk));
      res.on('end', () => {
        const buffer = Buffer.concat(data);
        const contentType = res.headers['content-type'] || '';
        if (contentType.includes('application/json')) {
          try {
            resolve({ status: res.statusCode, data: JSON.parse(buffer.toString()), headers: res.headers });
          } catch (e) {
            resolve({ status: res.statusCode, raw: buffer.toString(), headers: res.headers });
          }
        } else {
          resolve({ status: res.statusCode, buffer, headers: res.headers });
        }
      });
    });
    req.on('error', reject);
    if (postData) {
      if (typeof postData === 'string' || Buffer.isBuffer(postData)) {
        req.write(postData);
      } else {
        req.write(JSON.stringify(postData));
      }
    }
    req.end();
  });
}

async function runTests() {
  console.log('--- Starting System Tests ---');

  // 1. Next ref number preview
  const nextRefRes = await request({
    hostname: '127.0.0.1',
    port: 3000,
    path: '/api/challans/next-ref',
    method: 'GET'
  });
  console.log('1. Next Ref Test:', nextRefRes.status, nextRefRes.data);
  const initialNextSeq = nextRefRes.data.nextSeq;

  // 2. Stats Test
  const statsRes = await request({
    hostname: '127.0.0.1',
    port: 3000,
    path: '/api/challans/stats',
    method: 'GET'
  });
  console.log('2. Dashboard Stats Test:', statsRes.status, 'Total Challans:', statsRes.data.stats.totalChallans);

  // 3. Create Challan Test
  const newChallanData = {
    challan_type: 'Outgoing Slip',
    party_name: 'Test Infrastructure Pvt Ltd',
    loading_location: 'Plant Site A',
    unloading_location: 'Bridge Site B',
    transport_name: 'Super Express Logistics',
    truck_state: 'TN',
    truck_rto: '45',
    truck_series: 'X',
    truck_number: '9999',
    item_name: 'Ready Mix Concrete M25',
    qty_unit: 'MT',
    empty_qty: 10.000,
    full_qty: 32.500,
    unit_price: 3400.00,
    adjustment: 0,
    payment_mode: 'Cash',
    payment_status: 'Paid',
    notes: 'Test creation entry'
  };

  const createRes = await request({
    hostname: '127.0.0.1',
    port: 3000,
    path: '/api/challans',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  }, newChallanData);

  console.log('3. Create Challan Test:', createRes.status, createRes.data.message);
  const createdChallan = createRes.data.data;
  console.log(`   Created Ref: ${createdChallan.ref_code}, Net Qty: ${createdChallan.net_qty} MT, Total: ₹ ${createdChallan.total_amount}`);

  // Verify calculation: (32.500 - 10.000) = 22.500 * 3400 = 76500.00
  if (createdChallan.net_qty !== 22.5 || createdChallan.total_amount !== 76500) {
    throw new Error('Calculation mismatch!');
  }

  // 4. Update Challan Test
  const updateRes = await request({
    hostname: '127.0.0.1',
    port: 3000,
    path: `/api/challans/${createdChallan.id}`,
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' }
  }, {
    full_qty: 35.000, // Net will become 25.000 * 3400 = 85000.00
    notes: 'Updated note'
  });
  console.log('4. Update Challan Test:', updateRes.status, 'Retained Ref:', updateRes.data.data.ref_code, 'New Net:', updateRes.data.data.net_qty, 'New Total:', updateRes.data.data.total_amount);

  if (updateRes.data.data.ref_code !== createdChallan.ref_code) {
    throw new Error('Reference code was changed during update!');
  }
  if (updateRes.data.data.net_qty !== 25.0 || updateRes.data.data.total_amount !== 85000) {
    throw new Error('Updated calculation mismatch!');
  }

  // 5. Delete Challan Test
  const deleteRes = await request({
    hostname: '127.0.0.1',
    port: 3000,
    path: `/api/challans/${createdChallan.id}`,
    method: 'DELETE'
  });
  console.log('5. Delete Challan Test:', deleteRes.status, deleteRes.data.message);

  // 6. Verify Reference Sequence is NOT reused after deletion!
  const nextRefAfterDelete = await request({
    hostname: '127.0.0.1',
    port: 3000,
    path: '/api/challans/next-ref',
    method: 'GET'
  });
  console.log('6. Next Ref After Delete Test:', nextRefAfterDelete.data);
  if (nextRefAfterDelete.data.nextSeq <= initialNextSeq) {
    throw new Error('Reference number was reused after deletion! This violates audit rules.');
  }
  console.log('   PASSED: Reference number sequence was correctly preserved and never reused!');

  // 7. Excel Export Test
  const excelRes = await request({
    hostname: '127.0.0.1',
    port: 3000,
    path: '/api/backup/export/excel',
    method: 'GET'
  });
  console.log('7. Excel Export Test:', excelRes.status, 'Size:', excelRes.buffer.length, 'bytes');
  if (excelRes.buffer.length < 1000) {
    throw new Error('Excel buffer is too small or invalid');
  }

  // 8. Excel Template Test
  const templateRes = await request({
    hostname: '127.0.0.1',
    port: 3000,
    path: '/api/backup/template',
    method: 'GET'
  });
  console.log('8. Excel Template Test:', templateRes.status, 'Size:', templateRes.buffer.length, 'bytes');

  console.log('\n======================================================');
  console.log('   ALL SYSTEM INTEGRATION TESTS PASSED SUCCESSFULLY!   ');
  console.log('======================================================');
}

runTests().catch(err => {
  console.error('Test Failed:', err);
  process.exit(1);
});
