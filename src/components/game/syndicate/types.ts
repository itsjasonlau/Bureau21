export interface SyndicateInfo {
  id: string;
  name: string;
  tag: string;
  description: string;
  leaderId: string;
  memberCount: number;
}

export interface SyndicateMember { pilotId: string; userId: string; callsign: string; characterSlug: string; role: string }

export interface OwnSyndicate extends SyndicateInfo { members: SyndicateMember[] }

/** What one of the syndicate routes may answer. */
export interface SyndicateAnswer { error?: string; disbanded?: boolean }

export interface SyndicateNews { title: string; stamp: string; note?: string }
