import Link from "next/link";

export default function NotFound() {
  return (
    <div className="py-16 text-center">
      <h1>Not found</h1>
      <p className="mt-2 text-sm text-ink-600">This record does not exist. It may have been deleted.</p>
      <Link href="/" className="btn mt-5">Go to the dashboard</Link>
    </div>
  );
}
