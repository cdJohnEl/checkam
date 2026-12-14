/**
 * Makes links unclickable so chat apps don't auto-link them:
 * "https://gtb-verify.com" -> "hxxps://gtb-verify[.]com"
 */
export function defang(s: string): string {
  return s
    .replace(/http(s?):\/\//gi, "hxxp$1://")
    .replace(/\bwww\./gi, "www[.]")
    .replace(/\b([a-z0-9-]+)\.(com|ng|net|org|online|xyz|info|link|site|top|live|ly|co|me|app|io|shop|click)\b/gi, "$1[.]$2");
}
