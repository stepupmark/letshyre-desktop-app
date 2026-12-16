import type { AxiosInstance } from "axios";
import { expect, test } from "vitest";
import { createProfileApi, toProfile } from "./profile.api";

const attempts = (data: Record<string, unknown>) => toProfile({ data }, "A").attempts;
const complete = (value: unknown) =>
  toProfile({ data: { is_profile: value } }, "A").profileComplete;

test("missing fields fall back instead of failing the dashboard", () => {
  expect(toProfile({}, "Asha")).toMatchObject({
    name: "Asha",
    email: null,
    phone: null,
    role: null,
    photoUrl: null,
    skills: [],
    attempts: null,
  });
  expect(toProfile({ data: { name: "  ", max_interviews_allowed: "" } }, "Asha").name).toBe("Asha");
});

test("only a literal true marks the profile complete", () => {
  expect(complete(true)).toBe(true);
  for (const value of [false, "true", 1, null, undefined]) expect(complete(value)).toBe(false);
});

test("remaining attempts come from the API, or from max minus used", () => {
  expect(attempts({ max_interviews_allowed: 3, interview_attempts_used: 1 })).toEqual({
    used: 1,
    max: 3,
    remaining: 2,
  });
  expect(
    attempts({
      max_interviews_allowed: 3,
      interview_attempts_used: 3,
      interview_attempts_remaining: 0,
    }),
  ).toMatchObject({ remaining: 0 });
  expect(attempts({ max_interviews_allowed: "3", interview_attempts_used: "5" })).toMatchObject({
    remaining: 0,
  });
});

const API = "https://api.letshyre.test";
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10]);

const photo = async (url: string, body: Uint8Array, type: string) => {
  const fetched: string[] = [];
  const api = createProfileApi(
    {} as AxiosInstance,
    async (input) => {
      fetched.push(input instanceof Request ? input.url : input.toString());
      return new Response(body, { headers: { "content-type": type } });
    },
    false,
    new Set([API]),
  );
  return { fetched, result: await api.photo(url) };
};

test("an http photo link to the API's own host is fetched over https", async () => {
  const { fetched, result } = await photo(
    "http://api.letshyre.test/media/a.jpg",
    JPEG,
    "image/jpeg",
  );
  expect(fetched).toEqual([`${API}/media/a.jpg`]);
  expect(result).toMatch(/^data:image\/jpeg;base64,/);
});

test("a photo stored as a generic download is shown only when its bytes are an image", async () => {
  const generic = "binary/octet-stream";
  expect((await photo(`${API}/a`, JPEG, generic)).result).toMatch(/^data:image\/jpeg;/);
  expect((await photo(`${API}/a`, new TextEncoder().encode("<html>"), generic)).result).toBeNull();
  expect((await photo(`${API}/a`, JPEG, "text/html")).result).toBeNull();
});

test("a photo on a host that is not trusted is never fetched", async () => {
  const { fetched, result } = await photo("https://elsewhere.test/a.jpg", JPEG, "image/jpeg");
  expect(fetched).toEqual([]);
  expect(result).toBeNull();
});
