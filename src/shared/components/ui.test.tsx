import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { Field } from "./ui";

it("keeps select labels independent of option values and separates help text", () => {
  render(
    <Field label="Register" hint="Choose the counter you are using.">
      <select>
        <option>Main counter</option>
      </select>
    </Field>,
  );
  const control = screen.getByLabelText("Register", { exact: true });
  expect(control).toHaveAccessibleName("Register");
  expect(control).toHaveAccessibleDescription(
    "Choose the counter you are using.",
  );
});
