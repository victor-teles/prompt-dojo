import { fetchRequestHandler } from '@trpc/server/adapters/fetch'
import { appRouter } from '@prompt-dojo/api/routers/index'
import { createContext } from '@prompt-dojo/api/context'
import { createFileRoute } from '@tanstack/react-router'

function handler({ request }: { request: Request }) {
  return fetchRequestHandler({
    req: request,
    router: appRouter,
    createContext,
    endpoint: '/api/trpc',
  })
}

export const Route = createFileRoute('/api/trpc/$')({
  server: {
    handlers: {
      GET: handler,
      POST: handler,
    },
  },
})
