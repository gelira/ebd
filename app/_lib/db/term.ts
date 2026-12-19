import 'server-only'

import prisma from './prisma'

async function getCurrentTerm({ churchId }: {
  churchId: number
}) {
  return await prisma.term.findFirst({
    where: {
      churchId,
      completed: false,
    },
    orderBy: [
      { year: 'desc' },
      { termName: 'desc' },
    ],
  })
}

export default {
  getCurrentTerm,
} as const
