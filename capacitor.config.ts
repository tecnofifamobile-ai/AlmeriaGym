import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "org.cdstellamaris.acro",
  appName: "planificador-acro",
  webDir: "public",
  android: { path: "mobile/android" },
  ios: { path: "mobile/ios" },
  server: {
    url: "https://almeriagym.example.invalid",
    cleartext: true,
  },
};

export default config;
