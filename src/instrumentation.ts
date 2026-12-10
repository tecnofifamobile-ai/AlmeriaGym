import { serverConfig } from "@/config/unifiedConfig";

export async function register() {
  if (serverConfig.runtime.nextRuntime === "nodejs") {
    await import("@/config/observabilidad/sentry.server.config");
  }

  if (serverConfig.runtime.nextRuntime === "edge") {
    await import("@/config/observabilidad/sentry.edge.config");
  }
}
