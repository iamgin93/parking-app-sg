import fp from "fastify-plugin";
import type { FastifyInstance } from "fastify";
import { JobRunner } from "../jobs/job-runner.js";
import { availabilityPollerHandler } from "../jobs/availability-poller.js";
import { rateSyncHandler } from "../jobs/rate-sync.js";
import type { Job } from "bullmq";

declare module "fastify" {
  interface FastifyInstance {
    jobs: JobRunner;
  }
}

async function jobs(fastify: FastifyInstance) {
  const jobRunner = new JobRunner(fastify);

  await jobRunner.registerJob({
    name: "availability-poller",
    handler: async (job: Job) => {
      return availabilityPollerHandler(fastify);
    },
    options: {
      repeat: { every: 5 * 60 * 1000 },
      attempts: 3,
      backoff: { type: "exponential", delay: 60000 },
    },
  });

  await jobRunner.registerJob({
    name: "rate-sync",
    handler: async (job: Job) => {
      return rateSyncHandler(fastify);
    },
    options: {
      repeat: { cron: "0 18 * * *" },
      attempts: 2,
      backoff: { type: "exponential", delay: 600000 },
    },
  });

  fastify.decorate("jobs", jobRunner);

  fastify.addHook("onClose", async (instance) => {
    if (instance.jobs) {
      await instance.jobs.close();
    }
  });
}

export default fp(jobs);
