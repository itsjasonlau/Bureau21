"use client";

import { useState } from "react";
import { ResultSheet } from "@/components/game/sheet/sheet-parts";
import { focusSoon } from "@/components/focus-soon";
import { ActionButton } from "@/components/ui/action-button";
import { SYNDICATE_CREATION_COST } from "@/lib/syndicate";
import { FoundSheet, type Founding } from "./syndicate/found-sheet";
import { JoinSheet } from "./syndicate/join-sheet";
import { OwnSyndicatePanel } from "./syndicate/own-syndicate";
import { SyndicateList } from "./syndicate/syndicate-list";
import type { OwnSyndicate, SyndicateAnswer, SyndicateInfo, SyndicateMember, SyndicateNews } from "./syndicate/types";

interface SyndicateClientProps {
  pilotId: string;
  credits: number;
  initialCurrent: OwnSyndicate | null;
  initialList: SyndicateInfo[];
}

async function post(path: string, body?: Record<string, string>): Promise<{ isOk: boolean; data: SyndicateAnswer }> {
  const res = await fetch(`/api/game/syndicate${path}`, {
    method: "POST",
    ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
  });
  return { isOk: res.ok, data: await res.json() };
}

export function SyndicateClient({ pilotId, credits: initialCredits, initialCurrent, initialList }: SyndicateClientProps) {
  const [current, setCurrent] = useState(initialCurrent);
  const [list, setList] = useState(initialList);
  const [credits, setCredits] = useState(initialCredits);
  const [isFounding, setIsFounding] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [news, setNews] = useState<SyndicateNews | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    const res = await fetch("/api/game/syndicate");
    if (!res.ok) throw new Error(`syndicate list answered ${res.status}`);
    const data = await res.json();
    setCurrent(data.current);
    setList(data.syndicates);
  }

  /** Sends one request, then reads back who is in what. */
  async function run(key: string, send: () => ReturnType<typeof post>, describe: (data: SyndicateAnswer) => SyndicateNews) {
    if (busy) return;
    setBusy(key);
    setError(null);
    setNews(null);
    try {
      const { isOk, data } = await send();
      if (!isOk) {
        setError(data.error ?? "That did not go through. Try again.");
        return;
      }
      if (key === "found") setCredits((before) => before - SYNDICATE_CREATION_COST);
      await refresh();
      setIsFounding(false);
      setNews(describe(data));
    } catch {
      setError("Connection error. Reload the page to check where you stand.");
    } finally {
      setBusy(null);
    }
  }

  const found = ({ name, tag, description }: Founding) =>
    run("found", () => post("", { name, tag, description }), () => ({ title: `${name.trim()} is yours`, stamp: "Approved", note: `Tell your friends the tag ${tag} so they can join.` }));

  const join = (tag: string) =>
    run("join", () => post("/join", { tag }), () => ({ title: `You joined ${tag}`, stamp: "Approved" }));

  function leave() {
    if (!confirm("Leave your syndicate? If you are the last member it will be closed for good.")) return;
    void run("leave", () => post("/leave"), (data) => (data.disbanded ? { title: "Your syndicate is closed", stamp: "Closed", note: "You were the last member." } : { title: "You left the syndicate", stamp: "Left" }));
  }

  function handOver(member: SyndicateMember) {
    if (!confirm(`Make ${member.callsign} the leader? You will become a regular member, and only ${member.callsign} can give leadership back.`)) return;
    void run("transfer", () => post("/transfer", { targetPilotId: member.pilotId }), () => ({ title: `${member.callsign} now leads the syndicate`, stamp: "Approved" }));
  }

  function openFounding(isOpen: boolean) {
    setError(null);
    setIsFounding(isOpen);
  }

  function cancelFounding() {
    openFounding(false);
    focusSoon("start-syndicate");
  }

  return (
    <div className="space-y-4">
      {news ? (
        <ResultSheet form="Form 62" subject="Syndicate notice" title={news.title} stamp={news.stamp} note={news.note}>
          <ActionButton variant="primary" onClick={() => setNews(null)}>{current ? "See your syndicate" : "Find another"}</ActionButton>
        </ResultSheet>
      ) : null}
      {current ? <OwnSyndicatePanel syndicate={current} pilotId={pilotId} busy={busy} error={error} onLeave={leave} onHandOver={handOver} /> : null}
      {!current && !news && isFounding ? <FoundSheet credits={credits} isBusy={busy === "found"} error={error} onFound={found} onCancel={cancelFounding} /> : null}
      {!current && !news && !isFounding ? <JoinSheet isBusy={busy === "join"} error={error} onJoin={join} onFound={() => openFounding(true)} /> : null}
      {current && list.every(({ id }) => id === current.id) ? null : <SyndicateList list={list} ownId={current?.id ?? null} pilotId={pilotId} />}
    </div>
  );
}
