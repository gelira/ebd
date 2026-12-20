'use client'

import Autocomplete from '@mui/material/Autocomplete'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import TextField from '@mui/material/TextField'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'

type PersonOption = {
  id: number
  completeName: string
}

function isPersonOption(value: unknown): value is PersonOption {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof value.id === 'number' &&
    'completeName' in value &&
    typeof value.completeName === 'string'
  )
}

export default function PersonSelect({ termId, classroomId }: {
  termId?: number
  classroomId: number
}) {
  const [selectedPersons, setSelectedPersons] = useState<PersonOption[]>([])
  const [searchOptions, setSearchOptions] = useState<PersonOption[]>([])
  const [inputValue, setInputValue] = useState('')
  const [loading, setLoading] = useState(false)
  const [searchError, setSearchError] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [pending, startTransition] = useTransition()

  const router = useRouter()
  const personIdList = selectedPersons.map((person) => person.id)

  useEffect(() => {
    const name = inputValue.trim()

    if (!termId || !name) {
      return
    }

    const controller = new AbortController()
    const timeoutId = setTimeout(async () => {
      try {
        const searchParams = new URLSearchParams({
          name,
          classroomId: String(classroomId),
        })
        const response = await fetch(`/api/persons?${searchParams}`, {
          signal: controller.signal,
        })

        if (!response.ok) {
          throw new Error('Failed to search for persons')
        }

        const data: unknown = await response.json()

        if (!Array.isArray(data) || !data.every(isPersonOption)) {
          throw new Error('Invalid persons response')
        }

        setSearchOptions(data)
      } catch {
        if (!controller.signal.aborted) {
          setSearchOptions([])
          setSearchError('Não foi possível buscar pessoas. Tente novamente.')
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }, 500)

    return () => {
      clearTimeout(timeoutId)
      controller.abort()
    }
  }, [classroomId, inputValue, termId])

  const handleClick = () => {
    if (!termId) {
      setErrorMessage('Não há período atual')
      return
    }

    if (personIdList.length === 0) {
      setErrorMessage('Selecione pelo menos uma pessoa')
      return
    }

    startTransition(async () => {
      try {
        const response = await fetch('/api/enrollments', {
          method: 'POST',
          headers: {
            'content-type': 'application/json'
          },
          body: JSON.stringify({
            termId,
            classroomId,
            personIdList
          })
        })

        if (response.ok) {
          return router.push(`/classroom/${classroomId}`)
        }

        const data = await response.json()

        if (data.message) {
          setErrorMessage(data.message)
        } else {
          setErrorMessage('Erro ao matricular')
        }
      } catch {
        setErrorMessage('Erro ao matricular')
      }
    })
  }

  const options = [
    ...selectedPersons,
    ...searchOptions.filter(
      (option) => !selectedPersons.some((person) => person.id === option.id)
    ),
  ]

  return (
    <>
      {termId ? (
        <>
          <p>
            Caso a pessoa não esteja cadastrada, você pode{' '}
            <Link href={`/persons/new?classroomId=${classroomId}`}>
              adicionar e matricular
            </Link>
            .
          </p>

          <Autocomplete
            multiple
            options={options}
            value={selectedPersons}
            inputValue={inputValue}
            filterOptions={(availableOptions) => availableOptions}
            filterSelectedOptions
            loading={loading}
            getOptionLabel={(person) => person.completeName}
            isOptionEqualToValue={(option, value) => option.id === value.id}
            onChange={(_, selected) => {
              setSelectedPersons(selected)
              setErrorMessage('')
            }}
            onInputChange={(_, value) => {
              setInputValue(value)
              setSearchOptions([])
              setSearchError('')
              setLoading(Boolean(termId && value.trim()))
              setErrorMessage('')
            }}
            noOptionsText={
              searchError ||
              (inputValue.trim()
                ? 'Nenhuma pessoa encontrada'
                : 'Digite para buscar pessoas')
            }
            loadingText="Buscando pessoas..."
            renderValue={(selected, getItemProps) =>
              selected.map((person, index) => {
                const { key, ...itemProps } = getItemProps({ index })

                return (
                  <Chip
                    key={key}
                    label={person.completeName}
                    title="Clique para remover"
                    {...itemProps}
                  />
                )
              })
            }
            renderInput={(params) => (
              <TextField
                {...params}
                label="Alunos"
                placeholder="Digite para buscar alunos"
                error={Boolean(searchError)}
                helperText={searchError}
              />
            )}
          />

          {errorMessage && <p className="text-error text-sm font-medium">{errorMessage}</p>}

          <div className="card-actions justify-end mt-3">
            <Button
              variant="contained"
              color="success"
              onClick={handleClick}
              disabled={pending || personIdList.length === 0}
            >
              {pending ? 'Salvando...' : 'Salvar'}
            </Button>
          </div>
        </>
      ) : (
        <p className="text-error text-sm font-medium">Não há período atual</p>
      )}
    </>
  )
}