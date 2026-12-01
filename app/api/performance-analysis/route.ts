import { generateText } from 'ai'
import { NextResponse } from 'next/server'

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const result = await generateText({
      model: 'openai/o4-mini',
      system: 'Você é uma analista de marketing objetiva. Responda em português do Brasil, com exatamente duas seções: "Positivos" e "Atenção". Use listas com frases curtas. Analise somente os dados recebidos, não invente números. Se não houver dados suficientes, diga isso claramente.',
      prompt: `Analise o desempenho atual do dashboard:\n${JSON.stringify(body, null, 2)}`,
    })
    return NextResponse.json({ analysis: result.text })
  } catch (error) {
    console.error('[v0] Erro na análise de desempenho:', error)
    return NextResponse.json({ error: 'Não foi possível gerar a análise agora.' }, { status: 500 })
  }
}
