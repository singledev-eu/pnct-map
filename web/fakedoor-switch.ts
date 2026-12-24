/**
 * The fake-door test's switch, build side. One place turns it on: FAKE_DOOR = "1" in wrangler.toml, under
 * [vars] (production) and [env.preview.vars]. The Pages Functions read the same variable at run time, and
 * vite.config.ts compiles it into the page as __FAKE_DOOR__, so the button and the API can't disagree.
 * Off ("0") is the default. The FAKE_DOOR environment variable overrides it for the e2e builds only: the
 * deploy scripts refuse to run with it set (scripts/check_fake_door.mjs).
 */
export type DeployTarget = "production" | "preview";

/** FAKE_DOOR as written in wrangler.toml for a target. Throws unless it is there, exactly once, as "0" or "1". */
export function tomlFakeDoor(toml: string, target: DeployTarget): boolean {
  const header = target === "production" ? "vars" : "env.preview.vars";
  let section = "";
  const values: string[] = [];
  for (const line of toml.split("\n")) {
    const h = /^\s*\[+([^\]]+)\]+/.exec(line);
    if (h) section = h[1].trim();
    const v = /^\s*FAKE_DOOR\s*=\s*"([^"]*)"/.exec(line);
    if (v && section === header) values.push(v[1]);
  }
  if (values.length !== 1 || !/^[01]$/.test(values[0])) throw new Error(`wrangler.toml: [${header}] must set FAKE_DOOR to "0" or "1" exactly once`);
  return values[0] === "1";
}

/** What a build shows. `override`: the FAKE_DOOR environment variable, "" or undefined for none. */
export function fakeDoorOn(toml: string, target: DeployTarget, override: string | undefined): boolean {
  if (!override) return tomlFakeDoor(toml, target);
  if (!/^[01]$/.test(override)) throw new Error('FAKE_DOOR must be "0" or "1"');
  return override === "1";
}
