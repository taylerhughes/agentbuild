import { serve } from 'inngest/next'
import { inngest } from '@/lib/inngest'
import { autonomousTicketAgent } from '@/inngest/functions/autonomous-ticket-agent'
import { provisionProjectBackground } from '@/inngest/functions/provision-project'

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [
    autonomousTicketAgent,
    provisionProjectBackground,
  ],
})
