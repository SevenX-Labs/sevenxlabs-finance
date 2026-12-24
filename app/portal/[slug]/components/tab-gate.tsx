"use client";

import { useSyncExternalStore, type ComponentProps, type ReactNode } from "react";
import { isTabOpen, LoginForm } from "../../login-form";

const subscribe = () => () => {};

/**
 * Without "Remember me", a login is for one browser tab: opening the link again
 * asks for the password. The server ends such a session after 12 hours as well.
 */
export function TabGate({
  login,
  children,
}: {
  login: ComponentProps<typeof LoginForm>;
  children: ReactNode;
}) {
  const open = useSyncExternalStore(
    subscribe,
    () => isTabOpen(login.slug),
    () => null // not known until the page runs in the browser
  );
  if (open === null) return null;
  return open ? children : <LoginForm {...login} />;
}
