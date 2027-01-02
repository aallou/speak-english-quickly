import { AccountPanel } from './AccountPanel';
import { AppFrame } from '../_app/AppFrame';

export default function AccountPage() {
  return (
    <AppFrame>
      <main className="container narrow">
        <AccountPanel />
      </main>
    </AppFrame>
  );
}
