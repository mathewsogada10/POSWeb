import { Field } from "../components/ui";
import { useTheme } from "./ThemeContext";

export function AppearanceSettings() {
  const { theme, setTheme, error } = useTheme();
  return (
    <div className="appearance-settings">
      <Field
        label="Appearance"
        hint="Saved on this browser. Applies to sign-in and every workspace page."
      >
        <select
          value={theme}
          onChange={(event) => {
            const value = event.target.value;
            if (value === "light" || value === "dark") setTheme(value);
          }}
        >
          <option value="light">Light mode</option>
          <option value="dark">Dark mode</option>
        </select>
      </Field>
      {error && (
        <div role="alert" className="notice error">
          {error}
        </div>
      )}
    </div>
  );
}
