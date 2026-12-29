import type { Config } from "tailwindcss";
const config: Config = { content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"], theme: { extend: { colors: { ink: "#171714", cream: "#F7F4EC", olive: "#68704B", gold: "#C7A56A" }, fontFamily: { display: ["Georgia", "serif"] } } }, plugins: [] };
export default config;
