// The live site deploys from master only, after CI passes. Cloudflare Workers Builds also builds
// and deploys every other branch pushed to GitHub. A Workers Build of any branch but master stops
// before anything is built, so nothing from feature branches can be deployed. GitHub CI and local
// builds set no WORKERS_CI and build as before; so does Workers Builds' own master build.

/** Why a build in `env` must not run — a Workers Build of a branch other than `production` — or null. */
export function refusedBuild(env = process.env, production = 'master') {
  const branch = env.WORKERS_CI_BRANCH;
  if (!env.WORKERS_CI || !branch || branch === production) return null;
  return `Refusing a Cloudflare Workers build of branch "${branch}": the site deploys from ${production} only, on a green gate.`;
}
