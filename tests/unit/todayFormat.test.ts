import { expect, test } from 'vitest';
import { stepsShort } from '../../src/ui/today/format';

test('steps read as the plain number below 1,000 and in thousands from there', () => {
  expect([0, 850, 999, 1000, 5500, 5550, 12_345].map(stepsShort)).toEqual(['0', '850', '999', '1k', '5.5k', '5.6k', '12.3k']);
});
