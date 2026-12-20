'use client'

import type { Person } from '@/app/_lib/generated/prisma/client'
import {
  Alert,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  FormControlLabel,
  List,
  ListItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

type Classroom = {
  id: number
  name: string
}

export default function PersonForm({
  person,
  classroom = null,
}: {
  person: Person | null
  classroom?: Classroom | null
}) {
  const initialCompleteName = person?.completeName ?? ''
  const initialBirthDate = person?.birthDate
    ? new Date(person.birthDate).toISOString().split('T')[0]
    : ''

  const [completeName, setCompleteName] = useState(initialCompleteName)
  const [birthDate, setBirthDate] = useState(initialBirthDate)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [possibleDuplicates, setPossibleDuplicates] = useState<
    Pick<Person, 'id' | 'completeName'>[]
  >([])
  const [enrolledPersonIds, setEnrolledPersonIds] = useState<number[]>([])
  const [enrollmentLookupFailed, setEnrollmentLookupFailed] = useState(false)
  const [selectedDuplicateIds, setSelectedDuplicateIds] = useState<number[]>([])
  const [duplicateDialogOpen, setDuplicateDialogOpen] = useState(false)
  const [pending, startTransition] = useTransition()
  const router = useRouter()
  const isClassMode = person === null && classroom !== null

  const savePerson = async () => {
    const url = `/api/persons${person?.id ? `/${person.id}` : ''}`
    const method = person?.id ? 'PUT' : 'POST'
    const response = await fetch(url, {
      method,
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        completeName,
        birthDate: birthDate || (person ? null : undefined),
      }),
    })

    if (!response.ok) {
      throw new Error('Failed to save person')
    }

    if (person) {
      return person.id
    }

    const createdPerson: Pick<Person, 'id'> = await response.json()
    return createdPerson.id
  }

  const enrollPersons = async (personIdList: number[]) => {
    if (!classroom) {
      throw new Error('Classroom is not available')
    }

    const response = await fetch('/api/enrollments', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        classroomId: classroom.id,
        personIdList,
      }),
    })

    if (!response.ok) {
      throw new Error('Failed to enroll persons')
    }
  }

  const resetForNextPerson = (message: string) => {
    setCompleteName('')
    setBirthDate('')
    setPossibleDuplicates([])
    setEnrolledPersonIds([])
    setEnrollmentLookupFailed(false)
    setSelectedDuplicateIds([])
    setDuplicateDialogOpen(false)
    setErrorMessage('')
    setSuccessMessage(message)
  }

  const saveAndFinish = async (keepFormOpen = false) => {
    let personId: number

    try {
      personId = await savePerson()
    } catch {
      setDuplicateDialogOpen(false)
      setErrorMessage('Não foi possível salvar a pessoa.')
      return
    }

    if (classroom) {
      try {
        await enrollPersons([personId])
      } catch {
        setDuplicateDialogOpen(false)
        setErrorMessage(
          'A pessoa foi salva, mas não foi possível matriculá-la na classe. Tente novamente.'
        )
        return
      }

      if (keepFormOpen) {
        resetForNextPerson('Pessoa adicionada e matriculada com sucesso.')
      } else {
        router.push(`/classroom/${classroom.id}`)
      }

      return
    }

    router.push('/persons')
  }

  const handleSubmit = (keepFormOpen = false) => {
    setErrorMessage('')
    setSuccessMessage('')

    startTransition(async () => {
      if (completeName.trim().length < 2) {
        setErrorMessage('Insira um nome completo')
        return
      }

      try {
        const searchParams = new URLSearchParams({ name: completeName })
        const searchResponse = await fetch(`/api/persons?${searchParams}`)

        if (!searchResponse.ok) {
          setErrorMessage(
            'Não foi possível verificar pessoas com nome semelhante. Nenhum cadastro foi salvo.'
          )
          return
        }

        const matches: Pick<Person, 'id' | 'completeName'>[] =
          await searchResponse.json()
        const duplicates = matches.filter((match) => match.id !== person?.id)

        if (duplicates.length > 0) {
          setPossibleDuplicates(duplicates)
          setSelectedDuplicateIds([])

          if (isClassMode && classroom) {
            setEnrolledPersonIds([])
            setEnrollmentLookupFailed(false)

            try {
              const params = new URLSearchParams({
                classroomId: String(classroom.id),
              })
              const enrollmentResponse = await fetch(
                `/api/enrollments?${params}`
              )

              if (!enrollmentResponse.ok) {
                throw new Error('Failed to check current enrollments')
              }

              const enrolledIds: unknown = await enrollmentResponse.json()

              if (
                !Array.isArray(enrolledIds) ||
                enrolledIds.some(
                  (id) => typeof id !== 'number' || !Number.isInteger(id)
                )
              ) {
                throw new Error('Invalid enrollment response')
              }

              setEnrolledPersonIds(enrolledIds)
            } catch {
              setEnrolledPersonIds([])
              setEnrollmentLookupFailed(true)
            }
          }

          setDuplicateDialogOpen(true)
          return
        }

        await saveAndFinish(keepFormOpen)
      } catch {
        setErrorMessage(
          'Não foi possível verificar pessoas com nome semelhante. Nenhum cadastro foi salvo.'
        )
      }
    })
  }

  const handleConfirmSave = () => {
    setDuplicateDialogOpen(false)
    startTransition(async () => {
      await saveAndFinish(isClassMode)
    })
  }

  const handleEnrollSelected = () => {
    startTransition(async () => {
      try {
        await enrollPersons(selectedDuplicateIds)
        resetForNextPerson('Matrícula realizada com sucesso.')
      } catch {
        setDuplicateDialogOpen(false)
        setErrorMessage(
          'Não foi possível matricular as pessoas selecionadas na classe.'
        )
      }
    })
  }

  const handleCancelDuplicates = () => {
    setCompleteName(initialCompleteName)
    setBirthDate(initialBirthDate)
    setErrorMessage('')
    setSuccessMessage('')
    setPossibleDuplicates([])
    setEnrolledPersonIds([])
    setEnrollmentLookupFailed(false)
    setSelectedDuplicateIds([])
    setDuplicateDialogOpen(false)
  }

  const toggleDuplicateSelection = (id: number, selected: boolean) => {
    setSelectedDuplicateIds((current) =>
      selected
        ? [...current, id]
        : current.filter((selectedId) => selectedId !== id)
    )
  }

  return (
    <Stack spacing={3} sx={{ width: '100%' }}>
      <Link href="/persons">
        <Button variant="text" sx={{ alignSelf: 'flex-start' }}>
          Voltar para a lista de pessoas
        </Button>
      </Link>

      <Typography component="h1" variant="h5">
        {classroom
          ? `Adicionar pessoa e matricular à classe ${classroom.name}`
          : person
            ? 'Editar pessoa'
            : 'Adicionar pessoa'}
      </Typography>

      <TextField
        label="Nome completo"
        value={completeName}
        disabled={pending || duplicateDialogOpen}
        onChange={(e) => {
          setErrorMessage('')
          setSuccessMessage('')
          setCompleteName(e.target.value)
        }}
        fullWidth
      />

      <TextField
        label="Data de nascimento"
        type="date"
        value={birthDate}
        disabled={pending || duplicateDialogOpen}
        onChange={(e) => {
          setErrorMessage('')
          setSuccessMessage('')
          setBirthDate(e.target.value)
        }}
        slotProps={{ inputLabel: { shrink: true } }}
        fullWidth
      />

      {errorMessage && <Alert severity="error">{errorMessage}</Alert>}
      {successMessage && <Alert severity="success">{successMessage}</Alert>}

      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 2 }}>
        <Button
          variant="contained"
          color="primary"
          onClick={() => handleSubmit()}
          disabled={pending || duplicateDialogOpen}
        >
          {pending ? 'Salvando...' : isClassMode ? 'Adicionar' : 'Salvar'}
        </Button>

        {isClassMode && (
          <Button
            variant="outlined"
            color="primary"
            onClick={() => handleSubmit(true)}
            disabled={pending || duplicateDialogOpen}
          >
            Adicionar e Continuar
          </Button>
        )}
      </Stack>

      <Dialog
        open={duplicateDialogOpen}
        onClose={() => {
          if (!pending) {
            handleCancelDuplicates()
          }
        }}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>Possível pessoa duplicada</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Encontramos pessoas com nome semelhante. Talvez você esteja
            cadastrando a mesma pessoa novamente:
          </DialogContentText>
          {isClassMode && enrollmentLookupFailed && (
            <Alert severity="warning" sx={{ mt: 2 }}>
              Não foi possível verificar as matrículas atuais. As opções
              continuam habilitadas; a matrícula será processada normalmente.
            </Alert>
          )}
          <List dense>
            {possibleDuplicates.map((duplicate) => (
              <ListItem key={duplicate.id} disablePadding>
                <FormControlLabel
                  label={`${duplicate.completeName}${
                    enrolledPersonIds.includes(duplicate.id)
                      ? ' (já matriculada na classe)'
                      : ''
                  }`}
                  control={(
                    <Checkbox
                      checked={
                        !enrolledPersonIds.includes(duplicate.id) &&
                        selectedDuplicateIds.includes(duplicate.id)
                      }
                      onChange={(_, checked) =>
                        toggleDuplicateSelection(duplicate.id, checked)
                      }
                      disabled={
                        pending || enrolledPersonIds.includes(duplicate.id)
                      }
                    />
                  )}
                />
              </ListItem>
            ))}
          </List>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCancelDuplicates} disabled={pending}>
            Cancelar
          </Button>
          {isClassMode && (
            <Button
              onClick={handleEnrollSelected}
              disabled={pending || selectedDuplicateIds.length === 0}
            >
              Matricular selecionadas
            </Button>
          )}
          <Button
            onClick={handleConfirmSave}
            variant="contained"
            disabled={pending}
          >
            {pending
              ? 'Salvando...'
              : isClassMode
                ? 'Salvar e matricular'
                : 'Salvar'}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  )
}
