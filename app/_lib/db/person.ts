import 'server-only'

import { Prisma } from '../generated/prisma/client'
import prisma from './prisma'

async function filterPersonIdsByName({ name, churchId }: {
  name: string
  churchId: number
}) {
  const trimmed = name.trim()

  if (!trimmed) {
    return []
  }

  const matches = await prisma.$queryRaw<{ id: number }[]>(Prisma.sql`
    SELECT id
    FROM "persons"
    WHERE "church_id" = ${churchId}
      AND to_tsvector('simple', public.immutable_unaccent(coalesce("complete_name", '')))
          @@ plainto_tsquery('simple', public.immutable_unaccent(${trimmed}));
  `)

  return matches.map((match) => match.id)
}

async function filterPersonsWithoutEnrollmentsInClassroomByName({
  churchId, classroomId, termId, name = ''
}: {
  churchId: number
  classroomId?: number
  termId?: number
  name?: string
}) {
  const personIds = await filterPersonIdsByName({ churchId, name })

  if (name && personIds.length === 0) {
    return []
  }

  return await prisma.person.findMany({
    where: {
      churchId,
      ...(personIds.length > 0 ? { id: { in: personIds } } : {}),
      ...(classroomId && termId ? {
        enrollments: {
          none: {
            classroomId,
            termId,
          },
        },
      } : {}),
    },
    orderBy: { completeName: 'asc' },
  })
}

async function getPersonsWithoutEnrollmentsInClassroomByName({
  churchId, classroomId, termId, name = ''
}: {
  churchId: number
  classroomId: number
  termId: number
  name?: string
}) {
  return await filterPersonsWithoutEnrollmentsInClassroomByName({
    churchId, name, classroomId, termId
  })
}

async function getPersonsByName({ churchId, name }: {
  churchId: number
  name: string
}) {
  return await filterPersonsWithoutEnrollmentsInClassroomByName({ churchId, name })
}

async function getPersons({ churchId }: {
  churchId: number
}) {
  return await prisma.person.findMany({
    where: { churchId },
    orderBy: { completeName: 'asc' },
  })
}

async function getPerson({ id, churchId }: {
  churchId: number
  id: number
}) {
  return await prisma.person.findFirst({
    where: { id, churchId },
    orderBy: { completeName: 'asc' },
  })
}

export default {
  getPersonsWithoutEnrollmentsInClassroomByName,
  getPersonsByName,
  getPersons,
  getPerson,
} as const
