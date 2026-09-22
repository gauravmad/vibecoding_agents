"use client";

import * as React from "react";

/** The viewed user's identity, as far as the client needs it — no role: the view-as grant never carries one. */
export type ViewAsContextUser = { id: string; name: string; email: string; avatarUrl: string | null };

/**
 * Whether this dashboard is being read by an admin as someone else.
 *
 * The backend refuses the writes; this exists so the UI does not offer a button that is going
 * to fail. Interactive surfaces read it and disable themselves.
 *
 * `user` carries the viewed identity so surfaces that show "who am I" (the sidebar footer, the
 * home greeting) can resolve to the viewed user instead of the admin's own `useSession()` — see
 * spec §4.4. It is null both when not viewing and, in principle, while viewing without it; every
 * caller that renders identity must treat a viewing-but-null `user` as "nothing to show", not
 * fall back to the admin's session.
 */
const Context = React.createContext<{ viewing: boolean; name: string | null; user: ViewAsContextUser | null }>({
  viewing: false,
  name: null,
  user: null,
});

export function ViewAsProvider({
  viewing,
  name,
  user = null,
  children,
}: {
  viewing: boolean;
  name: string | null;
  user?: ViewAsContextUser | null;
  children: React.ReactNode;
}) {
  const value = React.useMemo(() => ({ viewing, name, user }), [viewing, name, user]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useViewAs() {
  return React.useContext(Context);
}
