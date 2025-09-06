import React, { useRef, useState } from 'react'

export default function App() {
  const [type, setType] = useState('pokemon') // 'pokemon' | 'uefa'
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const fileRef = useRef(null)

  const triggerPick = () => fileRef.current?.click()

  async function onFile(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setError(''); setResult(null); setLoading(true)

    const reader = new FileReader()
    reader.onloadend = async () => {
      try {
        const res = await fetch('/api/scan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ kind: type, imageBase64: reader.result })
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data.error || 'Scan failed')
        setResult(data)
      } catch (err) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }
    reader.readAsDataURL(file)
  }

  async function manual(e) {
    e.preventDefault()
    const name = new FormData(e.currentTarget).get('name')?.toString().trim()
    if (!name) return
    setError(''); setResult(null); setLoading(true)
    try {
      const res = await fetch('/api/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: type, manualName: name })
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Lookup failed')
      setResult(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen p-6 flex items-center justify-center">
      <div className="w-full max-w-xl rounded-3xl bg-white/70 backdrop-blur-md shadow-glass p-6 border border-white">
        <header className="text-center">
          <h1 className="text-3xl font-extrabold text-neutral-800">PokéScan Ultimate</h1>
          <p className="text-sm text-neutral-600 mt-1">Scan cards and get price estimates. Works for Pokémon & UEFA Euro 2024.</p>
        </header>

        <div className="mt-5 grid grid-cols-2 gap-2 rounded-xl bg-neutral-100 p-1">
          <button
            onClick={() => setType('pokemon')}
            className={(type==='pokemon'?'bg-amber-500 text-white':'bg-transparent text-neutral-700') + ' rounded-lg py-2 font-medium transition'}>
            🃏 Pokémon
          </button>
          <button
            onClick={() => setType('uefa')}
            className={(type==='uefa'?'bg-emerald-600 text-white':'bg-transparent text-neutral-700') + ' rounded-lg py-2 font-medium transition'}>
            ⚽ UEFA 2024
          </button>
        </div>

        <div className="mt-6 grid gap-3">
          <button
            onClick={triggerPick}
            className="w-full rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white font-semibold py-3 transition active:scale-[.99]">
            {loading ? 'Scanning…' : '📷 Take/Upload Photo'}
          </button>
          <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={onFile} />

          <div className="relative my-2">
            <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-dashed border-neutral-300"></div></div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="px-3 bg-white/70">or</span>
            </div>
          </div>

          <form onSubmit={manual} className="flex gap-2">
            <input name="name" placeholder={type==='pokemon' ? 'e.g., Pikachu V 043/185' : 'e.g., Jude Bellingham Euro 2024 Panini'}
              className="flex-1 rounded-lg border border-neutral-300 px-3 py-2 outline-none focus:ring-2 focus:ring-neutral-800"/>
            <button className="rounded-lg bg-neutral-900 text-white px-4 py-2">Search</button>
          </form>
        </div>

        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

        {result && (
          <div className="mt-6 rounded-2xl border border-neutral-200 p-4 bg-white">
            <div className="flex gap-4 items-start">
              {result.imageUrl && (
                <img src={result.imageUrl} alt={result.name} className="w-28 h-40 object-cover rounded-lg border border-neutral-200" />
              )}
              <div className="flex-1">
                <div className="text-xs uppercase tracking-wide text-neutral-400">{result.type === 'uefa' ? 'UEFA 2024' : 'Pokémon'}</div>
                <h2 className="text-xl font-bold text-neutral-900">{result.name}</h2>
                <p className="text-sm text-neutral-600 mt-1">{result.setName || result.team || ''}</p>
                <div className="mt-3 text-emerald-700 font-semibold">{result.price ? `💰 ${result.price}` : 'Price not available'}</div>
                {result.marketUrl && (
                  <a className="mt-2 inline-block text-sm text-blue-700 underline" href={result.marketUrl} target="_blank" rel="noreferrer">
                    View Market
                  </a>
                )}
              </div>
            </div>
          </div>
        )}

        <p className="mt-8 text-center text-[11px] text-neutral-400">Tip: Add to Home Screen on iPhone for an app-like feel.</p>
      </div>
    </div>
  )
}
