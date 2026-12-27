import type { NextConfig } from "next";
const config: NextConfig = {
  poweredByHeader: false,
  async redirects() {
    return Object.entries({
      dashboard: "home",
      steps: "train",
      foodtracker: "meals",
      water: "water",
      bmi: "progress",
      profile: "profile",
      formchecker: "train",
      "auth/login": "login",
      "auth/register": "register",
      "auth/forgot": "forgot",
      "auth/verification": "login",
    }).map(([path, view]) => ({
      source: "/" + path,
      destination: "/?open=" + view,
      permanent: false,
    }));
  },
};
export default config;
