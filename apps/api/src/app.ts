import { honoLogger } from "@logtape/hono";
import { Hono } from "hono";
import { SIGN_IN_RATE_LIMIT, createAuth } from "./auth/auth";
import { loadAuthSecret } from "./auth/secret";
import { type SetupToken, createSetupToken } from "./auth/setup-token";
import type { Config } from "./config";
import { createApiKeyCipher } from "./crypto/api-key-cipher";
import { loadEncryptionKey } from "./crypto/encryption-key";
import { importsDirOf, openDatabase, uploadsDirOf } from "./db/database";
import { applyMigrations } from "./db/migrate";
import { internalError, notFound } from "./http/errors";
import { createRateLimiter } from "./http/rate-limit";
import { type PublicRoutes, requireSignedIn } from "./http/require-signed-in";
import type { OpenRouterFetch } from "./openrouter/check-api-key";
import { createCardRepository } from "./repositories/cards";
import { createDeckRepository } from "./repositories/decks";
import { createDeletionRepository } from "./repositories/deletions";
import { createHealthRepository } from "./repositories/health";
import { createImageRepository } from "./repositories/images";
import { createImportRepository } from "./repositories/imports";
import { createInviteRepository } from "./repositories/invites";
import { createResetLinkRepository } from "./repositories/reset-links";
import { createReviewRepository } from "./repositories/reviews";
import { createFolderRepository } from "./repositories/folders";
import { createSettingsRepository } from "./repositories/settings";
import { createStatisticsRepository } from "./repositories/statistics";
import { createPlanRepository } from "./repositories/plans";
import { createStudyRepository } from "./repositories/study";
import { createTuningRepository } from "./repositories/tuning";
import { createUserRepository } from "./repositories/user";
import { adminRoutes } from "./routes/admin";
import { authRoutes } from "./routes/auth";
import { cardRoutes, deckCardRoutes } from "./routes/cards";
import { deckRoutes } from "./routes/decks";
import { deletionRoutes } from "./routes/deletions";
import { deckExportRoutes } from "./routes/exports";
import { folderRoutes } from "./routes/folders";
import type { Wait } from "./grader/grade";
import { gradeRoutes } from "./routes/grade";
import { healthRoutes } from "./routes/health";
import { imageRoutes } from "./routes/images";
import { deckImportRoutes, importRoutes } from "./routes/imports";
import { inviteRoutes, resetLinkRoutes } from "./routes/links";
import { meRoutes } from "./routes/me";
import { planRoutes } from "./routes/plans";
import { schemaRoutes } from "./routes/schemas";
import { settingsRoutes } from "./routes/settings";
import { setupRoutes } from "./routes/setup";
import { deckStatisticsRoutes, statisticsRoutes } from "./routes/statistics";
import { reviewRoutes } from "./routes/reviews";
import { studyRoutes } from "./routes/study";
import { tagRoutes } from "./routes/tags";
import { deckTuningRoutes, tuningRoutes } from "./routes/tuning";
import type { Optimizer } from "./scheduling/tuning";
import { readVersion } from "./version";

/**
 * The `/api` requests anyone may make without being signed in. HEAD isn't
 * among them: nothing needs it, so it is denied like any other method.
 */
export const PUBLIC_ROUTES: PublicRoutes = new Set([
  "GET /api/health",
  "GET /api/setup",
  "POST /api/setup",
  "POST /api/auth/sign-in/email",
  "POST /api/auth/sign-out",
  "GET /api/auth/get-session",
  "GET /api/schemas/card-file-v1.json",
  "POST /api/invites/check",
  "POST /api/invites/accept",
  "POST /api/reset-links/check",
  "POST /api/reset-links/use",
]);

/** A limiter of attempts at something that takes the Password, as strict as sign-in's. */
const signInLimiter = () =>
  createRateLimiter({
    max: SIGN_IN_RATE_LIMIT.max,
    windowMs: SIGN_IN_RATE_LIMIT.windowSeconds * 1000,
  });

/**
 * Builds the API: prepares the data directory, opens the database, applies
 * pending migrations, loads the auth secret and the encryption key, then wires repositories into
 * routes. While no User exists it also makes a fresh Setup token, which the
 * server announces. The server and the tests both boot the API through here.
 *
 * `openRouterFetch` is how the API reaches OpenRouter: the real `fetch`
 * unless a test stubs it. `graderWait` is how the Grader waits before a
 * retry: on a timer unless a test fakes it. `tuningOptimizer` is what Tuning
 * fits Parameters with: FSRS's optimizer unless a test stubs it.
 *
 * Only `getLogger` is used inside, so the app logs nothing until the server
 * entry configures LogTape.
 */
