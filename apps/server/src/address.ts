import { existsSync } from "node:fs";
import { isIPv4, isIPv6 } from "node:net";
import { type NetworkInterfaceInfo, networkInterfaces } from "node:os";

/**
 * A container has a network of its own, whose addresses no other device can reach, and they can look just like
 * those of a home. With --network host it sees the network of the computer, and Docker's bridge in it.
 */
const inContainer = existsSync("/.dockerenv") && !existsSync("/sys/class/net/docker0");

/**
 * This computer's address on the home network, so a QR code made on localhost works on a phone.
 * Null when only the person who started the server can know it.
 */
export function homeAddress(): string | null {
  return process.env.ADDRESS || (inContainer ? null : pickAddress(networkInterfaces()));
}

export function pickAddress(interfaces: Record<string, NetworkInterfaceInfo[] | undefined>): string | null {
  const all = Object.values(interfaces).flatMap((list) => list ?? []);
  const usable = all.filter((a) => a.family === "IPv4" && !a.internal).map((a) => a.address);
  return usable.find((a) => a.startsWith("192.168.")) ?? usable.find((a) => a.startsWith("10.")) ?? usable[0] ?? null;
}

/** Host and port when this is an IPv4 address inside a home network, or null. */
export function homeHost(host: string | undefined): string | null {
  const [address = "", port = "80", ...rest] = (host ?? "").split(":");
  if (rest.length > 0 || !isIPv4(address) || !/^[1-9]\d{0,4}$/.test(port) || Number(port) > 65535) return null;
  return /^(10|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(address) ? `${address}:${port}` : null;
}

/** Whether a visitor, as `visitorAddress` names them, is in the same home as this server. */
export function isAtHome(visitor: string): boolean {
  const address = visitor.replace(/^::ffff:/i, "");
  return homeHost(address) !== null || /^(127\.|0:0:0:0$|f[cd]|fe[89ab])/.test(address);
}

/**
 * Where a visitor comes from, for limits. The proxy adds the last entry of X-Forwarded-For, and visitors can write
 * the others themselves. A home with IPv6 has endless addresses, which share their first half.
 */
export function visitorAddress(forwardedFor: string | string[] | undefined, direct: string | undefined): string {
  const address =
    String(forwardedFor ?? "")
      .split(",")
      .at(-1)
      ?.trim() ||
    direct ||
    "unknown";
  if (!isIPv6(address) || address.toLowerCase().startsWith("::ffff:")) return address;
  const [head = "", tail] = address.toLowerCase().split("::");
  const start = head.split(":").filter(Boolean);
  const end = tail?.split(":").filter(Boolean) ?? [];
  const all = [...start, ...Array.from({ length: 8 - start.length - end.length }, () => "0"), ...end];
  return all
    .slice(0, 4)
    .map((part) => Number.parseInt(part, 16).toString(16))
    .join(":");
}
