import type { BeforeSendEvent } from "@vercel/analytics";

const CIRCLE_INVITE = /^\/+circle\/.*/iu;

/** The router also opens a circle whose address has encoded letters. */
function decoded(pathname: string): string {
  try {
    return decodeURIComponent(pathname);
  } catch {
    return pathname;
  }
}

/** The address Vercel counts. A circle's code is an invite, so it is cut, as
 *  are the query and fragment, which can hold a code or a search. */
export function hideAddressDetails(event: BeforeSendEvent): BeforeSendEvent {
  const url = new URL(event.url);
  if (CIRCLE_INVITE.test(decoded(url.pathname))) {
    url.pathname = "/circle";
  }
  url.search = "";
  url.hash = "";
  return { ...event, url: url.href };
}