export function createApp(
  config: Config,
  {
    openRouterFetch = (input, init) => fetch(input, init),
    graderWait,
    tuningOptimizer,
  }: { openRouterFetch?: OpenRouterFetch; graderWait?: Wait; tuningOptimizer?: Optimizer } = {},
) {
  const database = openDatabase(config.dataDir);
  let appliedMigrations: string[];
  let secret: string;
  let encryptionKey: Buffer;
  try {
    appliedMigrations = applyMigrations(database.db);
    secret = loadAuthSecret(config);
    encryptionKey = loadEncryptionKey(config);
  } catch (error) {
    database.close();
    throw error;
  }

  const health = createHealthRepository(database.db);
  const users = createUserRepository(database.db);
  const settings = createSettingsRepository(database.db, createApiKeyCipher(encryptionKey));
  const decks = createDeckRepository(database.db);
  const folders = createFolderRepository(database.db);
  const cards = createCardRepository(database.db);
  const tuning = createTuningRepository(database.db, { optimizer: tuningOptimizer });
  const reviews = createReviewRepository(database.db, {
    onRated: (userId) => void tuning.afterRating(userId),
  });
  const study = createStudyRepository(database.db);
  const statistics = createStatisticsRepository(database.db);
  const plans = createPlanRepository(database.db);
  const deletions = createDeletionRepository(database.db);
  const images = createImageRepository(database.db, uploadsDirOf(config.dataDir));
  const imports = createImportRepository(
    database.db,
    importsDirOf(config.dataDir),
    uploadsDirOf(config.dataDir),
  );
  const invites = createInviteRepository(database.db);
  const resetLinks = createResetLinkRepository(database.db);
  const auth = createAuth({ db: database.db, config, secret });
  // Checking a link, accepting an Invite and using a Reset link share one limit, sign-in's.
  const linkLimiter = signInLimiter();
  const setupToken: SetupToken | undefined = users.exists() ? undefined : createSetupToken();

  const app = new Hono()
    .use(
      honoLogger({
        category: ["banki", "http"],
        format: "structured-common",
        completionLevel: (c, { status }) =>
          c.req.method === "GET" && c.req.path === "/api/health" && status === 200
            ? "debug"
            : "info",
      }),
    )
    // Also covers `/api` itself.
    .use("/api/*", requireSignedIn({ auth, publicRoutes: PUBLIC_ROUTES }))
    .route(
      "/api/health",
      healthRoutes({
        health,
        build: { version: readVersion(), commit: config.commit, release: config.release },
      }),
    )
    .route("/api/setup", setupRoutes({ auth, users, setupToken, limiter: signInLimiter() }))
    .route("/api/auth", authRoutes({ auth, config }))
    .route("/api/me", meRoutes({ users, limiter: signInLimiter() }))
    .route("/api/invites", inviteRoutes({ auth, invites, limiter: linkLimiter }))
    .route("/api/reset-links", resetLinkRoutes({ auth, resetLinks, limiter: linkLimiter }))
    .route(
      "/api/admin",
      adminRoutes({
        users,
        invites,
        resetLinks,
        config,
        dirs: {
          uploadsDir: uploadsDirOf(config.dataDir),
          importsDir: importsDirOf(config.dataDir),
        },
      }),
    )
    .route("/api/settings", settingsRoutes({ settings, openRouterFetch }))
    .route("/api/statistics", statisticsRoutes({ statistics }))
    .route("/api/tuning", tuningRoutes({ tuning }))
    .route("/api/decks", deckRoutes({ decks }))
    .route("/api/decks", deckCardRoutes({ cards }))
    .route("/api/decks", studyRoutes({ study }))
    .route("/api/decks", deckStatisticsRoutes({ statistics }))
    .route("/api/decks", planRoutes({ plans }))
    .route("/api/decks", deckTuningRoutes({ tuning }))
    .route("/api/decks", deckImportRoutes({ imports }))
    .route("/api/decks", deckExportRoutes({ decks, cards, settings, images, config }))
    .route("/api/imports", importRoutes({ imports }))
    .route("/api/cards", cardRoutes({ cards, reviews, study }))
    .route(
      "/api/cards",
      gradeRoutes({ cards, decks, settings, images, openRouterFetch, wait: graderWait }),
    )
    .route("/api/reviews", reviewRoutes({ study }))
    .route("/api/tags", tagRoutes({ cards }))
    .route("/api/folders", folderRoutes({ folders }))
    .route("/api/deletions", deletionRoutes({ deletions }))
    .route("/api/images", imageRoutes({ images }))
    .route("/api/schemas", schemaRoutes());
  app.notFound(notFound);
  app.onError(internalError);

  return {
    app,
    appliedMigrations,
    setupToken,
    /** Removes every Deletion 30 days old or older; the server runs it at start and hourly. */
    removeExpiredDeletions: (now?: Date) => deletions.removeExpired(now),
    /**
     * Deletes the Images no Card that isn't Removed refers to, and the files in
     * `uploads/` with no Image row, once 24 hours old; run after each Removal sweep.
     */
    sweepImages: (now?: Date) => images.sweep(now),
    /** Removes the Imports never confirmed, with their staged files, once 24 hours old. */
    sweepImports: (now?: Date) => imports.sweep(now),
    /** Deletes the Invites and Reset links that have expired. */
    sweepLinks: (now?: Date) => ({
      invites: invites.sweep(now),
      resetLinks: resetLinks.sweep(now),
    }),
    close: database.close,
  };
}

/** The API's routes, for the web app's typed `hc` client. */
export type AppType = ReturnType<typeof createApp>["app"];
