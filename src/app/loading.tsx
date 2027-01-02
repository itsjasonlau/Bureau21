import { StatusScreen } from "@/components/layout/status-screen";

export default function Loading() {
  return (
    <StatusScreen form="Notice 1" title="One moment">
      <p role="status">Opening the page.</p>
    </StatusScreen>
  );
}
