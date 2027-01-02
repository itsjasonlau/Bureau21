import type { ReactNode } from "react";
import type { Session } from "next-auth";
import { PageFrame } from "@/components/layout/page-frame";
import { TopBar, type TopBarPilot } from "@/components/layout/top-bar";
import type { Crumb } from "@/components/ui/breadcrumb";
import { NearbyPlaces } from "@/components/ui/nearby-places";

const PRIMARIS: Crumb = { label: "Primaris", href: "/primaris" };

interface PrimarisPlaceProps {
  href: string;
  session: Session;
  pilot?: TopBarPilot;
  title: string;
  description: string;
  /** Places between Primaris and this one. */
  under?: readonly Crumb[];
  /** Two columns need the room. */
  isWide?: boolean;
  children: ReactNode;
}

/** The frame every Primaris place stands in. */
export function PrimarisPlace({ href, session, pilot, title, description, under = [], isWide = false, children }: PrimarisPlaceProps) {
  return (
    <>
      <TopBar session={session} pilot={pilot} />
      <PageFrame title={title} description={description} under={[PRIMARIS, ...under]} aside={isWide ? null : <NearbyPlaces href={href} />}>
        {isWide ? <div className="space-y-4">{children}</div> : children}
      </PageFrame>
    </>
  );
}
