import type { Config } from "tailwindcss";
import designConfig from "./replica/design/tailwind.config";

const config: Config = {
  ...designConfig,
  content: [
    "./index.html",
    "./src/**/*.{ts,tsx}",
    "./replica/design/primitives/**/*.{ts,tsx}",
  ],
};

export default config;
