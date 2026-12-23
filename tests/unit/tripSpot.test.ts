import { test, expect } from "vitest";
import {
  findCountry,
  countryIn,
  resolveCountry,
  tripSpot,
  countryNames,
  // @ts-expect-error The unified workspace's calculations are plain JavaScript.
} from "../../src/unified/domain.js";

test("a country is found by name whatever the case or accents", () => {
  expect(findCountry("japan")[0]).toBe("Japan");
  expect(findCountry("  PORTUGAL ")[0]).toBe("Portugal");
  expect(findCountry("Cote d'Ivoire")[0]).toBe("Côte d'Ivoire");
  expect(findCountry("Atlantis")).toBeUndefined();
});

test("common other names lead to the same country", () => {
  expect(findCountry("USA")[0]).toBe("United States");
  expect(findCountry("UK")[0]).toBe("United Kingdom");
  expect(findCountry("Czech Republic")[0]).toBe("Czechia");
  expect(findCountry("Türkiye")[0]).toBe("Turkey");
  expect(findCountry("Korea")[0]).toBe("South Korea");
});

test("a country is picked out of a longer trip title", () => {
  expect(countryIn("Ludwigsburg, Germany")[0]).toBe("Germany");
  expect(countryIn("Addis Ababa, Ethiopia")[0]).toBe("Ethiopia");
  expect(countryIn("Parents in Taiwan")[0]).toBe("Taiwan");
  expect(countryIn("Spring in Japan 2027")[0]).toBe("Japan");
  expect(countryIn("Weekend hike")).toBeUndefined();
});

test("the longest name wins and part of a word never matches", () => {
  expect(countryIn("Seoul, South Korea")[0]).toBe("South Korea");
  expect(countryIn("Diving in Papua New Guinea")[0]).toBe("Papua New Guinea");
  expect(countryIn("Lagos, Nigeria")[0]).toBe("Nigeria");
  expect(countryIn("Romantic getaway")).toBeUndefined();
  expect(countryIn("Indiana road trip")).toBeUndefined();
});

test("a typed country is stored under its proper name, or refused", () => {
  expect(resolveCountry("usa")).toBe("United States");
  expect(resolveCountry("")).toBe("");
  expect(resolveCountry("   ")).toBe("");
  expect(() => resolveCountry("Narnia")).toThrow("Choose a country");
});

test("a trip is placed by its country, else by its title, and not at all when cleared", () => {
  expect(tripSpot({ name: "Cherry blossoms", country: "Japan" })).toMatchObject(
    { name: "Japan" },
  );
  expect(tripSpot({ name: "Kyoto, Japan" })).toMatchObject({ name: "Japan" });
  expect(tripSpot({ name: "Kyoto, Japan", country: "" })).toBeNull();
  expect(tripSpot({ name: "Somewhere warm" })).toBeNull();
});

test("positions follow the map: longitude + 180 across, 85 minus latitude down", () => {
  const near = (name: string, lon: number, lat: number) => {
    const s = tripSpot({ name: "", country: name });
    expect(Math.abs(s.x - (lon + 180))).toBeLessThan(6);
    expect(Math.abs(s.y - (85 - lat))).toBeLessThan(6);
  };
  near("Taiwan", 121, 23.7);
  near("Germany", 10.4, 51);
  near("Ethiopia", 39.6, 8.6);
  // Mainland, not dragged off by distant territories.
  near("France", 2.5, 46.5);
  near("United States", -98, 39.5);
  near("Portugal", -8, 39.6);
});

test("every country sits inside the drawn map and has a unique name", () => {
  expect(countryNames.length).toBeGreaterThan(200);
  expect(new Set(countryNames).size).toBe(countryNames.length);
  for (const n of countryNames) {
    const s = tripSpot({ name: "", country: n });
    expect(s.x).toBeGreaterThanOrEqual(0);
    expect(s.x).toBeLessThanOrEqual(360);
    expect(s.y).toBeGreaterThanOrEqual(0);
    expect(s.y).toBeLessThanOrEqual(145);
  }
});
