import { describe, expect, it } from 'vitest';
// @ts-expect-error plain JavaScript module
import * as P from '../../src/unified/tripplan.js';

const trip = (more: any = {}): any => ({ id: 't1', name: 'Lisbon, Portugal', start: '2027-04-12', end: '2027-04-15', places: [], ...more });

describe('the days of a trip', () => {
  it('runs from the first day to the last', () => {
    expect(P.tripDays(trip())).toEqual(['2027-04-12', '2027-04-13', '2027-04-14', '2027-04-15']);
    expect(P.tripDays(trip({ start: '2027-02-27', end: '2027-03-01' }))).toEqual(['2027-02-27', '2027-02-28', '2027-03-01']);
  });
  it('has none without both dates, or with them out of order', () => {
    expect(P.tripDays(trip({ start: '', end: '' }))).toEqual([]);
    expect(P.tripDays(trip({ end: undefined }))).toEqual([]);
    expect(P.tripDays(trip({ start: '2027-04-16' }))).toEqual([]);
    expect(P.tripDays(trip({ start: '2027-02-30', end: '2027-03-02' }))).toEqual([]);
  });
  it('stops at a sane length when a year is mistyped', () => {
    expect(P.tripDays(trip({ end: '2037-04-15' })).length).toBe(120);
  });
});

describe('the day plan', () => {
  it('keeps each day in clock order, untimed items last as entered', () => {
    const t = trip();
    P.addPlan(t, { date: '2027-04-12', title: 'Dinner in Alfama', time: '19:30' });
    P.addPlan(t, { date: '2027-04-12', title: 'Wander the old town', time: '' });
    P.addPlan(t, { date: '2027-04-12', title: 'Tram 28', time: '09:00' });
    P.addPlan(t, { date: '2027-04-12', title: 'Buy postcards' });
    P.addPlan(t, { date: '2027-04-13', title: 'Belém', time: '10:00' });
    expect(P.planOn(t, '2027-04-12').map((p: any) => p.title)).toEqual(['Tram 28', 'Dinner in Alfama', 'Wander the old town', 'Buy postcards']);
    expect(P.planOn(t, '2027-04-14')).toEqual([]);
  });
  it('refuses a day outside the trip, an empty name and a bad time', () => {
    const t = trip();
    expect(() => P.addPlan(t, { date: '2027-04-16', title: 'Late' })).toThrow('one of the trip’s days');
    expect(() => P.addPlan(t, { date: '2027-04-12', title: '  ' })).toThrow('Give the plan a name.');
    expect(() => P.addPlan(t, { date: '2027-04-12', title: 'x', time: '25:00' })).toThrow('hours and minutes');
    expect(t.plan ?? []).toEqual([]);
  });
  it('ticks, edits and removes', () => {
    const t = trip();
    const p = P.addPlan(t, { date: '2027-04-12', title: 'Tram 28', time: '09:00' });
    P.togglePlan(t, p.id);
    expect(t.plan[0].done).toBe(true);
    P.savePlan(t, p.id, { date: '2027-04-13', title: 'Tram 28 to Graça', time: '' });
    expect(t.plan[0]).toMatchObject({ date: '2027-04-13', title: 'Tram 28 to Graça', time: '', done: true });
    P.removePlan(t, p.id);
    expect(t.plan).toEqual([]);
    expect(() => P.savePlan(t, p.id, { date: '2027-04-13', title: 'x' })).toThrow('no longer there');
  });
  it('moves with the trip when its start moves, and marks what falls off the end', () => {
    const t = trip();
    P.addPlan(t, { date: '2027-04-12', title: 'Day one' });
    P.addPlan(t, { date: '2027-04-15', title: 'Day four' });
    // A week later and a day shorter.
    P.shiftPlan(t, t.start, '2027-04-19');
    t.start = '2027-04-19';
    t.end = '2027-04-21';
    expect(t.plan.map((p: any) => p.date)).toEqual(['2027-04-19', '2027-04-22']);
    expect(P.strayPlan(t).map((p: any) => p.title)).toEqual(['Day four']);
    // Nothing moves when the start stays or a date is missing.
    P.shiftPlan(t, '2027-04-19', '2027-04-19');
    P.shiftPlan(t, '', '2027-05-01');
    expect(t.plan.map((p: any) => p.date)).toEqual(['2027-04-19', '2027-04-22']);
  });
  it('lists everything as stray once the dates are cleared', () => {
    const t = trip();
    P.addPlan(t, { date: '2027-04-12', title: 'Day one' });
    t.start = t.end = '';
    expect(P.strayPlan(t)).toHaveLength(1);
  });
});

