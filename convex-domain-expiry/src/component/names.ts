const PART = /^(?!-)[a-z0-9-]{1,63}(?<!-)$/;
// The last part has a letter in it, unlike "192.0.2.1".
const ENDING = /^(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})$/;

/** The host in what a person typed: "https://Shop.Example.com/x" gives "shop.example.com". Null when there is none. */
export function hostIn(text: string): string | null {
  const host = text
    .trim()
    .replace(/^[a-z][a-z0-9+.-]*:\/\//i, "")
    .replace(/[/?#:].*$/s, "")
    .replace(/\.$/, "")
    .normalize("NFC")
    .toLowerCase();
  const parts = asciiOf(host).split(".");
  const good = parts.length > 1 && parts.join(".").length < 254 && parts.every((part) => PART.test(part)) && ENDING.test(parts.at(-1)!);
  return good ? host : null;
}

/** "مثال.شبكة" as registries write it, "xn--mgbh0fb.xn--ngbc5azd". Empty when it is not a host. */
export function asciiOf(host: string): string {
  try {
    return /^[^\s@/\\]+$/.test(host) ? new URL(`http://${host}`).hostname : "";
  } catch {
    return "";
  }
}
