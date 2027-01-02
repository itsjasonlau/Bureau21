import { Paper } from "@/components/ui/paper";

/** What to know before posting. */
export function BoardRules() {
  return (
    <Paper subject="Pinned">
      <h2 className="text-[18px] font-semibold">Before you post</h2>
      <ul className="mt-3 space-y-3 text-[15px] leading-relaxed">
        <li>Every player can read the boards. Do not share your real name, address or password.</li>
        <li>Seen something wrong? Open the post and press Report. Our admins will look at it.</li>
        <li>Press Block to hide a pilot&apos;s posts and messages. They are not told.</li>
      </ul>
    </Paper>
  );
}
