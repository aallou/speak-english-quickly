import { DashboardView } from './DashboardView';
import { AppFrame } from '../_app/AppFrame';

export default function DashboardPage() {
  return (
    <AppFrame>
      <main className="container narrow">
        <DashboardView />
      </main>
    </AppFrame>
  );
}
