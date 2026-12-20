import { navigate } from '../../router';
import { Icon } from './Icon';

/** The gear in each screen's header: the one way to Settings. */
export function SettingsButton() {
  return (
    <button type="button" class="icon-btn gear-btn" aria-label="Settings" onClick={() => navigate('settings')}>
      <Icon name="Settings" size={22} />
    </button>
  );
}
