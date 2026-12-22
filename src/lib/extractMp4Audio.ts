import { BlobSource, BufferTarget, Conversion, Input, MP4, Mp4OutputFormat, Output } from 'mediabunny'

/**
 * Copia la pista de audio de un MP4 a un .m4a sin recodificar.
 * Lee el video por trozos desde disco: en memoria solo queda el audio.
 */
export async function extractMp4Audio(
  video: File,
  onProgress: (percent: number) => void,
  signal: AbortSignal,
): Promise<File> {
  const input = new Input({ formats: [MP4], source: new BlobSource(video) })
  const target = new BufferTarget()

  try {
    const conversion = await Conversion.init({
      input,
      output: new Output({ format: new Mp4OutputFormat(), target }),
      video: { discard: true },
      audio: (track) => ({ discard: track.number > 1 }),
      copy: { mode: 'forced', shiftTolerance: Infinity },
    })

    if (!conversion.isValid || conversion.utilizedTracks.length === 0) {
      throw new Error('El video no tiene una pista de audio compatible.')
    }

    conversion.onProgress = (progress) => onProgress(Math.round(progress * 100))

    const cancel = () => void conversion.cancel()
    signal.addEventListener('abort', cancel, { once: true })
    try {
      signal.throwIfAborted()
      await conversion.execute()
    } finally {
      signal.removeEventListener('abort', cancel)
    }

    if (!target.buffer) throw new Error('No se pudo extraer el audio del video.')

    const name = video.name.replace(/\.[^/.]+$/, '') + '.m4a'
    return new File([target.buffer], name, { type: 'audio/mp4' })
  } finally {
    input.dispose()
  }
}
