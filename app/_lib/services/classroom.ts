import 'server-only'

import ClassroomDb from '@/app/_lib/db/classroom'
import { parseIntParam } from '@/app/_lib/utils/params'
import { notFound } from 'next/navigation'
import { cache } from 'react'

const getClassroom = cache(ClassroomDb.getClassroom)

export async function requireClassroom({ classroomId, userId }: {
  classroomId: any
  userId: number
}) {
  const parsedId = parseIntParam(classroomId)

  const classroom = await getClassroom({ id: parsedId, userId })

  if (!classroom) {
    notFound()
  }

  return classroom
}