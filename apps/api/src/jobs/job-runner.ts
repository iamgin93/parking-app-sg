import { Queue, Worker, Job, QueueEvents } from "bullmq";
import type { FastifyInstance } from "fastify";
import type { Redis } from "ioredis";
import RedisConstructor from "ioredis";

interface JobConfig {
  name: string;
  handler: (job: Job) => Promise<Record<string, unknown>>;
  options?: {
    repeat?: { cron?: string; every?: number };
    attempts?: number;
    backoff?: { type: string; delay: number };
  };
}

interface JobStatusInfo {
  lastRun: string | null;
  lastStatus: "success" | "failed" | null;
  nextRun: string | null;
  consecutiveFailures: number;
}

export class JobRunner {
  private queues: Map<string, Queue> = new Map();
  private workers: Map<string, Worker> = new Map();
  private queueEvents: Map<string, QueueEvents> = new Map();
  private redisUrl: string;
  private statusRedis: Redis;

  constructor(private fastify: FastifyInstance) {
    this.redisUrl = process.env.REDIS_URL || "redis://localhost:6379";
    this.statusRedis = fastify.cache.client as Redis;
  }

  private createConnection(): Redis {
    return new RedisConstructor(this.redisUrl, {
      maxRetriesPerRequest: null,
      enableReadyCheck: false,
    });
  }

  public getQueue(name: string): Queue | undefined {
    return this.queues.get(name);
  }

  public async registerJob(config: JobConfig): Promise<void> {
    const { name, handler, options } = config;

    const queue = new Queue(name, { connection: this.createConnection() });
    this.queues.set(name, queue);

    const queueEvents = new QueueEvents(name, { connection: this.createConnection() });
    this.queueEvents.set(name, queueEvents);

    const worker = new Worker(
      name,
      async (job: Job) => {
        this.fastify.log.info({ job: name, runId: job.id }, "Starting job");
        const startTime = Date.now();

        try {
          const result = await handler(job);
          const latencyMs = Date.now() - startTime;
          this.fastify.log.info({
            job: name,
            runId: job.id,
            status: "completed",
            latencyMs,
            details: result,
          }, "Job completed");

          await this.statusRedis.set(`ps:job:${name}:consecutiveFailures`, "0");
          return result;
        } catch (error: any) {
          const latencyMs = Date.now() - startTime;
          this.fastify.log.error({
            job: name,
            runId: job.id,
            status: "failed",
            latencyMs,
            error: error?.message,
          }, "Job failed");

          const current = parseInt(await this.statusRedis.get(`ps:job:${name}:consecutiveFailures`) || "0", 10);
          await this.statusRedis.set(`ps:job:${name}:consecutiveFailures`, String(current + 1));
          throw error;
        }
      },
      {
        connection: this.createConnection(),
        ...(options?.attempts != null && { attempts: options.attempts }),
        ...(options?.backoff != null && { backoff: options.backoff }),
      }
    );

    worker.on("failed", (job, err) => {
      this.fastify.log.error({ job: name, jobId: job?.id, error: err.message }, "Worker job failed");
    });

    this.workers.set(name, worker);

    if (options?.repeat) {
      await queue.add(name, {}, { repeat: options.repeat });
    }
  }

  public async getJobStatus(jobName: string): Promise<JobStatusInfo> {
    const queue = this.queues.get(jobName);
    if (!queue) {
      return { lastRun: null, lastStatus: null, nextRun: null, consecutiveFailures: 0 };
    }

    const failedJobs = await queue.getFailed();
    const completedJobs = await queue.getCompleted();

    const lastCompleted = completedJobs[0];
    const lastFailed = failedJobs[0];

    const lastCompletedTime = lastCompleted?.finishedOn ?? null;
    const lastFailedTime = lastFailed?.finishedOn ?? null;

    const lastRun = Math.max(lastCompletedTime ?? 0, lastFailedTime ?? 0) || null;
    const lastStatus = lastFailedTime && (!lastCompletedTime || lastFailedTime > lastCompletedTime)
      ? "failed"
      : lastCompletedTime ? "success" : null;

    const repeatableJobs = await queue.getRepeatableJobs();
    const nextRun = repeatableJobs[0]?.next ?? null;

    const consecutiveFailures = parseInt(
      await this.statusRedis.get(`ps:job:${jobName}:consecutiveFailures`) || "0",
      10
    );

    return {
      lastRun: lastRun ? new Date(lastRun).toISOString() : null,
      lastStatus,
      nextRun,
      consecutiveFailures,
    };
  }

  public async close(): Promise<void> {
    const closePromises: Promise<void>[] = [];

    for (const worker of this.workers.values()) {
      closePromises.push(worker.close());
    }
    for (const queue of this.queues.values()) {
      closePromises.push(queue.close());
    }
    for (const qe of this.queueEvents.values()) {
      closePromises.push(qe.close());
    }

    await Promise.all(closePromises);
  }
}
