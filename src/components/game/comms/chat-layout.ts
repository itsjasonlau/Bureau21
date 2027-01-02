import { hktDayNumber } from "@/lib/hkt";

interface Placed {
  authorId: string;
  createdAt: string;
}

export interface ChatRow<T> {
  message: T;
  /** First message of a game day, which rolls over at midnight in Hong Kong. */
  startsDay: boolean;
  /** First of several in a row by one pilot, so the name is shown once. */
  startsRun: boolean;
}

/** Where the day lines and the names go. Messages are oldest first. */
export function layoutChat<T extends Placed>(messages: readonly T[]): ChatRow<T>[] {
  return messages.map((message, index) => {
    const before = messages[index - 1];
    const startsDay = !before || hktDayNumber(new Date(before.createdAt)) !== hktDayNumber(new Date(message.createdAt));
    return { message, startsDay, startsRun: startsDay || before.authorId !== message.authorId };
  });
}