describe('bookings', () => {
  it('are kept in date order, undated last', () => {
    const t = trip();
    P.addBooking(t, { type: 'stay', title: 'Guesthouse', date: '2027-04-12', cost: '9000' });
    P.addBooking(t, { type: 'other', title: 'Travel insurance' });
    P.addBooking(t, { type: 'flight', title: 'Outbound flight', ref: ' ABC123 ', date: '2027-04-11', cost: 18500.4, booked: true });
    expect(P.bookingsOf(t).map((b: any) => b.title)).toEqual(['Outbound flight', 'Guesthouse', 'Travel insurance']);
    expect(P.bookingsOf(t)[0]).toMatchObject({ type: 'flight', ref: 'ABC123', cost: 18500, booked: true });
    expect(P.bookingsOf(t)[2]).toMatchObject({ cost: 0, booked: false, date: '' });
  });
  it('refuse a bad cost or date and an empty name', () => {
    const t = trip();
    expect(() => P.addBooking(t, { title: 'x', cost: -1 })).toThrow('cost');
    expect(() => P.addBooking(t, { title: 'x', cost: 'lots' })).toThrow('cost');
    expect(() => P.addBooking(t, { title: 'x', date: '2027-13-01' })).toThrow('valid date');
    expect(() => P.addBooking(t, { title: '' })).toThrow('Give the booking a name.');
    expect(t.bookings ?? []).toEqual([]);
  });
  it('fall back to Other for an unknown kind, and can be edited and removed', () => {
    const t = trip();
    const b = P.addBooking(t, { type: 'rocket', title: 'Something' });
    expect(b.type).toBe('other');
    P.saveBooking(t, b.id, { type: 'transport', title: 'Airport train', booked: true });
    expect(t.bookings[0]).toMatchObject({ type: 'transport', title: 'Airport train', booked: true });
    P.removeBooking(t, b.id);
    expect(t.bookings).toEqual([]);
  });
  it('count as paid only while the expense recorded for them exists', () => {
    const t = trip();
    const b = P.addBooking(t, { title: 'Guesthouse', cost: 9000 });
    expect(P.bookingPaid({ rows: [] }, b)).toBe(false);
    b.row = 'r1';
    expect(P.bookingPaid({ rows: [{ id: 'r1' }] }, b)).toBe(true);
    // The expense was undone later.
    expect(P.bookingPaid({ rows: [] }, b, 2027)).toBe(false);
    // Paid in a year since put away: its expenses are no longer in the account.
    b.paidOn = '2027-11-02';
    expect(P.bookingPaid({ rows: [] }, b, 2027)).toBe(false);
    expect(P.bookingPaid({ rows: [] }, b, 2028)).toBe(true);
  });
});

