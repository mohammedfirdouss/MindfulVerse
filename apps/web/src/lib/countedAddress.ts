import type { BeforeSendEvent } from "@vercel/analytics";

const CIRCLE_INVITE = /^\/+circle\/.*/iu;

/** The address Vercel counts. A circle's code is an invite, so it is cut, as
 *  are the query and fragment, which can hold a code or a search. */
export function hideAddressDetails(event: BeforeSendEvent): BeforeSendEvent {
  const url = new URL(event.url);
  url.pathname = url.pathname.replace(CIRCLE_INVITE, "/circle");
  url.search = "";
  url.hash = "";
  return { ...event, url: url.href };
}
