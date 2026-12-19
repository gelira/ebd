import 'server-only'

import { Prisma } from '../generated/prisma/client'
import prisma from './prisma'

export async function dbFilterPersonIdsByName({ name, churchId }: {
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

export async function dbGetPerson({ id, churchId }: {
  id: number
  churchId: number
}) {
  return await prisma.person.findFirst({
    where: { id, churchId },
  })
}

export async function dbGetPersonsWithoutEnrollmentsInClassroom({ churchId, classroomId, termId }: {
  classroomId: number
  churchId: number
  termId: number
}) {
  return await prisma.person.findMany({
    where: {
      churchId,
      enrollments: {
        none: {
          termId,
          classroomId,
        },
      },
    },
    orderBy: { completeName: 'asc' },
  })
}