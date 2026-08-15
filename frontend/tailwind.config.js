/** @type {import('tailwindcss').Config} */

// Every semantic color reads a CSS variable defined in index.css. Channels are
// space-separated RGB so `<alpha-value>` opacity modifiers (text-ink/70,
// ring-ink/40) keep working. Theme flips by toggling `.dark` on <html>.
const token = (name) => `rgb(var(--${name}) / <alpha-value>)`;

// Each governance signal is a triple: DEFAULT is text weight, `bg` is the wash
// behind it, `dot` is the mid-tone the small status dots need to register.
const signal = (name) => ({
  DEFAULT: token(name),
  bg: token(`${name}-bg`),
  dot: token(`${name}-dot`)
});

export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        // Figtree for running text, Caprasimo for the few display moments
        // (wordmark, empty-state headline). Both load from index.html and
        // degrade to the system stack when the network is unavailable.
        sans: [
          "Figtree",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "sans-serif"
        ],
        display: ["Caprasimo", "Georgia", "ui-serif", "serif"],
        mono: [
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "Consolas",
          "monospace"
        ]
      },
      colors: {
        bg: token("bg"),
        surface: token("surface"),
        card: token("card"),
        raised: token("raised"),
        line: token("line"),
        "line-strong": token("line-strong"),
        ink: token("ink"),
        muted: token("muted"),
        faint: token("faint"),
        accent: {
          DEFAULT: token("accent"),
          hover: token("accent-hover")
        },
        "on-accent": token("on-accent"),
        grounded: signal("grounded"),
        external: signal("external"),
        held: signal("held"),
        blocked: signal("blocked")
      }
    }
  },
  plugins: []
};
