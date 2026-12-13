/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as access from "../access.js";
import type * as analytics from "../analytics.js";
import type * as attendance from "../attendance.js";
import type * as audit from "../audit.js";
import type * as capture from "../capture.js";
import type * as careers from "../careers.js";
import type * as classification from "../classification.js";
import type * as cohort from "../cohort.js";
import type * as constants from "../constants.js";
import type * as crons from "../crons.js";
import type * as csv from "../csv.js";
import type * as dataSources from "../dataSources.js";
import type * as demoForms from "../demoForms.js";
import type * as employability from "../employability.js";
import type * as feeds from "../feeds.js";
import type * as findings from "../findings.js";
import type * as forms from "../forms.js";
import type * as housekeeping from "../housekeeping.js";
import type * as http from "../http.js";
import type * as inbox from "../inbox.js";
import type * as indicators from "../indicators.js";
import type * as ingest from "../ingest.js";
import type * as issues from "../issues.js";
import type * as journey from "../journey.js";
import type * as mentorship from "../mentorship.js";
import type * as migrations from "../migrations.js";
import type * as privacy from "../privacy.js";
import type * as pulse from "../pulse.js";
import type * as reports from "../reports.js";
import type * as residence from "../residence.js";
import type * as search from "../search.js";
import type * as seed from "../seed.js";
import type * as seedDesks from "../seedDesks.js";
import type * as seedSources from "../seedSources.js";
import type * as session from "../session.js";
import type * as severity from "../severity.js";
import type * as sourceState from "../sourceState.js";
import type * as states from "../states.js";
import type * as studentLife from "../studentLife.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  access: typeof access;
  analytics: typeof analytics;
  attendance: typeof attendance;
  audit: typeof audit;
  capture: typeof capture;
  careers: typeof careers;
  classification: typeof classification;
  cohort: typeof cohort;
  constants: typeof constants;
  crons: typeof crons;
  csv: typeof csv;
  dataSources: typeof dataSources;
  demoForms: typeof demoForms;
  employability: typeof employability;
  feeds: typeof feeds;
  findings: typeof findings;
  forms: typeof forms;
  housekeeping: typeof housekeeping;
  http: typeof http;
  inbox: typeof inbox;
  indicators: typeof indicators;
  ingest: typeof ingest;
  issues: typeof issues;
  journey: typeof journey;
  mentorship: typeof mentorship;
  migrations: typeof migrations;
  privacy: typeof privacy;
  pulse: typeof pulse;
  reports: typeof reports;
  residence: typeof residence;
  search: typeof search;
  seed: typeof seed;
  seedDesks: typeof seedDesks;
  seedSources: typeof seedSources;
  session: typeof session;
  severity: typeof severity;
  sourceState: typeof sourceState;
  states: typeof states;
  studentLife: typeof studentLife;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
