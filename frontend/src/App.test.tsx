import { render, screen } from "@testing-library/react";
import App from "./App";

describe("App", () => {
  it("renders the Gatherly platform heading", () => {
    render(<App />);
    expect(screen.getByRole("heading", { name: /gatherly/i })).toBeInTheDocument();
  });
});
