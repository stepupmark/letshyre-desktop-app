import { expect, test } from "vitest";
import { kindOf, networkName, profileXml, securityOf } from "./wifi-profile";

const encode = (text: string) => new TextEncoder().encode(text);

test("a name or password cannot break out of the profile Windows is given", () => {
  const xml = profileXml(`A&B <"x">`, "4142", securityOf(7, 4), `p<&>"'word`);
  expect(xml).toContain("<name>A&amp;B &lt;&quot;x&quot;&gt;</name>");
  expect(xml).toContain("<keyMaterial>p&lt;&amp;&gt;&quot;&apos;word</keyMaterial>");
  expect(xml).toContain("<keyType>passPhrase</keyType>");
  expect(profileXml("a", "41", securityOf(7, 4), "ab".repeat(32))).toContain("networkKey");
  expect(profileXml("a", "41", securityOf(1, 0), null)).not.toContain("sharedKey");
});

test("network names lose the characters that hide or reorder text", () => {
  expect(networkName(encode("Home\u202Eemoh\u200B\u0007"))).toBe("Homeemoh");
  expect(networkName(encode("घर वाई-फ़ाई"))).toBe("घर वाई-फ़ाई");
  expect(networkName(new Uint8Array([0xff, 0xfe]))).toBe("fffe");
});

test("each kind of security is offered only when the app can join it", () => {
  expect(kindOf(7, 4)).toBe("password");
  expect(kindOf(9, 4)).toBe("password");
  expect(kindOf(1, 0)).toBe("open");
  expect(kindOf(10, 4)).toBe("open");
  expect(kindOf(6, 4)).toBe("account");
  expect(kindOf(1, 1)).toBe("unsupported");
  expect(kindOf(2, 1)).toBe("unsupported");
});
