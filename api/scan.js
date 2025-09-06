// Unified scanner for Pokémon & UEFA 2024
// Uses OpenAI Vision for recognition, then queries provider-specific APIs.
//
// ENV VARS (Vercel → Settings → Environment Variables):
//   OPENAI_API_KEY             (required for image recognition)
//   POKEMON_TCG_API_KEY        (required for Pokémon prices via pokemontcg.io)
//   UEFA_RAPIDAPI_KEY          (optional; required for UEFA if using a RapidAPI provider)
//   UEFA_RAPIDAPI_HOST         (optional; e.g., 'example-uefa-prices.p.rapidapi.com')
//   UEFA_RAPIDAPI_URL          (optional; full https URL to search endpoint taking ?q=)
//
import OpenAI from 'openai'

export default async function handler(req, res) {
  try {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

    // Parse JSON body safely in Vercel
    let body = req.body
    if (!body || typeof body !== 'object') {
      const chunks = []
      for await (const c of req) chunks.push(c)
      const raw = Buffer.concat(chunks).toString('utf8')
      body = raw ? JSON.parse(raw) : {}
    }

    const { kind = 'pokemon', imageBase64, manualName } = body
    const openaiKey = process.env.OPENAI_API_KEY
    const tcgKey = process.env.POKEMON_TCG_API_KEY

    // 1) Determine search text
    let searchText = (manualName || '').trim()

    if (!searchText && imageBase64) {
      if (!openaiKey) return res.status(400).json({ error: 'Missing OPENAI_API_KEY for image recognition' })
      const openai = new OpenAI({ apiKey: openaiKey })
      const prompt = kind === 'uefa'
        ? 'Identify the UEFA Euro 2024 trading card: return "Player Name - Team - Set/Brand - Year - Card Number" if visible. Reply with concise text only.'
        : 'Identify the exact Pokémon TCG card: return "Name - Set - Card Number" (e.g., "Pikachu V - Vivid Voltage - 043/185"). Reply with concise text only.'

      const resp = await openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [{
          role: 'user',
          content: [
            { type: 'text', text: prompt },
            { type: 'image_url', image_url: { url: imageBase64 } }
          ]
        }]
      })
      searchText = (resp.choices?.[0]?.message?.content || '').trim()
    }

    if (!searchText) return res.status(400).json({ error: 'No image or name provided' })

    // 2) Query providers
    if (kind === 'pokemon') {
      if (!tcgKey) return res.status(500).json({ error: 'Missing POKEMON_TCG_API_KEY' })
      const q = encodeURIComponent(`name:${searchText}`)
      const r = await fetch(`https://api.pokemontcg.io/v2/cards?q=${q}&orderBy=-set.releaseDate`, {
        headers: { 'X-Api-Key': tcgKey }
      })
      const j = await r.json()
      const card = j?.data?.[0]
      if (!card) return res.status(404).json({ error: `Card not found for "${searchText}"` })

      const avg = card.cardmarket?.prices?.averageSellPrice
      const price = typeof avg === 'number' ? `$${avg.toFixed(2)}` : (card.tcgplayer?.prices?.holofoil?.market ? `$${card.tcgplayer.prices.holofoil.market}` : null)

      return res.status(200).json({
        type: 'pokemon',
        name: card.name + (card.number ? ` #${card.number}` : ''),
        setName: card.set?.name,
        imageUrl: card.images?.large || card.images?.small,
        price: price || null,
        marketUrl: card.cardmarket?.url || card.tcgplayer?.url || null
      })
    }

    // UEFA branch (requires external provider; we provide a generic RapidAPI hook)
    const rapidKey = process.env.UEFA_RAPIDAPI_KEY
    const rapidHost = process.env.UEFA_RAPIDAPI_HOST
    const rapidUrl = process.env.UEFA_RAPIDAPI_URL // e.g., https://some-uefa-prices.p.rapidapi.com/search

    if (!rapidKey || !rapidHost || !rapidUrl) {
      return res.status(501).json({
        error: 'UEFA pricing provider not configured. Set UEFA_RAPIDAPI_KEY, UEFA_RAPIDAPI_HOST and UEFA_RAPIDAPI_URL.',
        hint: 'Use a RapidAPI soccer card pricing/search provider that accepts ?q= query and returns items with title, price, thumbnail, url.'
      })
    }

    const url = `${rapidUrl}?q=${encodeURIComponent(searchText)}`
    const r2 = await fetch(url, {
      headers: {
        'X-RapidAPI-Key': rapidKey,
        'X-RapidAPI-Host': rapidHost
      }
    })
    const j2 = await r2.json()

    const item = Array.isArray(j2?.items) ? j2.items[0] : (j2?.results?.[0] || j2?.data?.[0])
    if (!item) return res.status(404).json({ error: `UEFA card not found for "${searchText}"` })

    return res.status(200).json({
      type: 'uefa',
      name: item.title || searchText,
      team: item.team || '',
      imageUrl: item.thumbnail || item.image || null,
      price: item.price ? (typeof item.price === 'number' ? `$${item.price.toFixed(2)}` : String(item.price)) : null,
      marketUrl: item.url || null
    })

  } catch (err) {
    console.error(err)
    return res.status(500).json({ error: 'Internal server error' })
  }
}
