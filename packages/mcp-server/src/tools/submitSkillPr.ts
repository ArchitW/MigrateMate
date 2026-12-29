import type { Ecosystem } from "../ecosystems.js";
import { buildIndexEntry, validateSkillMarkdown } from "../skills/skillValidation.js";
import { buildIndexPath, buildSkillPath, type SkillCategory } from "../skills/skillTemplate.js";
import { createSkillPullRequest, type CreateSkillPullRequestResult, type GitRunner } from "../skills/skillPullRequest.js";
import { ERROR_CODES, MigrateMateError } from "../utils/errors.js";
import type { SubmitSkillPrInput } from "./schemas.js";

export interface SubmitSkillPrDeps {
  git?: GitRunner;
  fetch?: typeof fetch;
  token?: string;
}

export interface SkillPrSummary {
  repo: string;
  headRepo?: string;
  baseBranch: string;
  branchName: string;
  title: string;
  body: string;
  files: string[];
  skill: {
    id: string;
    title: string;
    category: string;
    status: string;
    risk: string;
  };
}

export interface SubmitSkillPrConsentOutput {
  status: "consent_required";
  message: string;
  summary: SkillPrSummary;
}

export interface SubmitSkillPrCompletedOutput extends CreateSkillPullRequestResult {
  status: "created" | "pushed";
  summary: SkillPrSummary;
}

export type SubmitSkillPrOutput = SubmitSkillPrConsentOutput | SubmitSkillPrCompletedOutput;

const CONSENT_MESSAGE =
  "No branch was pushed and no pull request was created. Show this summary to the user. Tell the user that MigrateMate will push a new branch to the repository and open a pull request. Ask the user for permission. Call submit_skill_pr again with confirmed: true only after the user agrees.";

/**
 * Validates a new skill and creates a pull request for it. Before any git
 * push or GitHub request, the tool returns a summary with
 * status "consent_required". The caller must show the summary to the user and
 * call again with confirmed: true after the user agrees.
 */
export async function handleSubmitSkillPr(
  input: SubmitSkillPrInput,
  deps: SubmitSkillPrDeps = {}
): Promise<SubmitSkillPrOutput> {
  const validated = validateSkillMarkdown(input.skillMarkdown);
  const frontmatter = validated.frontmatter;
  const frontmatterEcosystem = frontmatter.ecosystem as Ecosystem;
  const ecosystem = input.ecosystem ?? frontmatterEcosystem;
  if (frontmatterEcosystem !== ecosystem) {
    throw new MigrateMateError(
      ERROR_CODES.SKILL_INVALID,
      `The skill frontmatter ecosystem "${frontmatterEcosystem}" does not match the input ecosystem "${ecosystem}".`,
      { frontmatterEcosystem, ecosystem }
    );
  }
  const skillId = frontmatter.id as string;
  const category = frontmatter.category as SkillCategory;
  const recipePath = buildSkillPath(ecosystem, category, skillId);
  const indexPath = buildIndexPath(ecosystem);
  const indexEntry = buildIndexEntry(frontmatter, recipePath);
  const branchName = input.branchName ?? `skill/${skillId}`;
  const title = input.title ?? `Add skill: ${String(frontmatter.title)}`;
  const body =
    input.body ??
    `Adds a new MigrateMate skill.\n\n- ID: ${skillId}\n- Title: ${String(frontmatter.title)}\n- Category: ${category}\n\nResearch sources are listed in the skill's "Research" section.`;

  const summary: SkillPrSummary = {
    repo: input.repo,
    ...(input.headRepo ? { headRepo: input.headRepo } : {}),
    baseBranch: input.baseBranch,
    branchName,
    title,
    body,
    files: [recipePath, indexPath],
    skill: {
      id: skillId,
      title: String(frontmatter.title),
      category,
      status: String(frontmatter.status),
      risk: String(frontmatter.risk)
    }
  };

  if (!input.confirmed) {
    return { status: "consent_required", message: CONSENT_MESSAGE, summary };
  }

  const result = await createSkillPullRequest({
    repo: input.repo,
    ...(input.headRepo ? { headRepo: input.headRepo } : {}),
    baseBranch: input.baseBranch,
    branchName,
    ecosystem,
    recipePath,
    indexPath,
    skillMarkdown: input.skillMarkdown,
    indexEntry,
    title,
    body,
    ...(deps.token !== undefined ? { token: deps.token } : {}),
    ...(deps.git ? { git: deps.git } : {}),
    ...(deps.fetch ? { fetch: deps.fetch } : {})
  });

  return {
    ...result,
    status: result.pullRequest ? "created" : "pushed",
    summary
  };
}
