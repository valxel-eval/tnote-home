import { render, screen } from "@testing-library/react";
import { App } from "./App";

describe("App", () => {
  it("renders_heading_and_greeting_without_fetch_or_sign_in", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    render(<App />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1, name: "Tiny Notes" })).toBeInTheDocument();
    expect(screen.getByText("Hello from Tiny Notes")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Sign in" })).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
