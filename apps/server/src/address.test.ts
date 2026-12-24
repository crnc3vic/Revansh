import type { NetworkInterfaceInfo } from "node:os";
import { describe, expect, it, test } from "vitest";
import { homeHost, isAtHome, pickAddress, visitorAddress } from "./address.ts";

const on = (...addresses: string[]) =>
  ({
    eth0: addresses.map((address) => ({ address, family: "IPv4", internal: address.startsWith("127.") })),
  }) as unknown as Record<string, NetworkInterfaceInfo[]>;

test("prefers the home network over other addresses", () => {
  expect(pickAddress(on("127.0.0.1", "172.17.0.1", "192.168.1.20"))).toBe("192.168.1.20");
  expect(pickAddress(on("172.17.0.1", "10.0.0.5"))).toBe("10.0.0.5");
  expect(pickAddress(on("172.16.4.9"))).toBe("172.16.4.9");
  expect(pickAddress(on("127.0.0.1"))).toBeNull();
});

test("tells an address at home from everything else", () => {
  expect(homeHost("192.168.1.20:5173")).toBe("192.168.1.20:5173");
  expect(homeHost("10.0.0.5")).toBe("10.0.0.5:80");
  expect(homeHost("172.31.0.9:8080")).toBe("172.31.0.9:8080");
  const others = ["8.8.8.8:5173", "172.32.0.1:80", "192.169.1.1:80", "127.0.0.1:5173", "169.254.1.1:80", "0.0.0.0:80"];
  const broken = ["localhost:5173", "example.com", "", undefined, "192.168.1.20:0", "192.168.1.20:65536"];
  const tricks = [
    "192.168.1.20:80:80",
    "192.168.1.20:80/x",
    "192.168.1.20@example.com",
    "192.168.1:80",
    "192.168.1.020:80",
  ];
  for (const host of [...others, ...broken, ...tricks]) expect(homeHost(host), host).toBeNull();
});

describe("the address of a visitor", () => {
  it("tells whether they are in this home", () => {
    for (const at of ["192.168.1.5", "::ffff:10.0.0.4", "127.0.0.1", "::1", "fd00::5", "fe80::1"])
      expect(isAtHome(visitorAddress(undefined, at)), at).toBe(true);
    for (const at of ["203.0.113.7", "::ffff:203.0.113.7", "2001:db8::1", "unknown"])
      expect(isAtHome(visitorAddress(undefined, at)), at).toBe(false);
  });

  it("is the entry that the proxy added, not one that the visitor wrote", () => {
    expect(visitorAddress("1.1.1.1, 2.2.2.2", "172.18.0.2")).toBe("2.2.2.2");
    expect(visitorAddress(undefined, "192.168.1.5")).toBe("192.168.1.5");
    expect(visitorAddress(undefined, "::ffff:192.168.1.5")).toBe("::ffff:192.168.1.5");
  });

  it("is the same for all IPv6 addresses of one home", () => {
    expect(visitorAddress("2001:db8:1:2:3:4:5:6", undefined)).toBe("2001:db8:1:2");
    expect(visitorAddress("2001:DB8:1:2::9", undefined)).toBe("2001:db8:1:2");
    expect(visitorAddress("2001:db8::9", undefined)).toBe("2001:db8:0:0");
    expect(visitorAddress("::1", undefined)).toBe("0:0:0:0");
  });
});