describe('packing', () => {
  it('groups items, refuses a repeat, and ticks', () => {
    const t = trip();
    P.addPack(t, { name: 'Passport', group: 'Documents' });
    const k = P.addPack(t, { name: 'Rain jacket', group: 'Clothes' });
    P.addPack(t, { name: 'Sunglasses', group: 'Nowhere' });
    expect(() => P.addPack(t, { name: ' passport ' })).toThrow('already on the list');
    P.togglePack(t, k.id);
    expect(P.packingOf(t).map(([g, list]: any) => [g, list.map((i: any) => i.name)])).toEqual([
      ['Documents', ['Passport']],
      ['Clothes', ['Rain jacket']],
      ['Other', ['Sunglasses']],
    ]);
    expect(t.packing.filter((i: any) => i.packed).map((i: any) => i.name)).toEqual(['Rain jacket']);
    // Renaming an item to its own name is not a repeat.
    P.savePack(t, k.id, { name: 'Rain jacket', group: 'Other' });
    expect(t.packing[1].group).toBe('Other');
    P.removePack(t, k.id);
    expect(t.packing).toHaveLength(2);
  });
  it('copies what another list has and this one lacks, unpacked', () => {
    const from = trip({ id: 't0' });
    P.addPack(from, { name: 'Passport', group: 'Documents' });
    P.addPack(from, { name: 'Swimsuit', group: 'Clothes' });
    P.togglePack(from, from.packing[1].id);
    const t = trip();
    P.addPack(t, { name: 'passport', group: 'Documents' });
    const n = P.copyPacking(t, from.packing.map((k: any) => [k.name, k.group]));
    expect(n).toBe(1);
    expect(t.packing.map((k: any) => [k.name, k.packed])).toEqual([['passport', false], ['Swimsuit', false]]);
    expect(P.copyPacking(t, P.BASICS)).toBe(P.BASICS.length - 1);
  });
  it('unpacks everything for the next trip', () => {
    const t = trip();
    P.copyPacking(t, P.BASICS);
    t.packing.forEach((k: any) => (k.packed = true));
    P.unpackAll(t);
    expect(t.packing.every((k: any) => !k.packed)).toBe(true);
  });
});

describe('the ready check', () => {
  const FAR = '2027-01-10', NEAR = '2027-04-08';
  it('says nothing for a trip nobody is planning, or one that is over', () => {
    expect(P.readiness(trip(), FAR)).toBeNull();
    const t = trip();
    P.addPack(t, { name: 'Passport' });
    expect(P.readiness(t, '2027-04-16')).toBeNull();
    expect(P.readiness({ ...t, visited: true }, FAR)).toBeNull();
  });
  it('counts bookings to make and days with nothing planned', () => {
    const t = trip();
    P.addBooking(t, { title: 'Flight', booked: true });
    P.addBooking(t, { title: 'Guesthouse' });
    P.addBooking(t, { title: 'Airport train' });
    P.addPlan(t, { date: '2027-04-12', title: 'Tram 28' });
    const r = P.readiness(t, FAR);
    expect(r.open.map((o: any) => o.part)).toEqual(['bookings', 'plan']);
    expect(r.line).toBe('2 bookings to make · 3 days with nothing planned');
  });
  it('does not count empty days until a day is planned', () => {
    const t = trip();
    P.addBooking(t, { title: 'Guesthouse' });
    expect(P.readiness(t, FAR).line).toBe('1 booking to make');
  });
  it('brings up packing only in the last week, and during the trip', () => {
    const t = trip();
    P.addPack(t, { name: 'Passport' });
    P.addPack(t, { name: 'Charger' });
    expect(P.readiness(t, FAR).line).toBe('Ready to go');
    expect(P.readiness(t, NEAR).line).toBe('2 items to pack');
    P.togglePack(t, t.packing[0].id);
    expect(P.readiness(t, '2027-04-13').line).toBe('1 item to pack');
    P.togglePack(t, t.packing[1].id);
    expect(P.readiness(t, NEAR)).toEqual({ open: [], line: 'Ready to go' });
  });
  it('asks for dates when a planned trip has none', () => {
    const t = trip({ start: '', end: '' });
    P.addPack(t, { name: 'Passport' });
    expect(P.readiness(t, FAR).line).toBe('Dates to set');
  });
});
