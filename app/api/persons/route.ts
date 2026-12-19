import ClassroomDb from '@/app/_lib/db/classroom'
import PersonDb from '@/app/_lib/db/person'
import prisma from '@/app/_lib/db/prisma'
import { getAuthenticatedUser } from '@/app/_lib/services/auth'
import { parseDateString } from '@/app/_lib/utils/date'
import { NextResponse } from 'next/server'
import { z } from 'zod'

const GetQuerySchema = z.object({
  name: z.string().trim().min(1),
  classroomId: z.coerce.number().int().positive().optional(),
  termId: z.coerce.number().int().positive().optional(),
}).refine(
  ({ classroomId, termId }) =>
    !classroomId === !termId,
  { message: 'classroomId and termId must be provided together' }
)

const PostSchema = z.object({
  completeName: z.string(),
  birthDate: z.iso.date().optional()
})

export async function GET(request: Request) {
  try {
    const user = await getAuthenticatedUser()

    if (!user) {
      return NextResponse.json({}, { status: 401 })
    }

    const query = GetQuerySchema.safeParse(
      Object.fromEntries(new URL(request.url).searchParams)
    )

    if (!query.success) {
      return NextResponse.json(
        z.treeifyError(query.error),
        { status: 400 }
      )
    }

    const { name, classroomId, termId } = query.data

    let persons

    if (classroomId && termId) {
      const classroom = await ClassroomDb.getClassroom({
        id: classroomId,
        userId: user.id,
      })

      if (!classroom) {
        return NextResponse.json(
          { message: 'Classroom not found' },
          { status: 404 }
        )
      }

      const term = await prisma.term.findFirst({
        where: {
          id: termId,
          churchId: user.churchId,
          completed: false,
        },
      })

      if (!term) {
        return NextResponse.json(
          { message: 'Term not found' },
          { status: 404 }
        )
      }

      persons = await PersonDb.getPersonsWithoutEnrollmentsInClassroomByName({
        name,
        classroomId,
        termId,
        churchId: user.churchId,
      })
    } else {
      persons = await PersonDb.getPersonsByName({
        name,
        churchId: user.churchId,
      })
    }

    return NextResponse.json(persons)

  } catch {
    return NextResponse.json(
      { message: 'error to process this request'},
      { status: 500 }
    )
  }
}

export async function POST(request: Request) {
  try {
    const user = await getAuthenticatedUser()

    if (!user) {
      return NextResponse.json({}, { status: 401 })
    }

    const body = await request.json()

    const validation = PostSchema.safeParse(body)

    if (!validation.success) {
      return NextResponse.json(
        z.treeifyError(validation.error),
        { status: 400 }
      )
    }

    const { completeName, birthDate } = validation.data

    const person = await prisma.person.create({
      data: {
        completeName,
        birthDate: birthDate ? parseDateString(birthDate) : null,
        churchId: user.churchId,
      },
    })

    return NextResponse.json(person, { status: 201 })

  } catch {
    return NextResponse.json(
      { message: 'error to process this request'},
      { status: 500 }
    )
  }
}