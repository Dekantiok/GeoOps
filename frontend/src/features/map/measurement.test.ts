import { describe, expect, it } from "vitest";
import { fromLonLat } from "ol/proj";

import {
  toUTM32N,
  lengthMeters,
  areaSquareMeters,
  formatDistance,
  formatArea,
} from "./measurement";

describe("toUTM32N", () => {
  it("converts a Web Mercator point to UTM 32N meters", () => {
    // Abuja reference point in Web Mercator.
    const mercator = fromLonLat([7.4913, 9.0579]);
    const [utm] = toUTM32N([mercator]);
    // Phase 5 verified: lng 7.4913, lat 9.0579 -> E ~334180, N ~1001597
    expect(utm[0]).toBeGreaterThan(333000);
    expect(utm[0]).toBeLessThan(335000);
    expect(utm[1]).toBeGreaterThan(1000000);
    expect(utm[1]).toBeLessThan(1003000);
  });
});

describe("lengthMeters", () => {
  it("computes a horizontal 1000 m segment", () => {
    const length = lengthMeters([
      [0, 0],
      [1000, 0],
    ]);
    expect(length).toBeCloseTo(1000, 6);
  });

  it("sums multiple segments", () => {
    const length = lengthMeters([
      [0, 0],
      [300, 400], // 500 m (3-4-5 triangle)
      [300, 900], // 500 m
    ]);
    expect(length).toBeCloseTo(1000, 6);
  });

  it("returns zero for a single point", () => {
    expect(lengthMeters([[0, 0]])).toBe(0);
  });
});

describe("areaSquareMeters", () => {
  it("computes the area of a 100 x 100 m square", () => {
    // Closed ring: first and last vertex identical.
    const area = areaSquareMeters([
      [0, 0],
      [100, 0],
      [100, 100],
      [0, 100],
      [0, 0],
    ]);
    expect(area).toBeCloseTo(10000, 6);
  });

  it("is orientation-independent", () => {
    const cw = areaSquareMeters([
      [0, 0],
      [0, 100],
      [100, 100],
      [100, 0],
      [0, 0],
    ]);
    const ccw = areaSquareMeters([
      [0, 0],
      [100, 0],
      [100, 100],
      [0, 100],
      [0, 0],
    ]);
    expect(cw).toBeCloseTo(ccw, 6);
  });
});

describe("formatDistance", () => {
  it("uses meters below 1000", () => {
    expect(formatDistance(765.5)).toBe("765.5 m");
  });

  it("uses kilometers at or above 1000", () => {
    expect(formatDistance(1234.5)).toBe("1.234 km");
  });
});

describe("formatArea", () => {
  it("uses square meters below 10000", () => {
    expect(formatArea(5000)).toBe("5000.0 m²");
  });

  it("uses hectares between 10000 and 1000000", () => {
    expect(formatArea(25000)).toBe("2.500 ha");
  });

  it("uses square kilometers at or above 1000000", () => {
    expect(formatArea(2500000)).toBe("2.500 km²");
  });
});
