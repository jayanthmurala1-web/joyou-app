import { test } from "node:test";
import assert from "node:assert/strict";
import { assertPublicUrl, isPrivateIp } from "./net-guard.ts";

test("private and special IPs are blocked", () => {
  for (const ip of ["10.0.0.1", "127.0.0.1", "169.254.169.254", "172.16.5.4", "172.31.255.255", "192.168.1.1", "100.64.0.1", "0.0.0.0", "::1", "fd00::1", "fe80::1", "::ffff:10.0.0.1"])
    assert.equal(isPrivateIp(ip), true, ip);
  for (const ip of ["8.8.8.8", "172.32.0.1", "1.1.1.1", "2606:4700::1111"])
    assert.equal(isPrivateIp(ip), false, ip);
});

test("assertPublicUrl rejects http, raw private IPs and localhost in production", async () => {
  process.env.APP_URL = "https://joyou.app";
  await assert.rejects(assertPublicUrl("http://example.com/mcp"), /https/);
  await assert.rejects(assertPublicUrl("https://169.254.169.254/latest"), /private/);
  await assert.rejects(assertPublicUrl("https://127.0.0.1/mcp"), /private/);
  await assert.rejects(assertPublicUrl("https://[::1]/mcp"), /private/);
});

test("http://localhost is allowed only when Joyou itself runs on localhost", async () => {
  process.env.APP_URL = "http://localhost:3000";
  assert.equal((await assertPublicUrl("http://localhost:4000/mcp")).port, "4000");
});

test("IPv4-mapped IPv6 in hex form, NAT64 and 6to4 are private", () => {
  for (const ip of ["::ffff:a00:5", "::ffff:a9fe:a9fe", "::ffff:7f00:1", "::FFFF:C0A8:0101", "64:ff9b::a00:5", "2002:a00:5::1", "fec0::1"]) assert.equal(isPrivateIp(ip), true, ip);
  assert.equal(isPrivateIp("::ffff:808:808"), false); // 8.8.8.8
  // The URL parser really does produce the hex form.
  assert.equal(new URL("https://[::ffff:10.0.0.5]/").hostname, "[::ffff:a00:5]");
});
