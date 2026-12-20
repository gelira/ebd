import ClassroomDb from '@/app/_lib/db/classroom'
import EnrollmentDb from '@/app/_lib/db/enrollment'
import TermDb from '@/app/_lib/db/term'
import { getAuthenticatedUser } from '@/app/_lib/services/auth'
import { NextResponse } from 'next/server'
import { z } from 'zod'

const PostSchema = z.object({
  classroomId: z.number().int().positive(),
  personIdList: z.array(z.number().int().positive()).min(1)
})

const GetQuerySchema = z.object({
  classroomId: z.coerce.number().int().positive(),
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

    const { classroomId } = query.data
    const term = await TermDb.getCurrentTerm({
      churchId: user.churchId,
    })

    if (!term) {
      return NextResponse.json(
        { message: 'Term not found' },
        { status: 404 }
      )
    }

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

    const personIdList =
      await EnrollmentDb.getPersonIdListEnrolledToClassroom({
        classroomId,
        termId: term.id,
      })

    return NextResponse.json(personIdList)
  } catch {
    return NextResponse.json(
      { message: 'error to process this request' },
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

    const { classroomId, personIdList } = validation.data

    const term = await TermDb.getCurrentTerm({
      churchId: user.churchId,
    })

    if (!term) {
      return NextResponse.json(
        { message: 'Term not found' },
        { status: 404 }
      )
    }

    const classroom = await ClassroomDb.getClassroom({
      id: classroomId, userId: user.id,
    })
    
    if (!classroom) {
      return NextResponse.json(
        { message: 'Classroom not found' },
        { status: 404 }
      )
    }

    await EnrollmentDb.createEnrollments({
      churchId: user.churchId,
      termId: term.id,
      personIdList,
      classroomId,
    })
  
    return NextResponse.json({}, { status: 200 })

  } catch {
    return NextResponse.json(
      { message: 'error to process this request'},
      { status: 500 }
    )
  }
}