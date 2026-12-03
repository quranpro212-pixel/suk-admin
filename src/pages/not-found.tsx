import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <div className="py-20 text-center space-y-3">
      <p className="text-sm font-semibold text-emerald-700">404</p>
      <h1 className="text-xl font-bold text-slate-900">Page not found</h1>
      <Link to="/" className="inline-flex h-9 px-4 items-center bg-emerald-600 text-white text-sm font-semibold rounded-lg">
        Back to overview
      </Link>
    </div>
  );
}
