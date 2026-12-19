import type { JobsResponse, WorkflowJob, WorkflowJobStep } from '@deploypulse/shared';
import { githubClient, GitHubClient } from './github.client.js';
import { validateRepoParams, validateRunId, validatePaginationParams } from './github.validation.js';
import type { GitHubRawJobsResponse, GitHubRawJob, GitHubRawJobStep } from './github.types.js';

export interface GetWorkflowJobsOptions {
  page?: number | string;
  perPage?: number | string;
}

export class GitHubJobService {
  constructor(private readonly client: GitHubClient = githubClient) {}

  public async getWorkflowJobs(
    owner: string,
    repo: string,
    runIdParam: string | number,
    options?: GetWorkflowJobsOptions
  ): Promise<JobsResponse> {
    validateRepoParams(owner, repo);
    const runId = validateRunId(runIdParam);
    const { page, perPage } = validatePaginationParams(options?.page, options?.perPage);

    const endpoint = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/actions/runs/${runId}/jobs`;
    const response = await this.client.get<GitHubRawJobsResponse>(endpoint, {
      page,
      per_page: perPage
    });

    const rawJobs = response.data.jobs || [];
    const totalCount = response.data.total_count ?? rawJobs.length;

    const jobs: WorkflowJob[] = rawJobs.map((raw: GitHubRawJob) => {
      let durationSeconds: number | null = null;
      if (raw.started_at && raw.completed_at) {
        const start = new Date(raw.started_at).getTime();
        const end = new Date(raw.completed_at).getTime();
        if (!isNaN(start) && !isNaN(end) && end >= start) {
          durationSeconds = Math.floor((end - start) / 1000);
        }
      }

      const steps: WorkflowJobStep[] = (raw.steps || []).map((step: GitHubRawJobStep) => ({
        name: step.name || `Step #${step.number}`,
        status: step.status || 'completed',
        conclusion: step.conclusion ?? null,
        number: step.number,
        startedAt: step.started_at ?? null,
        completedAt: step.completed_at ?? null
      }));

      return {
        id: raw.id,
        runId: raw.run_id || runId,
        name: raw.name || `Job #${raw.id}`,
        status: raw.status || 'completed',
        conclusion: raw.conclusion ?? null,
        startedAt: raw.started_at ?? null,
        completedAt: raw.completed_at ?? null,
        durationSeconds,
        htmlUrl: raw.html_url || `https://github.com/${owner}/${repo}/actions/runs/${runId}/job/${raw.id}`,
        runnerName: raw.runner_name ?? null,
        runnerGroupName: raw.runner_group_name ?? null,
        steps
      };
    });

    return {
      jobs,
      totalCount,
      rateLimit: response.rateLimit
    };
  }
}

export const githubJobService = new GitHubJobService();
