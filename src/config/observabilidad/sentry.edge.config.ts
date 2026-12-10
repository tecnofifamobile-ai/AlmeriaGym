import * as Sentry from "@sentry/nextjs";

import { serverConfig } from "@/config/unifiedConfig";

Sentry.init({
  dsn: serverConfig.sentry.dsn,
  enabled: Boolean(serverConfig.sentry.dsn),
});
