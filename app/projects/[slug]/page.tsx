import { redirect } from 'next/navigation'

interface ProjectOverviewPageProps {
  params: {
    slug: string
  }
}

export default async function ProjectOverviewPage({ params }: ProjectOverviewPageProps) {
  // Redirect to backlog page (default view)
  redirect(`/projects/${params.slug}/backlog`)
}
