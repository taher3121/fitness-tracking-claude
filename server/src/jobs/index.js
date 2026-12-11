import cron from "node-cron";
import { expireMemberships } from "./expire-memberships.js";

/**
 * Scheduled jobs. Every job must be idempotent: it also runs once at boot (to catch up
 * after downtime), and could run on more than one instance.
 * Expiry runs hourly, not daily, so each gym flips soon after ITS local midnight.
 */
export const JOBS = [{ name: "expire-memberships", schedule: "5 * * * *", run: expireMemberships }];

/** Starts the jobs unless JOBS_ENABLED is false. Returns { stop }. */
export function startJobs({ db, env, logger = console }) {
  if (!env.JOBS_ENABLED) {
    logger.log("Scheduled jobs are off (JOBS_ENABLED=false)");
    return { stop() {} };
  }

  const runJob = async (job) => {
    try {
      const changed = await job.run(db);
      if (changed) logger.log(`[job] ${job.name}: ${changed} updated`);
    } catch (err) {
      logger.error(`[job] ${job.name} failed`, err);
    }
  };

  const tasks = JOBS.map((job) =>
    cron.schedule(job.schedule, () => runJob(job), { name: job.name, noOverlap: true }),
  );
  for (const job of JOBS) runJob(job);

  return {
    stop() {
      for (const task of tasks) task.stop();
    },
  };
}
