// Вход для агентов по OAuth (#177): таблицы Better Auth — клиенты, согласия, токены и ключи подписи.
// Читает и пишет их сама библиотека, поэтому имена полей — её, менять нельзя. Тот же набор, что в Tonaris.
// Пользователь здесь один — владелец; вход в приложение по паролю эти таблицы не использует (там ursa.sessions).
import { boolean, index, integer, jsonb, text, uniqueIndex } from "drizzle-orm/pg-core";
import { stamp, ursa } from "./pg";

const id = () => text().primaryKey();
const createdAt = () => stamp().notNull().defaultNow();
const updatedAt = () =>
  stamp()
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

export const oauthUsers = ursa.table("oauth_user", {
  id: id(),
  name: text().notNull(),
  email: text().notNull().unique(),
  emailVerified: boolean().notNull().default(false),
  image: text(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

const userId = () => text().references(() => oauthUsers.id, { onDelete: "cascade" });

/** Короткая сессия на время подключения агента: открывается, только если владелец уже вошёл в Урсу. */
export const oauthSessions = ursa.table(
  "oauth_session",
  {
    id: id(),
    userId: userId().notNull(),
    token: text().notNull().unique(),
    expiresAt: stamp().notNull(),
    ipAddress: text(),
    userAgent: text(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index().on(t.userId)],
);

/** Не используется, но без этой таблицы Better Auth не запускается. */
export const oauthAccounts = ursa.table(
  "oauth_account",
  {
    id: id(),
    userId: userId().notNull(),
    accountId: text().notNull(),
    providerId: text().notNull(),
    accessToken: text(),
    refreshToken: text(),
    idToken: text(),
    accessTokenExpiresAt: stamp(),
    refreshTokenExpiresAt: stamp(),
    scope: text(),
    password: text(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index().on(t.userId)],
);

export const oauthVerifications = ursa.table(
  "oauth_verification",
  {
    id: id(),
    identifier: text().notNull(),
    value: text().notNull(),
    expiresAt: stamp().notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index().on(t.identifier)],
);

/** Ключи, которыми подписаны токены агентов. Закрытый ключ лежит зашифрованным (URSA_AUTH_SECRET). */
export const oauthJwks = ursa.table("oauth_jwks", {
  id: id(),
  publicKey: text().notNull(),
  privateKey: text().notNull(),
  alg: text(),
  crv: text(),
  createdAt: createdAt(),
  expiresAt: stamp(),
});

/** Приложения агентов (Claude, ChatGPT, Codex…), которые приходили подключаться. */
export const oauthClients = ursa.table(
  "oauth_client",
  {
    id: id(),
    clientId: text().notNull().unique(),
    clientSecret: text(),
    clientDiscoveryId: text(),
    disabled: boolean().default(false),
    skipConsent: boolean(),
    enableEndSession: boolean(),
    subjectType: text(),
    scopes: text().array(),
    clientCredentialsScopes: text().array(),
    userId: userId(),
    name: text(),
    uri: text(),
    icon: text(),
    contacts: text().array(),
    tos: text(),
    policy: text(),
    softwareId: text(),
    softwareVersion: text(),
    softwareStatement: text(),
    redirectUris: text().array().notNull(),
    postLogoutRedirectUris: text().array(),
    backchannelLogoutUri: text(),
    backchannelLogoutSessionRequired: boolean(),
    tokenEndpointAuthMethod: text(),
    applicationType: text(),
    jwks: text(),
    jwksUri: text(),
    grantTypes: text().array(),
    responseTypes: text().array(),
    // Имя поля библиотеки; само по себе оно превратилось бы в require_p_k_c_e.
    requirePKCE: boolean("require_pkce"),
    dpopBoundAccessTokens: boolean().default(false),
    referenceId: text(),
    metadata: jsonb(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index().on(t.userId)],
);

const clientId = () =>
  text()
    .notNull()
    .references(() => oauthClients.clientId, { onDelete: "cascade" });

/** Для чего выдаются токены: только для /mcp. */
export const oauthResources = ursa.table("oauth_resource", {
  id: id(),
  identifier: text().notNull().unique(),
  name: text().notNull(),
  accessTokenTtl: integer(),
  refreshTokenTtl: integer(),
  signingAlgorithm: text(),
  signingKeyId: text(),
  allowedScopes: text().array(),
  customClaims: jsonb(),
  dpopBoundAccessTokensRequired: boolean().default(false),
  disabled: boolean().default(false),
  policyVersion: integer().default(1),
  metadata: jsonb(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const oauthClientResources = ursa.table(
  "oauth_client_resource",
  {
    id: id(),
    clientId: clientId(),
    resourceId: text()
      .notNull()
      .references(() => oauthResources.identifier, { onDelete: "cascade" }),
    metadata: jsonb(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex().on(t.clientId, t.resourceId), index().on(t.resourceId)],
);

/** Подключение агента = согласие владельца. Права (читать или читать и менять) — в scopes. */
export const oauthConsents = ursa.table(
  "oauth_consent",
  {
    id: id(),
    clientId: clientId(),
    userId: userId(),
    referenceId: text(),
    resources: text().array(),
    requestedUserInfoClaims: text().array(),
    scopes: text().array().notNull(),
    // Наше поле, библиотека его не пишет: когда агент заходил в последний раз.
    lastUsedAt: stamp(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index().on(t.userId), index().on(t.clientId)],
);

export const oauthRefreshTokens = ursa.table(
  "oauth_refresh_token",
  {
    id: id(),
    token: text().notNull().unique(),
    clientId: clientId(),
    sessionId: text().references(() => oauthSessions.id, { onDelete: "set null" }),
    userId: userId().notNull(),
    referenceId: text(),
    authorizationCodeId: text(),
    resources: text().array(),
    requestedUserInfoClaims: text().array(),
    scopes: text().array().notNull(),
    expiresAt: stamp().notNull(),
    revoked: stamp(),
    rotatedAt: stamp(),
    rotationReplayResponse: text(),
    rotationReplayExpiresAt: stamp(),
    authTime: stamp(),
    confirmation: jsonb(),
    createdAt: createdAt(),
  },
  (t) => [
    index().on(t.clientId),
    index().on(t.sessionId),
    index().on(t.userId),
    index().on(t.authorizationCodeId),
  ],
);

export const oauthAccessTokens = ursa.table(
  "oauth_access_token",
  {
    id: id(),
    token: text().unique(),
    clientId: clientId(),
    sessionId: text().references(() => oauthSessions.id, { onDelete: "set null" }),
    userId: userId(),
    referenceId: text(),
    authorizationCodeId: text(),
    resources: text().array(),
    requestedUserInfoClaims: text().array(),
    refreshId: text().references(() => oauthRefreshTokens.id, { onDelete: "cascade" }),
    scopes: text().array().notNull(),
    expiresAt: stamp().notNull(),
    revoked: stamp(),
    confirmation: jsonb(),
    createdAt: createdAt(),
  },
  (t) => [
    index().on(t.clientId),
    index().on(t.sessionId),
    index().on(t.userId),
    index().on(t.authorizationCodeId),
    index().on(t.refreshId),
  ],
);

/** Использованные подписи клиентов (так входит ChatGPT), чтобы ни одну не приняли дважды. */
export const oauthClientAssertions = ursa.table("oauth_client_assertion", {
  id: id(),
  expiresAt: stamp().notNull(),
});
