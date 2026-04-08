import { Octokit } from 'octokit'

export function createGithubClient(accessToken: string) {
  return new Octokit({
    auth: accessToken,
  })
}

export async function createRepository(
  octokit: Octokit,
  name: string,
  description: string
) {
  try {
    const { data } = await octokit.rest.repos.createForAuthenticatedUser({
      name,
      description,
      private: true,
      auto_init: true, // Initialize with README
    })

    return { data, error: null }
  } catch (error: any) {
    return { data: null, error: error.message }
  }
}

export async function createBranch(
  octokit: Octokit,
  owner: string,
  repo: string,
  branchName: string,
  fromBranch: string = 'main'
) {
  try {
    // Get the SHA of the branch we're branching from
    const { data: ref } = await octokit.rest.git.getRef({
      owner,
      repo,
      ref: `heads/${fromBranch}`,
    })

    // Try to create the new branch
    try {
      await octokit.rest.git.createRef({
        owner,
        repo,
        ref: `refs/heads/${branchName}`,
        sha: ref.object.sha,
      })
    } catch (error: any) {
      // If branch already exists, delete it and recreate
      if (error.message.includes('Reference already exists')) {
        await octokit.rest.git.deleteRef({
          owner,
          repo,
          ref: `heads/${branchName}`,
        })

        // Recreate the branch
        await octokit.rest.git.createRef({
          owner,
          repo,
          ref: `refs/heads/${branchName}`,
          sha: ref.object.sha,
        })
      } else {
        throw error
      }
    }

    return { error: null }
  } catch (error: any) {
    return { error: error.message }
  }
}

export async function createOrUpdateFile(
  octokit: Octokit,
  owner: string,
  repo: string,
  path: string,
  content: string,
  message: string,
  branch: string = 'main',
  isNewBranch: boolean = false
) {
  try {
    let sha: string | undefined

    // Skip file existence check for new branches to avoid timing issues
    if (!isNewBranch) {
      try {
        const { data } = await octokit.rest.repos.getContent({
          owner,
          repo,
          path,
          ref: branch,
        })

        if ('sha' in data) {
          sha = data.sha
        }
      } catch (error: any) {
        if (error.status !== 404) throw error
      }
    }

    const result = await octokit.rest.repos.createOrUpdateFileContents({
      owner,
      repo,
      path,
      message,
      content: Buffer.from(content, 'utf8').toString('base64'),
      branch,
      sha,
    })

    return { data: result.data, error: null }
  } catch (error: any) {
    return {
      data: null,
      error: {
        message: error.message,
        status: error.status,
        documentation_url: error.response?.data?.documentation_url,
        github_message: error.response?.data?.message,
        github_errors: error.response?.data?.errors,
        path,
        branch,
        owner,
        repo,
      },
    }
  }
}

export async function createPullRequest(
  octokit: Octokit,
  owner: string,
  repo: string,
  title: string,
  head: string,
  base: string = 'main',
  body?: string
) {
  try {
    const { data } = await octokit.rest.pulls.create({
      owner,
      repo,
      title,
      head,
      base,
      body,
    })

    return { data, error: null }
  } catch (error: any) {
    return { data: null, error: error.message }
  }
}

export async function mergePullRequest(
  octokit: Octokit,
  owner: string,
  repo: string,
  pullNumber: number
) {
  try {
    const { data } = await octokit.rest.pulls.merge({
      owner,
      repo,
      pull_number: pullNumber,
      merge_method: 'squash',
    })

    return { data, error: null }
  } catch (error: any) {
    return { data: null, error: error.message }
  }
}

export async function getRepositoryStructure(
  octokit: Octokit,
  owner: string,
  repo: string,
  path: string = '',
  branch: string = 'main'
) {
  try {
    const { data } = await octokit.rest.repos.getContent({
      owner,
      repo,
      path,
      ref: branch,
    })

    return { data, error: null }
  } catch (error: any) {
    return { data: null, error: error.message }
  }
}

export async function getBranchFiles(
  octokit: Octokit,
  owner: string,
  repo: string,
  filePaths: string[],
  branch: string = 'main'
) {
  try {
    const fileContents = await Promise.all(
      filePaths.map(async (path) => {
        try {
          const { data } = await octokit.rest.repos.getContent({
            owner,
            repo,
            path,
            ref: branch,
          })

          if ('content' in data && data.content) {
            return {
              path,
              content: Buffer.from(data.content, 'base64').toString('utf-8'),
            }
          }
          return { path, content: null }
        } catch {
          return { path, content: null }
        }
      })
    )

    return { data: fileContents.filter(f => f.content !== null), error: null }
  } catch (error: any) {
    return { data: null, error: error.message }
  }
}

export async function initializeNextJsProject(
  octokit: Octokit,
  owner: string,
  repo: string,
  projectName: string
) {
  const fs = await import('fs/promises')
  const path = await import('path')

  const templatesDir = path.join(process.cwd(), 'lib/templates')

  // Read all template files
  const templates = {
    'Dockerfile': await fs.readFile(path.join(templatesDir, 'Dockerfile'), 'utf-8'),
    '.dockerignore': await fs.readFile(path.join(templatesDir, '.dockerignore'), 'utf-8'),
    'next.config.mjs': await fs.readFile(path.join(templatesDir, 'next.config.mjs'), 'utf-8'),
    'package.json': await fs.readFile(path.join(templatesDir, 'package.json'), 'utf-8'),
    'tsconfig.json': await fs.readFile(path.join(templatesDir, 'tsconfig.json'), 'utf-8'),
    'tailwind.config.ts': await fs.readFile(path.join(templatesDir, 'tailwind.config.ts'), 'utf-8'),
    'postcss.config.mjs': await fs.readFile(path.join(templatesDir, 'postcss.config.mjs'), 'utf-8'),
    '.gitignore': await fs.readFile(path.join(templatesDir, '.gitignore'), 'utf-8'),
    'app/layout.tsx': await fs.readFile(path.join(templatesDir, 'app/layout.tsx'), 'utf-8'),
    'app/page.tsx': await fs.readFile(path.join(templatesDir, 'app/page.tsx'), 'utf-8'),
    'app/globals.css': await fs.readFile(path.join(templatesDir, 'app/globals.css'), 'utf-8'),
  }

  // Replace PROJECT_NAME placeholder
  Object.keys(templates).forEach(key => {
    templates[key] = templates[key].replace(/PROJECT_NAME/g, projectName)
  })

  try {
    // Create all files in a single commit
    const results = []
    for (const [filePath, content] of Object.entries(templates)) {
      const result = await createOrUpdateFile(
        octokit,
        owner,
        repo,
        filePath,
        content,
        `Initialize Next.js project with ${filePath}`,
        'main'
      )
      results.push(result)

      if (result.error) {
        console.error(`Error creating ${filePath}:`, result.error)
      }
    }

    return { success: true, results }
  } catch (error: any) {
    return { success: false, error: error.message }
  }
}
