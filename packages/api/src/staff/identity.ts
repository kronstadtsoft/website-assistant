// How staff sign in. Each way of doing it is an implementation of `Identity`.
import { type Person, type Right, rightsOf } from '@website-assistant/core';
import type { Hono } from 'hono';

/** Who sends a request to the panel. */
export interface Requester {
  /** Null while nobody is signed in. */
  person: Person | null;
  /** Set when a company signs its people in before they get here. `email` is who they are there. */
  company: { email: string | null; signOutAt: string } | null;
}

export interface Identity {
  requester: (request: Request) => Promise<Requester>;
  /** The ways in, under /api/auth. Each request there counts as a try, and nobody can try too often. */
  entrance: Hono;
  /** For whoever is in, under /api/auth/own, such as signing out. */
  own: Hono;
}

/** What the panel learns about whoever uses it. It hides what they may not do, and the server refuses it anyway. */
export interface PanelSession extends Requester {
  rights: Right[];
}

export function sessionOf({ person, company }: Requester): PanelSession {
  return { person, company, rights: person ? rightsOf(person) : [] };
}

/**
 * The panel says for whom it was opened. Somebody else may have signed in from another tab meanwhile,
 * and what this page still sends must not happen in their name.
 */
export function isFor(request: Request, person: Person): boolean {
  const meant = request.headers.get('x-person');
  return meant === null || meant === person.id;
}
