import { PlacementTest } from './PlacementTest';
import { AppFrame } from '../_app/AppFrame';

export default function PlacementPage() {
  return (
    <AppFrame>
      <main className="container narrow">
        <PlacementTest />
      </main>
    </AppFrame>
  );
}
