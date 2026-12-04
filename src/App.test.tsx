import { render, screen } from "@testing-library/react";
import { OpenFeature, OpenFeatureProvider, TypedInMemoryProvider } from "@openfeature/react-sdk";
import { App } from "./App";
import { startFlags } from "./flags";

describe("App", () => {
  it("flag_off_renders_skeleton_without_controls", () => {
    render(
      <OpenFeatureProvider>
        <App />
      </OpenFeatureProvider>,
    );
    expect(screen.getByText("Hello from Tiny Notes")).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("flag_on_renders_notes_page", async () => {
    await startFlags(
      new TypedInMemoryProvider({
        "tnote.tnote-feat-7.add-and-list-notes": {
          variants: { on: true, off: false },
          defaultVariant: "on",
          disabled: false,
        },
      }),
    );
    render(
      <OpenFeatureProvider>
        <App />
      </OpenFeatureProvider>,
    );
    expect(await screen.findByRole("button", { name: "Save" })).toBeInTheDocument();
    await OpenFeature.clearProviders();
  });

  it("renders_heading_and_greeting_without_fetch_or_sign_in", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    render(
      <OpenFeatureProvider>
        <App />
      </OpenFeatureProvider>,
    );
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1, name: "Tiny Notes" })).toBeInTheDocument();
    expect(screen.getByText("Hello from Tiny Notes")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Sign in" })).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
