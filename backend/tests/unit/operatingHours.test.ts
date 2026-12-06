import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isWithinOperatingHours } from '../../src/utils/operatingHours.ts';

// Semua waktu ditulis dalam WIB (+07:00) supaya hasil tidak bergantung zona waktu mesin.
const wib = (iso: string) => new Date(`${iso}+07:00`);

test('buka Senin–Sabtu 09.00–17.59 WIB', () => {
  assert.equal(isWithinOperatingHours(wib('2026-12-07T09:00:00')), true); // Senin 09.00
  assert.equal(isWithinOperatingHours(wib('2026-12-09T13:30:00')), true); // Rabu
  assert.equal(isWithinOperatingHours(wib('2026-12-12T17:59:00')), true); // Sabtu 17.59
});

test('tutup sebelum 09.00 dan mulai 18.00 WIB', () => {
  assert.equal(isWithinOperatingHours(wib('2026-12-07T08:59:00')), false);
  assert.equal(isWithinOperatingHours(wib('2026-12-07T18:00:00')), false);
  assert.equal(isWithinOperatingHours(wib('2026-12-12T23:00:00')), false);
});

test('tutup sepanjang hari Minggu', () => {
  assert.equal(isWithinOperatingHours(wib('2026-12-06T12:00:00')), false);
});

test('dihitung dalam WIB walau waktu dikirim dalam UTC', () => {
  // 2026-12-07T02:00Z = Senin 09.00 WIB
  assert.equal(isWithinOperatingHours(new Date('2026-12-07T02:00:00Z')), true);
  // 2026-12-06T01:59Z = Minggu 08.59 WIB
  assert.equal(isWithinOperatingHours(new Date('2026-12-06T01:59:00Z')), false);
});
