import 'server-only'

import prisma from './prisma'

async function getEnrollmentsByClassroomAndTerm({ classroomId, termId }: {
  classroomId: number
  termId: number
}) {
  return await prisma.enrollment.findMany({
    where: {
      classroomId,
      termId,
    },
    include: {
      person: true,
    },
    orderBy: {
      person: {
        completeName: 'asc',
      },
    },
  })
}

async function getPersonIdListEnrolledToClassroom({ classroomId, termId }: {
  classroomId: number
  termId: number
}) {
  const enrollments = await prisma.enrollment.findMany({
    where: {
      classroomId,
      termId,
    },
    select: {
      personId: true
    }
  })

  return enrollments.map((e) => e.personId)
}

async function createEnrollments({ termId, churchId, classroomId, personIdList }: {
  termId: number
  churchId: number
  classroomId: number
  personIdList: number[]
}) {
  const enrollmentType = 'STUDENT'

  await prisma.$transaction(async (tx) => {
    await Promise.all(
      personIdList.map(async (personId) => {
        const person = await prisma.person.findFirst({
          where: { id: personId, churchId }
        })

        if (!person) {
          throw new Error('Person not found')
        }

        return await tx.enrollment.upsert({
          where: {
            personId_classroomId_termId: {
              personId,
              classroomId,
              termId,
            }
          },
          update: {
            enrollmentType,
          },
          create: {
            personId,
            classroomId,
            termId,
            enrollmentType,
          },
        })
      })
    )
  })
}

export default {
  getEnrollmentsByClassroomAndTerm,
  getPersonIdListEnrolledToClassroom,
  createEnrollments,
} as const

export type EnrollmentWithPerson = Awaited<ReturnType<typeof getEnrollmentsByClassroomAndTerm>>[number]
