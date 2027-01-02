"use client";

import { useState } from "react";
import { AmountField } from "@/components/game/errand/amount-field";
import { count, plus, postErrand } from "@/components/game/errand/post";
import { Receipt, type Line, resultId, type ReceiptData } from "@/components/game/errand/receipt";
import type { MotivationSeed } from "@/components/game/errand/regen";
import { CLASS_GIVES, bonusText } from "@/components/game/errand/classes";
import { useArrival } from "@/components/game/errand/use-arrival";
import { useMotivation } from "@/components/game/errand/use-motivation";
import { ActionButton } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";
import { Paper } from "@/components/ui/paper";
import type { Course } from "@/lib/courses";

interface Props {
  courses: Course[];
  progress: { course: string; points: number }[];
  motivation: MotivationSeed;
  studyCost: number;
  serverNow: number;
}

interface Studied { pointsGained: number; totalPoints: number; motivationLeft: number }

/** The most lessons one request may ask for. */
const LESSONS_MAX = 100;
const POINT_CHANCE = "7 in 10";

const lessons = (amount: number) => `${amount} ${amount === 1 ? "lesson" : "lessons"}`;

export function StudyHallClient({ courses, progress, motivation: firstMotivation, studyCost, serverNow }: Props) {
  const motivation = useMotivation(firstMotivation, serverNow);
  const [points, setPoints] = useState<Readonly<Record<string, number>>>(() => Object.fromEntries(progress.map((p) => [p.course, p.points])));
  const [amounts, setAmounts] = useState<Readonly<Record<string, number>>>({});
  const [studyingSlug, setStudyingSlug] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const receiptRef = useArrival(receipt);

  const open = courses.filter(({ active }) => active);
  const closed = courses.filter(({ active }) => !active);
  const plan = open.map((course) => ({ course, amount: amounts[course.slug] ?? 0 })).filter(({ amount }) => amount > 0);
  const total = plan.reduce((sum, { amount }) => sum + amount, 0);
  const isBusy = studyingSlug !== null;
  const blocked = total === 0 ? "Choose how many lessons you want first." : motivation.shortage(total * studyCost);

  /** One class after the other. The first refusal ends the day. */
  async function study() {
    setError(null);
    setReceipt(null);
    const lines: Line[] = [];
    const taken = new Set<string>();
    let gained = 0;
    for (const { course, amount } of plan) {
      setStudyingSlug(course.slug);
      const reply = await postErrand<Studied>("/api/game/university", { course: course.slug, amount });
      if (!reply.ok) {
        setError(`${course.name}: ${reply.error}`);
        break;
      }
      const { pointsGained, totalPoints, motivationLeft } = reply.data;
      gained += pointsGained;
      lines.push({ label: `${course.name}, ${lessons(amount)}`, value: plus(pointsGained) });
      taken.add(course.slug);
      setPoints((current) => ({ ...current, [course.slug]: totalPoints }));
      motivation.settle(motivationLeft);
    }
    setStudyingSlug(null);
    if (lines.length === 0) return;
    setAmounts((current) => Object.fromEntries(Object.entries(current).filter(([slug]) => !taken.has(slug))));
    setReceipt({
      id: resultId(),
      title: gained === 1 ? "You earned 1 point" : `You earned ${count(gained)} points`,
      note: gained === 0 ? "Bad luck. Every lesson is a new chance." : undefined,
      stamp: gained > 0 ? "Passed" : "Try again",
      isGood: gained > 0,
      lines,
    });
  }

  return (
    <div className="space-y-4">
      <div ref={receiptRef} role="status" tabIndex={-1} className="scroll-mt-20 outline-none">{receipt ? <Paper form="Form 15" subject="Class results"><Receipt {...receipt} /></Paper> : null}</div>
      <Panel padding="none">
        <ul className="divide-y divide-edge">
          {open.map((course) => (
            <ClassRow
              key={course.slug}
              course={course}
              points={points[course.slug] ?? 0}
              amount={amounts[course.slug] ?? 0}
              isLocked={isBusy}
              onAmount={(amount) => setAmounts((current) => ({ ...current, [course.slug]: amount }))}
            />
          ))}
        </ul>
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-edge-strong p-4">
          <div>
            <p className="text-[18px] font-semibold tabular-nums text-ink">{total === 0 ? `You have ${motivation.have} motivation` : `${lessons(total)}, ${count(total * studyCost)} motivation`}</p>
            <p className="text-[14px] text-ink-muted">{isBusy ? "In class now." : blocked ?? `You have ${motivation.have} motivation.`}</p>
          </div>
          <ActionButton variant="primary" className="w-full sm:w-52" onClick={study} disabled={!isBusy && blocked !== null} loading={isBusy} loadingLabel="Studying">Study</ActionButton>
        </div>
      </Panel>
      {error ? <p role="alert" className="text-[14px] font-semibold text-danger">{error}</p> : null}
      <p className="text-[14px] text-ink-muted">A lesson takes {studyCost} motivation. {POINT_CHANCE} lessons earn a point.</p>
      <p className="text-[14px] leading-relaxed text-ink-muted">
        <span className="font-semibold text-ink">Not open yet:</span> {closed.map(({ name }) => name).join(", ")}.
      </p>
    </div>
  );
}

interface ClassRowProps { course: Course; points: number; amount: number; isLocked: boolean; onAmount: (amount: number) => void }

function ClassRow({ course, points, amount, isLocked, onAmount }: ClassRowProps) {
  const isDone = points >= course.maxPoints;
  return (
    <li className="grid items-center gap-x-6 gap-y-3 p-4 sm:grid-cols-[minmax(0,1fr)_12rem_auto]">
      <div className="min-w-0">
        <h2 className="text-[18px] font-semibold text-ink">{course.name}</h2>
        <p className="text-[14px] text-ink-muted">{CLASS_GIVES[course.slug] ?? course.description}</p>
      </div>
      <div>
        <p className="flex items-baseline justify-between gap-3 text-[14px] tabular-nums text-ink-muted">
          <span><span className="text-[18px] font-semibold text-ink">{count(points)}</span> of {count(course.maxPoints)}</span>
          <span>{bonusText(course.slug, points)}</span>
        </p>
        <div aria-hidden="true" className="mt-1.5 h-2 overflow-hidden rounded-chip bg-surface-sunken ring-1 ring-edge">
          <div className="h-full origin-left bg-accent transition-transform duration-300 motion-reduce:transition-none" style={{ transform: `scaleX(${Math.min(1, points / course.maxPoints)})` }} />
        </div>
      </div>
      {isDone ? <p className="text-[14px] font-semibold text-success sm:w-36">Finished</p> : (
        <div className="flex items-center gap-2 sm:w-36">
          <AmountField
            aria-label={`Lessons in ${course.name}`}
            value={amount}
            min={0}
            max={LESSONS_MAX}
            disabled={isLocked}
            onChange={onAmount}
            className="w-20 border-edge-strong bg-surface-sunken text-center text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
          />
          <span aria-hidden="true" className="text-[14px] text-ink-muted">lessons</span>
        </div>
      )}
    </li>
  );
}
