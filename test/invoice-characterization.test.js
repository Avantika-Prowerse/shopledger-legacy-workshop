'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function item(overrides) {
  var result = { id: 1, name: 'Rice', sku: 'RICE-1', hsn: '1006', price: 100, qty: 1 };
  Object.keys(overrides || {}).forEach(function (key) {
    result[key] = overrides[key];
  });
  return result;
}

test('invoice matches the customer-billed total and GST breakdown', function () {
  var items = [item()];
  var billed = pricing.computeTotals(items, '');
  var printed = invoice.computeInvoiceFigures({ items: items });

  assert.equal(printed.rows[0].gstPercent, 5);
  assert.equal(printed.tax, billed.tax);
  assert.equal(printed.cgst, billed.cgst);
  assert.equal(printed.sgst, billed.sgst);
  assert.equal(printed.total, billed.total);
});

test('invoice applies the same HSN slab as order pricing', function () {
  var items = [item()];
  var billed = pricing.computeTotals(items, '');
  var printed = invoice.computeInvoiceFigures({ items: items });

  assert.equal(billed.tax, 5);
  assert.equal(billed.total, 105);
  assert.equal(printed.rows[0].gstPercent, 5);
  assert.equal(printed.tax, billed.tax);
  assert.equal(printed.total, billed.total);
});

test('invoice applies the same coupon discount cap and post-discount GST as order pricing', function () {
  var items = [item({ price: 2000, hsn: '1006' })];
  var billed = pricing.computeTotals(items, 'SAVE10');
  var printed = invoice.computeInvoiceFigures({ items: items, coupon: 'SAVE10' });

  assert.equal(billed.discount, 150);
  assert.equal(billed.tax, 92.5);
  assert.equal(billed.total, 1942.5);
  assert.equal(printed.discount, billed.discount);
  assert.equal(printed.tax, billed.tax);
  assert.equal(printed.total, billed.total);
});

test('invoice honors an explicitly stored gstRate', function () {
  var printed = invoice.computeInvoiceFigures({ items: [item({ gstRate: 5 })] });

  assert.equal(printed.rows[0].gstPercent, 5);
  assert.equal(printed.tax, 5);
  assert.equal(printed.total, 105);
});

test('rendered invoice matches the ledger total without a reconciliation warning', function () {
  var html = invoice.render({
    id: 1001,
    date: '2026-01-02',
    customer: 'In-memory customer',
    paymentMode: 'cash',
    items: [item()],
    subtotal: 100,
    discount: 0,
    tax: 5,
    total: 105
  });

  assert.match(html, /GST %<\/th>/);
  assert.match(html, /5%/);
  assert.match(html, /Invoice Total<\/td><td class="r">₹105\.00/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});
