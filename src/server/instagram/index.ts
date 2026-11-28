import "server-only";
import { capabilities } from "../capabilities";
import { db } from "../db";
import { env } from "../env";
import { recordCall } from "../observability/calls";
import { DbCacheStore } from "./cache";
import { HikerProvider } from "./hiker";
import { SampleProvider, type InstagramProvider } from "./provider";
import { SAMPLE_OWN_ACCOUNTS } from "./sample-data";

const sample = new SampleProvider();
const live: InstagramProvider | null =
  capabilities.instagram === "hiker" && env.HIKERAPI_KEY
    ? new HikerProvider(env.HIKERAPI_KEY, new DbCacheStore(db), recordCall)
    : null;

export function isSampleHandle(username: string): boolean {
  return (SAMPLE_OWN_ACCOUNTS as readonly string[]).includes(username);
}

/**
 * The provider for a user's own handle: bundled sample accounts always come
 * from sample data (so the demo behaves the same with or without keys);
 * any other handle needs the live provider, or null when no key is set.
 */
export function providerForHandle(username: string): InstagramProvider | null {
  return isSampleHandle(username) ? sample : live;
}

/** Everything about an account (its competitors too) comes from one source. */
export function providerForSource(source: "sample" | "hiker"): InstagramProvider | null {
  return source === "sample" ? sample : live;
}

export { SAMPLE_OWN_ACCOUNTS };
