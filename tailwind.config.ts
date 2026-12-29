import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: { extend: { colors: { ink: "#2A1B17", cream: "#F6EFE4", olive: "#59634A", gold: "#C18A42", clay: "#A64F35", "clay-light": "#D9A17E" }, fontFamily: { display: ["Georgia", "serif"] } } },
  plugins: [],
};
export default config;
