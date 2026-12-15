import { TrackForm } from "@/components/TrackForm";

export default function Page() {
  return (
    <>
      <p className="mb-4 text-sm text-ink-600">Enter the tracking number you received from us.</p>
      <TrackForm />
    </>
  );
}
