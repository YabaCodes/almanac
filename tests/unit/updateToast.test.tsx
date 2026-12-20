// @vitest-environment happy-dom
import { expect, test, vi } from 'vitest';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { UpdateToast, offerUpdate } from '../../src/ui/common/UpdateToast';

test('an offered update waits for a tap, then applies exactly once', async () => {
  const root = document.createElement('div');
  document.body.append(root);
  await act(() => { render(<UpdateToast />, root); });
  expect(root.querySelector('button')).toBeNull();

  const apply = vi.fn();
  await act(() => { offerUpdate(apply); });
  const button = root.querySelector('button')!;
  expect(button.textContent).toBe('Update ready, tap to refresh');
  expect(apply).not.toHaveBeenCalled();

  await act(() => { button.click(); });
  expect(apply).toHaveBeenCalledTimes(1);
});
