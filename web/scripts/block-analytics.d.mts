import type { BrowserContext, Page } from "@playwright/test";
export const ANALYTICS_URL: RegExp;
export function blockAnalytics(target: BrowserContext | Page): Promise<unknown>;
