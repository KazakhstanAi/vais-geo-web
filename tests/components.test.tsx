import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { MONITORING_STATUSES } from "../src/api/contracts";
import { StatusBadge } from "../src/components/data";
import { usePrefs } from "../src/state/prefs";

describe("StatusBadge", () => {
  beforeEach(() => usePrefs.setState({ locale: "en" }));
  it.each(MONITORING_STATUSES)("renders %s with icon, text and explanation", (s) => {
    const { container } = render(<StatusBadge status={s} />);
    const el = container.querySelector(".status")!;
    expect(el.querySelector("svg")).not.toBeNull();
    expect(el.textContent?.trim().length).toBeGreaterThan(3);
    expect(el.getAttribute("title")).toBeTruthy();
  });
  it("localises to Russian", () => {
    usePrefs.setState({ locale: "ru" });
    render(<StatusBadge status="flagged_for_review" />);
    expect(screen.getByText("Требует проверки")).toBeInTheDocument();
  });
});
