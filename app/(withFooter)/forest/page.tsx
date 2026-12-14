import { MonkeyForest } from '@/components/MonkeyForest/MonkeyForest';

export const metadata = {
  title: 'Обезьяний лес | Lingvomonkeys',
};

export default function ForestPage() {
  return (
    <div className="p-4 md:px-4 mb-12 relative z-10">
      <MonkeyForest />
    </div>
  );
}
