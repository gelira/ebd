import { notFound } from 'next/navigation'

import PersonDb from '@/app/_lib/db/person'
import { requireUser } from '@/app/_lib/services/auth'
import { parseIntParam } from '@/app/_lib/utils/params'

import PersonForm from './_components/form'

export default async function Page({ params }: {
  params: Promise<{ personId: string }> }
) {
  const user = await requireUser()
  
  const { personId } = await params

  const newPerson = personId === 'new'

  const person = await (async () => {
    if (newPerson) {
      return null
    }

    const parsedId = parseIntParam(personId)

    const person = await PersonDb.getPerson({
      churchId: user.churchId,
      id: parsedId,
    })

    if (!person) {
      notFound()
    }

    return person
  })()

  return (
    <PersonForm person={person} />
  )
}