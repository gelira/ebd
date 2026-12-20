import { notFound } from 'next/navigation'

import ClassroomDb from '@/app/_lib/db/classroom'
import PersonDb from '@/app/_lib/db/person'
import TermDb from '@/app/_lib/db/term'
import { requireUser } from '@/app/_lib/services/auth'
import { parseIntParam } from '@/app/_lib/utils/params'

import PersonForm from './_components/form'

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ personId: string }>
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const user = await requireUser()
  const { personId } = await params
  const query = await searchParams
  const newPerson = personId === 'new'
  let classroom: { id: number; name: string } | null = null

  if (newPerson && query.classroomId !== undefined) {
    const currentTerm = await TermDb.getCurrentTerm({
      churchId: user.churchId,
    })

    if (currentTerm) {
      if (typeof query.classroomId !== 'string') {
        notFound()
      }

      if (!/^[1-9]\d*$/.test(query.classroomId)) {
        notFound()
      }

      const classroomId = Number(query.classroomId)

      if (!Number.isSafeInteger(classroomId) || classroomId < 1) {
        notFound()
      }

      const authorizedClassroom = await ClassroomDb.getClassroom({
        id: classroomId,
        userId: user.id,
      })

      if (
        !authorizedClassroom ||
        authorizedClassroom.congregation.churchId !== user.churchId
      ) {
        notFound()
      }

      classroom = {
        id: authorizedClassroom.id,
        name: authorizedClassroom.name,
      }
    }
  }

  const person = await (async () => {
    if (newPerson) {
      return null
    }

    const parsedId = parseIntParam(personId)
    const foundPerson = await PersonDb.getPerson({
      churchId: user.churchId,
      id: parsedId,
    })

    if (!foundPerson) {
      notFound()
    }

    return foundPerson
  })()

  return <PersonForm person={person} classroom={classroom} />
}
