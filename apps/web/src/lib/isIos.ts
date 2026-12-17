/** iPhone or iPad. An iPad's Safari calls itself a Mac, but no Mac has a touch
 *  screen. */
export const isIos = (): boolean =>
  /iphone|ipad|ipod/iu.test(navigator.userAgent) ||
  (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);
