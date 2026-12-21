// What the error screen says, and when it may draw the app again.

export const errorText = {
  body: "A part of the app stumbled. Trying again usually sets it right.",
  home: "Go home",
  retry: "Try again",
  saved: "Your saved writing is still on this phone.",
  title: "Something went wrong",
} as const;

/** "Go home" first leaves the broken screen. Drawing again before Home is the
 *  open route would only draw the broken screen and fail once more. */
export function homeIsOpen(goingHome: boolean, pathname: string): boolean {
  return goingHome && pathname === "/";
}
