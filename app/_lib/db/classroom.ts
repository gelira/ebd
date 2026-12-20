import 'server-only'

import prisma from './prisma'

async function filterClassroomsByUserId({ userId, id }: {
  userId: number
  id?: number
}) {
  return await prisma.classroom.findMany({
    where: {
      AND: [
        { ...(id && { id }) },
        {
          OR: [
            {
              usersClassroom: {
                some: {
                  userId,
                },
              },
            },
            {
              congregation: {
                usersCongregation: {
                  some: {
                    userId,
                  },
                },
              },
            },
          ],
        },
      ]
    },
    include: {
      congregation: true,
    },
    orderBy: {
      name: 'asc',
    },
  })
}

async function getClassroomsByUserId({ userId }: {
  userId: number
}) {
  return await filterClassroomsByUserId({ userId })
}

async function getClassroom({ userId, id }: {
  userId: number
  id: number
}) {
  const results = await filterClassroomsByUserId({ userId, id })

  return results.length > 0 ? results[0] : null
}

async function getClassroomsByCongregationId({ congregationId }: {
  congregationId: number
}) {
  return await prisma.classroom.findMany({
    where: {
      congregationId,
    },
    orderBy: {
      name: 'asc',
    },
  })
}

export default {
  getClassroomsByCongregationId,
  getClassroomsByUserId,
  getClassroom,
} as const

export type ClassroomWithCongregation = Awaited<ReturnType<typeof getClassroom>>