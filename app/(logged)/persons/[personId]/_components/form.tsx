'use client'

import type { Person } from '@/app/_lib/generated/prisma/client'
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  List,
  ListItem,
  ListItemText,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

export default function PersonForm({ person }: { person: Person | null }) {
  const initialCompleteName = person?.completeName ?? ''
  const initialBirthDate = person?.birthDate
    ? new Date(person.birthDate).toISOString().split('T')[0]
    : ''

  const [completeName, setCompleteName] = useState(initialCompleteName)
  const router = useRouter()
  const [birthDate, setBirthDate] = useState(initialBirthDate)
  const [errorMessage, setErrorMessage] = useState('')
  const [possibleDuplicates, setPossibleDuplicates] = useState<
    Pick<Person, 'id' | 'completeName'>[]
  >([])
  const [duplicateDialogOpen, setDuplicateDialogOpen] = useState(false)
  const [pending, startTransition] = useTransition()

  const savePerson = async () => {
    const url = `/api/persons${person?.id ? `/${person.id}` : ''}`
    const method = person?.id ? 'PUT' : 'POST'
    const response = await fetch(url, {
      method,
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify({ completeName, birthDate }),
    })

    if (!response.ok) {
      throw new Error('Failed to save person')
    }

    router.push('/persons')
  }

  const handleSubmit = () => {
    setErrorMessage('')
    startTransition(async () => {
      try {
        if (completeName.trim().length < 2) {
          setErrorMessage('Insira um nome completo')
          return
        }

        const searchParams = new URLSearchParams({ name: completeName })
        const searchResponse = await fetch(`/api/persons?${searchParams}`)

        if (!searchResponse.ok) {
          throw new Error('Failed to search for similar persons')
        }

        const matches: Pick<Person, 'id' | 'completeName'>[] =
          await searchResponse.json()
        const duplicates = matches.filter((match) => match.id !== person?.id)

        if (duplicates.length > 0) {
          setPossibleDuplicates(duplicates)
          setDuplicateDialogOpen(true)
          return
        }

        await savePerson()
      } catch {
        setErrorMessage('Algo deu errado. Tente novamente.')
      }
    })
  }

  const handleConfirmSave = () => {
    setDuplicateDialogOpen(false)
    startTransition(async () => {
      try {
        await savePerson()
      } catch {
        setErrorMessage('Algo deu errado. Tente novamente.')
      }
    })
  }

  const handleCancelDuplicates = () => {
    setCompleteName(initialCompleteName)
    setBirthDate(initialBirthDate)
    setErrorMessage('')
    setPossibleDuplicates([])
    setDuplicateDialogOpen(false)
  }

  return (
    <Stack spacing={3} sx={{ width: '100%' }}>
      <Link href="/persons">
        <Button variant="text" sx={{ alignSelf: 'flex-start' }}>
          Voltar para a lista de pessoas
        </Button>
      </Link>

      <Typography component="h1" variant="h5">
        {person ? 'Editar pessoa' : 'Adicionar pessoa'}
      </Typography>

      <TextField
        label="Nome completo"
        value={completeName}
        disabled={pending || duplicateDialogOpen}
        onChange={(e) => {
          setErrorMessage('')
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
          setBirthDate(e.target.value)
        }}
        slotProps={{ inputLabel: { shrink: true } }}
        fullWidth
      />

      {errorMessage && <Alert severity="error">{errorMessage}</Alert>}

      <Button
        variant="contained"
        color="primary"
        onClick={handleSubmit}
        disabled={pending || duplicateDialogOpen}
        sx={{ alignSelf: 'flex-start' }}
      >
        {pending ? 'Salvando...' : 'Salvar'}
      </Button>

      <Dialog
        open={duplicateDialogOpen}
        onClose={handleCancelDuplicates}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>Possível pessoa duplicada</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Encontramos pessoas com nome semelhante. Talvez você esteja
            cadastrando a mesma pessoa novamente:
          </DialogContentText>
          <List dense>
            {possibleDuplicates.map((duplicate) => (
              <ListItem key={duplicate.id} disablePadding>
                <ListItemText primary={duplicate.completeName} />
              </ListItem>
            ))}
          </List>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCancelDuplicates} disabled={pending}>
            Cancelar
          </Button>
          <Button
            onClick={handleConfirmSave}
            variant="contained"
            disabled={pending}
          >
            {pending ? 'Salvando...' : 'Salvar'}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  )
}